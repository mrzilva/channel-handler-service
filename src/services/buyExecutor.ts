/**
 * Buy Executor Service
 * Handles buy order execution through GraphQL
 */

import { executeBuyMutation } from "../graphql/buy";
import { getToken } from "../graphql/token";
import * as executionRepo from "../database/repositories/executionRepo";
import * as blacklistRepo from "../database/repositories/blacklistRepo";
import { TaskSettings } from "../types/interfaces";
import { ERROR_ACTIONS, BUY_ERROR_CODES } from "../types/errorCodes";
import { disableTaskAndNotify, notifyUser } from "./notificationService";
import logger from "../utils/logger";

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
    // Resolve token mint if duplicate detection is needed
    // This prevents buying the same token twice when channel posts both token address and pair address
    const needsMintResolution =
      settings.firstBuyOnly || settings.maxBuysPerToken > 0;
    let resolvedMint = tokenAddress;

    if (needsMintResolution) {
      try {
        const tokenData = await getToken(Number(userId), tokenAddress);
        if (tokenData?.mint) {
          resolvedMint = tokenData.mint;
          if (resolvedMint !== tokenAddress) {
            logger.debug("Resolved token mint", {
              original: tokenAddress,
              resolved: resolvedMint,
              userId,
            });
          }
        }
      } catch (err) {
        // If token lookup fails, continue with original address
        logger.warn("Failed to resolve token mint, using original", {
          tokenAddress,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    // Check firstBuyOnly - skip if any execution attempt exists (using resolved mint)
    if (settings.firstBuyOnly) {
      const hasAnyExecution = await executionRepo.checkAnyExecution(
        userId,
        resolvedMint
      );
      if (hasAnyExecution) {
        logger.info(
          `Token ${resolvedMint} already attempted for user ${userId} (firstBuyOnly enabled)`
        );
        return {
          success: false,
          error: "Token already attempted (firstBuyOnly enabled)",
        };
      }
    }

    // Check max buys per token limit (0 means unlimited) - using resolved mint
    if (settings.maxBuysPerToken > 0) {
      const buyCount = await executionRepo.countSuccessfulBuys(
        userId,
        resolvedMint
      );
      if (buyCount >= settings.maxBuysPerToken) {
        logger.info(
          `Token ${resolvedMint} reached max buy limit for user ${userId}`,
          {
            buyCount,
            limit: settings.maxBuysPerToken,
          }
        );
        return {
          success: false,
          error: `Maximum buy limit reached (${settings.maxBuysPerToken})`,
        };
      }
    }

    // Check token blacklist for this task
    const taskIdNum = Number(taskId);
    const isBlacklisted = await blacklistRepo.isTokenBlacklisted(
      taskIdNum,
      tokenAddress
    );
    if (isBlacklisted) {
      logger.info(`Token ${tokenAddress} is blacklisted for task ${taskIdNum}`);
      return {
        success: false,
        error: "Token is blacklisted for this task",
      };
    }

    // Record attempt (use resolved mint for consistent duplicate detection)
    const executionId = await executionRepo.recordExecution({
      taskId: Number(taskId),
      userId,
      channelId,
      channelName,
      tokenAddress: resolvedMint,
      amount: settings.autobuyAmount || 0.1,
      status: "pending",
    });

    // Execute buy through GraphQL
    logger.info(`Executing buy for token ${tokenAddress}`, {
      channelId,
      userId,
    });

    // Determine antimevTip based on useAntiMev toggle
    const antimevTipValue = settings.useAntiMev
      ? settings.antimevTip || 0 // Use stored value if enabled
      : 0; // Force to 0 if disabled

    const buyResult = await executeBuyMutation(
      Number(userId),
      tokenAddress,
      settings.autobuyAmount || 0.1,
      settings.slippage || 15,
      settings.priorityFee || 0.001,
      antimevTipValue,
      settings.useAntiMev || false
    );

    if (buyResult.success) {
      // Update execution as successful
      await executionRepo.updateExecutionStatus(
        executionId,
        userId,
        "success",
        buyResult.transactionId
      );

      logger.info(`Buy successful for token ${tokenAddress}`, {
        channelId,
        transactionId: buyResult.transactionId,
      });

      // Update channel stats (non-blocking - successful buy)
      executionRepo.updateChannelStats(channelId, 0, 0, 1, 0).catch((err) => {
        logger.error("Failed to update channel stats", { channelId, error: err });
      });

      return {
        success: true,
        transactionId: buyResult.transactionId,
        method: "quickBuy",
      };
    } else {
      // Use errorCode from GraphQL response, fallback to extraction from message
      const errorCode =
        buyResult.errorCode || extractErrorCode(buyResult.error || "");
      const actionConfig = ERROR_ACTIONS[errorCode];

      // Handle based on action config
      if (actionConfig?.action === "disable_and_notify") {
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
      } else if (actionConfig?.action === "notify_only") {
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
      await executionRepo.updateExecutionStatus(
        executionId,
        userId,
        "failed",
        undefined,
        buyResult.error
      );

      logger.error(`Buy failed for token ${tokenAddress}`, {
        channelId,
        error: buyResult.error,
        errorCode,
        actionTaken: actionConfig?.action || "log_only",
        userId,
      });

      // Update channel stats (non-blocking - failed buy)
      executionRepo.updateChannelStats(channelId, 0, 0, 0, 1).catch((err) => {
        logger.error("Failed to update channel stats", { channelId, error: err });
      });

      return {
        success: false,
        error: buyResult.error || "Buy execution failed",
      };
    }
  } catch (error) {
    logger.error("Buy executor error", { error, tokenAddress, channelId });
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
