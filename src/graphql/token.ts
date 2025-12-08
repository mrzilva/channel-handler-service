/**
 * Module for GraphQL token operations.
 * Handles fetching token information via GraphQL queries.
 */

import { gql } from "@apollo/client/core";
import client from "./graphql-client";
import { getLoginInfo } from "./auth";

import ErrorHandler from "./utils/errorHandler";
import { TokenQuery, TokenQueryVariables } from "../types/graphql";
import { measureAsyncPerformance } from "../utils/performance";

const WrappedSOL = "So11111111111111111111111111111111111111112";

const errorHandler = new ErrorHandler();


const getTokenQuery = gql`
  query Token($tokenIn: String!, $tokenOut: String!) {
    lpPair(tokenIn: $tokenIn, tokenOut: $tokenOut) {
      quoteToken {
        id
        mint
        name
        symbol
      }
    }
  }
`;


export const getToken = async (userId: number, tokenOut: string) => {
  return measureAsyncPerformance(
    'getToken',
    async () => {
      const operation = async () => {
        const { accessToken } = await getLoginInfo(userId);

        const result = await client({ accessToken, userId }).query<TokenQuery, TokenQueryVariables>({
          query: getTokenQuery,
          variables: {
            tokenIn: WrappedSOL,
            tokenOut,
          },
          fetchPolicy: 'no-cache',
        });

        return result.data.lpPair.quoteToken;
      };

      return errorHandler.withErrorHandling(userId, operation);
    },
    `userId=${userId}, token=${tokenOut}`
  );
};
