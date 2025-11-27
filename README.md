# Channel Handler Service

A microservice for monitoring Telegram channels and executing automated Solana token purchases based on user-defined tasks with flexible channel selection.

## Overview

The Channel Handler Service monitors Telegram channels for Solana token addresses and automatically executes buy orders through a GraphQL API. It features a **task-based architecture** where users create tasks with custom settings and select which channels to monitor per task.

## Features

- 🎯 **Task-Based System**: Users create multiple tasks with different settings and channel selections
- 🔍 **Admin-Managed Channels**: Administrators control which channels are available for monitoring
- 📊 **Flexible Task Configuration**: Each task can monitor different channels with unique buy settings
- 🤖 **Automated Token Detection**: Battle-tested parser with 13+ extraction methods
- 💰 **Smart Buy Execution**: Multiple duplicate prevention modes and buy limits
- 🛡️ **Anti-MEV Protection**: Optional MEV protection with configurable tips
- 🚀 **High Performance**: In-memory channel store for O(1) lookups
- 🔒 **Type-Safe**: Full TypeScript with no `any` types, uses type definitions instead of interfaces
- 📈 **Pagination Support**: All list endpoints support pagination with `totalCount` and `totalPages`
- 🔐 **Secure**: Service-to-service authentication with ED25519 signatures

### Buy Control Features

The service offers sophisticated buy control mechanisms:

#### Duplicate Prevention Modes

1. **antiDuplicate** (boolean)
   - Prevents buying tokens that were already **successfully** purchased
   - Failed attempts don't count as duplicates
   - Good for retry logic on failed transactions

2. **firstBuyOnly** (boolean)
   - Prevents buying tokens after **any** execution attempt (successful or failed)
   - More restrictive than antiDuplicate
   - Takes precedence when both are enabled
   - Good for strict one-attempt-only strategies

3. **maxBuysPerToken** (number, 0-10)
   - Limits the number of successful buys per token
   - Set to 0 for unlimited buys (disabled)
   - Set to 1-10 for specific buy limits
   - Useful for DCA strategies or multiple entry points

#### Transaction Settings

- **autobuyAmount** (number): Amount in SOL to buy
- **slippage** (number, 0-100): Slippage tolerance percentage
- **priorityFee** (number): Priority fee for faster transaction processing
- **antimevTip** (number, optional): Anti-MEV tip to protect against sandwich attacks

## Quick Start

### Prerequisites

- Node.js 18+ and pnpm
- SQLite3
- GraphQL endpoint access
- Service secret for authentication
- Telegram API credentials (for MTProto)

### Installation

```bash
# Install dependencies
pnpm install

# Copy environment template
cp .env.example .env

# Edit .env with your configuration
nano .env
```

### Configuration

Update `.env` with your values:

```env
# Server Configuration
PORT=3220
SERVICE_SECRET=your-shared-secret
ADMIN_USER_IDS=123456,789012

# Database
DATABASE_FILE=./channel_monitoring.sqlite

# GraphQL API
PROJECT_ID=your-project-id
API_ENDPOINT=http://your-graphql-endpoint
API_SYSTEM_ENDPOINT=http://your-system-endpoint

# Telegram MTProto
TELEGRAM_API_ID=your-api-id
TELEGRAM_API_HASH=your-api-hash
```

### Running the Service

```bash
# Development mode with hot reload
pnpm dev

# Production build
pnpm build
pnpm start

# Run database migrations (automatic on startup)
pnpm migrate

# Generate Telegram session
pnpm generate-session
```

## API Documentation

The service uses tRPC for type-safe APIs.

### Authentication

All endpoints require:
- **Header**: `x-service-secret` - Authenticates the calling service
- **Input**: `userId` - Identifies the user making the request (included in every request payload)

```typescript
// tRPC Client Setup
import { createTRPCProxyClient, httpBatchLink } from '@trpc/client';
import type { AppRouter } from 'channel-handler-service/trpc';

export const client = createTRPCProxyClient<AppRouter>({
  links: [
    httpBatchLink({
      url: 'http://localhost:3001/trpc',
      headers: {
        'x-service-secret': process.env.SERVICE_SECRET!,
      },
    }),
  ],
});

// Usage - userId is part of every request
const tasks = await client.tasks.list.query({
  userId: telegramUserId,
  page: 1,
  limit: 10
});
```

