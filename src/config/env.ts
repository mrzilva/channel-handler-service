/**
 * Environment configuration module
 * Strict validation with no defaults - all required variables must be set
 * NO LIMITS - WE ARE IRONMAN!
 */

import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from .env file
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

/**
 * Environment configuration interface
 */
interface EnvConfig {
  // Server
  port: number;
  serviceSecret: string;

  // Database
  databaseFile: string;

  // GraphQL API
  projectId: string;
  apiEndpoint: string;
  apiSystemEndpoint: string;

  // Telegram MTProto
  telegramApiId: number;
  telegramApiHash: string;

  // Logging (only optional field)
  logLevel: string;

  // Admin users (optional - comma-separated list of admin user IDs)
  adminUserIds?: string[];

  // Redis (optional - notifications disabled if not set)
  redisUrl?: string;
  redisNotificationChannel: string;

  // Admin notification via Telegram bot (optional)
  adminNotifyBot?: string;
  adminNotifyChatId?: string;
  adminNotifyThreadId?: string;
}

/**
 * Validate required environment variables
 */
function validateEnvironment(): void {
  const required = [
    'PORT',
    'SERVICE_SECRET',
    'DATABASE_FILE',
    'PROJECT_ID',
    'API_ENDPOINT',
    'API_SYSTEM_ENDPOINT',
    'TELEGRAM_API_ID',
    'TELEGRAM_API_HASH'
  ];

  const missing: string[] = [];
  const invalid: string[] = [];

  // Check for missing variables
  for (const key of required) {
    if (!process.env[key]) {
      missing.push(key);
    }
  }

  // Validate numeric fields
  if (process.env.PORT && isNaN(parseInt(process.env.PORT))) {
    invalid.push('PORT must be a number');
  }

  if (process.env.TELEGRAM_API_ID && isNaN(parseInt(process.env.TELEGRAM_API_ID))) {
    invalid.push('TELEGRAM_API_ID must be a number');
  }

  // Throw error if any issues found
  if (missing.length > 0 || invalid.length > 0) {
    let errorMessage = '\n⚠️  Environment Configuration Error\n';
    errorMessage += '═'.repeat(50) + '\n';

    if (missing.length > 0) {
      errorMessage += '\n❌ Missing required environment variables:\n';
      missing.forEach(key => {
        errorMessage += `   • ${key}\n`;
      });
    }

    if (invalid.length > 0) {
      errorMessage += '\n❌ Invalid environment variables:\n';
      invalid.forEach(msg => {
        errorMessage += `   • ${msg}\n`;
      });
    }

    errorMessage += '\n📝 Please check your .env file and ensure all required variables are set.\n';
    errorMessage += '   See .env.example for the complete list of required variables.\n';
    errorMessage += '═'.repeat(50) + '\n';

    throw new Error(errorMessage);
  }
}

/**
 * Parse and validate environment variables
 * No defaults allowed (except LOG_LEVEL)
 */
function loadConfig(): EnvConfig {
  // Validate first
  validateEnvironment();

  // All required fields - no defaults!
  return {
    // Server configuration
    port: parseInt(process.env.PORT!, 10),
    serviceSecret: process.env.SERVICE_SECRET!,

    // Database
    databaseFile: process.env.DATABASE_FILE!,

    // GraphQL API
    projectId: process.env.PROJECT_ID!,
    apiEndpoint: process.env.API_ENDPOINT!,
    apiSystemEndpoint: process.env.API_SYSTEM_ENDPOINT!,

    // Telegram MTProto
    telegramApiId: parseInt(process.env.TELEGRAM_API_ID!, 10),
    telegramApiHash: process.env.TELEGRAM_API_HASH!,

    // Logging - the ONLY field with a default
    logLevel: process.env.LOG_LEVEL || 'info',

    // Admin users - parse comma-separated list
    adminUserIds: process.env.ADMIN_USER_IDS ?
      process.env.ADMIN_USER_IDS.split(',').map(id => id.trim()) :
      undefined,

    // Redis - optional, notifications disabled if not set
    redisUrl: process.env.REDIS_URL,
    redisNotificationChannel: process.env.REDIS_NOTIFICATION_CHANNEL || 'notifications:user',

    // Admin notification via Telegram bot - optional
    adminNotifyBot: process.env.ADMIN_NOTIFY_BOT,
    adminNotifyChatId: process.env.ADMIN_NOTIFY_CHAT_ID,
    adminNotifyThreadId: process.env.ADMIN_NOTIFY_THREAD_ID,
  };
}

// Export singleton config instance
// This will throw immediately if env is not configured properly
export const config = loadConfig();