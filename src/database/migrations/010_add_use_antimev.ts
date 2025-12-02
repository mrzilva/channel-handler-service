/**
 * Migration: Add useAntiMev toggle
 * Allows users to enable/disable anti-MEV protection independently of antimevTip value
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '010',
  name: 'add_use_antimev',

  up: async (db) => {
    return new Promise((resolve, reject) => {
      db.run(`
        ALTER TABLE tasks ADD COLUMN use_antimev INTEGER DEFAULT 0
      `, (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  },

  down: async (db) => {
    // SQLite doesn't support DROP COLUMN directly
    // Would require table recreation, leaving as placeholder
    return new Promise((resolve) => {
      resolve();
    });
  }
};

export default migration;
