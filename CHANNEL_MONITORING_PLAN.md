# Channel Monitoring Feature Implementation Plan

## Overview

This document outlines the implementation plan for adding Telegram channel monitoring and auto-buy functionality to the REKT Bot. The feature allows users to subscribe to Telegram channels, and when tokens are mentioned in those channels, the bot automatically executes buy orders on behalf of the users.

## Architecture Design

### System Components

```
┌─────────────────┐         ┌──────────────────┐         ┌─────────────────┐
│   TG Users      │────────►│   REKT Bot       │────────►│  GraphQL API    │
└─────────────────┘         └──────────────────┘         └─────────────────┘
                                      │                            ▲
                                      │ HTTP/REST                  │
                                      ▼                            │
┌──────────────────────────────────────────────────────────────────┴───┐
│                     Channel Handler Service                          │
│                                                                       │
│  ┌────────────┐    ┌──────────────┐    ┌────────────────┐          │
│  │   API      │    │   SQLite     │    │   MTProto      │          │
│  │  Server    │◄──►│  Database    │◄──►│   Client       │          │
│  └────────────┘    └──────────────┘    └────────────────┘          │
│         │                                      │                     │
│         └──────────────┬───────────────────────┘                     │
│                        ▼                                             │
│  ┌────────────┐    ┌──────────────┐    ┌────────────────┐          │
│  │  Token     │───►│Message Parser│───►│  Buy Executor  │          │
│  │  Detector  │    │              │    │  (GraphQL)     │          │
│  └────────────┘    └──────────────┘    └────────────────┘          │
└──────────────────────────────────────────────────────────────────────┘
```

### Data Flow

1. **User subscribes to channel** via `/monitor` command in REKT Bot
2. **REKT Bot** calls Channel Handler Service API
3. **Channel Handler Service**:
   - Stores subscription in its local database
   - Joins channel using MTProto client
   - Monitors messages for token addresses
   - Executes buy orders directly via GraphQL API
4. **REKT Bot** receives transaction notifications via existing subscriptions
5. **User gets notified** about executed trades

### Key Design Decisions

- **Channel Handler Service owns all channel data** - No channel-related data in REKT Bot's database
- **API-First Communication** - All interactions via REST API endpoints
- **Service Independence** - Channel Handler operates autonomously
- **Direct Buy Execution** - Channel Handler executes buys directly via GraphQL

## API Endpoints Specification

### Channel Handler Service API

```typescript
// Channel Management
POST   /api/channels/subscribe         // Subscribe to a channel
GET    /api/channels/list/:userId      // List user's channels
DELETE /api/channels/unsubscribe       // Unsubscribe from channel
PATCH  /api/channels/settings          // Update channel settings
GET    /api/channels/status/:channelId // Get channel status

// Execution History
GET    /api/channels/executions/:userId // Get user's execution history

// Testing & Health
POST   /api/channels/test-buy          // Test buy functionality
GET    /api/health                     // Service health check
GET    /api/stats                      // Service statistics
```

### Detailed API Specifications

#### 1. Subscribe to Channel
```typescript
POST /api/channels/subscribe
Headers:
  X-Service-Secret: "shared-secret"
  Content-Type: "application/json"

Request Body:
{
  "userId": 123456,
  "channelLink": "https://t.me/+abc123" | "https://t.me/channelname",
  "settings": {
    "autobuyAmount": 0.1,
    "maxMcap": 1000000,
    "minMcap": 10000,
    "maxLp": 100000,
    "minLp": 1000,
    "slippage": 15,
    "antiDuplicate": true,
    "maxBuysPerToken": 1
  }
}

Response:
{
  "success": true,
  "data": {
    "channelId": "-100123456789",
    "channelUsername": "CryptoAlerts",
    "channelTitle": "Crypto Alerts Channel",
    "subscriptionId": "sub_abc123",
    "joinedAt": "2024-01-15T10:30:00Z"
  }
}
```

#### 2. List User's Channels
```typescript
GET /api/channels/list/:userId
Headers:
  X-Service-Secret: "shared-secret"

Response:
{
  "success": true,
  "data": {
    "channels": [
      {
        "channelId": "-100123456789",
        "channelUsername": "CryptoAlerts",
        "channelTitle": "Crypto Alerts Channel",
        "isActive": true,
        "settings": {...},
        "subscribedAt": "2024-01-15T10:30:00Z",
        "lastTriggeredAt": "2024-01-15T14:20:00Z",
        "totalExecutions": 5,
        "successfulBuys": 4
      }
    ],
    "totalChannels": 1
  }
}
```

