/**
 * Winston logger configuration
 * Provides structured logging with file rotation
 */

import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import { config } from '../config/env';

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json(),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    // Handle case where message is an object
    const msgStr = typeof message === 'object' ? JSON.stringify(message) : message;
    return `${timestamp} [${level.toUpperCase()}]: ${msgStr} ${
      Object.keys(meta).length ? JSON.stringify(meta, null, 2) : ''
    }`;
  })
);

// Console format with colors
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    // Handle case where message is an object
    const msgStr = typeof message === 'object' ? JSON.stringify(message) : message;
    return `${timestamp} [${level}]: ${msgStr} ${
      Object.keys(meta).length ? JSON.stringify(meta, null, 2) : ''
    }`;
  })
);

// Create logs directory
const logsDir = path.join(__dirname, '../../logs');

// Configure daily rotate file transport
const fileRotateTransport = new DailyRotateFile({
  filename: path.join(logsDir, 'channel-handler-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '14d',
  format: logFormat
});

// Create Winston logger instance
const logger = winston.createLogger({
  level: config.logLevel || 'info',
  format: logFormat,
  defaultMeta: { service: 'channel-handler' },
  transports: [
    // File transport with rotation
    fileRotateTransport,

    // Error log file
    new winston.transports.File({
      filename: path.join(logsDir, 'error.log'),
      level: 'error'
    }),

    // Console transport for development
    new winston.transports.Console({
      format: consoleFormat
    })
  ]
});

// Export logger instance
export default logger;