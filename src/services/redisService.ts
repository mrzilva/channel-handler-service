/**
 * Redis Service
 * Handles Redis pub/sub for notifications
 */

import Redis from 'ioredis';
import { config } from '../config/env';
import logger from '../utils/logger';
import type { UserNotification } from '../types/notifications';

class RedisService {
  private publisher: Redis | null = null;
  private isConnected = false;

  async connect(): Promise<void> {
    if (!config.redisUrl) {
      logger.warn('REDIS_URL not configured, notifications disabled');
      return;
    }

    try {
      this.publisher = new Redis(config.redisUrl);

      this.publisher.on('connect', () => {
        this.isConnected = true;
        logger.info('Redis publisher connected');
      });

      this.publisher.on('error', (err) => {
        logger.error('Redis publisher error', err);
        this.isConnected = false;
      });

      this.publisher.on('close', () => {
        this.isConnected = false;
        logger.warn('Redis publisher disconnected');
      });
    } catch (error) {
      logger.error('Failed to connect to Redis', error);
    }
  }

  async publishNotification(notification: UserNotification): Promise<boolean> {
    if (!this.publisher || !this.isConnected) {
      logger.warn('Redis not connected, notification not sent', {
        userId: notification.userId,
        type: notification.type,
      });
      return false;
    }

    try {
      await this.publisher.publish(config.redisNotificationChannel, JSON.stringify(notification));
      logger.info('Notification published', {
        userId: notification.userId,
        type: notification.type,
      });
      return true;
    } catch (error) {
      logger.error('Failed to publish notification', error);
      return false;
    }
  }

  async disconnect(): Promise<void> {
    if (this.publisher) {
      await this.publisher.quit();
      this.isConnected = false;
      logger.info('Redis publisher disconnected');
    }
  }

  isReady(): boolean {
    return this.isConnected;
  }
}

export const redisService = new RedisService();
