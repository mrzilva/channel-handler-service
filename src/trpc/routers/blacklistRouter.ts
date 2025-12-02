/**
 * Blacklist Router
 * tRPC procedures for managing task-level token blacklists
 */

import { z } from 'zod';
import { router, protectedProcedure } from '../trpc';
import { TRPCError } from '@trpc/server';
import * as blacklistRepo from '../../database/repositories/blacklistRepo';
import * as taskRepo from '../../database/repositories/taskRepo';
import logger from '../../utils/logger';

// Solana address validation regex (base58, 32-44 chars)
const solanaAddressSchema = z.string().regex(
  /^[1-9A-HJ-NP-Za-km-z]{32,44}$/,
  'Invalid Solana token address'
);

export const blacklistRouter = router({
  /**
   * Add token(s) to blacklist
   * Supports single token or multiple tokens (bulk)
   */
  add: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskUuid: z.string().uuid(),
        tokenAddresses: z.array(solanaAddressSchema).min(1).max(1000),
        reason: z.string().max(500).optional()
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Verify task ownership
        const task = await taskRepo.getTaskByUuid(input.taskUuid);
        if (!task || task.userId !== input.userId) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Task not found or access denied'
          });
        }

        // Use bulk add if multiple tokens, single add if one
        if (input.tokenAddresses.length === 1) {
          await blacklistRepo.addTokenToBlacklist(
            task.id,
            input.userId,
            input.tokenAddresses[0],
            input.reason
          );
          return {
            success: true,
            added: 1,
            skipped: 0,
            message: 'Token added to blacklist'
          };
        } else {
          const result = await blacklistRepo.bulkAddTokens(
            task.id,
            input.userId,
            input.tokenAddresses,
            input.reason
          );
          return {
            success: true,
            ...result,
            message: `${result.added} tokens added, ${result.skipped} already blacklisted`
          };
        }
      } catch (error) {
        logger.error('Failed to add tokens to blacklist', { error, input });
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to add tokens to blacklist'
        });
      }
    }),

  /**
   * Remove token from blacklist by UUID
   * Uses UUID instead of token address for Telegram button compatibility
   * Returns taskUuid so caller knows which task was modified
   * Works for both regular tasks and templates
   */
  remove: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        blacklistUuid: z.string().uuid()
      })
    )
    .mutation(async ({ input }) => {
      try {
        const result = await blacklistRepo.removeTokenFromBlacklistByUuid(
          input.blacklistUuid
        );

        if (!result.removed || !result.taskId) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Token not found in blacklist'
          });
        }

        // Get the task to verify ownership and return its UUID
        const task = await taskRepo.getTask(result.taskId);

        if (!task) {
          throw new TRPCError({
            code: 'NOT_FOUND',
            message: 'Task not found'
          });
        }

        // Verify ownership (works for both regular tasks and templates)
        if (task.userId !== input.userId) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Access denied'
          });
        }

        return {
          success: true,
          message: 'Token removed from blacklist',
          taskUuid: task.uuid
        };
      } catch (error) {
        logger.error('Failed to remove token from blacklist', { error, input });
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to remove token from blacklist'
        });
      }
    }),

  /**
   * List all blacklisted tokens for a task
   */
  list: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskUuid: z.string().uuid(),
        page: z.number().min(1).default(1),
        limit: z.number().min(1).max(100).default(50)
      })
    )
    .query(async ({ input }) => {
      try {
        // Verify task ownership
        const task = await taskRepo.getTaskByUuid(input.taskUuid);
        if (!task || task.userId !== input.userId) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Task not found or access denied'
          });
        }

        const offset = (input.page - 1) * input.limit;
        const [entries, totalCount] = await Promise.all([
          blacklistRepo.getTaskBlacklist(task.id, {
            limit: input.limit,
            offset
          }),
          blacklistRepo.countTaskBlacklist(task.id)
        ]);

        return {
          success: true,
          data: entries,
          pagination: {
            page: input.page,
            limit: input.limit,
            totalCount,
            totalPages: Math.ceil(totalCount / input.limit)
          }
        };
      } catch (error) {
        logger.error('Failed to list blacklisted tokens', { error, input });
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to list blacklisted tokens'
        });
      }
    }),

  /**
   * Check if a specific token is blacklisted
   */
  check: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskUuid: z.string().uuid(),
        tokenAddress: solanaAddressSchema
      })
    )
    .query(async ({ input }) => {
      try {
        // Verify task ownership
        const task = await taskRepo.getTaskByUuid(input.taskUuid);
        if (!task || task.userId !== input.userId) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Task not found or access denied'
          });
        }

        const isBlacklisted = await blacklistRepo.isTokenBlacklisted(
          task.id,
          input.tokenAddress
        );

        return {
          success: true,
          isBlacklisted,
          tokenAddress: input.tokenAddress
        };
      } catch (error) {
        logger.error('Failed to check token blacklist status', { error, input });
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to check token blacklist status'
        });
      }
    }),

  /**
   * Clear all blacklisted tokens for a task
   */
  clear: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskUuid: z.string().uuid(),
        confirm: z.literal(true) // Safety check - must explicitly confirm
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Verify task ownership
        const task = await taskRepo.getTaskByUuid(input.taskUuid);
        if (!task || task.userId !== input.userId) {
          throw new TRPCError({
            code: 'FORBIDDEN',
            message: 'Task not found or access denied'
          });
        }

        const count = await blacklistRepo.clearTaskBlacklist(task.id);

        return {
          success: true,
          count,
          message: `Cleared ${count} token(s) from blacklist`
        };
      } catch (error) {
        logger.error('Failed to clear task blacklist', { error, input });
        if (error instanceof TRPCError) throw error;
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to clear task blacklist'
        });
      }
    })
});
