#!/usr/bin/env ts-node

/**
 * Generate Telegram Session
 * Script to generate a session string for the MTProto client
 */

import { TelegramClient } from 'telegram';
import { StringSession } from 'telegram/sessions/index.js';
import * as readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import dotenv from 'dotenv';
import fs from 'fs/promises';
import path from 'path';

// Load environment variables
dotenv.config();

async function generateSession() {
  console.log('=== Telegram Session Generator ===\n');

  // Get API credentials
  const apiId = process.env.TELEGRAM_API_ID;
  const apiHash = process.env.TELEGRAM_API_HASH;

  if (!apiId || !apiHash) {
    console.error('❌ Missing TELEGRAM_API_ID or TELEGRAM_API_HASH in .env file');
    process.exit(1);
  }

  console.log('📱 Using API credentials from .env file');
  console.log(`   API ID: ${apiId}`);
  console.log(`   API Hash: ${apiHash.substring(0, 8)}...`);
  console.log('');

  // Create readline interface for user input
  const rl = readline.createInterface({ input, output });

  // Create client with empty session
  const session = new StringSession('');
  const client = new TelegramClient(
    session,
    parseInt(apiId),
    apiHash,
    {
      connectionRetries: 5,
    }
  );

  try {
    // Start client and authenticate
    await client.start({
      phoneNumber: async () => {
        const phone = await rl.question('📞 Enter your phone number (with country code): ');
        return phone.trim();
      },
      password: async () => {
        const password = await rl.question('🔑 Enter your 2FA password (if enabled): ');
        return password;
      },
      phoneCode: async () => {
        const code = await rl.question('💬 Enter the code you received: ');
        return code.trim();
      },
      onError: (err) => {
        console.error('❌ Error:', err.message);
      },
    });

    console.log('\n✅ Successfully authenticated!');

    // Get session string
    const sessionString = client.session.save() as unknown as string;

    // Save session to file
    const sessionFile = path.join(process.cwd(), 'session.txt');
    await fs.writeFile(sessionFile, sessionString, 'utf-8');

    console.log('\n📝 Session saved to session.txt');
    console.log('\n🔐 Session string (backup - keep this secret):');
    console.log('─'.repeat(50));
    console.log(sessionString);
    console.log('─'.repeat(50));

    // Get user info
    const me = await client.getMe();
    console.log('\n👤 Logged in as:');
    console.log(`   Name: ${me.firstName} ${me.lastName || ''}`);
    console.log(`   Username: @${me.username || 'none'}`);
    console.log(`   Phone: ${me.phone}`);
    console.log(`   User ID: ${me.id}`);

    // Instructions
    console.log('\n📌 Next steps:');
    console.log('   1. Session has been saved to session.txt');
    console.log('   2. The service will automatically use this session file');
    console.log('   3. Keep session.txt secure and never commit it to git');
    console.log('   4. You can now start the Channel Handler Service');

    // Clean up
    rl.close();
    await client.disconnect();
    process.exit(0);
  } catch (error: any) {
    console.error('\n❌ Failed to generate session:', error.message);
    rl.close();
    process.exit(1);
  }
}

// Run the script
generateSession().catch(console.error);