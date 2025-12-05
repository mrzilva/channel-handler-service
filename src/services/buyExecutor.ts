/**
 * Buy Executor Service
 * Handles buy order execution through GraphQL
 */

import { executeBuyMutation } from '../graphql/buy';
import * as executionRepo from '../database/repositories/executionRepo';
import * as blacklistRepo from '../database/repositories/blacklistRepo';
import { TaskSettings } from '../types/interfaces';
import { ERROR_ACTIONS, BUY_ERROR_CODES } from '../types/errorCodes';
import { disableTaskAndNotify, notifyUser } from './notificationService';
import logger from '../utils/logger';

type ExecuteBuyResult = {
  success: boolean;
  transactionId?: string;
  error?: string;
  method?: string;
};

/**
 * Extract error code from error message
 */
function extractErrorCode(errorMessage: string): string {
  for (const code of Object.values(BUY_ERROR_CODES)) {
    if (errorMessage.includes(code)) {
      return code;
    }
  }
  return BUY_ERROR_CODES.INTERNAL_SERVER_ERROR;
}

/**
 * Execute a buy order for a task
 * Validates conditions and records execution
 */
export async function executeBuy(
  userId: string,
  taskId: string,
  taskUuid: string,
  taskName: string,
  channelId: string,
  channelName: string | undefined,
  tokenAddress: string,
  settings: TaskSettings
): Promise<ExecuteBuyResult> {
  try {
    // Check firstBuyOnly - skip if any execution attempt exists
    if (settings.firstBuyOnly) {
      const hasAnyExecution = await executionRepo.checkAnyExecution(userId, tokenAddress);
      if (hasAnyExecution) {
        logger.info(`Token ${tokenAddress} already attempted for user ${userId} (firstBuyOnly enabled)`);
        return {
          success: false,
          error: 'Token already attempted (firstBuyOnly enabled)'
        };
      }
    }

    // Check duplicate if anti-duplicate is enabled (only successful buys)
    /*if (settings.antiDuplicate && !settings.firstBuyOnly) {
      const isDuplicate = await executionRepo.checkDuplicateBuy(userId, tokenAddress);
      if (isDuplicate) {
        logger.info(`Token ${tokenAddress} already bought for user ${userId}`);
        return {
          success: false,
          error: 'Token already purchased by this user'
        };
      }
    }*/

    // Check max buys per token limit (0 means unlimited)
    if (settings.maxBuysPerToken > 0) {
      const buyCount = await executionRepo.countSuccessfulBuys(userId, tokenAddress);
      if (buyCount >= settings.maxBuysPerToken) {
        logger.info(`Token ${tokenAddress} reached max buy limit for user ${userId}`, {
          buyCount,
          limit: settings.maxBuysPerToken
        });
        return {
          success: false,
          error: `Maximum buy limit reached (${settings.maxBuysPerToken})`
        };
      }
    }

    // Check token blacklist for this task
    const taskIdNum = Number(taskId);
    const isBlacklisted = await blacklistRepo.isTokenBlacklisted(taskIdNum, tokenAddress);
    if (isBlacklisted) {
      logger.info(`Token ${tokenAddress} is blacklisted for task ${taskIdNum}`);
      return {
        success: false,
        error: 'Token is blacklisted for this task'
      };
    }

    // Record attempt
    const executionId = await executionRepo.recordExecution({
      taskId: Number(taskId),
      userId,
      channelId,
      channelName,
      tokenAddress,
      amount: settings.autobuyAmount || 0.1,
      status: 'pending'
    });

    // Execute buy through GraphQL
    logger.info(`Executing buy for token ${tokenAddress}`, { channelId, userId });

    // Determine antimevTip based on useAntiMev toggle
    const antimevTipValue = settings.useAntiMev
      ? (settings.antimevTip || 0)  // Use stored value if enabled
      : 0;                            // Force to 0 if disabled

    const buyResult = await executeBuyMutation(
      Number(userId),
      tokenAddress,
      settings.autobuyAmount || 0.1,
      settings.slippage || 15,
      settings.priorityFee || 0.001,
      antimevTipValue
    );

    if (buyResult.success) {
      // Update execution as successful
      await executionRepo.updateExecutionStatus(executionId, userId, 'success', buyResult.transactionId);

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
      // Use errorCode from GraphQL response, fallback to extraction from message
      const errorCode = buyResult.errorCode || extractErrorCode(buyResult.error || '');
      const actionConfig = ERROR_ACTIONS[errorCode];

      // Handle based on action config
      if (actionConfig?.action === 'disable_and_notify') {
        await disableTaskAndNotify(
          {
            userId,
            taskId: Number(taskId),
            taskUuid,
            taskName,
            metadata: { tokenAddress, channelName },
          },
          errorCode,
          actionConfig.message
        );
      } else if (actionConfig?.action === 'notify_only') {
        await notifyUser(
          {
            userId,
            taskId: Number(taskId),
            taskUuid,
            taskName,
            metadata: { tokenAddress, channelName },
          },
          actionConfig.notificationType!,
          errorCode,
          actionConfig.message
        );
      }
      // else: log_only - just log (done below)

      // Update execution as failed
      await executionRepo.updateExecutionStatus(executionId, userId, 'failed', undefined, buyResult.error);

      logger.error(`Buy failed for token ${tokenAddress}`, {
        channelId,
        error: buyResult.error,
        errorCode,
        actionTaken: actionConfig?.action || 'log_only',
        userId,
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