/**
 * Channel Router
 * tRPC procedures for browsing available channels
 */

import { z } from 'zod';
import { router, protectedProcedure } from '../trpc';
import { TRPCError } from '@trpc/server';
import logger from '../../utils/logger';
import { channelRepo } from '../../database/repositories/channelRepo';

export const channelRouter = router({
  /**
   * List available channels with pagination
   */
  listAvailable: protectedProcedure
    .input(z.object({
      page: z.number().min(1).default(1),
      limit: z.number().min(1).max(100).default(10)
    }).optional())
    .query(async ({ input }) => {
      try {
        const page = input?.page || 1;
        const limit = input?.limit || 10;

        const result = await channelRepo.getChannelsPaginated(page, limit, false);

        return {
          success: true,
          data: {
            channels: result.channels,
            pagination: {
              page: result.page,
              limit,
              totalCount: result.total,
              totalPages: result.totalPages
            }
          }
        };
      } catch (error) {
        logger.error('Failed to list available channels', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to list available channels'
        });
      }
    }),

  /**
   * Get channel details
   */
  getChannel: protectedProcedure
    .input(z.object({
      channelId: z.string()
    }))
    .query(async ({ input }) => {
      try {
        const channel = await channelRepo.getChannel(input.channelId);

        if (!channel) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Channel not found'
          });
        }

        // Get stats
        const stats = await channelRepo.getChannelStats(input.channelId);

        return {
          success: true,
          data: {
            ...channel,
            stats
          }
        };
      } catch (error) {
        if (error instanceof TRPCError && error.code === 'NOT_FOUND') {
          throw error;
        }
        logger.error('Failed to get channel details', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to get channel details'
        });
      }
    }),

  /**
   * Search channels
   */
  search: protectedProcedure
    .input(z.object({
      query: z.string().min(1),
      page: z.number().min(1).default(1),
      limit: z.number().min(1).max(100).default(10)
    }))
    .query(async ({ input }) => {
      try {
        // Get all channels and filter by search query
        const allChannels = await channelRepo.getAllChannels(false);

        const filtered = allChannels.filter(channel =>
          channel.displayName.toLowerCase().includes(input.query.toLowerCase()) ||
          (channel.description && channel.description.toLowerCase().includes(input.query.toLowerCase()))
        );

        // Paginate results
        const startIndex = (input.page - 1) * input.limit;
        const endIndex = startIndex + input.limit;
        const paginatedChannels = filtered.slice(startIndex, endIndex);

        return {
          success: true,
          data: {
            channels: paginatedChannels,
            pagination: {
              page: input.page,
              limit: input.limit,
              totalCount: filtered.length,
              totalPages: Math.ceil(filtered.length / input.limit)
            }
          }
        };
      } catch (error) {
        logger.error('Failed to search channels', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to search channels'
        });
      }
    })
});