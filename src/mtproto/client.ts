/**
 * MTProto Client
 * Main Telegram client for channel monitoring
 */

import { TelegramClient, Api } from 'teleproto';
import { StringSession } from 'teleproto/sessions';
import { NewMessage, NewMessageEvent } from 'teleproto/events';
import { sessionManager } from './sessionManager';
import { messageHandler } from './messageHandler';
import { channelStore } from '../services/channelStore';
import logger from '../utils/logger';
import type {
  MTProtoConfig,
  ChannelInfo,
  JoinChannelResult,
  ConnectionStatus
} from './types';

class MTProtoClient {
  private client: TelegramClient | null = null;
  private config: MTProtoConfig | null = null;
  private connectionStatus: ConnectionStatus = {
    connected: false,
    reconnecting: false,
    connectionAttempts: 0
  };
  private accountId?: number;
  private accountName?: string;
  private messageCallback?: (message: Api.Message) => void;
  private disconnectCallback?: () => void;

  /**
   * Set account identifiers (for multi-account support)
   */
  setAccountInfo(accountId: number, accountName: string): void {
    this.accountId = accountId;
    this.accountName = accountName;
  }

  /**
   * Set message handler callback
   */
  setMessageHandler(callback: (message: Api.Message) => void): void {
    this.messageCallback = callback;
  }

  /**
   * Set disconnect handler callback
   */
  onDisconnect(callback: () => void): void {
    this.disconnectCallback = callback;
  }

  /**
   * Initialize the client
   */
  async initialize(config: MTProtoConfig): Promise<void> {
    try {
      this.config = config;

      // Create client with session
      const session = sessionManager.createStringSession(config.session);
      this.client = new TelegramClient(
        session,
        config.apiId,
        config.apiHash,
        {
          connectionRetries: 5,
          autoReconnect: true,
          // Suppress noisy timeout errors from update loop
          useWSS: false
        }
      );

      // Suppress harmless timeout errors from Telegram's update loop
      // These are normal connection timeouts during long-polling
      const originalConsoleError = console.error;
      console.error = (...args: any[]) => {
        const errorStr = args.join(' ');
        // Filter out known harmless errors
        if (errorStr.includes('TIMEOUT') && errorStr.includes('updates.js')) {
          // Silently ignore - this is normal long-polling behavior
          return;
        }
        // Log all other errors normally
        originalConsoleError.apply(console, args);
      };

      // Connect to Telegram
      await this.client.connect();

      // Trigger update mechanism by making an API call
      // This ensures the client is ready to receive messages
      // Without this, connect() alone may not initialize the update loop
      const me = await this.client.getMe();

      // Log connection info including datacenter
      const dcId = this.client.session.dcId;
      logger.info('MTProto client connected', {
        dcId,
        userId: me?.id?.toString(),
        username: me?.username,
      });

      // Save session if new
      if (!config.session) {
        const sessionString = this.client.session.save() as unknown as string;
        await sessionManager.saveSession(sessionString);
      }

      this.connectionStatus.connected = true;
      this.connectionStatus.lastConnected = new Date();

      // Set up message handler
      this.setupMessageHandler();

      logger.info('MTProto client initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize MTProto client', error);
      throw error;
    }
  }

