/**
 * Session Manager
 * Handles Telegram session persistence and management
 * Sessions are stored in sessions/ directory with format: tl_{accountId}.session
 */

import { StringSession } from 'teleproto/sessions';
import fs from 'fs/promises';
import path from 'path';
import { ts } from '../utils/timestamp';

const SESSIONS_DIR = path.join(process.cwd(), 'sessions');

/**
 * Get session file path for an account
 */
function getSessionPath(accountId: string): string {
  return path.join(SESSIONS_DIR, `tl_${accountId}.session`);
}

/**
 * Load session from file for a specific account
 */
export async function loadSession(accountId: string): Promise<string> {
  const sessionPath = getSessionPath(accountId);

  try {
    const sessionString = await fs.readFile(sessionPath, 'utf-8');
    console.log(`[${ts()}] Loaded session for account ${accountId}`);
    return sessionString.trim();
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      console.log(`[${ts()}] No session file found for account ${accountId}`);
      return '';
    }
    console.error(`[${ts()}] Failed to load session for ${accountId}:`, error);
    return '';
  }
}

/**
 * Save session to file for a specific account
 */
export async function saveSession(accountId: string, sessionString: string): Promise<void> {
  const sessionPath = getSessionPath(accountId);

  try {
    // Ensure sessions directory exists
    await fs.mkdir(SESSIONS_DIR, { recursive: true });

    await fs.writeFile(sessionPath, sessionString, 'utf-8');
    console.log(`[${ts()}] Session saved for ${accountId} to ${sessionPath}`);
  } catch (error) {
    console.error(`[${ts()}] Failed to save session for ${accountId}:`, error);
    throw error;
  }
}

/**
 * Check if session file exists for an account
 */
export async function sessionExists(accountId: string): Promise<boolean> {
  const sessionPath = getSessionPath(accountId);

  try {
    await fs.access(sessionPath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Create StringSession instance
 */
export function createStringSession(sessionString?: string): StringSession {
  return new StringSession(sessionString || '');
}