#### 3. Unsubscribe from Channel
```typescript
DELETE /api/channels/unsubscribe
Headers:
  X-Service-Secret: "shared-secret"

Request Body:
{
  "userId": 123456,
  "channelId": "-100123456789"
}

Response:
{
  "success": true,
  "message": "Unsubscribed from channel successfully"
}
```

#### 4. Update Channel Settings
```typescript
PATCH /api/channels/settings
Headers:
  X-Service-Secret: "shared-secret"

Request Body:
{
  "userId": 123456,
  "channelId": "-100123456789",
  "settings": {
    "autobuyAmount": 0.2,
    "slippage": 20
    // Only include fields to update
  }
}

Response:
{
  "success": true,
  "data": {
    "updated": true,
    "settings": {...} // Full settings object
  }
}
```

#### 5. Get Channel Status
```typescript
GET /api/channels/status/:channelId
Headers:
  X-Service-Secret: "shared-secret"

Response:
{
  "success": true,
  "data": {
    "channelId": "-100123456789",
    "isActive": true,
    "isJoined": true,
    "totalSubscribers": 42,
    "lastMessageAt": "2024-01-15T14:30:00Z",
    "messagesProcessedToday": 156,
    "tokensDetectedToday": 8
  }
}
```

#### 6. Get User Executions
```typescript
GET /api/channels/executions/:userId?limit=10&offset=0
Headers:
  X-Service-Secret: "shared-secret"

Response:
{
  "success": true,
  "data": {
    "executions": [
      {
        "id": 123,
        "channelId": "-100123456789",
        "channelName": "CryptoAlerts",
        "tokenAddress": "TokenMint...",
        "tokenSymbol": "TEST",
        "transactionSign": "tx123...",
        "amount": 0.1,
        "status": "success",
        "executedAt": "2024-01-15T14:20:00Z",
        "pnl": null
      }
    ],
    "total": 25,
    "limit": 10,
    "offset": 0
  }
}
```

## Implementation Phases

### Phase 1: Channel Handler Service Setup

**Objective:** Create the Channel Handler Service as a separate project

**Tasks:**
- [ ] Initialize new TypeScript project
- [ ] Set up Express server with API endpoints
- [ ] Create SQLite database schema for channel data
- [ ] Implement service authentication middleware
- [ ] Create health check and stats endpoints

**Project Structure:**
```
channel-handler-service/
├── src/
│   ├── index.ts                 # Main entry & Express server
│   ├── api/
│   │   ├── routes.ts           # API route definitions
│   │   ├── controllers/
│   │   │   ├── channelController.ts
│   │   │   ├── executionController.ts
│   │   │   └── healthController.ts
│   │   └── middleware/
│   │       └── auth.ts         # Service authentication
│   ├── database/
│   │   ├── schema.ts           # Database tables
│   │   ├── channelRepo.ts     # Channel operations
│   │   └── executionRepo.ts   # Execution history
│   ├── mtproto/
│   │   ├── client.ts           # MTProto client
│   │   ├── channelManager.ts  # Join/leave channels
│   │   └── messageHandler.ts  # Process messages
│   ├── services/
│   │   ├── tokenParser.ts     # Extract tokens
│   │   ├── buyExecutor.ts     # Execute buys
│   │   └── graphqlClient.ts   # GraphQL connection
│   └── utils/
│       ├── logger.ts
│       └── config.ts
├── package.json
├── tsconfig.json
└── .env.example
```

### Phase 2: Database Schema (Channel Handler Service)

**Objective:** Set up database for channel monitoring data

**Database Tables:**
```sql
-- Channel subscriptions
CREATE TABLE channel_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  channel_id TEXT NOT NULL,
  channel_username TEXT,
  channel_title TEXT,
  channel_invite_link TEXT,
  is_active INTEGER DEFAULT 1,
  autobuy_amount REAL DEFAULT 0.1,
  max_mcap REAL,
  min_mcap REAL,
  max_lp REAL,
  min_lp REAL,
  slippage REAL DEFAULT 15,
  anti_duplicate INTEGER DEFAULT 1,
  max_buys_per_token INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  joined_at DATETIME,
  last_triggered_at DATETIME,
  UNIQUE(user_id, channel_id)
);

-- Execution history
CREATE TABLE channel_executions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  channel_id TEXT NOT NULL,
  channel_name TEXT,
  token_address TEXT NOT NULL,
  token_symbol TEXT,
  transaction_sign TEXT,
  amount REAL,
  status TEXT,
  execution_reason TEXT,
  error_message TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  processed_at DATETIME
);

-- Channel statistics
CREATE TABLE channel_stats (
  channel_id TEXT PRIMARY KEY,
  total_subscribers INTEGER DEFAULT 0,
  messages_processed INTEGER DEFAULT 0,
  tokens_detected INTEGER DEFAULT 0,
  successful_buys INTEGER DEFAULT 0,
  failed_buys INTEGER DEFAULT 0,
  last_message_at DATETIME,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX idx_subscriptions_user_id ON channel_subscriptions(user_id);
CREATE INDEX idx_subscriptions_channel_id ON channel_subscriptions(channel_id);
CREATE INDEX idx_executions_user_id ON channel_executions(user_id);
CREATE INDEX idx_executions_channel_id ON channel_executions(channel_id);
```

