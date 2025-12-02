/**
 * Migration: Allow multiple sessions per phone number
 * Telegram supports multiple concurrent sessions for the same phone number
 * Remove UNIQUE constraint from phone_number to allow this
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '014',
  name: 'allow_multiple_sessions_per_phone',

  up: async (db) => {
    return new Promise((resolve, reject) => {
      // SQLite doesn't support dropping constraints directly
      // We need to recreate the table without the phone_number UNIQUE constraint

      db.run(`
        -- Create new table structure without phone_number UNIQUE constraint
        CREATE TABLE telegram_accounts_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          uuid TEXT UNIQUE NOT NULL,
          account_name TEXT UNIQUE NOT NULL,
          phone_number TEXT NOT NULL,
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

        // Copy data from old table to new
        db.run(`
          INSERT INTO telegram_accounts_new
          SELECT * FROM telegram_accounts
        `, (err) => {
          if (err) {
            reject(err);
            return;
          }

          // Drop old table
          db.run(`DROP TABLE telegram_accounts`, (err) => {
            if (err) {
              reject(err);
              return;
            }

            // Rename new table to original name
            db.run(`
              ALTER TABLE telegram_accounts_new RENAME TO telegram_accounts
            `, (err) => {
              if (err) {
                reject(err);
                return;
              }

              // Recreate index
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
        });
      });
    });
  },

  down: async (db) => {
    return new Promise((resolve, reject) => {
      // Revert: add back UNIQUE constraint on phone_number
      db.run(`
        CREATE TABLE telegram_accounts_new (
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

        db.run(`
          INSERT INTO telegram_accounts_new
          SELECT * FROM telegram_accounts
        `, (err) => {
          if (err) {
            reject(err);
            return;
          }

          db.run(`DROP TABLE telegram_accounts`, (err) => {
            if (err) {
              reject(err);
              return;
            }

            db.run(`
              ALTER TABLE telegram_accounts_new RENAME TO telegram_accounts
            `, (err) => {
              if (err) {
                reject(err);
                return;
              }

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
        });
      });
    });
  }
};

export default migration;
