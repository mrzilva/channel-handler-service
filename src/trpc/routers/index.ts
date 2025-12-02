/**
 * Main App Router
 * Combines all tRPC routers into a single app router
 */

import { router } from '../trpc';
import { channelRouter } from './channelRouter';
import { taskRouter } from './taskRouter';
import { healthRouter } from './healthRouter';
import { adminRouter } from './adminRouter';
import { blacklistRouter } from './blacklistRouter';
import { accountRouter } from './accountRouter';

/**
 * Main app router
 * All API routes are defined here
 */
export const appRouter = router({
  // Channel browsing routes
  channels: channelRouter,

  // Task management routes
  tasks: taskRouter,

  // Token blacklist routes
  blacklist: blacklistRouter,

  // Telegram account management routes
  accounts: accountRouter,

  // Admin routes for managing public channel list
  admin: adminRouter,

  // Health and status routes
  health: healthRouter
});

// Export type for client
export type AppRouter = typeof appRouter;