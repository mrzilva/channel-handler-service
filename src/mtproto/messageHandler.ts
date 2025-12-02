/**
 * Message Handler
 * Processes messages from Telegram channels
 */

import { Api } from 'telegram';
import { channelStore } from '../services/channelStore';
import { parseTokenAddress } from '../services/tokenParser';
import { executeBuy } from '../services/buyExecutor';
import { taskRepo } from '../database/repositories/taskRepo';
import logger from '../utils/logger';

class MessageHandler {
  private stats = {
    messagesProcessed: 0,
    tokensDetected: 0
  };

  /**
   * Process incoming channel message
   * @param message - Telegram message to process
   * @param accountId - ID of the account that received the message (optional for backwards compatibility)
   * @param accountName - Name of the account that received the message (optional for backwards compatibility)
   */
  async processMessage(
    message: Api.Message,
    accountId?: number,
    accountName?: string
  ): Promise<void> {
    try {
      // Get channel ID
      const channelId = this.getChannelId(message);
      if (!channelId) {
        return;
      }

      // Check if we monitor this channel
      if (!channelStore.isMonitored(channelId)) {
        return;
      }

      this.stats.messagesProcessed++;

      // Extract text from message
      const text = this.extractMessageText(message);
      if (!text) {
        return;
      }

      // Parse token address
      const parseResult = parseTokenAddress({
        text,
        entities: this.convertEntities(message.entities),
        caption_entities: this.convertEntities(message.entities)
      });

      if (!parseResult.address) {
        return;
      }

      this.stats.tokensDetected++;

      logger.info('Token detected in channel', {
        channelId,
        tokenAddress: parseResult.address,
        method: parseResult.method,
        processedBy: accountName ? `${accountName} (${accountId})` : 'single-account-mode'
      });

      // Get all tasks that include this channel
      const tasks = await taskRepo.getTasksForChannel(channelId);

      // Get channel info for display name
      const channelInfo = channelStore.getChannel(channelId);

      // Process buy for each task
      for (const task of tasks) {
        if (!task.isActive) continue;

        try {
          await executeBuy(
            task.userId,
            task.id.toString(),
            channelId,
            channelInfo?.displayName,
            parseResult.address,
            task.settings
          );
        } catch (error) {
          logger.error('Buy execution failed for task', {
            taskId: task.id,
            userId: task.userId,
            channelId,
            tokenAddress: parseResult.address,
            error
          });
        }
      }
    } catch (error) {
      logger.error('Message processing failed', error);
    }
  }

  /**
   * Extract channel ID from message
   */
  private getChannelId(message: Api.Message): string | null {
    if (message.peerId instanceof Api.PeerChannel) {
      return message.peerId.channelId.toString();
    }
    return null;
  }

  /**
   * Extract text from message
   */
  private extractMessageText(message: Api.Message): string {
    // Get message text or caption for media messages
    return message.message || '';
  }

  /**
   * Convert Telegram entities to parser format
   */
  private convertEntities(entities?: Api.TypeMessageEntity[]): any[] {
    if (!entities) return [];

    return entities.map(entity => {
      const result: any = {
        offset: entity.offset,
        length: entity.length
      };

      if (entity instanceof Api.MessageEntityTextUrl) {
        result.url = entity.url;
      }

      return result;
    });
  }

  /**
   * Get statistics
   */
  getStats() {
    return {
      messagesProcessed: this.stats.messagesProcessed,
      tokensDetected: this.stats.tokensDetected
    };
  }

  /**
   * Reset statistics
   */
  resetStats() {
    this.stats.messagesProcessed = 0;
    this.stats.tokensDetected = 0;
  }
}

export const messageHandler = new MessageHandler();