### Phase 3: MTProto Integration

**Objective:** Implement Telegram client for channel monitoring

**Tasks:**
- [ ] Set up Gram.js or Telethon client
- [ ] Implement session management
- [ ] Create channel join/leave functionality
- [ ] Implement message listener
- [ ] Add reconnection logic

**Key Components:**
```typescript
// mtproto/client.ts
export class MTProtoClient {
  async initialize(phone: string, apiId: number, apiHash: string)
  async joinChannel(inviteLink: string): Promise<ChannelInfo>
  async leaveChannel(channelId: string): Promise<boolean>
  async getChannelInfo(channelId: string): Promise<ChannelInfo>
  onMessage(handler: (message: Message) => void)
}

// mtproto/messageHandler.ts
export class MessageHandler {
  async processMessage(message: Message)
  extractTokenAddress(text: string): string | null
  shouldProcessMessage(message: Message): boolean
}
```

### Phase 4: API Controllers Implementation

**Objective:** Implement all API endpoints

**Key Files:**
```typescript
// api/controllers/channelController.ts
export class ChannelController {
  async subscribe(req, res)    // Handle channel subscription
  async unsubscribe(req, res)  // Handle unsubscribe
  async listChannels(req, res) // List user channels
  async updateSettings(req, res) // Update settings
  async getStatus(req, res)    // Get channel status
}

// api/middleware/auth.ts
export function authenticateService(req, res, next) {
  const secret = req.headers['x-service-secret'];
  if (secret !== process.env.SERVICE_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}
```

### Phase 5: Buy Executor Implementation

**Objective:** Implement buy order execution

**Tasks:**
- [ ] Set up GraphQL client
- [ ] Implement buy validation logic
- [ ] Create execution queue
- [ ] Add retry logic

**Key Components:**
```typescript
// services/buyExecutor.ts
export class BuyExecutor {
  async executeBuy(userId: number, tokenAddress: string, settings: BuySettings)
  async validateBuyConditions(token: TokenInfo, settings: BuySettings): boolean
  async checkDuplicate(userId: number, tokenAddress: string): boolean
}

// services/graphqlClient.ts
export class GraphQLClient {
  async executeBuyMutation(request: BuyRequest): Promise<BuyResponse>
  async getTokenInfo(address: string): Promise<TokenInfo>
  async getWalletInfo(userId: number): Promise<WalletInfo>
}
```

### Phase 6: REKT Bot Integration

**Objective:** Update REKT Bot to use Channel Handler Service

**Tasks:**
- [ ] Create API client for Channel Handler Service
- [ ] Implement `/monitor` command
- [ ] Implement `/unmonitor` command
- [ ] Implement `/listchannels` command
- [ ] Implement `/channelsettings` command
- [ ] Register commands in bot core
- [ ] Add callback handlers

**Files to create/modify:**
```
src/
├── commands/
│   └── channelmonitor/
│       ├── index.ts           # Main module
│       ├── monitorHandler.ts  # /monitor command
│       ├── unmonitorHandler.ts # /unmonitor command
│       ├── listHandler.ts     # /listchannels command
│       ├── settingsHandler.ts # /channelsettings command
│       ├── keyboards.ts       # Inline keyboards
│       └── apiClient.ts       # Channel Handler API client
├── tg_core/
│   ├── commands.ts            # Register new commands
│   └── callback.ts            # Add callback patterns
```

### Phase 7: Transaction Notification Handler

**Objective:** Handle notifications for channel-triggered buys

**Tasks:**
- [ ] Create channel monitoring transaction handler
- [ ] Integrate with existing transaction subscription
- [ ] Format notification messages
- [ ] Add execution history tracking

