/**
 * Main server entry point
 * Sets up Express with tRPC and starts the HTTP server
 */

import express from 'express';
import cors from 'cors';
import * as trpcExpress from '@trpc/server/adapters/express';
import { config } from './config/env';
import logger from './utils/logger';
import { appRouter } from './trpc/routers';
import { createContext } from './trpc/context';
import { initDatabase, closeDatabase } from './database/init';
import { channelStore } from './services/channelStore';
import { mtprotoClient } from './mtproto/client';
import { sessionManager } from './mtproto/sessionManager';
import { generateSystemSignature } from './graphql/graphql-client';

// Create Express app
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Basic root endpoint
app.get('/', (_req, res) => {
  res.json({
    service: 'Channel Handler Service',
    version: '1.0.0',
    status: 'running',
    trpc: '/trpc'
  });
});

// Debug: Log raw request body before tRPC processes it
app.use('/trpc', (req, _res, next) => {
  logger.info('tRPC raw request', {
    method: req.method,
    url: req.url,
    body: JSON.stringify(req.body),
    query: JSON.stringify(req.query)
  });
  next();
});

// tRPC endpoint
app.use(
  '/trpc',
  trpcExpress.createExpressMiddleware({
    router: appRouter,
    createContext,
    onError: ({ error, path, input }) => {
      logger.error('tRPC error', {
        path,
        input,
        error: error.message
      });
    }
  })
);

// Error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error('Express error', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
async function startServer() {
  try {
    logger.info('Starting Channel Handler Service...');

    // Initialize database
    await initDatabase();
    logger.info('Database initialized successfully');

    // Load channels to memory
    await channelStore.loadFromDatabase();
    logger.info(`Loaded ${channelStore.size()} channels to monitor`);

    // Initialize MTProto client if session exists
    try {
      const sessionString = await sessionManager.loadSession();
      if (sessionString) {
        logger.info('Initializing MTProto client...');

        const apiId = process.env.TELEGRAM_API_ID;
        const apiHash = process.env.TELEGRAM_API_HASH;

        if (apiId && apiHash) {
          await mtprotoClient.initialize({
            apiId: parseInt(apiId),
            apiHash,
            session: sessionString
          });
          logger.info('MTProto client connected successfully');
        } else {
          logger.warn('MTProto credentials not configured. Channel monitoring disabled.');
          logger.info('To enable: 1) Add TELEGRAM_API_ID and TELEGRAM_API_HASH to .env');
          logger.info('            2) Run: pnpm generate-session');
        }
      } else {
        logger.info('No Telegram session found. To enable channel monitoring:');
        logger.info('1) Add TELEGRAM_API_ID and TELEGRAM_API_HASH to .env');
        logger.info('2) Run: pnpm generate-session');
      }
    } catch (error) {
      logger.error('Failed to initialize MTProto client', error);
      logger.info('Service will run without channel monitoring');
    }

    // Start Express server
    const server = app.listen(config.port, () => {
      logger.info(`Server running on port ${config.port}`);
      logger.info(`tRPC endpoint: http://localhost:${config.port}/trpc`);
      logger.info(`Health check: http://localhost:${config.port}/trpc/health.check`);
    });

    // Start Apollo Client system signature
    await generateSystemSignature();

    // Graceful shutdown handler
    async function gracefulShutdown(signal: string) {
      logger.info(`${signal} received, starting graceful shutdown`);

      // Set timeout to force exit if graceful shutdown hangs
      const forceExitTimeout = setTimeout(() => {
        logger.warn('Forcing shutdown after timeout');
        process.exit(1);
      }, 10000); // 10 second timeout

      try {
        // 1. Stop accepting new connections
        server.close(() => {
          logger.info('HTTP server closed');
        });

        // 2. Disconnect MTProto client
        try {
          await mtprotoClient.disconnect();
          logger.info('MTProto client disconnected');
        } catch (err) {
          logger.error('Error disconnecting MTProto', err);
        }

        // 3. Close database connection
        try {
          await closeDatabase();
          logger.info('Database connection closed');
        } catch (err) {
          logger.error('Error closing database', err);
        }

        logger.info('Graceful shutdown complete');
        clearTimeout(forceExitTimeout);
        process.exit(0);
      } catch (error) {
        logger.error('Error during graceful shutdown', error);
        clearTimeout(forceExitTimeout);
        process.exit(1);
      }
    }

    // Signal handlers
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  } catch (error) {
    logger.error('Failed to start server', error);
    process.exit(1);
  }
}

// Start the server
startServer();