import dotenv from "dotenv";
import WebSocket from "ws";

import { ApolloClient, InMemoryCache, split, HttpLink, ApolloLink } from "@apollo/client/core";
import { createLoggingClient } from "./utils/apollo-logger";
import { createClient } from "graphql-ws";
import { getMainDefinition } from "@apollo/client/utilities";
import { GraphQLWsLink } from "./utils/apollo-fix";
import { generateSignature } from "./utils/crypto";
import logger from "../utils/logger";

//read from env
dotenv.config();

if (!process.env.API_ENDPOINT) {
  throw new Error("GraphQL API_ENDPOINT is not set in .env file");
}

if (!process.env.API_SYSTEM_ENDPOINT) {
  throw new Error("GraphQL API_SYSTEM_ENDPOINT is not set in .env file");
}

// Convert HTTP endpoint to WebSocket endpoint
const API_ENDPOINT = process.env.API_ENDPOINT;
const WS_ENDPOINT = API_ENDPOINT.replace(/^http/, "ws");
logger.info("API_ENDPOINT:", { API_ENDPOINT });
logger.info("WS_ENDPOINT:", { WS_ENDPOINT });
if (!process.env.PROJECT_ID) {
  throw new Error("GraphQL PROJECT_ID is not set in .env file");
}

const PROJECT_ID = process.env.PROJECT_ID;
logger.info("PROJECT_ID:", { PROJECT_ID });
type Header = {
  "x-project-id": string;
  authorization?: string;
  "x-project-sign"?: string;
  "x-project-data"?: string;
};
let systemSignature: string;

export const generateSystemSignature = async () => {
  systemSignature = await generateSignature("x");
};

type ClientParams = {
  accessToken?: string;
  systemSign?: boolean;
  userId?: number;
};

const client = ({ accessToken, systemSign = false, userId }: ClientParams) => {
  let URL = API_ENDPOINT;
  let URLws = WS_ENDPOINT;
  const headers: Header = {
    "x-project-id": PROJECT_ID,
  };

  if (accessToken) {
    headers.authorization = `Bearer ${accessToken}`;
  }

  if (systemSign) {
    headers["x-project-sign"] = systemSignature;
    headers["x-project-data"] = "x";
    URL = process.env.API_SYSTEM_ENDPOINT as string;
    URLws = URL.replace(/^http/, "ws");
  }


  console.log("Creating GraphQL client with headers:", headers);

  // HTTP Link for queries and mutations
  const httpLink = new HttpLink({
    uri: URL,
    headers,
  });

  // WebSocket Link for subscriptions
  const wsLink = new GraphQLWsLink(
    createClient({
      url: URLws,
      connectionParams: {
        ...headers,
      },
      webSocketImpl: WebSocket,
      retryAttempts: Infinity,
      retryWait: async (retries) => {
        await new Promise((resolve) => setTimeout(resolve, Math.min(1000 * Math.pow(2, retries), 10000)));
      },
      shouldRetry: (error) => {
        // console.error("WebSocket error:", error, typeof error, JSON.stringify(error));
        logger.info("WebSocket error:", { error });
        // Always retry
        logger.info("WebSocket error, will retry connection");
        return true;
      },
      on: {
        connected: () => logger.info("WebSocket connected"),
        closed: () => logger.info("WebSocket closed"),

        error: (error) => {
          // console.error("WebSocket error:", error, typeof error, JSON.stringify(error));
          logger.error("WebSocket error:", { error });
        },
      },
    })
  );

  // Split links based on operation type
  const splitLink = split(
    ({ query }) => {
      const definition = getMainDefinition(query);
      return definition.kind === "OperationDefinition" && definition.operation === "subscription";
    },
    wsLink as unknown as ApolloLink,
    httpLink
  );

  const apolloClient = new ApolloClient({
    link: splitLink,
    cache: new InMemoryCache(),
  });

  // If userId is provided, wrap the client with logging
  // if (userId !== undefined) {
  return createLoggingClient(apolloClient, 0);
  // }

  return apolloClient;
};

export default client;
