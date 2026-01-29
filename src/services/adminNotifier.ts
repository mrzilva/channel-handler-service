/**
 * Admin Notifier Service
 * Sends notifications to admin Telegram chat via bot API
 */

import axios from 'axios';
import { config } from '../config/env';
import logger from '../utils/logger';

class AdminNotifier {
  private enabled: boolean;

  constructor() {
    this.enabled = !!(config.adminNotifyBot && config.adminNotifyChatId);
    if (!this.enabled) {
      logger.warn('Admin notifications disabled - ADMIN_NOTIFY_BOT or ADMIN_NOTIFY_CHAT_ID not set');
    }
  }

  /**
   * Send notification to admin chat
   */
  async notify(message: string): Promise<boolean> {
    if (!this.enabled) {
      logger.debug('Admin notification skipped - not configured');
      return false;
    }

    try {
      const encodedMsg = encodeURIComponent(message);

      let url = `https://api.telegram.org/bot${config.adminNotifyBot}/sendMessage?chat_id=${config.adminNotifyChatId}&parse_mode=HTML&text=${encodedMsg}`;

      // Add thread ID if configured
      if (config.adminNotifyThreadId) {
        url += `&message_thread_id=${config.adminNotifyThreadId}`;
      }

      await axios.get(url);

      logger.debug('Admin notification sent', { message: message.substring(0, 100) });
      return true;
    } catch (error) {
      logger.error('Failed to send admin notification', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  }

  /**
   * Notify about account connection failure
   */
  async notifyAccountDisconnected(accountId: number, accountName: string, error?: string): Promise<boolean> {
    const message = `<b>Account Disconnected</b>\n\nAccount: <code>${accountName}</code> (ID: ${accountId})\n${error ? `Error: ${error}` : ''}\n\nAttempting auto-reconnect...`;
    return this.notify(message);
  }

  /**
   * Notify about reconnect failure (final - won't retry)
   */
  async notifyReconnectFailed(accountId: number, accountName: string, error?: string): Promise<boolean> {
    const message = `<b>Account Reconnect FAILED</b>\n\nAccount: <code>${accountName}</code> (ID: ${accountId})\n${error ? `Error: ${error}` : ''}\n\n<b>Auto-reconnect disabled for this account.</b>\nManual intervention required.`;
    return this.notify(message);
  }

  /**
   * Notify about health check failure (no messages received)
   */
  async notifyHealthCheckFailed(accountId: number, accountName: string, lastMessageMinutesAgo: number): Promise<boolean> {
    const message = `<b>Health Check Failed</b>\n\nAccount: <code>${accountName}</code> (ID: ${accountId})\nNo messages received in ${lastMessageMinutesAgo} minutes.\n\nChecking connection...`;
    return this.notify(message);
  }

  /**
   * Notify about successful reconnection
   */
  async notifyReconnectSuccess(accountId: number, accountName: string): Promise<boolean> {
    const message = `<b>Account Reconnected</b>\n\nAccount: <code>${accountName}</code> (ID: ${accountId})\nConnection restored successfully.`;
    return this.notify(message);
  }

  isEnabled(): boolean {
    return this.enabled;
  }
}

export const adminNotifier = new AdminNotifier();