### Task Management Endpoints

**Security Note**: All task endpoints use UUIDs instead of sequential IDs to prevent enumeration attacks. Tasks are identified by UUIDs like `550e8400-e29b-41d4-a716-446655440000`.

#### Template System (for Telegram Bots)

The template system allows users to create draft tasks that can be configured before being saved:

**Get or Create Template** - Returns existing template or creates new one with defaults:
```typescript
POST /trpc/tasks.getOrCreateTemplate
{
  "userId": "123456789"
}

// Response:
{
  "success": true,
  "template": {
    "uuid": "550e8400-e29b-41d4-a716-446655440000",
    "taskName": "New Task",
    "isTemplate": true,
    "isActive": false,
    "settings": { /* default settings */ },
    "channels": []
  },
  "message": "Template ready"
}
```

**Key behaviors:**
- User can only have **1 template at a time**
- Calling again returns the **same template** (doesn't create new one)
- Previous settings are preserved
- Use `updateSingleField` to configure the template

**Confirm Template** - Convert template to real task:
```typescript
POST /trpc/tasks.confirmTemplate
{
  "userId": "123456789",
  "taskUuid": "550e8400-e29b-41d4-a716-446655440000"
}

// Response:
{
  "success": true,
  "taskUuid": "550e8400-e29b-41d4-a716-446655440000",
  "message": "Task created successfully"
}
```

**Delete Template** - Discard draft without saving:
```typescript
POST /trpc/tasks.deleteTemplate
{
  "userId": "123456789"
}
```

**Telegram Bot Flow:**
1. User clicks "New Task" → `getOrCreateTemplate` → Show template config menu
2. User clicks settings buttons → `updateSingleField` for each change
3. User clicks "Save" → `confirmTemplate` → Task is now active
4. User clicks "Cancel" → `deleteTemplate` → Draft discarded

#### Create Task (Direct)
```typescript
POST /trpc/tasks.create
{
  "userId": "123456789",  // Required: Telegram user ID
  "taskName": "My Trading Task",
  "settings": {
    "autobuyAmount": 0.1,
    "maxMcap": 1000000,
    "minLp": 1000,
    "slippage": 15,
    "priorityFee": 0.001,
    "antimevTip": 0.005,
    "antiDuplicate": true,
    "firstBuyOnly": false,
    "maxBuysPerToken": 3
  },
  "channelIds": ["channel_123", "channel_456"]  // Optional initial channels
}

// Response includes:
{
  "success": true,
  "taskUuid": "550e8400-e29b-41d4-a716-446655440000",  // UUID for all future operations
  "message": "Task created successfully"
}
```

#### List User's Tasks (with pagination)
```typescript
POST /trpc/tasks.list
{
  "userId": "123456789",  // Required
  "page": 1,      // Optional, default: 1
  "limit": 10     // Optional, default: 10, max: 100
}

// Response includes:
{
  "success": true,
  "tasks": [...],
  "pagination": {
    "page": 1,
    "limit": 10,
    "totalCount": 25,
    "totalPages": 3
  }
}
```

#### Get Task Details
```typescript
POST /trpc/tasks.get
{
  "userId": "123456789",  // Required
  "taskUuid": "550e8400-e29b-41d4-a716-446655440000"
}
```

#### Update Task Settings
```typescript
POST /trpc/tasks.update
{
  "userId": "123456789",  // Required
  "taskUuid": "550e8400-e29b-41d4-a716-446655440000",
  "taskName": "Updated Name",  // Optional
  "isActive": true,            // Optional
  "settings": {                // Optional partial update
    "autobuyAmount": 0.2
  }
}
```

#### Delete Task
```typescript
POST /trpc/tasks.delete
{
  "userId": "123456789",  // Required
  "taskUuid": "550e8400-e29b-41d4-a716-446655440000"
}
```

#### Update Single Field (NEW - Perfect for Telegram Bots)
```typescript
POST /trpc/tasks.updateSingleField
{
  "userId": "123456789",  // Required
  "taskUuid": "550e8400-e29b-41d4-a716-446655440000",
  "update": { "taskName": "New Name" }  // Only ONE field at a time
}

// Examples of different field updates:
{ "userId": "123456789", "taskUuid": "550e8400-...", "update": { "taskName": "My Trading Task" } }
{ "userId": "123456789", "taskUuid": "550e8400-...", "update": { "isActive": false } }
{ "userId": "123456789", "taskUuid": "550e8400-...", "update": { "autobuyAmount": 0.5 } }
{ "userId": "123456789", "taskUuid": "550e8400-...", "update": { "slippage": 20 } }
{ "userId": "123456789", "taskUuid": "550e8400-...", "update": { "priorityFee": 0.002 } }
{ "userId": "123456789", "taskUuid": "550e8400-...", "update": { "maxMcap": 1000000 } }
{ "userId": "123456789", "taskUuid": "550e8400-...", "update": { "maxMcap": null } }  // Clear filter
{ "userId": "123456789", "taskUuid": "550e8400-...", "update": { "antiDuplicate": true } }
{ "userId": "123456789", "taskUuid": "550e8400-...", "update": { "firstBuyOnly": true } }
{ "userId": "123456789", "taskUuid": "550e8400-...", "update": { "antimevTip": 0.01 } }
{ "userId": "123456789", "taskUuid": "550e8400-...", "update": { "maxBuysPerToken": 0 } }  // 0 = unlimited

// Response format (raw data, no formatting):
{
  "success": true,
  "field": "autobuyAmount",
  "value": 0.5
}
```

This endpoint automatically detects which field to update based on the input shape. It's designed for one-button-one-value updates from Telegram bots. The client handles all formatting.

#### Add Channels to Task
```typescript
POST /trpc/tasks.addChannels
{
  "userId": "123456789",  // Required
  "taskUuid": "550e8400-e29b-41d4-a716-446655440000",
  "channelIds": ["channel_789"]  // Array, but can contain single element
}
```

Perfect for adding one channel at a time from Telegram bot buttons.

#### Remove Channels from Task
```typescript
POST /trpc/tasks.removeChannels
{
  "userId": "123456789",  // Required
  "taskUuid": "550e8400-e29b-41d4-a716-446655440000",
  "channelIds": ["channel_456"]  // Array, but can contain single element
}
```

Perfect for removing one channel at a time from Telegram bot buttons.

#### Toggle Channel in Task
```typescript
POST /trpc/tasks.toggleChannel
{
  "userId": "123456789",  // Required
  "taskUuid": "550e8400-e29b-41d4-a716-446655440000",
  "channelId": "channel_123",  // Single channel ID (not array)
  "isActive": false  // true to enable, false to disable
}
```

**Best for Telegram bots:** This endpoint is ideal for enable/disable buttons as it preserves the channel relationship.

#### Get Execution History (with pagination)
```typescript
POST /trpc/tasks.executionHistory
{
  "userId": "123456789",  // Required
  "page": 1,
  "limit": 20
}

// Response includes:
{
  "success": true,
  "executions": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "totalCount": 150,
    "totalPages": 8
  }
}
```

### Channel Endpoints

#### List Available Channels (with pagination)
```typescript
POST /trpc/channels.listAvailable
{
  "page": 1,
  "limit": 10
}
```

#### Search Channels (with pagination)
```typescript
POST /trpc/channels.search
{
  "query": "trading",
  "page": 1,
  "limit": 10
}
```

#### Get Channel Details
```typescript
POST /trpc/channels.get
{
  "channelId": "channel_123"
}
```

### Admin Endpoints

**Note**: Admin endpoints check if the `userId` is in the `ADMIN_USER_IDS` environment variable.

#### Add Channel to Public List
```typescript
POST /trpc/admin.addChannel
{
  "userId": "123456789",  // Required: Must be an admin user
  "inviteLink": "@channelname",
  "displayName": "Channel Name",
  "description": "Optional description",
  "promoted": true  // Optional: Mark as promoted channel (default: false)
}
```

#### Remove Channel
```typescript
POST /trpc/admin.removeChannel
{
  "userId": "123456789",  // Required: Must be an admin user
  "channelId": "channel_123"
}
```

#### Toggle Channel Active Status
```typescript
POST /trpc/admin.toggleChannel
{
  "userId": "123456789",  // Required: Must be an admin user
  "channelId": "channel_123",
  "isActive": true
}
```

#### List All Channels (with pagination)
```typescript
POST /trpc/admin.listChannels
{
  "userId": "123456789",  // Required: Must be an admin user
  "page": 1,
  "limit": 20
}

// Response includes task counts per channel
{
  "success": true,
  "channels": [
    {
      "channel_id": "...",
      "display_name": "...",
      "task_count": 5  // Number of tasks monitoring this channel
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "totalCount": 45,
    "totalPages": 3
  }
}
```

### Health & Monitoring

#### Basic Health Check
```bash
curl http://localhost:3220/trpc/health.check
```

#### Detailed Status
```bash
curl http://localhost:3220/trpc/health.status
```

## Architecture

### Task-Based System

```
User → Creates Tasks → Selects Channels per Task → Monitors with Custom Settings

┌─────────────────────────────────────────────┐
│                  USER                        │
│                                              │
│  ┌─────────────────────────────────────┐    │
│  │           TASK 1                    │    │
│  │  Settings: { autobuy: 0.1 SOL }     │    │
│  │  Channels: [A, B, C]                │    │
│  └─────────────────────────────────────┘    │
│                                              │
│  ┌─────────────────────────────────────┐    │
│  │           TASK 2                    │    │
│  │  Settings: { autobuy: 0.5 SOL }     │    │
│  │  Channels: [C, D, E]                │    │
│  └─────────────────────────────────────┘    │
│                                              │
└─────────────────────────────────────────────┘
```

### Task Settings Examples

#### Example 1: Conservative Strategy
```json
{
  "taskName": "Safe Buys",
  "settings": {
    "autobuyAmount": 0.05,
    "slippage": 10,
    "priorityFee": 0.001,
    "antimevTip": 0.01,      // High MEV protection
    "antiDuplicate": true,    // No repeat successful buys
    "firstBuyOnly": false,    // Allow retries on failure
    "maxBuysPerToken": 1      // Only one successful buy per token
  }
}
```

#### Example 2: Aggressive DCA Strategy
```json
{
  "taskName": "DCA Strategy",
  "settings": {
    "autobuyAmount": 0.2,
    "slippage": 20,
    "priorityFee": 0.005,
    "antimevTip": 0,          // No MEV protection (faster)
    "antiDuplicate": false,   // Allow multiple buys
    "firstBuyOnly": false,    // Allow retries
    "maxBuysPerToken": 5      // Up to 5 buys per token
  }
}
```

#### Example 3: One-Shot Sniper
```json
{
  "taskName": "Sniper",
  "settings": {
    "autobuyAmount": 1.0,
    "slippage": 30,
    "priorityFee": 0.01,
    "antimevTip": 0.02,       // High MEV protection
    "antiDuplicate": false,   // Not needed with firstBuyOnly
    "firstBuyOnly": true,     // Only one attempt per token
    "maxBuysPerToken": 0      // Unlimited (but firstBuyOnly limits it)
  }
}
```

### Database Schema

```sql
-- Global channels (admin-managed)
channels (
  channel_id TEXT PRIMARY KEY,
  invite_link TEXT,
  display_name TEXT,
  description TEXT,
  is_active BOOLEAN
)

-- User tasks
tasks (
  id INTEGER PRIMARY KEY,
  user_id TEXT,
  task_name TEXT,
  is_active BOOLEAN,
  settings JSON  -- Task-wide settings
)

-- Task-channel relationships (many-to-many)
task_channels (
  task_id INTEGER,
  channel_id TEXT,
  is_active BOOLEAN,
  PRIMARY KEY (task_id, channel_id),
  FOREIGN KEY (task_id) REFERENCES tasks(id),
  FOREIGN KEY (channel_id) REFERENCES channels(channel_id)
)

-- Execution history
task_executions (
  id INTEGER PRIMARY KEY,
  task_id INTEGER,
  user_id TEXT,
  channel_id TEXT,
  token_address TEXT,
  amount REAL,
  status TEXT,
  created_at DATETIME
)
```

### Type System

The codebase uses **type definitions** instead of interfaces for better composability:

```typescript
// Task settings type
export type TaskSettings = {
  autobuyAmount: number;
  maxMcap?: number;
  minMcap?: number;
  // ... more settings
};

// Task with channels using type intersection
export type TaskWithChannels = Task & {
  channels: TaskChannel[];
};
```

### Data Flow

1. **Admin** adds channels to the public list
2. **Users** create tasks with custom settings
3. **Users** select channels for each task
4. **MTProto** monitors channels for messages
5. **Parser** extracts Solana token addresses
6. **Executor** processes buys based on task settings
7. **Database** records all executions per task

## Development

### Project Structure

```
src/
├── index.ts                 # Main server
├── config/                  # Configuration
├── trpc/                    # API layer
│   └── routers/
│       ├── taskRouter.ts    # Task management
│       ├── channelRouter.ts # Channel browsing
│       ├── adminRouter.ts   # Admin operations
│       └── healthRouter.ts  # Health checks
├── database/                # Data layer
│   ├── migrations/
│   │   ├── 001_create_channels.ts
│   │   ├── 002_create_tasks.ts
│   │   ├── 003_create_task_channels.ts
│   │   └── 004_create_task_executions.ts
│   └── repositories/
│       ├── taskRepo.ts      # Task CRUD operations
│       ├── channelRepo.ts   # Channel operations
│       └── executionRepo.ts # Execution history
├── services/                # Business logic
│   ├── tokenParser.ts       # Token extraction
│   ├── buyExecutor.ts       # Buy execution
│   └── channelStore.ts      # In-memory cache
├── mtproto/                 # Telegram integration
│   ├── client.ts
│   └── messageHandler.ts
├── graphql/                 # External API
└── types/                   # Type definitions
    └── interfaces.ts        # All type definitions
```

### Building

```bash
# TypeScript compilation
pnpm build

# Type checking only
pnpm type-check
```

### Code Quality

- **No `any` types**: All types are properly defined
- **Type-safe database queries**: Proper type casting with `unknown` intermediary
- **Consistent pagination**: All list endpoints return `totalCount` and `totalPages`
- **Error handling**: Proper `instanceof TRPCError` checks

## Monitoring

### Key Metrics

- Tasks created/active per user
- Channels monitored per task
- Messages processed per channel
- Token detection rate
- Buy execution success/failure per task
- API response times
- Database query performance

## Security

- **Authentication**: Service-to-service via `x-service-secret` header
- **Authorization**:
  - Task ownership: Verified by comparing `input.userId` with task's `userId`
  - Admin operations: Checked via `isAdmin(input.userId)` against `ADMIN_USER_IDS`
- **User Identification**: `userId` passed in request payload (not headers) for explicit, type-safe authorization
- **UUID-based Tasks**: UUIDs prevent enumeration attacks
- **Type Safety**: Full TypeScript with strict mode
- **SQL Injection Prevention**: Parameterized queries only
- **Input Validation**: Zod schemas for all inputs including userId validation

## Troubleshooting

### Build Errors

```bash
# Clean build
rm -rf dist/
pnpm build

# Check TypeScript version
pnpm tsc --version
```

### Database Issues

```bash
# Reset database
rm channel_monitoring.sqlite
pnpm migrate
```

## License

Private - All rights reserved

---

**Version**: 2.1.0 (Enhanced Buy Controls)
**Status**: Production Ready
**Last Updated**: November 2024

### Recent Changes (v2.1.0)

- **New**: `firstBuyOnly` setting - Skip tokens after first attempt (regardless of result)
- **New**: `antimevTip` setting - Anti-MEV protection with configurable tips
- **Fixed**: `maxBuysPerToken` now supports 0 for unlimited buys
- **Added**: Buy count enforcement logic with `countSuccessfulBuys()`
- **Added**: Database migrations 007 and 008 for new fields

**Migration Required**: Run `pnpm migrate` after updating to apply new database columns.