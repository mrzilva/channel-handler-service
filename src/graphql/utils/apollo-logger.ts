import { ApolloClient, NormalizedCacheObject } from "@apollo/client/core";
import graphqlLogger from "../../utils/graphql-logger";

/**
 * Wraps an Apollo client operation with logging
 * @param userId User ID making the request
 * @param functionName Name of the function/operation
 * @param inputs Input parameters
 * @param operation Function that executes the Apollo operation
 * @returns Result of the operation
 */
export async function withLogging<T>(userId: number, functionName: string, inputs: any, operation: () => Promise<T>): Promise<T> {
  return graphqlLogger.trackOperation(userId, functionName, inputs, operation);
}

/**
 * Creates a wrapped version of the Apollo client that logs operations
 * @param client Original Apollo client
 * @param userId User ID making the request
 * @returns Wrapped Apollo client with logging
 */
export function createLoggingClient(client: ApolloClient<NormalizedCacheObject>, userId: number) {
  // Create a proxy that intercepts method calls
  return new Proxy(client, {
    get(target, prop, receiver) {
      const originalProperty = Reflect.get(target, prop, receiver);

      // If it's a function we want to wrap (query, mutate)
      if (typeof originalProperty === "function" && ["query", "mutate"].includes(prop.toString())) {
        return async function (...args: any[]) {
          // Should be changed to:
          const document = args[0]?.query || args[0]?.mutation;
          const operationName = document?.definitions?.[0]?.name?.value || "Unknown";
          const variables = args[0]?.variables || {};

          return graphqlLogger.trackOperation(
            userId, 
            `${prop.toString()}:${operationName}`, 
            variables, 
            async () => {
              const result = await originalProperty.apply(target, args);
              // Log the result before returning it
              graphqlLogger.logResult(userId, `${prop.toString()}:${operationName}`, result);
              return result;
            }
          );
        };
      }

      return originalProperty;
    },
  });
}
