/**
 * MTProto Client
 * Simplified Telegram client for message listening
 */

import { TelegramClient, Api } from 'teleproto';
import { NewMessage, NewMessageEvent } from 'teleproto/events';
import { createStringSession, saveSession } from './sessionManager';
import { ts } from '../utils/timestamp';
import type { MTProtoConfig, ConnectionStatus } from './types';

export class MTProtoClient {
  private client: TelegramClient | null = null;
  private config: MTProtoConfig | null = null;
  private connectionStatus: ConnectionStatus = {
    connected: false,
    reconnecting: false,
    connectionAttempts: 0
  };
  private accountId?: string;
  private accountName?: string;
  private messageCallback?: (message: Api.Message) => void;

  /**
   * Set account identifiers (for multi-account support)
   */
  setAccountInfo(accountId: string, accountName: string): void {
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
   * Initialize the client
   */
  async initialize(config: MTProtoConfig): Promise<void> {
    try {
      this.config = config;

      // Create client with session
      const session = createStringSession(config.session);
      this.client = new TelegramClient(
        session,
        config.apiId,
        config.apiHash,
        {
          connectionRetries: 5,
          autoReconnect: true,
          useWSS: false
        }
      );

      // Suppress harmless timeout errors from Telegram's update loop
      const originalConsoleError = console.error;
      console.error = (...args: any[]) => {
        const errorStr = args.join(' ');
        if (errorStr.includes('TIMEOUT') && errorStr.includes('updates.js')) {
          return; // Silently ignore normal long-polling timeouts
        }
        originalConsoleError.apply(console, args);
      };

      // Connect to Telegram
      await this.client.connect();

      // Trigger update mechanism by making an API call
      const me = await this.client.getMe();

      // Get connection info
      const dcId = this.client.session.dcId;
      const serverAddr = (this.client.session as any).serverAddress || 'unknown';

      const accountDisplay = this.accountName || this.accountId || 'default';
      console.log(
        `[${ts()}] [OK] ${accountDisplay} = ${me?.firstName || 'User'} ` +
        `(ID: ${me?.id?.toString()}) on DC${dcId} (${serverAddr})`
      );

      // Save session if new
      if (!config.session && this.accountId) {
        const sessionString = this.client.session.save() as unknown as string;
        await saveSession(this.accountId, sessionString);
      }

      this.connectionStatus.connected = true;
      this.connectionStatus.lastConnected = new Date();

      // Set up message handler
      this.setupMessageHandler();
    } catch (error) {
      console.error(`[${ts()}] Failed to initialize MTProto client:`, error);
      throw error;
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
          if (this.messageCallback) {
            this.messageCallback(event.message);
          }
        } catch (error) {
          console.error(`[${ts()}] Error in message handler:`, error);
        }
      },
      new NewMessage({})
    );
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
   * Verify connection by making a lightweight API call
   */
  async verifyConnection(): Promise<boolean> {
    if (!this.client) return false;

    try {
      await this.client.getMe();
      return true;
    } catch (error) {
      console.error(
        `[${ts()}] Connection verification failed for ${this.accountName}:`,
        error instanceof Error ? error.message : 'Unknown error'
      );
      return false;
    }
  }

  /**
   * Reconnect the client
   */
  async reconnect(): Promise<boolean> {
    if (!this.config) {
      console.error(`[${ts()}] Cannot reconnect: no config available`);
      return false;
    }

    try {
      const accountDisplay = this.accountName || this.accountId || 'default';
      console.log(`[${ts()}] Attempting to reconnect ${accountDisplay}...`);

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

      console.log(`[${ts()}] Reconnection successful for ${accountDisplay}`);
      return true;
    } catch (error) {
      console.error(
        `[${ts()}] Reconnection failed for ${this.accountName}:`,
        error instanceof Error ? error.message : 'Unknown error'
      );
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

      const accountDisplay = this.accountName || this.accountId || 'client';
      console.log(`[${ts()}] ${accountDisplay} disconnected`);
    }
  }

  /**
   * Get datacenter ID
   */
  getDcId(): number | null {
    return this.client?.session?.dcId ?? null;
  }

  /**
   * Get server address
   */
  getServerAddress(): string {
    return (this.client?.session as any)?.serverAddress || 'unknown';
  }
}

// Export singleton instance for backwards compatibility
export const mtprotoClient = new MTProtoClient();
