/**
 * Account Router
 * tRPC endpoints for managing Telegram accounts (multi-account system)
 */

import { z } from 'zod';
import { router, protectedProcedure } from '../trpc';
import { TRPCError } from '@trpc/server';
import * as accountRepo from '../../database/repositories/accountRepo';
import { accountManager } from '../../mtproto/accountManager';
import { sessionAuthService } from '../../services/sessionAuthService';
import { config } from '../../config/env';
import logger from '../../utils/logger';

function isAdmin(userId: string): boolean {
  return config.adminUserIds ? config.adminUserIds.includes(userId) : false;
}

export const accountRouter = router({
  /**
   * List all accounts
   */
  list: protectedProcedure
    .input(z.object({
      userId: z.string().min(1)
    }))
    .query(async ({ input }) => {
      // Verify admin permission
      if (!isAdmin(input.userId)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Admin permission required. User is not in admin list.'
        });
      }

      try {
      const accounts = await accountRepo.getAllActiveAccounts();

      // Get live status from account manager
      const accountStatuses = await accountManager.getAccountsStatus();
      const statusMap = new Map(accountStatuses.map(s => [s.accountId, s]));

      return {
        success: true,
        accounts: accounts.map(account => {
          const liveStatus = statusMap.get(account.id);
          return {
            id: account.id,
            uuid: account.uuid,
            accountName: account.accountName,
            phoneNumber: account.phoneNumber,
            isActive: account.isActive,
            isConnected: liveStatus?.isConnected ?? account.isConnected,
            reconnecting: liveStatus?.reconnecting ?? false,
            reconnectAttempts: liveStatus?.reconnectAttempts ?? 0,
            lastConnectedAt: account.lastConnectedAt?.toISOString(),
            lastDisconnectReason: account.lastDisconnectReason,
            messagesProcessed: account.messagesProcessed,
            addedAt: account.addedAt.toISOString(),
            addedBy: account.addedBy
          };
        })
      };
      } catch (error) {
        logger.error('Failed to list accounts', { error });
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to list accounts'
        });
      }
    }),

  /**
   * Get account by UUID
   */
  getByUuid: protectedProcedure
    .input(z.object({
      userId: z.string().min(1),
      uuid: z.string().uuid()
    }))
    .query(async ({ input }) => {
      // Verify admin permission
      if (!isAdmin(input.userId)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Admin permission required. User is not in admin list.'
        });
      }

      try {
        const account = await accountRepo.getAccountByUuid(input.uuid);

        if (!account) {
          return { success: false, error: 'Account not found' };
        }

        // Get live status
        const liveStatus = accountManager.getAccountStatus(account.id);

        return {
          success: true,
          account: {
            id: account.id,
            uuid: account.uuid,
            accountName: account.accountName,
            phoneNumber: account.phoneNumber,
            isActive: account.isActive,
            isConnected: liveStatus?.isConnected ?? account.isConnected,
            reconnecting: liveStatus?.reconnecting ?? false,
            reconnectAttempts: liveStatus?.reconnectAttempts ?? 0,
            lastConnectedAt: account.lastConnectedAt?.toISOString(),
            lastDisconnectReason: account.lastDisconnectReason,
            messagesProcessed: account.messagesProcessed,
            addedAt: account.addedAt.toISOString(),
            addedBy: account.addedBy
          }
        };
      } catch (error) {
        logger.error('Failed to get account', { error, uuid: input.uuid });
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get account'
        });
      }
    }),

  /**
   * Step 1: Request verification code from Telegram
   * Initiates authentication flow and sends SMS code to phone
   */
  requestCode: protectedProcedure
    .input(z.object({
      userId: z.string().min(1),
      accountName: z.string().min(1).max(50),
      phoneNumber: z.string().regex(/^\+?[1-9]\d{1,14}$/),
      apiId: z.number().int().positive(),
      apiHash: z.string().min(1),
      addedBy: z.string().optional()
    }))
    .mutation(async ({ input }) => {
      // Verify admin permission
      if (!isAdmin(input.userId)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Admin permission required. User is not in admin list.'
        });
      }

      try {
        const result = await sessionAuthService.requestCode(
          input.accountName,
          input.phoneNumber,
          input.apiId,
          input.apiHash,
          input.addedBy
        );

        if (!result.success) {
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: result.error || 'Failed to send verification code'
          });
        }

        return {
          success: true,
          requestId: result.requestId,
          phoneCodeHash: result.phoneCodeHash,
          message: `Verification code sent to ${input.phoneNumber}`
        };
      } catch (error) {
        logger.error('Failed to request verification code', { error, accountName: input.accountName });
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error instanceof Error ? error.message : 'Failed to send verification code'
        });
      }
    }),

  /**
   * Step 2: Complete authentication with verification code
   * Generates session and adds account to database
   */
  completeAuth: protectedProcedure
    .input(z.object({
      userId: z.string().min(1),
      requestId: z.string().min(1),
      code: z.string().min(5).max(6),
      password: z.string().optional()
    }))
    .mutation(async ({ input }) => {
      // Verify admin permission
      if (!isAdmin(input.userId)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Admin permission required. User is not in admin list.'
        });
      }

      try {
        // Complete authentication and get session
        const authResult = await sessionAuthService.completeAuth(
          input.requestId,
          input.code,
          input.password
        );

        if (!authResult.success || !authResult.sessionString) {
          throw new TRPCError({
            code: 'UNAUTHORIZED',
            message: authResult.error || 'Authentication failed'
          });
        }

        // Add account to database
        let accountId: number;
        try {
          accountId = await accountRepo.addAccount({
            accountName: authResult.accountName!,
            phoneNumber: authResult.phoneNumber!,
            telegramUserId: authResult.telegramUserId,
            sessionString: authResult.sessionString,
            apiId: authResult.apiId!,
            apiHash: authResult.apiHash!,
            addedBy: authResult.addedBy
          });
        } catch (dbError: any) {
          // Handle database constraint errors
          if (dbError.message && dbError.message.includes('UNIQUE constraint failed')) {
            if (dbError.message.includes('account_name')) {
              throw new TRPCError({
                code: 'BAD_REQUEST',
                message: `Account name "${authResult.accountName}" is already in use. Please choose a different name.`
              });
            }
          }
          throw dbError;
        }

        // Get the newly created account
        const account = await accountRepo.getAccountById(accountId);
        if (!account) {
          throw new Error('Failed to retrieve newly created account');
        }

        // Add to account manager (this will connect it)
        try {
          await accountManager.addAccount(account);

          logger.info('Account authenticated and connected successfully', {
            accountId,
            accountName: account.accountName
          });

          return {
            success: true,
            accountId,
            uuid: account.uuid,
            accountName: account.accountName,
            message: 'Account authenticated and connected successfully'
          };
        } catch (connectionError) {
          // Account was added to DB but failed to connect
          logger.error('Account authenticated but failed to connect', {
            accountId,
            error: connectionError
          });

          return {
            success: true,
            accountId,
            uuid: account.uuid,
            accountName: account.accountName,
            message: 'Account authenticated but failed to connect. Will retry automatically.',
            warning: connectionError instanceof Error ? connectionError.message : 'Connection failed'
          };
        }
      } catch (error) {
        logger.error('Failed to complete authentication', { error, requestId: input.requestId });
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error instanceof Error ? error.message : 'Failed to complete authentication'
        });
      }
    }),

  /**
   * Cancel pending authentication
   */
  cancelAuth: protectedProcedure
    .input(z.object({
      userId: z.string().min(1),
      requestId: z.string().min(1)
    }))
    .mutation(async ({ input }) => {
      // Verify admin permission
      if (!isAdmin(input.userId)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Admin permission required. User is not in admin list.'
        });
      }

      try {
        const cancelled = await sessionAuthService.cancelAuth(input.requestId);

        if (!cancelled) {
          return {
            success: false,
            error: 'Invalid or expired request ID'
          };
        }

        return {
          success: true,
          message: 'Authentication cancelled'
        };
      } catch (error) {
        logger.error('Failed to cancel authentication', { error, requestId: input.requestId });
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to cancel authentication'
        });
      }
    }),

  /**
   * Delete account
   */
  delete: protectedProcedure
    .input(z.object({
      userId: z.string().min(1),
      uuid: z.string().uuid()
    }))
    .mutation(async ({ input }) => {
      // Verify admin permission
      if (!isAdmin(input.userId)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Admin permission required. User is not in admin list.'
        });
      }

      try {
        // Get account first
        const account = await accountRepo.getAccountByUuid(input.uuid);
        if (!account) {
          return { success: false, error: 'Account not found' };
        }

        // Remove from account manager first
        await accountManager.removeAccount(account.id);

        // Delete from database
        await accountRepo.deleteAccount(account.id);

        logger.info('Account deleted successfully', {
          accountId: account.id,
          accountName: account.accountName
        });

        return {
          success: true,
          message: 'Account deleted successfully'
        };
      } catch (error) {
        logger.error('Failed to delete account', { error, uuid: input.uuid });
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to delete account'
        });
      }
    }),

  /**
   * Get account channels
   */
  getChannels: protectedProcedure
    .input(z.object({
      userId: z.string().min(1),
      uuid: z.string().uuid()
    }))
    .query(async ({ input }) => {
      // Verify admin permission
      if (!isAdmin(input.userId)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Admin permission required. User is not in admin list.'
        });
      }

      try {
        const account = await accountRepo.getAccountByUuid(input.uuid);
        if (!account) {
          return { success: false, error: 'Account not found' };
        }

        const channels = await accountRepo.getAccountChannels(account.id);

        return {
          success: true,
          channels: channels.map(ch => ({
            id: ch.id,
            channelId: ch.channelId,
            joinStatus: ch.joinStatus,
            joinedAt: ch.joinedAt?.toISOString(),
            joinAttempts: ch.joinAttempts,
            lastJoinAttempt: ch.lastJoinAttempt?.toISOString(),
            lastError: ch.lastError
          }))
        };
      } catch (error) {
        logger.error('Failed to get account channels', { error, uuid: input.uuid });
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get account channels'
        });
      }
    }),

  /**
   * Sync channels for an account
   */
  syncChannels: protectedProcedure
    .input(z.object({
      userId: z.string().min(1),
      uuid: z.string().uuid()
    }))
    .mutation(async ({ input }) => {
      // Verify admin permission
      if (!isAdmin(input.userId)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Admin permission required. User is not in admin list.'
        });
      }

      try {
        const account = await accountRepo.getAccountByUuid(input.uuid);
        if (!account) {
          return { success: false, error: 'Account not found' };
        }

        // Trigger channel sync
        await accountManager.syncChannelsForAccount(account.id);

        logger.info('Channel sync triggered for account', {
          accountId: account.id,
          accountName: account.accountName
        });

        return {
          success: true,
          message: 'Channel sync completed'
        };
      } catch (error) {
        logger.error('Failed to sync channels for account', { error, uuid: input.uuid });
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to sync channels'
        });
      }
    }),

  /**
   * Get deduplication statistics
   */
  getDeduplicationStats: protectedProcedure
    .input(z.object({
      userId: z.string().min(1)
    }))
    .query(async ({ input }) => {
      // Verify admin permission
      if (!isAdmin(input.userId)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Admin permission required. User is not in admin list.'
        });
      }

      try {
        const stats = accountManager.getDeduplicationStats();
        return {
          success: true,
          stats
        };
      } catch (error) {
        logger.error('Failed to get deduplication stats', { error });
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get deduplication stats'
        });
      }
    }),

  /**
   * Get all account statuses (live connection info)
   */
  getStatuses: protectedProcedure
    .input(z.object({
      userId: z.string().min(1)
    }))
    .query(async ({ input }) => {
      // Verify admin permission
      if (!isAdmin(input.userId)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Admin permission required. User is not in admin list.'
        });
      }

      try {
        const statuses = await accountManager.getAccountsStatus();
        return {
          success: true,
          statuses
        };
      } catch (error) {
        logger.error('Failed to get account statuses', { error });
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get account statuses'
        });
      }
    }),

  /**
   * Verify if account connection is actually alive (makes API call)
   */
  verifyConnection: protectedProcedure
    .input(z.object({
      userId: z.string().min(1),
      accountId: z.number()
    }))
    .query(async ({ input }) => {
      // Admin check
      if (!isAdmin(input.userId)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Admin permission required'
        });
      }

      try {
        const isAlive = await accountManager.verifyAccountConnection(input.accountId);
        return {
          success: true,
          accountId: input.accountId,
          isAlive
        };
      } catch (error) {
        logger.error('Failed to verify account connection', { error, accountId: input.accountId });
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to verify account connection'
        });
      }
    }),

  /**
   * Reconnect a specific account
   */
  reconnect: protectedProcedure
    .input(z.object({
      userId: z.string().min(1),
      accountId: z.number()
    }))
    .mutation(async ({ input }) => {
      // Admin check
      if (!isAdmin(input.userId)) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Admin permission required'
        });
      }

      try {
        const success = await accountManager.reconnectAccount(input.accountId);
        return {
          success,
          accountId: input.accountId,
          message: success ? 'Account reconnected successfully' : 'Failed to reconnect account'
        };
      } catch (error) {
        logger.error('Failed to reconnect account', { error, accountId: input.accountId });
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to reconnect account'
        });
      }
    })
});
