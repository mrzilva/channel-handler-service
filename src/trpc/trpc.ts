/**
 * tRPC initialization and middleware
 * Sets up tRPC with authentication middleware
 */

import { initTRPC, TRPCError } from '@trpc/server';
import { Context } from './context';
import logger from '../utils/logger';

// Initialize tRPC with context (no transformer needed for JSON-compatible data)
const t = initTRPC.context<Context>().create({
  errorFormatter: ({ shape, error }) => {
    // Log errors
    logger.error('tRPC Error', {
      code: error.code,
      message: error.message,
      path: shape.data.path
    });

    return {
      ...shape,
      data: {
        ...shape.data,
        zodError: error.cause instanceof Error ? error.cause.message : null
      }
    };
  }
});

// Export router and procedure helpers
export const router = t.router;
export const publicProcedure = t.procedure;

/**
 * Protected procedure middleware
 * Ensures request is authenticated with valid service secret
 */
export const protectedProcedure = t.procedure.use(
  t.middleware(({ ctx, next }) => {
    if (!ctx.isAuthenticated) {
      throw new TRPCError({
        code: 'UNAUTHORIZED',
        message: 'Invalid service secret'
      });
    }

    return next({
      ctx: {
        ...ctx,
        isAuthenticated: true
      }
    });
  })
) as typeof t.procedure;