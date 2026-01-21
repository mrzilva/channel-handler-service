/**
 * Message Handler
 * Processes messages from Telegram channels
 */

import { Api } from "teleproto";
import { channelStore } from "../services/channelStore";
import { parseTokenAddress } from "../services/tokenParser";
import { executeBuy } from "../services/buyExecutor";
import { taskRepo } from "../database/repositories/taskRepo";
import { updateChannelStats } from "../database/repositories/executionRepo";
import logger from "../utils/logger";

class MessageHandler {
  private stats = {
    messagesProcessed: 0,
    tokensDetected: 0,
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

      logger.info("Processing message", {
        msg: message,
        channelId,
        accountId,
        accountName,
      });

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
        caption_entities: this.convertEntities(message.entities),
      });

      if (!parseResult.address) {
        // Update channel stats (non-blocking - message processed, no token)
        updateChannelStats(channelId, 1, 0, 0, 0).catch((err) => {
          logger.error("Failed to update channel stats", { channelId, error: err });
        });
        return;
      }

      const tokenAddress = parseResult.address;
      this.stats.tokensDetected++;

      logger.info("Token detected in channel", {
        channelId,
        tokenAddress,
        method: parseResult.method,
        processedBy: accountName
          ? `${accountName} (${accountId})`
          : "single-account-mode",
      });

      // Get all tasks that include this channel
      const tasks = await taskRepo.getTasksForChannel(channelId);

      // Get channel info for display name
      const channelInfo = channelStore.getChannel(channelId);
      const channelDisplayName = channelInfo?.displayName;

      // Filter active tasks
      const activeTasks = tasks.filter((task) => task.isActive);

      // Process buys in parallel for all active tasks
      const results = await Promise.allSettled(
        activeTasks.map((task) =>
          executeBuy(
            task.userId,
            task.id.toString(),
            task.uuid,
            task.taskName,
            channelId,
            channelDisplayName ?? undefined,
            tokenAddress,
            task.settings
          )
        )
      );

      // Log any failures
      results.forEach((result, index) => {
        if (result.status === "rejected") {
          const task = activeTasks[index];
          logger.error("Buy execution failed for task", {
            taskId: task.id,
            userId: task.userId,
            channelId,
            tokenAddress,
            error: result.reason,
          });
        }
      });

      // Update channel stats (non-blocking - message processed + token detected)
      updateChannelStats(channelId, 1, 1, 0, 0).catch((err) => {
        logger.error("Failed to update channel stats", { channelId, error: err });
      });
    } catch (error) {
      logger.error("Message processing failed", error);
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
    return message.message || "";
  }

  /**
   * Convert Telegram entities to parser format
   */
  private convertEntities(entities?: Api.TypeMessageEntity[]): any[] {
    if (!entities) return [];

    return entities.map((entity) => {
      const result: any = {
        offset: entity.offset,
        length: entity.length,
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
      tokensDetected: this.stats.tokensDetected,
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