**Files to create:**
```typescript
// src/orders/channel_monitor_logic.ts
export async function handleChannelMonitorTransaction(data: TransactionData) {
  // Extract user from wallet reference
  // Format notification message
  // Send to user via existing notification system
}
```

### Phase 8: Testing & Deployment

**Objective:** Test and deploy the complete system

**Testing Checklist:**
- [ ] Unit tests for API endpoints
- [ ] Integration tests for MTProto client
- [ ] Test token extraction patterns
- [ ] Test buy execution flow
- [ ] Test error handling
- [ ] Load testing with multiple channels
- [ ] End-to-end testing

**Deployment Steps:**
1. Deploy Channel Handler Service
2. Update REKT Bot with new commands
3. Configure environment variables
4. Run migration scripts
5. Monitor logs and metrics

## Configuration & Environment Variables

### REKT Bot (.env additions)
```env
# Channel Handler Service
CHANNEL_HANDLER_URL=http://localhost:3001
CHANNEL_HANDLER_SECRET=your-shared-secret-key
CHANNEL_MONITOR_ENABLED=true
```

### Channel Handler Service (.env)
```env
# API Server
PORT=3001
SERVICE_SECRET=your-shared-secret-key

# Database (local to service)
DATABASE_FILE=./channel_monitoring.sqlite

# Telegram MTProto
TELEGRAM_API_ID=your-api-id
TELEGRAM_API_HASH=your-api-hash
TELEGRAM_PHONE_NUMBER=+1234567890
TELEGRAM_SESSION_FILE=./session.json

# GraphQL API (for buy execution)
GRAPHQL_ENDPOINT=http://your-graphql-endpoint
GRAPHQL_SYSTEM_TOKEN=your-system-token

# Logging
LOG_LEVEL=info
LOG_FILE=./logs/channel-handler.log
```

## Security Considerations

1. **Authentication**
   - Service-to-service auth using shared secret
   - JWT tokens for GraphQL API
   - Session encryption for MTProto

2. **Validation**
   - Channel invite link format
   - Token address validation
   - Buy amount limits
   - Slippage boundaries

3. **Error Handling**
   - Graceful MTProto disconnection handling
   - Retry logic with exponential backoff
   - Circuit breaker for failed services
   - User notification on critical failures

## Monitoring & Metrics

### Key Metrics
- Channels monitored (total and per user)
- Messages processed per minute
- Tokens detected per channel
- Buy success/failure rate
- API response times
- Service uptime
- MTProto connection status

### Logging Strategy
- Structured JSON logging
- Log levels: ERROR, WARN, INFO, DEBUG
- Separate logs for API and MTProto
- Daily log rotation
- Critical errors to monitoring service

### Health Checks
```typescript
GET /api/health

Response:
{
  "status": "healthy",
  "uptime": 86400,
  "mtproto": {
    "connected": true,
    "channels_joined": 42
  },
  "database": {
    "connected": true,
    "subscriptions": 256
  },
  "graphql": {
    "connected": true,
    "last_ping": "2024-01-15T10:30:00Z"
  }
}
```

## Benefits of This Architecture

1. **Clean Separation**: REKT Bot doesn't manage channel data
2. **Single Source of Truth**: All channel data in Channel Handler Service
3. **Scalability**: Can run multiple Channel Handler instances
4. **API-First**: Easy to integrate with other services
5. **Independent Development**: Services can be developed separately
6. **Better Testing**: API endpoints can be tested independently
7. **Service Isolation**: Channel monitoring doesn't affect bot stability

## Success Criteria

1. Users can subscribe/unsubscribe to channels via commands
2. Tokens are detected within 1 second of posting
3. Buy orders execute within 5 seconds
4. Users receive notifications for all executed trades
5. System handles 100+ channels simultaneously
6. Service recovers from crashes automatically
7. No duplicate buys for same token
8. User settings are properly respected

## Timeline Estimate

- **Phase 1**: 3 hours (Service setup)
- **Phase 2**: 2 hours (Database)
- **Phase 3**: 4 hours (MTProto integration)
- **Phase 4**: 3 hours (API implementation)
- **Phase 5**: 3 hours (Buy executor)
- **Phase 6**: 3 hours (REKT Bot integration)
- **Phase 7**: 2 hours (Transaction handler)
- **Phase 8**: 4 hours (Testing & deployment)

**Total estimated time**: 24 hours

## Next Steps

1. Set up Channel Handler Service project
2. Implement database schema and API endpoints
3. Integrate MTProto client
4. Update REKT Bot with new commands
5. Test end-to-end flow
6. Deploy to production

