/**
 * Buy Executor Service
 * Handles buy order execution through GraphQL
 */

import { executeBuyMutation } from '../graphql/buy';
import * as executionRepo from '../database/repositories/executionRepo';
import { TaskSettings } from '../types/interfaces';
import logger from '../utils/logger';

type ExecuteBuyResult = {
  success: boolean;
  transactionId?: string;
  error?: string;
  method?: string;
};

/**
 * Execute a buy order for a task
 * Validates conditions and records execution
 */
export async function executeBuy(
  userId: string,
  taskId: string,
  channelId: string,
  tokenAddress: string,
  settings: TaskSettings
): Promise<ExecuteBuyResult> {
  try {
    // Check duplicate if anti-duplicate is enabled
    if (settings.antiDuplicate) {
      const isDuplicate = await executionRepo.checkDuplicateBuy(userId, tokenAddress);
      if (isDuplicate) {
        logger.info(`Token ${tokenAddress} already bought for user ${userId}`);
        return {
          success: false,
          error: 'Token already purchased by this user'
        };
      }
    }

    // Record attempt
    const executionId = await executionRepo.recordExecution({
      taskId: Number(taskId),
      userId,
      channelId,
      tokenAddress,
      amount: settings.autobuyAmount || 0.1,
      status: 'pending'
    });

    // Execute buy through GraphQL
    logger.info(`Executing buy for token ${tokenAddress}`, { channelId, userId });

    const buyResult = await executeBuyMutation(
      Number(userId),
      tokenAddress,
      settings.autobuyAmount || 0.1,
      settings.slippage || 15,
      settings.priorityFee || 0.001
    );

    if (buyResult.success) {
      // Update execution as successful
      await executionRepo.updateExecutionStatus(executionId, 'success', buyResult.transactionId);

      logger.info(`Buy successful for token ${tokenAddress}`, {
        channelId,
        transactionId: buyResult.transactionId
      });

      return {
        success: true,
        transactionId: buyResult.transactionId,
        method: 'quickBuy'
      };
    } else {
      // Update execution as failed
      await executionRepo.updateExecutionStatus(executionId, 'failed', undefined, buyResult.error);

      logger.error(`Buy failed for token ${tokenAddress}`, {
        channelId,
        error: buyResult.error
      });

      return {
        success: false,
        error: buyResult.error || 'Buy execution failed'
      };
    }
  } catch (error) {
    logger.error('Buy executor error', { error, tokenAddress, channelId });
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}