/**
 * tRPC context
 * Creates context for each request with authentication
 */

import { CreateExpressContextOptions } from '@trpc/server/adapters/express';
import { config } from '../config/env';
import logger from '../utils/logger';

// Define context type
export type Context = {
  req: CreateExpressContextOptions['req'];
  res: CreateExpressContextOptions['res'];
  isAuthenticated: boolean;
};

/**
 * Create tRPC context
 * Validates service secret from headers
 */
export const createContext = async ({ req, res }: CreateExpressContextOptions): Promise<Context> => {
  // Get service secret from headers
  const serviceSecret = req.headers['x-service-secret'] as string;

  // Validate service secret
  const isAuthenticated = serviceSecret === config.serviceSecret;

  // Log authentication attempt
  if (!isAuthenticated) {
    logger.warn('Unauthorized request attempt', {
      ip: req.ip, //TODO: this info is behind a proxy, extend with userId as IP shows nothing useful
      path: req.path
    });
  }

  return {
    req,
    res,
    isAuthenticated
  };
};