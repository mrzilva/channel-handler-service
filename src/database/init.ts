/**
 * Database initialization with migration support
 * Initializes SQLite database and runs migrations
 */

import sqlite3 from 'sqlite3';
import path from 'path';
import { config } from '../config/env';
import logger from '../utils/logger';
import { runMigrations } from './migrationRunner';

// Database instance
let db: sqlite3.Database | null = null;

/**
 * Initialize SQLite database
 * Creates connection and runs migrations
 */
export async function initDatabase(): Promise<sqlite3.Database> {
  return new Promise((resolve, reject) => {
    const dbPath = path.resolve(config.databaseFile);

    logger.info(`Initializing database at ${dbPath}`);

    // Enable verbose mode for debugging
    sqlite3.verbose();

    // Create database connection
    db = new sqlite3.Database(dbPath, async (err) => {
      if (err) {
        logger.error('Failed to connect to database', err);
        reject(err);
        return;
      }

      logger.info('Connected to SQLite database');

      try {
        // Enable foreign keys
        await runQuery(db!, 'PRAGMA foreign_keys = ON');

        // Set performance optimizations
        await setJournalMode(); // WAL mode for better concurrency
        await setCacheSize(); // Large cache for better read performance

        // Run migrations
        await runMigrations(db!);

        logger.info('Database initialization complete');
        resolve(db!);
      } catch (error) {
        logger.error('Failed to initialize database', error);
        reject(error);
      }
    });
  });
}

/**
 * Helper function to run a query
 */
function runQuery(database: sqlite3.Database, sql: string): Promise<void> {
  return new Promise((resolve, reject) => {
    database.run(sql, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

/**
 * Set SQLite cache size for better performance
 * @param sizeInPages - Cache size in pages (default: 200000 = ~800MB)
 * 25600 pages = ~100MB (1 page = 4KB)
 * 12800 pages = ~50MB
 */
async function setCacheSize(sizeInPages: number = 12800): Promise<boolean> {
  const sqlquery = `PRAGMA cache_size = ${sizeInPages}`;
  return new Promise((resolve, reject) => {
    db!.run(sqlquery, (err) => {
      if (err) {
        logger.error('setCacheSize error', { err });
        reject(false);
      } else {
        logger.info(`Cache size set to ${sizeInPages} pages`);
        resolve(true);
      }
    });
  });
}

/**
 * Set SQLite journal mode to WAL for better concurrency
 */
async function setJournalMode(): Promise<boolean> {
  const sqlquery = `PRAGMA journal_mode=WAL`;
  return new Promise((resolve, reject) => {
    db!.run(sqlquery, (err) => {
      if (err) {
        logger.error('setJournalMode error', { err });
        reject(false);
      } else {
        logger.info('Journal mode set to WAL');
        resolve(true);
      }
    });
  });
}

/**
 * Get database instance
 * Throws error if database is not initialized
 */
export function getDatabase(): sqlite3.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return db;
}

/**
 * Close database connection
 * Performs WAL checkpoint and ensures data integrity before closing
 */
export async function closeDatabase(): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (!db) {
      resolve();
      return;
    }

    // Perform WAL checkpoint and set synchronous mode before closing
    db.exec('PRAGMA wal_checkpoint(FULL); PRAGMA synchronous = FULL;', (err) => {
      if (err) {
        logger.error('Error during WAL checkpoint', err);
        reject(err);
        return;
      }

      db!.close((err) => {
        if (err) {
          logger.error('Error closing database', err);
          reject(err);
        } else {
          logger.info('Database connection closed');
          db = null;
          resolve();
        }
      });
    });
  });
}

/**
 * Check if database is connected
 */
export function isDatabaseConnected(): boolean {
  return db !== null;
}

/**
 * Promisified database helper - get all rows
 */
export function dbAll(sql: string, params: any[] = []): Promise<any[]> {
  const database = getDatabase();
  return new Promise((resolve, reject) => {
    database.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
}

/**
 * Promisified database helper - get single row
 */
export function dbGet(sql: string, params: any[] = []): Promise<any> {
  const database = getDatabase();
  return new Promise((resolve, reject) => {
    database.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

/**
 * Promisified database helper - run statement
 */
export function dbRun(sql: string, params: any[] = []): Promise<sqlite3.RunResult> {
  const database = getDatabase();
  return new Promise((resolve, reject) => {
    database.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}