  /**
   * Join a channel by invite link or username
   */
  async joinChannel(inviteLink: string): Promise<JoinChannelResult> {
    if (!this.client) {
      return {
        success: false,
        channelId: '',
        error: 'Client not initialized'
      };
    }

    try {
      let result: any;
      let channelId: string;

      if (inviteLink.startsWith('@')) {
        // Public channel: @username
        const username = inviteLink.substring(1);
        result = await this.client.invoke(
          new Api.channels.JoinChannel({
            channel: username
          })
        );

        // Get channel info
        const channelInfo = await this.getChannelInfoByUsername(username);
        channelId = channelInfo?.id || '';
      } else if (inviteLink.includes('/+') || inviteLink.includes('/joinchat/')) {
        // Private channel: https://t.me/+xxx or https://t.me/joinchat/xxx
        const hash = inviteLink.split(/\/\+|\/joinchat\//)[1];
        result = await this.client.invoke(
          new Api.messages.ImportChatInvite({
            hash
          })
        );

        // Extract channel ID from result
        if (result.chats && result.chats.length > 0) {
          const chat = result.chats[0];
          if (chat instanceof Api.Channel) {
            channelId = chat.id.toString();
          } else {
            channelId = '';
          }
        } else {
          channelId = '';
        }
      } else {
        // Try as username without @
        const username = inviteLink.replace('https://t.me/', '');
        result = await this.client.invoke(
          new Api.channels.JoinChannel({
            channel: username
          })
        );

        const channelInfo = await this.getChannelInfoByUsername(username);
        channelId = channelInfo?.id || '';
      }

      logger.info('Successfully joined channel', { inviteLink, channelId });

      return {
        success: true,
        channelId,
        channelInfo: channelId ? (await this.getChannelInfo(channelId)) ?? undefined : undefined
      };
    } catch (error: any) {
      // Handle USER_ALREADY_PARTICIPANT as success (user is already in the channel)
      if (error.message && error.message.includes('USER_ALREADY_PARTICIPANT')) {
        logger.warn('User already participant in channel, treating as success', { inviteLink });

        // Use CheckChatInvite to get channel info
        try {
          let channelId: string = '';
          let channelInfo: ChannelInfo | null = null;

          if (inviteLink.includes('/+') || inviteLink.includes('/joinchat/')) {
            // For private channels, use CheckChatInvite
            const hash = inviteLink.split(/\/\+|\/joinchat\//)[1];

            const chatInvite = await this.client!.invoke(
              new Api.messages.CheckChatInvite({ hash })
            );

            if (chatInvite instanceof Api.ChatInviteAlready) {
              const chat = chatInvite.chat;
              if (chat instanceof Api.Channel) {
                channelId = chat.id.toString();
                channelInfo = {
                  id: channelId,
                  title: chat.title || 'Unknown',
                  username: chat.username,
                  participantCount: chat.participantsCount,
                  isPublic: chat.username ? true : false
                };
              }
            }

            return {
              success: true,
              channelId,
              channelInfo: channelInfo ?? undefined,
              alreadyParticipant: true
            };
          } else {
            // For public channels, get info by username
            const username = inviteLink.startsWith('@')
              ? inviteLink.substring(1)
              : inviteLink.replace('https://t.me/', '');
            channelInfo = await this.getChannelInfoByUsername(username);
            channelId = channelInfo?.id || '';

            return {
              success: true,
              channelId,
              channelInfo: channelInfo ?? undefined,
              alreadyParticipant: true
            };
          }
        } catch (infoError) {
          logger.error('Failed to get channel info for already-joined channel', { inviteLink, error: infoError });
          return {
            success: true,
            channelId: '',
            alreadyParticipant: true
          };
        }
      }

      logger.error('Failed to join channel', { inviteLink, error: error.message });
      return {
        success: false,
        channelId: '',
        error: error.message
      };
    }
  }

  /**
   * Leave a channel
   */
  async leaveChannel(channelId: string): Promise<{ success: boolean; error?: string }> {
    if (!this.client) {
      return {
        success: false,
        error: 'Client not initialized'
      };
    }

    try {
      await this.client.invoke(
        new Api.channels.LeaveChannel({
          channel: channelId
        })
      );

      logger.info('Successfully left channel', { channelId });

      return {
        success: true
      };
    } catch (error: any) {
      // If channel not found or already left, treat as success
      if (error.message && (
        error.message.includes('CHANNEL_INVALID') ||
        error.message.includes('CHANNEL_PRIVATE') ||
        error.message.includes('USER_NOT_PARTICIPANT')
      )) {
        logger.warn('Channel not found or already left, treating as success', { channelId, error: error.message });
        return {
          success: true
        };
      }

      logger.error('Failed to leave channel', { channelId, error: error.message });
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get channel info by ID
   */
  async getChannelInfo(channelId: string): Promise<ChannelInfo | null> {
    if (!this.client) return null;

    try {
      const result = await this.client.invoke(
        new Api.channels.GetFullChannel({
          channel: channelId
        })
      );

      const chat = result.chats?.[0];
      if (chat && chat instanceof Api.Channel) {
        return {
          id: chat.id.toString(),
          title: chat.title,
          username: chat.username,
          participantCount: (result.fullChat as any).participantsCount || 0,
          isPublic: !chat.restricted
        };
      }

      return null;
    } catch (error) {
      logger.error('Failed to get channel info', { channelId, error });
      return null;
    }
  }

  /**
   * Get channel info by username
   */
  private async getChannelInfoByUsername(username: string): Promise<ChannelInfo | null> {
    if (!this.client) return null;

    try {
      const result = await this.client.invoke(
        new Api.contacts.ResolveUsername({
          username
        })
      );

      const chat = result.chats?.[0];
      if (chat && chat instanceof Api.Channel) {
        return {
          id: chat.id.toString(),
          title: chat.title,
          username: chat.username,
          isPublic: !chat.restricted
        };
      }

      return null;
    } catch (error) {
      logger.error('Failed to resolve username', { username, error });
      return null;
    }
  }

  /**
   * Set up message handler for new messages
   */
  private setupMessageHandler(): void {
    if (!this.client) return;

    this.client.addEventHandler(
      async (event: NewMessageEvent) => {
        try {
          // Use custom callback if set (multi-account mode), otherwise use singleton
          if (this.messageCallback) {
            this.messageCallback(event.message);
          } else {
            await messageHandler.processMessage(event.message);
          }
        } catch (error) {
          logger.error('Error in message handler', error);
        }
      },
      new NewMessage({})
    );

    logger.info('Message handler set up successfully');
  }

  /**
   * Get connection status
   */
  getConnectionStatus(): ConnectionStatus {
    return { ...this.connectionStatus };
  }

  /**
   * Check if connected (cached state - may not be accurate)
   */
  isConnected(): boolean {
    return this.client?.connected || false;
  }

  /**
   * Verify connection by making a lightweight API call
   * Returns true if connection is actually alive
   */
  async verifyConnection(): Promise<boolean> {
    if (!this.client) return false;

    try {
      // Use getMe() as a lightweight ping - if this fails, connection is dead
      await this.client.getMe();
      return true;
    } catch (error) {
      logger.warn('Connection verification failed', {
        accountId: this.accountId,
        accountName: this.accountName,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  }

  /**
   * Reconnect the client
   */
  async reconnect(): Promise<boolean> {
    if (!this.config) {
      logger.error('Cannot reconnect: no config available');
      return false;
    }

    try {
      logger.info('Attempting to reconnect', {
        accountId: this.accountId,
        accountName: this.accountName
      });

      // Disconnect if connected
      if (this.client) {
        try {
          await this.client.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      }

      // Reinitialize
      await this.initialize(this.config);

      logger.info('Reconnection successful', {
        accountId: this.accountId,
        accountName: this.accountName
      });

      return true;
    } catch (error) {
      logger.error('Reconnection failed', {
        accountId: this.accountId,
        accountName: this.accountName,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      return false;
    }
  }

  /**
   * Disconnect client
   */
  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.disconnect();
      this.connectionStatus.connected = false;
      logger.info('MTProto client disconnected');
    }
  }

  /**
   * Get client instance (for advanced operations)
   */
  getClient(): TelegramClient | null {
    return this.client;
  }

  /**
   * Get datacenter ID
   */
  getDcId(): number | null {
    return this.client?.session?.dcId ?? null;
  }
}

// Export class for multi-account support
export { MTProtoClient };

// Export singleton instance for backwards compatibility
export const mtprotoClient = new MTProtoClient();