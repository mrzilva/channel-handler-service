/**
 * MTProto Types
 * Type definitions for Telegram MTProto client
 */

import { Api } from 'teleproto';

export type MTProtoConfig = {
  apiId: number;
  apiHash: string;
  session: string;
  phoneNumber?: string;
};

export type ChannelInfo = {
  id: string;
  title: string;
  username?: string;
  participantCount?: number;
  isPublic: boolean;
};

export type JoinChannelResult = {
  success: boolean;
  channelId: string;
  channelInfo?: ChannelInfo;
  error?: string;
  alreadyParticipant?: boolean;
};

export type MessageHandler = (message: Api.Message) => void | Promise<void>;

export type ConnectionStatus = {
  connected: boolean;
  reconnecting: boolean;
  lastConnected?: Date;
  connectionAttempts: number;
};

export type MTProtoStats = {
  messagesProcessed: number;
  tokensDetected: number;
  channelsMonitored: number;
  lastMessageAt?: Date;
};