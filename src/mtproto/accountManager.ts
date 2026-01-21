/**
 * Account Manager Service
 * Manages multiple Telegram MTProto client instances
 * Handles channel synchronization, reconnection, and message routing
 */

import { MTProtoClient } from "./client";
import { Api } from "teleproto";
import * as accountRepo from "../database/repositories/accountRepo";
import { isPermanentJoinError, getChannelPermanentError } from "../database/repositories/accountRepo";
import { channelStore } from "../services/channelStore";
import { messageDeduplicator } from "../services/messageDeduplicator";
import { TelegramAccount } from "../types/interfaces";
import logger from "../utils/logger";

type ClientInstance = {
  account: TelegramAccount;
  client: MTProtoClient;
  reconnectAttempts: number;
  reconnecting: boolean;
};

/**
 * Timeout wrapper for async operations
 */
async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  operationName: string
): Promise<T> {
  let timeoutId: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`${operationName} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([promise, timeoutPromise]);
    clearTimeout(timeoutId!);
    return result;
  } catch (error) {
    clearTimeout(timeoutId!);
    throw error;
  }
}

class AccountManager {
  private clients: Map<number, ClientInstance> = new Map();
  private messageHandler?: (
    message: Api.Message,
    accountId: number,
    accountName: string
  ) => Promise<void>;
  private maxReconnectAttempts = 10;
  private baseReconnectDelay = 5000; // 5 seconds
  private joinTimeoutMs = 30000; // 30 seconds timeout for join operations

  /**
   * Initialize account manager with all active accounts
   * Call this on application startup
   */
  async initialize(): Promise<void> {
    try {
      logger.info("Initializing account manager...");

      // Load all active accounts from database
      const accounts = await accountRepo.getAllActiveAccounts();

      if (accounts.length === 0) {
        logger.warn("No active Telegram accounts found in database");
        return;
      }

      logger.info(`Found ${accounts.length} active accounts`, {
        accounts: accounts.map((a) => ({ id: a.id, name: a.accountName })),
      });

      // Initialize each account
      for (const account of accounts) {
        await this.initializeAccount(account);
      }

      // Sync channels for all accounts (non-blocking - runs in background)
      this.syncChannelsForAllAccounts().catch((error) => {
        logger.error("Background channel sync failed", { error });
      });

      logger.info("Account manager initialization complete", {
        totalAccounts: this.clients.size,
        connectedAccounts: Array.from(this.clients.values()).filter((c) =>
          c.client.isConnected()
        ).length,
      });
    } catch (error) {
      logger.error("Failed to initialize account manager", { error });
      throw error;
    }
  }

  /**
   * Initialize a single account
   */
  private async initializeAccount(account: TelegramAccount): Promise<void> {
    try {
      logger.info(`Initializing account ${account.accountName}`, {
        accountId: account.id,
      });

      // Create MTProto client instance
      const client = new MTProtoClient();

      // Set account info
      client.setAccountInfo(account.id, account.accountName);

      // Set message handler with deduplication
      client.setMessageHandler(async (message: Api.Message) => {
        await this.handleMessage(message, account.id, account.accountName);
      });

      // Set disconnect handler with auto-reconnect
      client.onDisconnect(() => {
        this.handleDisconnect(account.id);
      });

      // Initialize and connect the client
      await client.initialize({
        apiId: account.apiId,
        apiHash: account.apiHash,
        session: account.sessionString,
      });

      // If account doesn't have telegramUserId, fetch it from Telegram
      // This handles existing accounts that were added before this field existed
      let updatedAccount = account;
      if (!account.telegramUserId) {
        try {
          const telegramClient = client.getClient();
          if (telegramClient) {
            const me = await telegramClient.getMe();
            const telegramUserId = me.id.toString();
            await accountRepo.updateTelegramUserId(account.id, telegramUserId);
            updatedAccount = { ...account, telegramUserId };
            logger.info(
              `Populated telegramUserId for existing account ${account.accountName}`,
              {
                accountId: account.id,
                telegramUserId,
              }
            );
          }
        } catch (error) {
          logger.warn(
            `Failed to fetch telegramUserId for account ${account.accountName}`,
            {
              accountId: account.id,
              error,
            }
          );
          // Continue anyway - account can still work without this
        }
      }

      // Store client instance
      this.clients.set(account.id, {
        account: updatedAccount,
        client,
        reconnectAttempts: 0,
        reconnecting: false,
      });

      // Update connection status in database
      await accountRepo.updateConnectionStatus(account.id, true);

      logger.info(`Account ${account.accountName} connected successfully`, {
        accountId: account.id,
      });
    } catch (error) {
      logger.error(`Failed to initialize account ${account.accountName}`, {
        accountId: account.id,
        error,
      });

      // Update connection status in database
      await accountRepo.updateConnectionStatus(
        account.id,
        false,
        error instanceof Error ? error.message : "Unknown error"
      );

      throw error;
    }
  }

  /**
   * Handle incoming message with deduplication
   */
  private async handleMessage(
    message: Api.Message,
    accountId: number,
    accountName: string
  ): Promise<void> {
    try {
      // Extract channel ID and message ID
      const peerId = message.peerId;
      if (!peerId) {
        logger.debug("Message received but no peerId", { accountId, accountName });
        return;
      }

      const channelId = this.extractChannelId(peerId);
      if (!channelId) {
        logger.debug("Message received but not from channel", {
          accountId,
          accountName,
          peerType: peerId.className
        });
        return;
      }

      // Log ALL channel messages for debugging (temp: using info level)
      logger.info("Channel message received", {
        accountId,
        accountName,
        channelId,
        messageId: message.id,
        hasText: !!message.message,
      });

      const messageId = message.id;

      // Try to claim this message for processing (deduplication)
      const shouldProcess = messageDeduplicator.tryProcess(
        channelId,
        messageId,
        accountId,
        accountName
      );

      if (!shouldProcess) {
        // Another account already claimed this message
        return;
      }

      // Increment messages processed counter
      await accountRepo.incrementMessagesProcessed(accountId);

      // Route to message handler if set
      if (this.messageHandler) {
        await this.messageHandler(message, accountId, accountName);
      }
    } catch (error) {
      logger.error("Error handling message in account manager", {
        accountId,
        accountName,
        error,
      });
    }
  }

  /**
   * Extract channel ID from peer
   */
  private extractChannelId(peer: Api.TypePeer): string | null {
    if (peer instanceof Api.PeerChannel) {
      return peer.channelId.toString();
    }
    return null;
  }

  /**
   * Handle account disconnect with auto-reconnect
   */
  private async handleDisconnect(accountId: number): Promise<void> {
    const instance = this.clients.get(accountId);
    if (!instance) return;

    const { account, reconnectAttempts, reconnecting } = instance;

    logger.warn(`Account ${account.accountName} disconnected`, {
      accountId,
      reconnectAttempts,
    });

    // Update database status
    await accountRepo.updateConnectionStatus(
      accountId,
      false,
      "Connection lost"
    );

    // Don't start multiple reconnection attempts
    if (reconnecting) {
      logger.debug(`Account ${account.accountName} already reconnecting`, {
        accountId,
      });
      return;
    }

    // Check if we should attempt reconnection
    if (reconnectAttempts >= this.maxReconnectAttempts) {
      logger.error(
        `Account ${account.accountName} exceeded max reconnect attempts`,
        {
          accountId,
          maxAttempts: this.maxReconnectAttempts,
        }
      );
      return;
    }

    // Mark as reconnecting
    instance.reconnecting = true;
    instance.reconnectAttempts++;

    // Calculate exponential backoff delay
    const delay = this.baseReconnectDelay * Math.pow(2, reconnectAttempts);
    logger.info(`Reconnecting account ${account.accountName} in ${delay}ms`, {
      accountId,
      attempt: reconnectAttempts + 1,
      maxAttempts: this.maxReconnectAttempts,
    });

    // Wait before reconnecting
    await new Promise((resolve) => setTimeout(resolve, delay));

    try {
      // Attempt to reconnect (re-initialize with existing config)
      await instance.client.initialize({
        apiId: account.apiId,
        apiHash: account.apiHash,
        session: account.sessionString,
      });

      // Reset reconnect counter on success
      instance.reconnectAttempts = 0;
      instance.reconnecting = false;

      // Update database status
      await accountRepo.updateConnectionStatus(accountId, true);

      logger.info(`Account ${account.accountName} reconnected successfully`, {
        accountId,
      });

      // Re-sync channels after reconnection
      await this.syncChannelsForAccount(accountId);
    } catch (error) {
      instance.reconnecting = false;

      logger.error(`Failed to reconnect account ${account.accountName}`, {
        accountId,
        attempt: reconnectAttempts + 1,
        error,
      });

      // Update database with error
      await accountRepo.updateConnectionStatus(
        accountId,
        false,
        error instanceof Error ? error.message : "Reconnection failed"
      );

      // Trigger another reconnect attempt
      this.handleDisconnect(accountId);
    }
  }

  /**
   * Sync channels for all accounts
   */
  private async syncChannelsForAllAccounts(): Promise<void> {
    logger.info("Syncing channels for all accounts...");

    const promises = Array.from(this.clients.keys()).map((accountId) =>
      this.syncChannelsForAccount(accountId)
    );

    await Promise.allSettled(promises);
    logger.info("Channel sync complete for all accounts");
  }

  /**
   * Sync channels for a specific account
   * Ensures account has joined all monitored channels
   */
  async syncChannelsForAccount(accountId: number): Promise<void> {
    const instance = this.clients.get(accountId);
    if (!instance) {
      logger.error("Cannot sync channels: account not found", { accountId });
      return;
    }

    const { account } = instance;

    try {
      // Get all monitored channels
      const channels = channelStore.getAllChannels();

      if (channels.length === 0) {
        logger.debug(`No channels to sync for account ${account.accountName}`);
        return;
      }

      logger.info(
        `Syncing ${channels.length} channels for account ${account.accountName}`,
        { accountId }
      );

      let joined = 0;
      let skipped = 0;
      let failed = 0;

      // Join each channel with rate limiting (1 per minute)
      for (let i = 0; i < channels.length; i++) {
        const channel = channels[i];

        // Check for permanent errors first (skip if another account already failed permanently)
        const permanentError = await getChannelPermanentError(channel.channelId);
        if (permanentError) {
          logger.debug(
            `Skipping channel ${channel.channelId} - permanent error: ${permanentError}`,
            { accountId, channelId: channel.channelId }
          );
          skipped++;
          continue;
        }

        try {
          // Wrap joinChannel with timeout - returns true if API call was made
          const madeApiCall = await withTimeout(
            this.joinChannel(accountId, channel.channelId, channel.inviteLink),
            this.joinTimeoutMs,
            `Join channel ${channel.channelId}`
          );

          if (madeApiCall) {
            joined++;
            logger.info(
              `[${i + 1}/${channels.length}] Joined channel ${channel.displayName || channel.channelId}`,
              { accountId, channelId: channel.channelId, accountName: account.accountName }
            );

            // Only wait after actual API calls to avoid Telegram rate limiting
            if (i < channels.length - 1) {
              const waitTime = 55000 + Math.random() * 10000;
              logger.debug(
                `Waiting ${Math.round(waitTime / 1000)}s before next join...`,
                { accountId, progress: `${i + 1}/${channels.length}` }
              );
              await new Promise((resolve) => setTimeout(resolve, waitTime));
            }
          } else {
            skipped++;
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : "Unknown error";
          failed++;

          // Check if this is a permanent error
          if (isPermanentJoinError(errorMessage)) {
            logger.warn(
              `Permanent error joining channel ${channel.channelId} - will skip on future syncs`,
              { accountId, channelId: channel.channelId, error: errorMessage }
            );
          } else {
            logger.error(
              `Failed to join channel ${channel.channelId} for account ${account.accountName}`,
              { accountId, channelId: channel.channelId, error: errorMessage }
            );
          }
        }
      }

      logger.info(`Channel sync complete for account ${account.accountName}`, {
        accountId,
        totalChannels: channels.length,
        joined,
        skipped,
        failed,
      });
    } catch (error) {
      logger.error(
        `Failed to sync channels for account ${account.accountName}`,
        { accountId, error }
      );
    }
  }

  /**
   * Join a channel using any available connected account
   * Used by admin API when adding new channels
   * Returns the join result with channel info
   */
  async joinChannelWithAnyAccount(inviteLink: string): Promise<{
    success: boolean;
    channelId: string;
    channelInfo?: {
      id: string;
      title: string;
      username?: string;
      participantCount?: number;
    };
    error?: string;
    accountUsed?: string;
  }> {
    // Find first connected account
    const statuses = await this.getAccountsStatus();
    const connectedAccounts = statuses.filter(
      (a) => a.isConnected
    );

    if (connectedAccounts.length === 0) {
      return {
        success: false,
        channelId: "",
        error: "No connected Telegram accounts available",
      };
    }

    const accountId = connectedAccounts[0].accountId;
    const instance = this.clients.get(accountId);

    if (!instance) {
      return {
        success: false,
        channelId: "",
        error: "Account instance not found",
      };
    }

    const { account, client } = instance;

    try {
      logger.info(`Joining channel via account ${account.accountName}`, {
        accountId,
        inviteLink,
      });

      // Join channel using the client
      const joinResult = await client.joinChannel(inviteLink);

      if (joinResult.success && joinResult.channelId) {
        // Update account_channels status
        await accountRepo.updateAccountChannelStatus(
          accountId,
          joinResult.channelId,
          "joined"
        );

        logger.info(`Channel joined successfully via ${account.accountName}`, {
          accountId,
          channelId: joinResult.channelId,
        });
      }

      return {
        ...joinResult,
        accountUsed: account.accountName,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";

      logger.error(`Failed to join channel via ${account.accountName}`, {
        accountId,
        inviteLink,
        error: errorMessage,
      });

      return {
        success: false,
        channelId: "",
        error: errorMessage,
        accountUsed: account.accountName,
      };
    }
  }

  /**
   * Join a channel for a specific account
   * Includes smart duplicate detection for same phone number sessions
   * @returns true if an API call was made, false if skipped (already joined/permanent error)
   */
  private async joinChannel(
    accountId: number,
    channelId: string,
    inviteLink: string
  ): Promise<boolean> {
    const instance = this.clients.get(accountId);
    if (!instance) {
      throw new Error("Account not found");
    }

    const { account, client } = instance;

    try {
      // Check if this account already joined or has a permanent error
      const status = await accountRepo.getAccountChannelStatus(
        accountId,
        channelId
      );
      if (status) {
        if (status.joinStatus === "joined") {
          logger.debug(
            `Account ${account.accountName} already joined channel ${channelId}`
          );
          return false; // No API call made
        }
        // Skip if this account already has a permanent error for this channel
        if (status.joinStatus === "failed" && isPermanentJoinError(status.lastError)) {
          logger.debug(
            `Skipping join - account ${account.accountName} has permanent error for channel ${channelId}: ${status.lastError}`
          );
          return false; // No API call made
        }
      }

      // Check if another session with same Telegram user ID already joined
      // (Same Telegram user - no need to join again, Telegram recognizes the user)
      if (account.telegramUserId) {
        const allAccounts = await accountRepo.getAllActiveAccounts();
        const sameUserAccounts = allAccounts.filter(
          (a) =>
            a.telegramUserId &&
            a.telegramUserId === account.telegramUserId &&
            a.id !== accountId
        );

        for (const sameUserAcc of sameUserAccounts) {
          const sameUserStatus = await accountRepo.getAccountChannelStatus(
            sameUserAcc.id,
            channelId
          );
          if (sameUserStatus && sameUserStatus.joinStatus === "joined") {
            // Same Telegram user already joined via another session - skip API call
            logger.debug(
              `Skipping join - same Telegram user (${account.telegramUserId}) already joined via ${sameUserAcc.accountName}`,
              {
                accountId,
                channelId,
                telegramUserId: account.telegramUserId,
                joinedVia: sameUserAcc.accountName,
              }
            );
            // Mark this account as joined too (inherited from same user)
            await accountRepo.updateAccountChannelStatus(
              accountId,
              channelId,
              "joined"
            );
            return false; // No API call made
          }
        }
      }

      logger.info(
        `Joining channel ${channelId} for account ${account.accountName}`,
        {
          accountId,
          channelId,
        }
      );

      // Attempt to join via invite link or username
      await client.joinChannel(inviteLink);

      // Update status in database
      await accountRepo.updateAccountChannelStatus(
        accountId,
        channelId,
        "joined"
      );

      logger.info(
        `Account ${account.accountName} joined channel ${channelId} successfully`,
        {
          accountId,
          channelId,
        }
      );

      return true; // API call was made
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";

      logger.error(
        `Failed to join channel ${channelId} for account ${account.accountName}`,
        {
          accountId,
          channelId,
          error: errorMessage,
        }
      );

      // Update status in database
      await accountRepo.updateAccountChannelStatus(
        accountId,
        channelId,
        "failed",
        errorMessage
      );

      throw error;
    }
  }

  /**
   * Set custom message handler
   * This is called by the application to route messages to the main message processor
   */
  setMessageHandler(
    handler: (
      message: Api.Message,
      accountId: number,
      accountName: string
    ) => Promise<void>
  ): void {
    this.messageHandler = handler;
    logger.info("Message handler set for account manager");
  }

  /**
   * Add a new account to the system
   */
  async addAccount(account: TelegramAccount): Promise<void> {
    try {
      logger.info(`Adding new account ${account.accountName}`, {
        accountId: account.id,
      });

      await this.initializeAccount(account);
      await this.syncChannelsForAccount(account.id);

      logger.info(`Account ${account.accountName} added successfully`, {
        accountId: account.id,
      });
    } catch (error) {
      logger.error(`Failed to add account ${account.accountName}`, {
        accountId: account.id,
        error,
      });
      throw error;
    }
  }

  /**
   * Remove an account from the system
   */
  async removeAccount(accountId: number): Promise<void> {
    const instance = this.clients.get(accountId);
    if (!instance) {
      logger.warn("Cannot remove account: not found", { accountId });
      return;
    }

    const { account, client } = instance;

    try {
      logger.info(`Removing account ${account.accountName}`, { accountId });

      // Disconnect client
      await client.disconnect();

      // Remove from map
      this.clients.delete(accountId);

      // Update database status
      await accountRepo.updateConnectionStatus(
        accountId,
        false,
        "Account removed"
      );

      logger.info(`Account ${account.accountName} removed successfully`, {
        accountId,
      });
    } catch (error) {
      logger.error(`Failed to remove account ${account.accountName}`, {
        accountId,
        error,
      });
      throw error;
    }
  }

  /**
   * Get status of all accounts
   */
  async getAccountsStatus(): Promise<Array<{
    accountId: number;
    accountName: string;
    isConnected: boolean;
    reconnectAttempts: number;
    reconnecting: boolean;
    dcId: number | null;
    isActive: boolean;
    messagesProcessed: number;
    channelsJoined: number;
    channelsTotal: number;
  }>> {
    const totalChannels = channelStore.size();
    const statuses = await Promise.all(
      Array.from(this.clients.values()).map(async (instance) => ({
        accountId: instance.account.id,
        accountName: instance.account.accountName,
        isConnected: instance.client.isConnected(),
        reconnectAttempts: instance.reconnectAttempts,
        reconnecting: instance.reconnecting,
        dcId: instance.client.getDcId(),
        isActive: instance.account.isActive,
        messagesProcessed: instance.account.messagesProcessed,
        channelsJoined: await accountRepo.getJoinedChannelCount(instance.account.id),
        channelsTotal: totalChannels,
      }))
    );
    return statuses;
  }

  /**
   * Get specific account status
   */
  getAccountStatus(accountId: number): {
    accountId: number;
    accountName: string;
    isConnected: boolean;
    reconnectAttempts: number;
    reconnecting: boolean;
  } | null {
    const instance = this.clients.get(accountId);
    if (!instance) return null;

    return {
      accountId: instance.account.id,
      accountName: instance.account.accountName,
      isConnected: instance.client.isConnected(),
      reconnectAttempts: instance.reconnectAttempts,
      reconnecting: instance.reconnecting,
    };
  }

  /**
   * Shutdown all accounts
   * Call this on application shutdown
   */
  async shutdown(): Promise<void> {
    logger.info("Shutting down account manager...");

    const promises = Array.from(this.clients.entries()).map(
      async ([accountId, instance]) => {
        try {
          await instance.client.disconnect();
          await accountRepo.updateConnectionStatus(
            accountId,
            false,
            "Shutdown"
          );
          logger.info(`Account ${instance.account.accountName} shut down`, {
            accountId,
          });
        } catch (error) {
          logger.error(
            `Error shutting down account ${instance.account.accountName}`,
            {
              accountId,
              error,
            }
          );
        }
      }
    );

    await Promise.allSettled(promises);
    this.clients.clear();

    logger.info("Account manager shutdown complete");
  }

  /**
   * Get deduplication statistics
   */
  getDeduplicationStats() {
    return messageDeduplicator.getStats();
  }
}

// Singleton instance
export const accountManager = new AccountManager();
