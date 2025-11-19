/**
 * Health Router
 * tRPC procedures for health checks and service status
 */

import { router, publicProcedure } from '../trpc';
import logger from '../../utils/logger';
import { dbGet } from '../../database/init';
import { channelStore } from '../../services/channelStore';
import { mtprotoClient } from '../../mtproto/client';
import { messageHandler } from '../../mtproto/messageHandler';

// Service start time
const startTime = Date.now();

// Health router
export const healthRouter = router({
  /**
   * Basic health check - no authentication required
   */
  check: publicProcedure.query(async () => {
    const uptime = Math.floor((Date.now() - startTime) / 1000);

    // Check database connection
    let databaseHealthy = false;
    try {
      await dbGet('SELECT 1');
      databaseHealthy = true;
    } catch (error) {
      logger.error('Database health check failed', error);
    }

    return {
      status: databaseHealthy ? 'healthy' : 'unhealthy',
      uptime,
      timestamp: new Date().toISOString(),
      service: 'channel-handler-service',
      database: databaseHealthy
    };
  }),

  /**
   * Detailed status - no authentication required for monitoring
   */
  status: publicProcedure.query(async () => {
    const uptime = Math.floor((Date.now() - startTime) / 1000);

    // Get real metrics from database
    let databaseConnected = false;
    let subscriptionCount = 0;
    let executionCount = 0;
    let channelCount = 0;

    try {
      // Check database connection and get counts
      const subCount = await dbGet('SELECT COUNT(*) as count FROM channel_subscriptions') as unknown as { count: number } | undefined;
      const execCount = await dbGet('SELECT COUNT(*) as count FROM channel_executions WHERE status = "success"') as unknown as { count: number } | undefined;
      const chanCount = await dbGet('SELECT COUNT(*) as count FROM channels WHERE is_active = 1') as unknown as { count: number } | undefined;

      databaseConnected = true;
      subscriptionCount = subCount?.count || 0;
      executionCount = execCount?.count || 0;
      channelCount = chanCount?.count || 0;
    } catch (error) {
      logger.error('Status metrics query failed', error);
    }

    return {
      status: databaseConnected ? 'healthy' : 'unhealthy',
      uptime,
      timestamp: new Date().toISOString(),
      metrics: {
        channelsMonitored: channelStore.size(),
        messagesProcessed: messageHandler.getStats().messagesProcessed,
        tokensDetected: messageHandler.getStats().tokensDetected,
        buysExecuted: executionCount
      },
      services: {
        database: {
          connected: databaseConnected,
          subscriptions: subscriptionCount,
          channels: channelCount
        },
        mtproto: {
          connected: mtprotoClient.isConnected(),
          channelsJoined: channelStore.size(),
          connectionStatus: mtprotoClient.getConnectionStatus()
        },
        graphql: {
          connected: true, // Assume connected if service is running
          lastPing: new Date() // Use current time as placeholder
        }
      }
    };
  }),

  /**
   * Ping endpoint for simple availability check
   */
  ping: publicProcedure.query(() => {
    return { pong: true };
  })
});