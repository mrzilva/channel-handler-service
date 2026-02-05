/**
 * Account Manager
 * Manages multiple Telegram MTProto client instances
 * Loads accounts from TOML config and handles reconnections
 */

import { MTProtoClient } from './client';
import { Api } from 'teleproto';
import { loadAccounts, Account } from '../config/toml-loader';
import { loadSession } from './sessionManager';
import { ts } from '../utils/timestamp';

type ClientInstance = {
  account: Account;
  client: MTProtoClient;
  reconnectAttempts: number;
  reconnecting: boolean;
  lastMessageAt: number;
};

type AccountStatus = {
  accountId: string;
  accountName: string;
  isConnected: boolean;
  reconnecting: boolean;
  reconnectAttempts: number;
  lastMessageAt?: Date;
};

class AccountManager {
  private clients: Map<string, ClientInstance> = new Map();
  private messageHandler?: (
    message: Api.Message,
    accountId: string,
    accountName: string,
    dcId: number,
    serverAddr: string
  ) => Promise<void>;
  private maxReconnectAttempts = 10;
  private baseReconnectDelay = 5000; // 5 seconds

  /**
   * Set message handler callback
   */
  setMessageHandler(
    handler: (
      message: Api.Message,
      accountId: string,
      accountName: string,
      dcId: number,
      serverAddr: string
    ) => Promise<void>
  ): void {
    this.messageHandler = handler;
  }

  /**
   * Initialize all accounts from TOML config
   */
  async initialize(): Promise<void> {
    try {
      console.log(`[${ts()}] Initializing account manager...`);

      // Load accounts from TOML
      const accounts = loadAccounts();

      if (accounts.length === 0) {
        console.log(`[${ts()}] No accounts found in config/accounts.toml`);
        return;
      }

      console.log(`[${ts()}] Found ${accounts.length} account(s) in config`);

      // Initialize each account
      for (const account of accounts) {
        await this.initializeAccount(account);
      }

      const connectedCount = Array.from(this.clients.values()).filter((c) =>
        c.client.isConnected()
      ).length;

      console.log(
        `[${ts()}] Account manager initialized: ${connectedCount}/${accounts.length} accounts connected`
      );
    } catch (error) {
      console.error(`[${ts()}] Failed to initialize account manager:`, error);
      throw error;
    }
  }

  /**
   * Initialize a single account
   */
  private async initializeAccount(account: Account): Promise<void> {
    try {
      console.log(`[${ts()}] Connecting ${account.id}...`);

      // Load session from file
      const sessionString = await loadSession(account.id);

      if (!sessionString) {
        console.log(
          `[${ts()}] [FAIL] ${account.id}: No session found. ` +
          `Please login first using Python version or create a login script.`
        );
        return;
      }

      // Create MTProto client instance
      const client = new MTProtoClient();

      // Set account info
      client.setAccountInfo(account.id, account.id);

      // Set message handler
      client.setMessageHandler(async (message: Api.Message) => {
        await this.handleMessage(message, account.id);
      });

      // Initialize and connect the client
      await client.initialize({
        apiId: account.api_id,
        apiHash: account.api_hash,
        session: sessionString,
      });

      // Store client instance
      this.clients.set(account.id, {
        account,
        client,
        reconnectAttempts: 0,
        reconnecting: false,
        lastMessageAt: Date.now(),
      });
    } catch (error) {
      console.error(
        `[${ts()}] [FAIL] ${account.id}: Failed to initialize:`,
        error instanceof Error ? error.message : 'Unknown error'
      );

      // Schedule reconnect
      this.scheduleReconnect(account.id);
    }
  }

  /**
   * Handle incoming message
   */
  private async handleMessage(message: Api.Message, accountId: string): Promise<void> {
    const instance = this.clients.get(accountId);
    if (!instance) return;

    // Update last message timestamp
    instance.lastMessageAt = Date.now();

    // Route to message handler
    if (this.messageHandler) {
      const dcId = instance.client.getDcId() || 0;
      const serverAddr = instance.client.getServerAddress();

      try {
        await this.messageHandler(message, accountId, accountId, dcId, serverAddr);
      } catch (error) {
        console.error(`[${ts()}] Error in message handler for ${accountId}:`, error);
      }
    }
  }

  /**
   * Schedule reconnection for an account
   */
  private async scheduleReconnect(accountId: string): Promise<void> {
    const instance = this.clients.get(accountId);
    if (!instance) return;

    if (instance.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error(
        `[${ts()}] ${accountId}: Max reconnect attempts (${this.maxReconnectAttempts}) reached. Giving up.`
      );
      return;
    }

    if (instance.reconnecting) {
      return; // Already reconnecting
    }

    instance.reconnecting = true;
    instance.reconnectAttempts++;

    // Exponential backoff
    const delay = this.baseReconnectDelay * Math.pow(2, instance.reconnectAttempts - 1);

    console.log(
      `[${ts()}] ${accountId}: Scheduling reconnect attempt ${instance.reconnectAttempts}/${this.maxReconnectAttempts} in ${delay}ms`
    );

    setTimeout(async () => {
      await this.reconnectAccount(accountId);
    }, delay);
  }

  /**
   * Reconnect an account
   */
  private async reconnectAccount(accountId: string): Promise<void> {
    const instance = this.clients.get(accountId);
    if (!instance) return;

    try {
      const success = await instance.client.reconnect();

      if (success) {
        instance.reconnectAttempts = 0;
        instance.reconnecting = false;
        console.log(`[${ts()}] ${accountId}: Reconnected successfully`);
      } else {
        instance.reconnecting = false;
        await this.scheduleReconnect(accountId);
      }
    } catch (error) {
      console.error(`[${ts()}] ${accountId}: Reconnection failed:`, error);
      instance.reconnecting = false;
      await this.scheduleReconnect(accountId);
    }
  }

  /**
   * Get accounts status
   */
  async getAccountsStatus(): Promise<AccountStatus[]> {
    const statuses: AccountStatus[] = [];

    for (const [accountId, instance] of this.clients.entries()) {
      statuses.push({
        accountId,
        accountName: instance.account.id,
        isConnected: instance.client.isConnected(),
        reconnecting: instance.reconnecting,
        reconnectAttempts: instance.reconnectAttempts,
        lastMessageAt: new Date(instance.lastMessageAt),
      });
    }

    return statuses;
  }

  /**
   * Shutdown all accounts
   */
  async shutdown(): Promise<void> {
    console.log(`[${ts()}] Shutting down account manager...`);

    const promises: Promise<void>[] = [];

    for (const [accountId, instance] of this.clients.entries()) {
      promises.push(
        instance.client.disconnect().catch((error) => {
          console.error(`[${ts()}] Error disconnecting ${accountId}:`, error);
        })
      );
    }

    await Promise.all(promises);

    this.clients.clear();
    console.log(`[${ts()}] Account manager shut down`);
  }
}

// Export singleton instance
export const accountManager = new AccountManager();
