/**
 * Performance measurement utilities
 */

import logger from './logger';

export const measureAsyncPerformance = async <T>(
  functionName: string,
  fn: () => Promise<T>,
  additionalInfo: string = ''
): Promise<T> => {
  const startTime = performance.now();
  try {
    const result = await fn();
    const endTime = performance.now();
    const duration = endTime - startTime;

    // Format based on magnitude
    let formattedTime: string;
    if (duration < 1) {
      // For sub-millisecond times, show microseconds
      formattedTime = `${(duration * 1000).toFixed(3)}μs`;
    } else if (duration < 1000) {
      // For milliseconds (with 3 decimal places for precision)
      formattedTime = `${duration.toFixed(3)}ms`;
    } else {
      // For seconds
      formattedTime = `${(duration / 1000).toFixed(3)}s`;
    }

    logger.debug(`${functionName} completed in ${formattedTime}`, { additionalInfo });
    return result;
  } catch (error) {
    const endTime = performance.now();
    const duration = endTime - startTime;

    // Same formatting logic for errors
    let formattedTime: string;
    if (duration < 1) {
      formattedTime = `${(duration * 1000).toFixed(3)}μs`;
    } else if (duration < 1000) {
      formattedTime = `${duration.toFixed(3)}ms`;
    } else {
      formattedTime = `${(duration / 1000).toFixed(3)}s`;
    }

    logger.warn(`${functionName} failed after ${formattedTime}`, { additionalInfo });
    throw error;
  }
};