## Notes & Decisions

- **API-First Design**: Channel Handler Service owns all channel data
- **Service Independence**: Channel Handler operates autonomously
- **Direct Buy Execution**: Bypasses REKT Bot for buy operations
- **Existing Infrastructure**: Leverages transaction subscriptions for notifications
- **TypeScript**: Both services use TypeScript for consistency

## Open Questions

1. Use Gram.js or Telethon for MTProto client?
2. Implement message queue for buy requests or direct execution?
3. How to handle MTProto session rotation?
4. Should we implement channel-specific wallets?
5. Add support for regex patterns in token detection?

---

## ✅ Current Implementation Status (November 19, 2024)

### What Has Been Implemented

The Channel Handler Service has been successfully built with the following completed features:

1. **API Framework**: Used **tRPC** instead of REST for type-safe APIs
2. **Channel Management**: Implemented **admin-managed public channel list** system
3. **Database**: Added 4th table `channels` for public channel management
4. **Services**: All core services implemented (tokenParser, buyExecutor, channelStore)
5. **Authentication**: Service-to-service auth via headers implemented
6. **MTProto Integration**: **COMPLETE** - GramJS client with session management
7. **Message Processing**: Real-time listener connected to token parser and buy executor
8. **Configuration**: Strict environment validation with NO LIMITS philosophy

### Current Architecture

```
┌─────────────────┐         ┌──────────────────┐         ┌─────────────────┐
│   TG Users      │────────►│   REKT Bot       │────────►│  GraphQL API    │
└─────────────────┘         └──────────────────┘         └─────────────────┘
                                     │                            ▲
                                     │ tRPC                       │
                                     ▼                            │
┌──────────────────────────────────────────────────────────────────┴───┐
│                     Channel Handler Service (95% Complete)           │
│                                                                       │
│  ┌────────────┐    ┌──────────────┐    ┌────────────────┐          │
│  │   tRPC     │    │   SQLite     │    │   MTProto      │          │
│  │  Server    │◄──►│  Database    │◄──►│   (GramJS)     │          │
│  └────────────┘    └──────────────┘    └────────────────┘          │
│         │                                                            │
│         └──────────────┬─────────────────────────────────────────┐  │
│                        ▼                                         ▼  │
│  ┌────────────┐    ┌──────────────┐    ┌────────────────┐  ┌─────┐ │
│  │  Token     │───►│Channel Store │───►│  Buy Executor  │  │Admin│ │
│  │  Parser    │    │  (Memory)    │    │  (GraphQL)     │  │Router│ │
│  └────────────┘    └──────────────┘    └────────────────┘  └─────┘ │
└──────────────────────────────────────────────────────────────────────┘
```

### API Changes from Original Plan

Instead of REST endpoints, the service now uses tRPC procedures:

- `/api/channels/*` → `/trpc/channels.*`
- `/api/admin/*` → `/trpc/admin.*`
- `/api/health` → `/trpc/health.*`

### Database Schema (As Implemented)

```sql
-- Public channel list (admin-managed) - NEW TABLE
channels (
  channel_id TEXT UNIQUE,
  invite_link TEXT,
  display_name TEXT,
  description TEXT,
  is_active BOOLEAN
)

-- User subscriptions (as planned)
channel_subscriptions (
  user_id, channel_id, settings...
)

-- Execution history (as planned)
channel_executions (
  user_id, channel_id, token_address...
)

-- Channel statistics (as planned)
channel_stats (
  channel_id, metrics...
)
```

### Ready for Production

The service is now feature-complete and ready for:
- **Testing**: Full end-to-end testing with real Telegram channels
- **Integration**: Connect REKT Bot to Channel Handler Service
- **Deployment**: Production deployment with monitoring

### Completed Phases

1. ✅ **Phase 1**: Service setup and database
2. ✅ **Phase 2**: tRPC API implementation
3. ✅ **Phase 3**: MTProto integration with GramJS
4. ✅ **Phase 4**: Message processing pipeline
5. ✅ **Phase 5**: Buy executor integration

### Next Steps

1. **Immediate**: Initialize Telegram session with phone authentication
2. **Testing**: End-to-end test with real channels and tokens
3. **Integration**: Connect REKT Bot commands to service
4. **Production**: Deploy with monitoring and alerting

---

**Last Updated**: 2024-11-19
**Implementation Status**: 95% Complete (MTProto Integrated)
**Architecture**: tRPC + GramJS + Admin-managed channels + NO LIMITS