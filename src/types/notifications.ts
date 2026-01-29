/**
 * Notification Types
 * Defines types for Redis pub/sub notifications
 */

export type NotificationType = 'task_disabled' | 'buy_skipped';

export type UserNotification = {
  userId: string; // Telegram user ID (e.g., "6319903274")
  type: NotificationType;
  taskUuid?: string; // Task UUID for reference
  taskName?: string; // Human-readable task name
  errorCode: string; // Original error code
  message: string; // User-friendly message
  metadata?: {
    tokenAddress?: string;
    channelName?: string;
    amount?: number;
  };
  timestamp: number; // Unix timestamp ms
};

// Admin notification types
export type AdminNotificationType = 'account_disconnected' | 'account_reconnect_failed' | 'health_check_failed';

export type AdminNotification = {
  type: AdminNotificationType;
  accountId: number;
  accountName: string;
  message: string;
  error?: string;
  metadata?: Record<string, unknown>;
  timestamp: number; // Unix timestamp ms
};
