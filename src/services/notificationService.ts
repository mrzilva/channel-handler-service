/**
 * Notification Service
 * Generic notification handler for user notifications and automated actions
 * Extensible for different event types (buy errors, system events, etc.)
 */

import { redisService } from './redisService';
import { taskRepo } from '../database/repositories/taskRepo';
import logger from '../utils/logger';
import type { UserNotification, NotificationType } from '../types/notifications';

// ============================================================================
// Types
// ============================================================================

export type NotificationContext = {
  userId: string;
  taskId?: number;
  taskUuid?: string;
  taskName?: string;
  metadata?: Record<string, unknown>;
};

export type ActionResult = {
  notified: boolean;
  actionTaken?: string;
};

// ============================================================================
// Core Functions
// ============================================================================

/**
 * Disable a task and notify the user
 */
export async function disableTaskAndNotify(
  context: NotificationContext,
  errorCode: string,
  message: string
): Promise<ActionResult> {
  // Disable task if taskUuid provided
  if (context.taskUuid) {
    try {
      await taskRepo.updateTaskByUuid(context.taskUuid, { isActive: false });
      logger.info('Task auto-disabled', {
        taskUuid: context.taskUuid,
        errorCode,
        userId: context.userId,
      });
    } catch (err) {
      logger.error('Failed to disable task', { err, taskUuid: context.taskUuid });
    }
  }

  // Send notification
  const notification: UserNotification = {
    userId: context.userId,
    type: 'task_disabled',
    taskUuid: context.taskUuid,
    taskName: context.taskName,
    errorCode,
    message,
    metadata: context.metadata as UserNotification['metadata'],
    timestamp: Date.now(),
  };

  const notified = await redisService.publishNotification(notification);
  return { notified, actionTaken: 'task_disabled' };
}

/**
 * Notify user without taking action (e.g., reauth required)
 */
export async function notifyUser(
  context: NotificationContext,
  type: NotificationType,
  errorCode: string,
  message: string
): Promise<ActionResult> {
  const notification: UserNotification = {
    userId: context.userId,
    type,
    taskUuid: context.taskUuid,
    taskName: context.taskName,
    errorCode,
    message,
    metadata: context.metadata as UserNotification['metadata'],
    timestamp: Date.now(),
  };

  const notified = await redisService.publishNotification(notification);
  return { notified };
}
