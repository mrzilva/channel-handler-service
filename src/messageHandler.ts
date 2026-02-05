/**
 * Simple Message Handler
 * Logs messages from monitored Telegram channels to console
 */

import { Api } from 'teleproto';
import { Channel, isChannelMonitored } from './config/toml-loader';
import { ts, formatTimestamp } from './utils/timestamp';

/**
 * Data center locations for display
 */
const DC_LOCATIONS: Record<number, string> = {
  1: 'Miami',
  2: 'Amsterdam',
  3: 'Miami',
  4: 'Amsterdam',
  5: 'Singapore',
};

/**
 * Extract channel ID from message
 */
function getChannelId(message: Api.Message): number | null {
  if (message.peerId instanceof Api.PeerChannel) {
    // channelId is a bigint, convert to number
    return Number(message.peerId.channelId);
  }
  return null;
}

/**
 * Handle incoming message and log to console
 *
 * @param message - Telegram message
 * @param accountId - Account ID that received the message
 * @param accountName - Account name for display
 * @param dcId - Datacenter ID
 * @param serverAddr - Server address
 * @param channels - List of monitored channels
 * @param debugMode - If true, log all messages (not just monitored channels)
 */
export async function handleMessage(
  message: Api.Message,
  accountId: string,
  accountName: string,
  dcId: number,
  serverAddr: string,
  channels: Channel[],
  debugMode: boolean = false
): Promise<void> {
  try {
    const channelId = getChannelId(message);
    if (!channelId) {
      return; // Not a channel message
    }

    // Check if channel is monitored (skip if not in debug mode)
    if (!debugMode && !isChannelMonitored(channelId, channels)) {
      return;
    }

    // Calculate message delay
    const receivedAt = Date.now();
    const sentAt = message.date * 1000; // Unix timestamp to milliseconds
    const delayMs = receivedAt - sentAt;

    // Format timestamps
    const receivedTimestamp = ts();
    const sentTimestamp = formatTimestamp(new Date(sentAt));

    // Get DC location
    const dcLocation = DC_LOCATIONS[dcId] || '?';

    // Log message
    console.log(
      `[${receivedTimestamp}] msg=${message.id} ch=${channelId} acc=${accountName} ` +
      `DC${dcId}(${serverAddr}) (${dcLocation}) sent=${sentTimestamp} delay=${Math.round(delayMs)}ms`
    );
  } catch (error) {
    console.error(`[${ts()}] Error handling message:`, error);
  }
}
