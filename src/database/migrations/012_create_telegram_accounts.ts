/**
 * Migration: Create telegram_accounts table
 * Enables multi-account support for redundancy and load distribution
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '012',
  name: 'create_telegram_accounts',

  up: async (db) => {
    return new Promise((resolve, reject) => {
      // Create telegram_accounts table
      db.run(`
        CREATE TABLE IF NOT EXISTS telegram_accounts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          uuid TEXT UNIQUE NOT NULL,
          account_name TEXT UNIQUE NOT NULL,
          phone_number TEXT UNIQUE NOT NULL,
          session_string TEXT NOT NULL,
          api_id INTEGER NOT NULL,
          api_hash TEXT NOT NULL,
          is_active INTEGER DEFAULT 1,
          is_connected INTEGER DEFAULT 0,
          last_connected_at DATETIME,
          last_disconnect_reason TEXT,
          messages_processed INTEGER DEFAULT 0,
          added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          added_by TEXT
        )
      `, (err) => {
        if (err) {
          reject(err);
          return;
        }

        // Create index for active/connected lookups
        db.run(`
          CREATE INDEX IF NOT EXISTS idx_accounts_active
          ON telegram_accounts(is_active, is_connected)
        `, (err) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        });
      });
    });
  },

  down: async (db) => {
    return new Promise((resolve, reject) => {
      db.run(`DROP TABLE IF EXISTS telegram_accounts`, (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }
};

export default migration;
