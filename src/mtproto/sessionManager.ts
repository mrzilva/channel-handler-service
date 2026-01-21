/**
 * Session Manager
 * Handles Telegram session persistence and management
 */

import { StringSession } from 'teleproto/sessions';
import fs from 'fs/promises';
import path from 'path';
import logger from '../utils/logger';

class SessionManager {
  private sessionFile: string;

  constructor(sessionFile?: string) {
    this.sessionFile = sessionFile || path.join(process.cwd(), 'session.txt');
  }

  /**
   * Load session from file
   */
  async loadSession(): Promise<string> {
    try {
      const sessionString = await fs.readFile(this.sessionFile, 'utf-8');
      logger.info('Loaded existing Telegram session from file');
      return sessionString.trim();
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        logger.info('No existing session file found');
        return '';
      }
      logger.error('Failed to load session from file', error);
      return '';
    }
  }

  /**
   * Save session to file
   */
  async saveSession(sessionString: string): Promise<void> {
    try {
      await fs.writeFile(this.sessionFile, sessionString, 'utf-8');
      logger.info(`Session saved to ${this.sessionFile}`);
    } catch (error) {
      logger.error('Failed to save session to file', error);
      throw error;
    }
  }

  /**
   * Clear stored session
   */
  async clearSession(): Promise<void> {
    try {
      await fs.unlink(this.sessionFile);
      logger.info('Session file deleted');
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        logger.error('Failed to delete session file', error);
      }
    }
  }

  /**
   * Check if session file exists
   */
  async sessionExists(): Promise<boolean> {
    try {
      await fs.access(this.sessionFile);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Create StringSession instance
   */
  createStringSession(sessionString?: string): StringSession {
    return new StringSession(sessionString || '');
  }
}

export const sessionManager = new SessionManager();