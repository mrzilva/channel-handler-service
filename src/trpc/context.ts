/**
 * tRPC context
 * Creates context for each request with authentication
 */

import { inferAsyncReturnType } from '@trpc/server';
import { CreateExpressContextOptions } from '@trpc/server/adapters/express';
import { config } from '../config/env';
import logger from '../utils/logger';

/**
 * Create tRPC context
 * Validates service secret from headers
 */
export const createContext = async ({ req, res }: CreateExpressContextOptions) => {
  // Get service secret from headers
  const serviceSecret = req.headers['x-service-secret'] as string;

  // Validate service secret
  const isAuthenticated = serviceSecret === config.serviceSecret;

  // Get user ID from headers (passed by the calling service)
  const userId = req.headers['x-user-id'] as string;

  // Check if user is admin
  const isAdmin = userId && config.adminUserIds ?
    config.adminUserIds.includes(userId) : false;

  // Log authentication attempt
  if (!isAuthenticated) {
    logger.warn('Unauthorized request attempt', {
      ip: req.ip,
      path: req.path
    });
  }

  return {
    req,
    res,
    isAuthenticated,
    userId,
    isAdmin
  };
};

// Export context type
export type Context = inferAsyncReturnType<typeof createContext>;