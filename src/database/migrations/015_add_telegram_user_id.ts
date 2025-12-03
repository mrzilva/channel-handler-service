/**
 * Migration: Add telegram_user_id column
 * Store Telegram user ID for proper same-user session detection
 * User ID is the correct way to identify same Telegram user (not phone number)
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '015',
  name: 'add_telegram_user_id',

  up: async (db) => {
    return new Promise((resolve, reject) => {
      // Add telegram_user_id column
      db.run(`
        ALTER TABLE telegram_accounts ADD COLUMN telegram_user_id TEXT
      `, (err) => {
        if (err) {
          reject(err);
          return;
        }

        // Create index for faster lookups by user ID
        db.run(`
          CREATE INDEX IF NOT EXISTS idx_accounts_telegram_user_id
          ON telegram_accounts(telegram_user_id)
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
      // SQLite doesn't support DROP COLUMN directly
      // We need to recreate the table without the column
      db.run(`
        CREATE TABLE telegram_accounts_backup AS SELECT
          id, uuid, account_name, phone_number, session_string,
          api_id, api_hash, is_active, is_connected, last_connected_at,
          last_disconnect_reason, messages_processed, added_at, added_by
        FROM telegram_accounts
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
            CREATE TABLE telegram_accounts (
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

            db.run(`
              INSERT INTO telegram_accounts SELECT * FROM telegram_accounts_backup
            `, (err) => {
              if (err) {
                reject(err);
                return;
              }

              db.run(`DROP TABLE telegram_accounts_backup`, (err) => {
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
    });
  }
};

export default migration;
