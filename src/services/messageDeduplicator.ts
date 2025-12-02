/**
 * Message Deduplicator Service
 * In-memory LRU cache for preventing duplicate message processing across multiple Telegram accounts
 * When multiple accounts receive the same message, only the first one processes it
 */

import { LRUCache } from 'lru-cache';
import logger from '../utils/logger';

interface ProcessedMessage {
  accountId: number;
  accountName: string;
  processedAt: number;
}

export interface DeduplicationStats {
  totalMessages: number;
  duplicatesBlocked: number;
  uniqueProcessed: number;
  cacheSize: number;
  cacheMaxSize: number;
  cacheUtilization: string;
  duplicateRate: string;
}

class MessageDeduplicator {
  private cache: LRUCache<string, ProcessedMessage>;
  private stats = {
    totalMessages: 0,
    duplicatesBlocked: 0,
    uniqueProcessed: 0
  };

  constructor() {
    this.cache = new LRUCache<string, ProcessedMessage>({
      max: 10000,              // Keep last 10k messages
      ttl: 5 * 60 * 1000,      // 5 minutes TTL (messages don't repeat after this)
      updateAgeOnGet: false,    // Don't refresh TTL on read
    });

    // Log stats every minute
    // setInterval(() => this.logStats(), 60000);

    logger.info('Message deduplicator initialized', {
      maxCacheSize: 10000,
      ttlSeconds: 300
    });
  }

  /**
   * Generate deterministic message hash
   * Format: {channelId}:{messageId}
   */
  private generateHash(channelId: string, messageId: number): string {
    return `${channelId}:${messageId}`;
  }

  /**
   * Try to claim message for processing
   * Returns true if this account should process (first arrival)
   * Returns false if already processed by another account (duplicate)
   *
   * This is the core deduplication logic - first account to call this wins
   */
  tryProcess(
    channelId: string,
    messageId: number,
    accountId: number,
    accountName: string
  ): boolean {
    const hash = this.generateHash(channelId, messageId);

    this.stats.totalMessages++;

    // Check if already processed
    const existing = this.cache.get(hash);
    if (existing) {
      this.stats.duplicatesBlocked++;

      logger.debug('Message already processed, skipping duplicate', {
        hash,
        channelId,
        messageId,
        processedBy: existing.accountName,
        processedAt: new Date(existing.processedAt).toISOString(),
        currentAccount: accountName,
        timeSinceProcessed: `${Date.now() - existing.processedAt}ms`
      });

      return false; // Duplicate - don't process
    }

    // Claim this message for processing
    this.cache.set(hash, {
      accountId,
      accountName,
      processedAt: Date.now()
    });

    this.stats.uniqueProcessed++;

    logger.debug('Message claimed for processing', {
      hash,
      channelId,
      messageId,
      accountId,
      accountName
    });

    return true; // Process this message
  }

  /**
   * Get deduplication statistics
   */
  getStats(): DeduplicationStats {
    return {
      ...this.stats,
      cacheSize: this.cache.size,
      cacheMaxSize: this.cache.max || 10000,
      cacheUtilization: `${(this.cache.size / (this.cache.max || 10000) * 100).toFixed(2)}%`,
      duplicateRate: this.stats.totalMessages > 0
        ? `${(this.stats.duplicatesBlocked / this.stats.totalMessages * 100).toFixed(2)}%`
        : '0%'
    };
  }

  /**
   * Log statistics (called every minute)
   */
  private logStats(): void {
    const stats = this.getStats();

    logger.info('Message deduplication stats', {
      totalMessages: stats.totalMessages,
      uniqueProcessed: stats.uniqueProcessed,
      duplicatesBlocked: stats.duplicatesBlocked,
      duplicateRate: stats.duplicateRate,
      cacheSize: stats.cacheSize,
      cacheUtilization: stats.cacheUtilization
    });
  }

  /**
   * Clear all cached messages (useful for testing)
   */
  clear(): void {
    this.cache.clear();
    this.stats = {
      totalMessages: 0,
      duplicatesBlocked: 0,
      uniqueProcessed: 0
    };
    logger.info('Message deduplication cache cleared');
  }

  /**
   * Check if a message has been processed (without claiming it)
   * Useful for debugging
   */
  isProcessed(channelId: string, messageId: number): boolean {
    const hash = this.generateHash(channelId, messageId);
    return this.cache.has(hash);
  }

  /**
   * Get info about a processed message
   */
  getMessageInfo(channelId: string, messageId: number): ProcessedMessage | null {
    const hash = this.generateHash(channelId, messageId);
    return this.cache.get(hash) || null;
  }
}

// Singleton instance - shared across all accounts
export const messageDeduplicator = new MessageDeduplicator();
