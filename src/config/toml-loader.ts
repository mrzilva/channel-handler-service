/**
 * TOML configuration loader
 * Loads accounts and channels from TOML files
 */

import * as fs from 'fs';
import * as path from 'path';
import * as toml from 'toml';

export interface Account {
  id: string;
  phone: string;
  api_id: number;
  api_hash: string;
}

export interface Channel {
  id: number;
  label: string;
}

interface AccountsConfig {
  accounts: Account[];
}

interface ChannelsConfig {
  channels: Channel[];
}

const CONFIG_DIR = path.join(process.cwd(), 'config');

/**
 * Load accounts from accounts.toml
 */
export function loadAccounts(filterAccountId?: string): Account[] {
  const accountsPath = path.join(CONFIG_DIR, 'accounts.toml');

  if (!fs.existsSync(accountsPath)) {
    throw new Error(`Accounts configuration not found: ${accountsPath}`);
  }

  const content = fs.readFileSync(accountsPath, 'utf-8');
  const data = toml.parse(content) as AccountsConfig;

  let accounts = data.accounts || [];

  if (filterAccountId) {
    accounts = accounts.filter(a => a.id === filterAccountId);
  }

  return accounts;
}

/**
 * Load channels from channels.toml
 */
export function loadChannels(): Channel[] {
  const channelsPath = path.join(CONFIG_DIR, 'channels.toml');

  if (!fs.existsSync(channelsPath)) {
    return []; // Empty list if no channels configured
  }

  const content = fs.readFileSync(channelsPath, 'utf-8');
  const data = toml.parse(content) as ChannelsConfig;

  return data.channels || [];
}

/**
 * Check if channel ID is in monitored list
 */
export function isChannelMonitored(channelId: number, channels: Channel[]): boolean {
  return channels.some(ch => ch.id === channelId);
}

/**
 * Get channel label by ID
 */
export function getChannelLabel(channelId: number, channels: Channel[]): string | undefined {
  return channels.find(ch => ch.id === channelId)?.label;
}
