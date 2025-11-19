#!/usr/bin/env ts-node

/**
 * Environment Configuration Checker
 * Validates that all required environment variables are set
 * Run: pnpm check-env
 */

import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// Get __dirname equivalent for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env file
const envPath = path.resolve(__dirname, '../.env');
dotenv.config({ path: envPath });

// Define required variables
const REQUIRED_VARS = [
  { key: 'PORT', type: 'number', description: 'Server port' },
  { key: 'SERVICE_SECRET', type: 'string', description: 'Service authentication secret' },
  { key: 'DATABASE_FILE', type: 'string', description: 'SQLite database file path' },
  { key: 'PROJECT_ID', type: 'string', description: 'GraphQL project ID' },
  { key: 'API_ENDPOINT', type: 'string', description: 'Public GraphQL endpoint' },
  { key: 'API_SYSTEM_ENDPOINT', type: 'string', description: 'System GraphQL endpoint' },
  { key: 'ADMIN_USER_IDS', type: 'string', description: 'Comma-separated list of admin user IDs' },
  { key: 'TELEGRAM_API_ID', type: 'number', description: 'Telegram API ID from my.telegram.org' },
  { key: 'TELEGRAM_API_HASH', type: 'string', description: 'Telegram API Hash from my.telegram.org' }
];

const OPTIONAL_VARS = [
  { key: 'LOG_LEVEL', type: 'string', description: 'Logging level (default: info)', default: 'info' }
];

// Check if .env file exists
if (!fs.existsSync(envPath)) {
  console.error('\n❌ .env file not found!');
  console.error(`   Expected at: ${envPath}`);
  console.error('   Create one from .env.example:');
  console.error('   cp .env.example .env\n');
  process.exit(1);
}

console.log('\n🔍 Channel Handler Service - Environment Check\n');
console.log('═'.repeat(60));

let hasErrors = false;
const errors: string[] = [];
const warnings: string[] = [];

// Check required variables
console.log('\n📋 Required Variables:\n');

for (const varDef of REQUIRED_VARS) {
  const value = process.env[varDef.key];
  const exists = value !== undefined && value !== '';

  if (!exists) {
    console.log(`   ❌ ${varDef.key.padEnd(25)} - MISSING`);
    errors.push(`${varDef.key}: ${varDef.description}`);
    hasErrors = true;
  } else {
    // Type validation
    if (varDef.type === 'number' && isNaN(parseInt(value))) {
      console.log(`   ⚠️  ${varDef.key.padEnd(25)} - INVALID (must be a number)`);
      errors.push(`${varDef.key}: Must be a valid number`);
      hasErrors = true;
    } else {
      // Mask sensitive values
      let displayValue = value;
      if (varDef.key.includes('SECRET') || varDef.key.includes('HASH')) {
        displayValue = value.substring(0, 4) + '****' + value.substring(value.length - 4);
      } else if (varDef.key === 'TELEGRAM_API_ID') {
        displayValue = value.substring(0, 3) + '****';
      }
      console.log(`   ✅ ${varDef.key.padEnd(25)} - ${displayValue}`);
    }
  }
}

// Check optional variables
console.log('\n📋 Optional Variables:\n');

for (const varDef of OPTIONAL_VARS) {
  const value = process.env[varDef.key];
  const exists = value !== undefined && value !== '';

  if (!exists) {
    console.log(`   ℹ️  ${varDef.key.padEnd(25)} - Using default: ${varDef.default}`);
  } else {
    console.log(`   ✅ ${varDef.key.padEnd(25)} - ${value}`);
  }
}

// Check session file
console.log('\n📋 Session Status:\n');
const sessionPath = path.resolve(__dirname, '../session.txt');
if (fs.existsSync(sessionPath)) {
  const stats = fs.statSync(sessionPath);
  console.log(`   ✅ session.txt              - Found (${stats.size} bytes)`);
} else {
  console.log(`   ℹ️  session.txt              - Not found (run 'pnpm generate-session')`);
  warnings.push('Telegram session not generated yet. Run "pnpm generate-session" to create one.');
}

// Summary
console.log('\n' + '═'.repeat(60));

if (hasErrors) {
  console.log('\n❌ Configuration Check Failed!\n');
  console.log('Missing or invalid variables:');
  errors.forEach(error => console.log(`   • ${error}`));
  console.log('\nPlease update your .env file with the required values.');
  console.log('See .env.example for reference.\n');
  process.exit(1);
} else {
  console.log('\n✅ Configuration Check Passed!\n');

  if (warnings.length > 0) {
    console.log('⚠️  Warnings:');
    warnings.forEach(warning => console.log(`   • ${warning}`));
    console.log('');
  }

  console.log('Your environment is properly configured.');
  console.log('Ready to start the Channel Handler Service!\n');
  process.exit(0);
}