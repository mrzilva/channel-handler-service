/**
 * Session Authentication Service
 * Manages two-step Telegram authentication flow for account creation
 */

import { TelegramClient } from 'teleproto';
import { StringSession } from 'teleproto/sessions';
import logger from '../utils/logger';

// Store pending authentication sessions in memory
type PendingAuth = {
  client: TelegramClient;
  phoneNumber: string;
  accountName: string;
  apiId: number;
  apiHash: string;
  phoneCodeHash: string;
  createdAt: number;
  addedBy?: string;
};

class SessionAuthService {
  private pendingAuths: Map<string, PendingAuth> = new Map();
  private readonly SESSION_TIMEOUT = 5 * 60 * 1000; // 5 minutes

  constructor() {
    // Cleanup expired sessions every minute
    setInterval(() => this.cleanupExpired(), 60000);
  }

  /**
   * Step 1: Request verification code from Telegram
   * Returns requestId to be used in step 2
   */
  async requestCode(
    accountName: string,
    phoneNumber: string,
    apiId: number,
    apiHash: string,
    addedBy?: string
  ): Promise<{ success: boolean; requestId: string; phoneCodeHash: string; error?: string }> {
    const requestId = this.generateRequestId();

    try {
      logger.info('Starting Telegram authentication', { accountName, phoneNumber });

      // Create new client with empty session
      const session = new StringSession('');
      const client = new TelegramClient(session, apiId, apiHash, {
        connectionRetries: 3,
      });

      // Connect and send code
      await client.connect();

      const result = await client.sendCode(
        {
          apiId,
          apiHash,
        },
        phoneNumber
      );

      const phoneCodeHash = result.phoneCodeHash;

      // Store pending authentication
      this.pendingAuths.set(requestId, {
        client,
        phoneNumber,
        accountName,
        apiId,
        apiHash,
        phoneCodeHash,
        createdAt: Date.now(),
        addedBy
      });

      logger.info('Verification code sent successfully', {
        requestId,
        accountName,
        phoneNumber
      });

      return {
        success: true,
        requestId,
        phoneCodeHash
      };
    } catch (error) {
      logger.error('Failed to send verification code', {
        error,
        accountName,
        phoneNumber
      });

      return {
        success: false,
        requestId,
        phoneCodeHash: '',
        error: error instanceof Error ? error.message : 'Failed to send code'
      };
    }
  }

  /**
   * Step 2: Complete authentication with verification code
   * Returns session string on success
   */
  async completeAuth(
    requestId: string,
    code: string,
    password?: string
  ): Promise<{
    success: boolean;
    sessionString?: string;
    telegramUserId?: string;
    accountName?: string;
    phoneNumber?: string;
    apiId?: number;
    apiHash?: string;
    addedBy?: string;
    error?: string;
  }> {
    const pending = this.pendingAuths.get(requestId);

    if (!pending) {
      return {
        success: false,
        error: 'Invalid or expired request ID'
      };
    }

    try {
      logger.info('Completing Telegram authentication', {
        requestId,
        accountName: pending.accountName
      });

      // Sign in with code
      try {
        await pending.client.invoke(
          new (await import('teleproto/tl')).Api.auth.SignIn({
            phoneNumber: pending.phoneNumber,
            phoneCodeHash: pending.phoneCodeHash,
            phoneCode: code,
          })
        );
      } catch (error: any) {
        // Check if 2FA is required
        if (error.errorMessage === 'SESSION_PASSWORD_NEEDED') {
          if (!password) {
            throw new Error('2FA password required but not provided');
          }

          // Get password SRP params
          const passwordSrpResult = await pending.client.invoke(
            new (await import('teleproto/tl')).Api.account.GetPassword()
          );

          // Check password with SRP
          const { computeCheck } = await import('teleproto/Password');
          const passwordCheck = await computeCheck(passwordSrpResult, password);

          await pending.client.invoke(
            new (await import('teleproto/tl')).Api.auth.CheckPassword({
              password: passwordCheck
            })
          );
        } else {
          throw error;
        }
      }

      // Get session string
      const sessionString = pending.client.session.save() as unknown as string;

      // Get user info for verification
      const me = await pending.client.getMe();
      logger.info('Authentication successful', {
        requestId,
        accountName: pending.accountName,
        telegramUser: me.username,
        userId: me.id
      });

      // Disconnect temporary client
      await pending.client.disconnect();

      // Remove from pending
      this.pendingAuths.delete(requestId);

      return {
        success: true,
        sessionString,
        telegramUserId: me.id.toString(),
        accountName: pending.accountName,
        phoneNumber: pending.phoneNumber,
        apiId: pending.apiId,
        apiHash: pending.apiHash,
        addedBy: pending.addedBy
      };
    } catch (error) {
      logger.error('Failed to complete authentication', {
        error,
        requestId,
        accountName: pending.accountName
      });

      // Don't remove from pending - allow retry
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Authentication failed'
      };
    }
  }

  /**
   * Cancel pending authentication
   */
  async cancelAuth(requestId: string): Promise<boolean> {
    const pending = this.pendingAuths.get(requestId);

    if (!pending) {
      return false;
    }

    try {
      await pending.client.disconnect();
    } catch (error) {
      logger.warn('Error disconnecting client during cancel', { error, requestId });
    }

    this.pendingAuths.delete(requestId);
    logger.info('Authentication cancelled', { requestId, accountName: pending.accountName });

    return true;
  }

  /**
   * Cleanup expired pending authentications
   */
  private cleanupExpired(): void {
    const now = Date.now();
    let cleaned = 0;

    for (const [requestId, pending] of this.pendingAuths.entries()) {
      if (now - pending.createdAt > this.SESSION_TIMEOUT) {
        try {
          pending.client.disconnect();
        } catch (error) {
          // Ignore disconnect errors during cleanup
        }

        this.pendingAuths.delete(requestId);
        cleaned++;

        logger.info('Cleaned up expired auth session', {
          requestId,
          accountName: pending.accountName
        });
      }
    }

    if (cleaned > 0) {
      logger.info(`Cleaned up ${cleaned} expired auth sessions`);
    }
  }

  /**
   * Generate unique request ID
   */
  private generateRequestId(): string {
    return `auth_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  /**
   * Get pending authentication count (for monitoring)
   */
  getPendingCount(): number {
    return this.pendingAuths.size;
  }
}

// Singleton instance
export const sessionAuthService = new SessionAuthService();
