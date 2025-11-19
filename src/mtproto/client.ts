/**
 * MTProto Client
 * Main Telegram client for channel monitoring
 */

import { TelegramClient, Api } from 'telegram';
import { StringSession } from 'telegram/sessions';
import { NewMessage, NewMessageEvent } from 'telegram/events';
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
          autoReconnect: true
        }
      );

      // Connect to Telegram
      await this.client.connect();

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
      logger.error('Failed to join channel', { inviteLink, error: error.message });
      return {
        success: false,
        channelId: '',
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
          // Process message through handler
          await messageHandler.processMessage(event.message);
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
   * Check if connected
   */
  isConnected(): boolean {
    return this.client?.connected || false;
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
}

// Export singleton instance
export const mtprotoClient = new MTProtoClient();