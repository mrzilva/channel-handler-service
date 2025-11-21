import { randomUUID } from "crypto";
import logger from "../../utils/logger";
// import { admins } from "../commands/admin/commands/whitelist";
// top level, sub failai naudoja
import dotenv from "dotenv";
//read from env
dotenv.config();

const logAllRequests = process.env.LOG_ALL === "true";
const environment = process.env.ENVIROMENT || "production";
const logAllResponses = environment.includes("dev");


type LogEntry = {
  functionName: string;
  inputs: any;
  timestamp: number;
};

type RequestContext = {
  userId: number;
  operations: LogEntry[];
  startTime: number;
};

/**
 * GraphQL Logger utility for tracking GraphQL operations
 * Logs are only output for admin users and only after request completion
 */
class GraphQLLogger {
  private requests: Map<string, RequestContext> = new Map();

  /**
   * Start tracking a new GraphQL request
   * @param userId User ID making the request
   * @returns Request ID for tracking
   */
  startRequest(userId: number): string {
    const requestId = randomUUID();
    this.requests.set(requestId, {
      userId,
      operations: [],
      startTime: Date.now(),
    });
    return requestId;
  }

  /**
   * Log a GraphQL operation during the request
   * @param requestId Request ID to track
   * @param functionName Name of the function being called
   * @param inputs Input parameters to the function
   */
  logOperation(requestId: string, functionName: string, inputs: any): void {
    const request = this.requests.get(requestId);
    if (!request) return;

    request.operations.push({
      functionName,
      inputs,
      timestamp: Date.now(),
    });
  }

  /**
   * Log the result of a GraphQL operation
   * @param userId User ID making the request
   * @param functionName Name of the function that was called
   * @param result The result from the GraphQL operation
   */
  logResult(userId: number, functionName: string, result: any): void {
    // Log results for admin users or when LOG_ALL is true
    // if (admins.includes(userId.toString()) || logAllResponses) {
    logger.debug(`GraphQL Result for user ${userId} - ${functionName}:`, {
      data: result?.data,
      errors: result?.errors,
      extensions: result?.extensions,
    });
    // }
  }

  /**
   * Complete the request and output logs if user is admin
   * @param requestId Request ID to complete
   * @returns Time taken to complete the request in ms
   */
  endRequest(requestId: string): number | undefined {
    const request = this.requests.get(requestId);
    if (!request) return;

    const endTime = Date.now();
    const duration = endTime - request.startTime;

    // Always log operations for admin users
    // if (admins.includes(request.userId.toString()) || logAllRequests) {
    logger.debug(`GraphQL Request Log for user ${request.userId} (took ${duration}ms):`, {
      operations: request.operations,
      totalTime: duration,
    });
    // }

    // Remove the request from tracking
    this.requests.delete(requestId);
    return duration;
  }

  /**
   * Wrapper function for GraphQL operations to automatically log them
   * @param userId User ID making the request
   * @param functionName Name of the function being called
   * @param inputs Input parameters to the function
   * @param operation The actual GraphQL operation function
   * @returns Result of the operation
   */
  async trackOperation<T>(userId: number, functionName: string, inputs: any, operation: () => Promise<T>): Promise<T> {
    const requestId = this.startRequest(userId);
    this.logOperation(requestId, functionName, inputs);

    try {
      const result = await operation();
      this.endRequest(requestId);
      return result;
    } catch (error: any) {
      this.logOperation(requestId, `${functionName}:ERROR`, { error });
      this.endRequest(requestId);

      // Attach operation details to the error for better error notifications
      if (error && typeof error === 'object') {
        error._graphqlOperation = {
          functionName,
          inputs,
          userId
        };
      }

      throw error;
    }
  }
}

// Export a singleton instance
const graphqlLogger = new GraphQLLogger();
export default graphqlLogger;
