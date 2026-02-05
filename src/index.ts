/**
 * Simple Telegram Channel Listener
 * Logs messages from monitored Telegram channels to console
 */

import 'dotenv/config';
import { accountManager } from './mtproto/accountManager';
import { handleMessage } from './messageHandler';
import { loadChannels } from './config/toml-loader';
import { ts } from './utils/timestamp';

async function main() {
  try {
    console.log(`[${ts()}] Starting Telegram Channel Listener...`);

    // Load monitored channels
    const channels = loadChannels();

    if (channels.length > 0) {
      console.log(`[${ts()}] Monitoring ${channels.length} channels:`);
      channels.forEach((ch) => {
        console.log(`  ${ch.label} (ID: ${ch.id})`);
      });
    } else {
      console.log(`[${ts()}] No channels configured in config/channels.toml`);
      console.log(`[${ts()}] Running in debug mode - will log all messages`);
    }

    // Set message handler
    accountManager.setMessageHandler(
      async (message, accountId, accountName, dcId, serverAddr) => {
        const debugMode = channels.length === 0;
        await handleMessage(
          message,
          accountId,
          accountName,
          dcId,
          serverAddr,
          channels,
          debugMode
        );
      }
    );

    // Initialize accounts
    await accountManager.initialize();

    const statuses = await accountManager.getAccountsStatus();
    const connectedCount = statuses.filter((a) => a.isConnected).length;

    if (connectedCount === 0) {
      console.log(`\n[${ts()}] No accounts connected. Exiting.`);
      console.log(`[${ts()}] Please ensure:`);
      console.log(`  1. config/accounts.toml exists with your account credentials`);
      console.log(`  2. Session files exist in sessions/ directory`);
      console.log(`  3. Use /home/mrz/tg-listener/listener.py to create sessions if needed`);
      process.exit(1);
    }

    console.log(`[${ts()}] Connected ${connectedCount}/${statuses.length} accounts`);
    console.log(`[${ts()}] Listening... (Ctrl+C to stop)`);
    console.log('='.repeat(80));

    // Graceful shutdown handler
    const shutdown = async (signal: string) => {
      console.log(`\n[${ts()}] ${signal} received, stopping...`);
      await accountManager.shutdown();
      console.log(`[${ts()}] All listeners stopped.`);
      process.exit(0);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error(`[${ts()}] Fatal error:`, error);
    process.exit(1);
  }
}

// Start the listener
main();
