/**
 * Authentication operations for Channel Handler Service
 * Handles system authentication to get user tokens
 */

import { gql } from "@apollo/client/core";
import client from "./graphql-client";
import { generateSignature } from "./utils/crypto";
import logger from "../utils/logger";
import {
  AuthSystemMutation,
  AuthSystemMutationVariables,
  RefreshTokenQueryMutation,
  RefreshTokenQueryMutationVariables,
} from "../types/graphql";

/**
 * Login info type
 */
type LoginInfo = {
  accessToken: string;
  refreshToken: string;
  timestamp: number;
};

// Cache for user auth tokens
const loginCache = new Map<number, LoginInfo>();

/**
 * Auth system mutation - gets access/refresh tokens for a user
 */
const authSystemMutation = gql`
  mutation AuthSystem($input: AuthSystemInput!) {
    authSystem(input: $input) {
      accessToken
      refreshToken
    }
  }
`;

/**
 * Refresh token mutation
 */
const refreshTokenMutation = gql`
  mutation RefreshTokenQuery($token: String!) {
    refreshToken(token: $token) {
      accessToken
    }
  }
`;

/**
 * Refresh access token using refresh token
 */
async function refreshAccessToken(
  userId: number,
  refreshToken: string
): Promise<LoginInfo> {
  const result = await client({}).mutate<
    RefreshTokenQueryMutation,
    RefreshTokenQueryMutationVariables
  >({
    mutation: refreshTokenMutation,
    variables: { token: refreshToken },
  });

  const newAccessToken = result.data!.refreshToken.accessToken;

  // Update cache with new access token but keep the same refresh token
  const loginData = {
    accessToken: newAccessToken,
    refreshToken,
    timestamp: Date.now(),
  };
  loginCache.set(userId, loginData);

  logger.info(`Refreshed access token for user ${userId}`);
  return loginData;
}

/**
 * Do authentication for a user using system signature
 */
export async function doAuth(
  userId: number,
  refreshToken?: string
): Promise<LoginInfo> {
  const data = `tguser-${userId}-0`;

  try {
    const signature = await generateSignature(data);

    const result = await client({ accessToken: undefined, systemSign: true })
      .mutate<AuthSystemMutation, AuthSystemMutationVariables>({
        mutation: authSystemMutation,
        variables: {
          input: {
            data,
            signature,
          },
        },
      })
      .catch((error) => {
        logger.error(
          `Auth mutation failed for user ${userId}: ${error.message}`
        );
        console.log(error);
        throw error;
      });

    const accessToken = result.data!.authSystem.accessToken;
    const newRefreshToken = result.data!.authSystem.refreshToken;

    const loginData = {
      accessToken,
      refreshToken: newRefreshToken,
      timestamp: Date.now(),
    };

    loginCache.set(userId, loginData);
    logger.info(`Authenticated user ${userId}`);

    return loginData;
  } catch (error: any) {
    // If token expired and we have refresh token, try to refresh
    if (error?.message?.includes("token expired") && refreshToken) {
      logger.info(`Token expired for user ${userId}, refreshing...`);
      return await refreshAccessToken(userId, refreshToken);
    }
    console.error("Authentication failed for user:", userId, error);

    throw error;
  }
}

/**
 * Get login info for a user - checks cache first
 */
export async function getLoginInfo(userId: number): Promise<LoginInfo> {
  console.log("Getting login info for user:", userId);
  let loginInfo = loginCache.get(userId);

  if (loginInfo) {
    console.log("Found cached login info for user:", userId);
    return loginInfo;
  }
  console.log("No cached login info for user:", userId);
  // No cached token, do authentication
  return await doAuth(userId);
}

/**
 * Clear old tokens from cache (2 hours old)
 */
export function clearLoginInfoCache(): void {
  const now = Date.now();
  for (const [userId, loginInfo] of loginCache.entries()) {
    if (now - loginInfo.timestamp > 2 * 60 * 60 * 1000) {
      loginCache.delete(userId);
      logger.debug(`Cleared expired auth cache for user ${userId}`);
    }
  }
}

/**
 * Clear specific user from cache (for retry scenarios)
 */
export function clearUserAuth(userId: number): void {
  loginCache.delete(userId);
}
