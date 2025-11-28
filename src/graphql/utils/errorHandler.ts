import { ApolloError } from "@apollo/client/core";
import { getLoginInfo, doAuth, clearUserAuth } from "../auth";
import logger from "../../utils/logger";

type ErrorType = "NETWORK" | "AUTH" | "GRAPHQL" | "UNKNOWN";

class ErrorHandler {
  /**
   * Static method for handling system errors (errors from functions without userId)
   * Only logs the error without sending messages or attempting retries
   * @param fn Function to execute
   * @param errorMessage Base message to log with the error
   * @returns The function result (throws error after logging if an error occurs)
   */
  static async withSystemErrorHandling<T>(
    fn: () => Promise<T>,
    errorMessage: string
  ): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      // Extract traceId if available
      const traceId = ErrorHandler.extractTraceId(error);
      logger.error(
        `${fn.name} ${errorMessage}: ${error}${
          traceId ? ` [TraceID: ${traceId}]` : ""
        }`
      );
      throw error;
    }
  }

  /**
   * Extract traceId from error object if available
   * @param error The error object to extract traceId from
   * @returns The traceId if found, undefined otherwise
   */
  static extractTraceId(error: any): string | undefined {
    if (!error) return undefined;

    // Check if traceId is directly on the error object
    if (error.trace_id) return error.trace_id;

    // Check GraphQL errors
    if (error.graphQLErrors && error.graphQLErrors.length > 0) {
      const graphQLError = error.graphQLErrors[0];

      // Check extensions.trace_id
      if (graphQLError.extensions?.trace_id) {
        return graphQLError.extensions.trace_id;
      }

      // Check extensions.details
      if (graphQLError.extensions?.details?.trace_id) {
        return graphQLError.extensions.details.trace_id;
      }

      // Check extensions object directly
      if (typeof graphQLError.extensions === "object") {
        return graphQLError.extensions.trace_id;
      }
    }

    return undefined;
  }

  private maxRetries: number;
  private retryDelay: number;

  constructor(maxRetries = 3, retryDelay = 1000) {
    this.maxRetries = maxRetries;
    this.retryDelay = retryDelay;
  }

  /**
   * Extract error details including traceId from GraphQL errors
   * @param error The error object to extract details from
   * @returns Object containing error details and traceId if available
   */
  private extractErrorDetails(error: any): {
    message: string;
    traceId?: string;
    details?: any;
  } {
    const details: any = {};
    let traceId = ErrorHandler.extractTraceId(error);
    let message = error.message || "Unknown error";

    if (error.graphQLErrors && error.graphQLErrors.length > 0) {
      const graphQLError = error.graphQLErrors[0];

      // Extract details from extensions
      if (graphQLError.extensions) {
        details.code = graphQLError.extensions.code;
        details.path = graphQLError.path;
        details.extensions = graphQLError.extensions;
      }

      // Use GraphQL error message if available
      if (graphQLError.message) {
        message = graphQLError.message;
      }
    }

    return { message, traceId, details };
  }

  private classifyError(error: any): ErrorType {
    if (error.networkError) {
      if (
        error.networkError?.statusCode == 401 ||
        error.message?.includes("INVALID_AUTH")
      )
        return "AUTH";

      const { message, traceId } = this.extractErrorDetails(error);
      logger.error(
        `Network error: ${message}${traceId ? ` [TraceID: ${traceId}]` : ""}`
      );

      // Attach traceId to the error object for later use
      if (traceId) {
        error.trace_id = traceId;
      }

      return "NETWORK";
    }

    if (error.graphQLErrors) {
      for (const graphQLError of error.graphQLErrors) {
        if (graphQLError.extensions?.code === "UNAUTHENTICATED") {
          return "AUTH";
        }
      }

      const { message, traceId, details } = this.extractErrorDetails(error);
      logger.error(
        `GraphQL error: ${message}${
          traceId ? ` [TraceID: ${traceId}]` : ""
        }, ` + `Details: ${JSON.stringify(error, null, 2)}`
      ); //error.graphQLErrors

      // Attach traceId to the error object for later use
      if (traceId) {
        error.trace_id = traceId;
      }

      return "GRAPHQL";
    }

    logger.error(`Unknown error: ${error.message}`);
    return "UNKNOWN";
  }

  private async handleAuthError(
    userId: number,
    error: any,
    operation: Function
  ) {
    const traceId = ErrorHandler.extractTraceId(error);
    logger.error(
      `Handling auth error${
        traceId ? ` [TraceID: ${traceId}]` : ""
      }, attempting token refresh...`
    );

    // Clear existing cached token first
    clearUserAuth(userId);

    try {
      // Get fresh login info and try with refresh token if available
      const loginInfo = await getLoginInfo(userId);
      if (loginInfo?.refreshToken) {
        // Attempt to refresh using existing refresh token
        await doAuth(userId, loginInfo.refreshToken);
      } else {
        // Full re-authentication
        await doAuth(userId);
      }
      // Retry operation - it will get new token from cache via getLoginInfo
      return await operation();
    } catch (refreshError) {
      logger.error("Token refresh failed, attempting full re-auth:", {
        refreshError,
      });
      // If refresh fails, do full re-authentication
      clearUserAuth(userId);
      await doAuth(userId);
      // Retry operation with fresh token
      return await operation();
    }
  }

  private async handleNetworkError(
    error: any,
    operation: Function,
    retryCount: number
  ) {
    const traceId = ErrorHandler.extractTraceId(error);

    if (retryCount < this.maxRetries) {
      logger.error(
        `Network error${traceId ? ` [TraceID: ${traceId}]` : ""}, retrying (${
          retryCount + 1
        }/${this.maxRetries})...`
      );
      await new Promise((resolve) => setTimeout(resolve, this.retryDelay));
      return await operation();
    }

    throw error;
  }

  public async withErrorHandling<T>(
    userId: number,
    operation: (...args: any[]) => T,
    retryCount = 0
  ): Promise<T> {
    try {
      return await operation();
    } catch (error: any) {
      // Explicitly type error as any to allow property access
      const errorType = this.classifyError(error);

      switch (errorType) {
        case "AUTH":
          return this.handleAuthError(userId, error, operation).catch(
            (authError) => {
              authError.userId = userId;
              authError.trace_id = ErrorHandler.extractTraceId(authError);
              throw authError;
            }
          );
        case "NETWORK":
          return this.handleNetworkError(error, operation, retryCount).catch(
            (networkError) => {
              networkError.userId = userId;
              networkError.trace_id = ErrorHandler.extractTraceId(networkError);
              throw networkError;
            }
          );
        default:
          // Ensure traceId is preserved when throwing the error
          const traceId = ErrorHandler.extractTraceId(error);
          if (traceId && !error.trace_id) {
            error.trace_id = traceId;
          }
          error.userId = userId;
          throw error;
      }
    }
  }
}

export default ErrorHandler;
