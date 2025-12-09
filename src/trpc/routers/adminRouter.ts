/**
 * Admin Router
 * Procedures for managing the public channel list
 */

import { z } from 'zod';
import { router, protectedProcedure } from '../trpc';
import { TRPCError } from '@trpc/server';
import { dbGet, dbAll } from '../../database/init';
import { channelStore } from '../../services/channelStore';
import { mtprotoClient } from '../../mtproto/client';
import { accountManager } from '../../mtproto/accountManager';
import logger from '../../utils/logger';
import { channelRepo } from '../../database/repositories/channelRepo';
import { config } from '../../config/env';

function isAdmin(userId: string): boolean {
  return config.adminUserIds ? config.adminUserIds.includes(userId) : false;
}

export const adminRouter = router({
  /**
   * Add a new channel to public list
   */
  addChannel: protectedProcedure
    .input(z.object({
      userId: z.string().min(1),
      inviteLink: z.string(),
      displayName: z.string(),
      description: z.string().optional(),
      promoted: z.boolean().optional()
    }))
    .mutation(async ({ input }) => {
      try {
        // Verify admin permission
        if (!isAdmin(input.userId)) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Admin permission required. User is not in admin list.'
          });
        }

        // Try AccountManager first (multi-account mode), then fall back to legacy client
        let joinResult: {
          success: boolean;
          channelId: string;
          channelInfo?: { id: string; title: string; username?: string; participantCount?: number };
          error?: string;
          accountUsed?: string;
        };

        // Check for connected accounts in AccountManager
        const accountStatuses = await accountManager.getAccountsStatus();
        const connectedAccounts = accountStatuses.filter(a => a.isConnected);

        if (connectedAccounts.length > 0) {
          // Use AccountManager (multi-account mode)
          logger.info('Joining channel via AccountManager', { inviteLink: input.inviteLink });
          joinResult = await accountManager.joinChannelWithAnyAccount(input.inviteLink);
        } else if (mtprotoClient.isConnected()) {
          // Fall back to legacy single client
          logger.info('Joining channel via legacy MTProto client', { inviteLink: input.inviteLink });
          const legacyResult = await mtprotoClient.joinChannel(input.inviteLink);
          joinResult = {
            success: legacyResult.success,
            channelId: legacyResult.channelId,
            channelInfo: legacyResult.channelInfo,
            error: legacyResult.error
          };
        } else {
          throw new TRPCError({
            code: 'PRECONDITION_FAILED',
            message: 'No Telegram client connected. Please add an account or initialize a session first.'
          });
        }

        if (!joinResult.success) {
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: `Failed to join channel: ${joinResult.error}`
          });
        }

        const channelId = joinResult.channelId;
        const channelInfo = joinResult.channelInfo;

        // Validate channelId is not empty
        if (!channelId || channelId.trim() === '') {
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Failed to get channel ID. The channel might be private or inaccessible.'
          });
        }

        // Save to database using repository pattern
        await channelRepo.addChannel(
          channelId,
          input.inviteLink,
          input.displayName || channelInfo?.title || 'Unknown Channel',
          input.promoted || false,
          input.description,
          input.userId || 'admin'
        );

        // Get the newly added channel and update memory store efficiently
        const newChannel = await channelRepo.getChannel(channelId);
        if (newChannel) {
          await channelStore.addChannel({
            id: 0, // Will be set by the store if needed
            channelId: newChannel.channelId,
            inviteLink: newChannel.inviteLink,
            displayName: newChannel.displayName,
            description: newChannel.description || null,
            isActive: newChannel.isActive,
            addedAt: newChannel.addedAt ? newChannel.addedAt.getTime() : Date.now(),
            addedBy: input.userId || 'admin',
            promoted: newChannel.promoted
          });
        }

        logger.info(`Admin added and joined channel: ${input.displayName}`, {
          channelId,
          telegramTitle: channelInfo?.title
        });

        return {
          success: true,
          channelId,
          message: `Channel "${input.displayName}" added and joined successfully`,
          channelInfo: channelInfo ? {
            id: channelInfo.id,
            title: channelInfo.title,
            username: channelInfo.username,
            participantCount: channelInfo.participantCount
          } : undefined
        };
      } catch (error) {
        logger.error('Failed to add channel', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to add channel'
        });
      }
    }),

  /**
   * Remove channel from public list
   */
  removeChannel: protectedProcedure
    .input(z.object({
      userId: z.string().min(1),
      channelId: z.string()
    }))
    .mutation(async ({ input }) => {
      try {
        // Verify admin permission
        if (!isAdmin(input.userId)) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Admin permission required. User is not in admin list.'
          });
        }

        // Leave the channel via MTProto if client is connected
        if (mtprotoClient.isConnected()) {
          try {
            await mtprotoClient.leaveChannel(input.channelId);
            logger.info(`Left Telegram channel: ${input.channelId}`);
          } catch (error) {
            // Log but don't fail - channel might already be left or invalid
            logger.warn(`Could not leave channel ${input.channelId}, continuing with removal`, error);
          }
        }

        // Use repository pattern for database operation
        const { channelRepo } = await import('../../database/repositories/channelRepo');
        await channelRepo.removeChannel(input.channelId);

        // Remove from memory store
        channelStore.removeChannel(input.channelId);

        logger.info(`Admin removed channel: ${input.channelId}`);

        return {
          success: true,
          message: 'Channel removed successfully'
        };
      } catch (error) {
        logger.error('Failed to remove channel', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to remove channel'
        });
      }
    }),

  /**
   * Toggle channel active status
   */
  toggleChannel: protectedProcedure
    .input(z.object({
      userId: z.string().min(1),
      channelId: z.string(),
      isActive: z.boolean()
    }))
    .mutation(async ({ input }) => {
      try {
        // Verify admin permission
        if (!isAdmin(input.userId)) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Admin permission required. User is not in admin list.'
          });
        }

        // Use repository pattern for database operation
        const { channelRepo } = await import('../../database/repositories/channelRepo');
        await channelRepo.toggleChannelStatus(input.channelId, input.isActive);

        // Update memory store efficiently
        if (input.isActive) {
          // If activating, fetch and add to memory
          const channel = await channelRepo.getChannel(input.channelId);
          if (channel) {
            await channelStore.addChannel({
              id: 0,
              channelId: channel.channelId,
              inviteLink: channel.inviteLink,
              displayName: channel.displayName,
              description: channel.description || null,
              isActive: channel.isActive,
              addedAt: channel.addedAt ? channel.addedAt.getTime() : Date.now(),
              addedBy: 'admin',
              promoted: channel.promoted
            });
          }
        } else {
          // If deactivating, remove from memory
          channelStore.removeChannel(input.channelId);
        }

        logger.info(`Admin toggled channel: ${input.channelId}`, { isActive: input.isActive });

        return {
          success: true,
          message: `Channel ${input.isActive ? 'enabled' : 'disabled'} successfully`
        };
      } catch (error) {
        logger.error('Failed to toggle channel', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to toggle channel'
        });
      }
    }),

  /**
   * List all channels with stats and pagination
   */
  listChannels: protectedProcedure
    .input(z.object({
      userId: z.string().min(1),
      page: z.number().min(1).default(1),
      limit: z.number().min(1).max(100).default(20)
    }))
    .query(async ({ input }) => {
      try {
        // Verify admin permission
        if (!isAdmin(input.userId)) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Admin permission required. User is not in admin list.'
          });
        }

        const page = input.page || 1;
        const limit = input.limit || 20;
        const offset = (page - 1) * limit;

        // Get total count
        const countResult = await dbGet(`
          SELECT COUNT(DISTINCT channel_id) as total
          FROM channels
        `) as unknown as { total: number } | undefined;
        const totalCount = countResult?.total || 0;
        const totalPages = Math.ceil(totalCount / limit);

        // Get paginated channels with stats
        const rows = await dbAll(`
          SELECT
            c.*,
            COUNT(DISTINCT tc.task_id) as task_count
          FROM channels c
          LEFT JOIN task_channels tc ON c.channel_id = tc.channel_id
          GROUP BY c.channel_id
          ORDER BY c.added_at DESC
          LIMIT ? OFFSET ?
        `, [limit, offset]) as Array<{
          channel_id: string;
          invite_link: string;
          display_name: string;
          description: string | null;
          is_active: number;
          added_at: string;
          promoted: number;
          task_count: number;
        }>;

        const channels = rows.map(row => ({
          channelId: row.channel_id,
          inviteLink: row.invite_link,
          displayName: row.display_name,
          description: row.description || undefined,
          isActive: row.is_active === 1,
          addedAt: row.added_at ? new Date(row.added_at) : undefined,
          promoted: row.promoted === 1,
          taskCount: row.task_count
        }));

        return {
          success: true,
          channels,
          pagination: {
            page,
            limit,
            totalCount,
            totalPages
          }
        };
      } catch (error) {
        logger.error('Failed to list channels', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to list channels'
        });
      }
    })
});