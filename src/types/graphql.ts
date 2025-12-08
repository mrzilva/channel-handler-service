export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  Time: { input: any; output: any; }
  UUID: { input: any; output: any; }
  Uint64: { input: any; output: any; }
};

export type AmountRequest = {
  amount?: InputMaybe<Scalars['String']['input']>;
  percentage?: InputMaybe<Scalars['Float']['input']>;
  unit?: InputMaybe<Scalars['Uint64']['input']>;
};

export type ApiKey = {
  __typename?: 'ApiKey';
  createdAt: Scalars['Time']['output'];
  expireAt?: Maybe<Scalars['Time']['output']>;
  id: Scalars['ID']['output'];
  isActive: Scalars['Boolean']['output'];
  keyPrefix: Scalars['String']['output'];
  lastUsedAt?: Maybe<Scalars['Time']['output']>;
  name: Scalars['String']['output'];
  permissions: Array<Permission>;
};

export type ApiKeyConnection = {
  __typename?: 'ApiKeyConnection';
  edges: Array<ApiKeyEdge>;
  pageInfo: PageInfo;
};

export type ApiKeyCreateInput = {
  expireAt?: InputMaybe<Scalars['Time']['input']>;
  name: Scalars['String']['input'];
  permissions: Array<Permission>;
};

export type ApiKeyCreateResponse = {
  __typename?: 'ApiKeyCreateResponse';
  apiKey: ApiKey;
  key: Scalars['String']['output'];
};

export type ApiKeyEdge = {
  __typename?: 'ApiKeyEdge';
  cursor: Scalars['UUID']['output'];
  node: ApiKey;
};

export type ApiKeyFiltersInput = {
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
};

export enum ApiKeySortField {
  CreatedAt = 'CREATED_AT',
  Id = 'ID',
  LastUsedAt = 'LAST_USED_AT',
  Name = 'NAME'
}

export type ApiKeySortInput = {
  field?: InputMaybe<ApiKeySortField>;
  order?: InputMaybe<SortOrder>;
};

export type ApiKeyUpdateInput = {
  expireAt?: InputMaybe<Scalars['Time']['input']>;
  isActive?: InputMaybe<Scalars['Boolean']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  permissions?: InputMaybe<Array<Permission>>;
};

export type Auth = {
  __typename?: 'Auth';
  accessToken: Scalars['String']['output'];
  refreshToken: Scalars['String']['output'];
};

export type AuthChallangeResponse = {
  __typename?: 'AuthChallangeResponse';
  challange: Scalars['String']['output'];
  signature: Scalars['String']['output'];
};

export type AuthProviderInput = {
  auto?: InputMaybe<Scalars['Boolean']['input']>;
  challange: Scalars['String']['input'];
  data: Scalars['String']['input'];
  provider: Scalars['String']['input'];
};

export type AuthSystemInput = {
  data: Scalars['String']['input'];
  refferedBy?: InputMaybe<Scalars['String']['input']>;
  signature: Scalars['String']['input'];
};

export type BuyRequest = {
  amountIn: AmountRequest;
  extra?: InputMaybe<QuickRequestExtra>;
  tokenIn: Scalars['String']['input'];
  tokenOut: Scalars['String']['input'];
};

export type CopyTrade = {
  __typename?: 'CopyTrade';
  activeUntil?: Maybe<Scalars['Time']['output']>;
  advancedSettings: CopyTradeAdvancedSettings;
  amountIn: Scalars['String']['output'];
  blacklistTokens: CopyTradeBlacklistTokenConnection;
  buySettings: CopyTradeMainSettings;
  currentExecutions: Scalars['Uint64']['output'];
  executions: CopyTradeExecutionConnection;
  id: Scalars['UUID']['output'];
  isEnabled: Scalars['Boolean']['output'];
  maxExecutions?: Maybe<Scalars['Uint64']['output']>;
  name: Scalars['String']['output'];
  readed: Scalars['Boolean']['output'];
  reason?: Maybe<CopyTradeDisableReason>;
  sellSettings: CopyTradeMainSettings;
  side: CopyTradeSide;
  tags: Array<Scalars['String']['output']>;
  targetWallet: Scalars['String']['output'];
  type: CopyTradeType;
  wallet: Wallet;
};


export type CopyTradeBlacklistTokensArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<CopyTradeBlacklistTokenFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type CopyTradeExecutionsArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<CopyTradeExecutionsFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};

export type CopyTradeAdvancedSettings = {
  __typename?: 'CopyTradeAdvancedSettings';
  MaxMcap?: Maybe<Scalars['Float']['output']>;
  MaxSolBuy?: Maybe<Scalars['Float']['output']>;
  MaxSolLP?: Maybe<Scalars['Float']['output']>;
  MinMcap?: Maybe<Scalars['Float']['output']>;
  MinSolBuy?: Maybe<Scalars['Float']['output']>;
  MinSolLP?: Maybe<Scalars['Float']['output']>;
  antiDublicateBuy: Scalars['Boolean']['output'];
  buyLimitPerToken?: Maybe<Scalars['Int']['output']>;
  useDefaultTargets: Scalars['Boolean']['output'];
};

export type CopyTradeAdvancedSettingsInput = {
  MaxMcap?: InputMaybe<Scalars['Float']['input']>;
  MaxSolBuy?: InputMaybe<Scalars['Float']['input']>;
  MaxSolLP?: InputMaybe<Scalars['Float']['input']>;
  MinMcap?: InputMaybe<Scalars['Float']['input']>;
  MinSolBuy?: InputMaybe<Scalars['Float']['input']>;
  MinSolLP?: InputMaybe<Scalars['Float']['input']>;
  antiDublicateBuy?: InputMaybe<Scalars['Boolean']['input']>;
  buyLimitPerToken?: InputMaybe<Scalars['Int']['input']>;
  useDefaultTargets?: InputMaybe<Scalars['Boolean']['input']>;
};

export type CopyTradeBlacklistToken = {
  __typename?: 'CopyTradeBlacklistToken';
  copyTrade: CopyTrade;
  id: Scalars['UUID']['output'];
  token: Token;
};

export type CopyTradeBlacklistTokenConnection = {
  __typename?: 'CopyTradeBlacklistTokenConnection';
  edges: Array<CopyTradeBlacklistTokenEdge>;
  pageInfo: PageInfo;
};

export type CopyTradeBlacklistTokenEdge = {
  __typename?: 'CopyTradeBlacklistTokenEdge';
  cursor: Scalars['UUID']['output'];
  node: CopyTradeBlacklistToken;
};

export type CopyTradeBlacklistTokenFiltersInput = {
  token?: InputMaybe<Scalars['String']['input']>;
};

export enum CopyTradeBlacklistTokenSortField {
  Id = 'ID'
}

export type CopyTradeBlacklistTokenSortInput = {
  field?: InputMaybe<CopyTradeBlacklistTokenSortField>;
  order?: InputMaybe<SortOrder>;
};

export type CopyTradeConnection = {
  __typename?: 'CopyTradeConnection';
  edges: Array<CopyTradeEdge>;
  pageInfo: PageInfo;
};

export type CopyTradeCreateInput = {
  advancedSettings?: InputMaybe<CopyTradeAdvancedSettingsInput>;
  amountIn: Scalars['String']['input'];
  buySettings?: InputMaybe<CopyTradeMainSettingsInput>;
  expiration?: InputMaybe<Scalars['Uint64']['input']>;
  isEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  maxExecutions?: InputMaybe<Scalars['Uint64']['input']>;
  name: Scalars['String']['input'];
  sellSettings?: InputMaybe<CopyTradeMainSettingsInput>;
  side: CopyTradeSide;
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
  targetWallet: Scalars['String']['input'];
  type: CopyTradeType;
};

export enum CopyTradeDisableReason {
  ReasonAll = 'REASON_ALL',
  ReasonExpired = 'REASON_EXPIRED',
  ReasonMaxExecutionsReached = 'REASON_MAX_EXECUTIONS_REACHED',
  ReasonNone = 'REASON_NONE',
  ReasonNoBalance = 'REASON_NO_BALANCE',
  ReasonRug = 'REASON_RUG'
}

export type CopyTradeEdge = {
  __typename?: 'CopyTradeEdge';
  cursor: Scalars['UUID']['output'];
  node: CopyTrade;
};

export type CopyTradeExecution = {
  __typename?: 'CopyTradeExecution';
  amountIn: Scalars['String']['output'];
  copyTrade: CopyTrade;
  createdAt: Scalars['Time']['output'];
  error?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  readed: Scalars['Boolean']['output'];
  reason: CopyTradeExecutionReason;
  side: CopyTradeSide;
  targetSignature: Scalars['String']['output'];
  token: Token;
  transaction?: Maybe<Transaction>;
  updatedAt: Scalars['Time']['output'];
};

export type CopyTradeExecutionConnection = {
  __typename?: 'CopyTradeExecutionConnection';
  edges: Array<CopyTradeExecutionEdge>;
  pageInfo: PageInfo;
};

export type CopyTradeExecutionEdge = {
  __typename?: 'CopyTradeExecutionEdge';
  cursor: Scalars['UUID']['output'];
  node: CopyTradeExecution;
};

export enum CopyTradeExecutionReason {
  AntiDuplicate = 'ANTI_DUPLICATE',
  BlacklistToken = 'BLACKLIST_TOKEN',
  Bought = 'BOUGHT',
  BuyLimitToken = 'BUY_LIMIT_TOKEN',
  Expired = 'EXPIRED',
  Failed = 'FAILED',
  MaxMcap = 'MAX_MCAP',
  MaxSolBuy = 'MAX_SOL_BUY',
  MaxSolLp = 'MAX_SOL_LP',
  MinMcap = 'MIN_MCAP',
  MinSolBuy = 'MIN_SOL_BUY',
  MinSolLp = 'MIN_SOL_LP',
  NoBalance = 'NO_BALANCE',
  NoTokenBalance = 'NO_TOKEN_BALANCE',
  ReasonAll = 'REASON_ALL',
  ReasonNone = 'REASON_NONE',
  Rug = 'RUG',
  Sold = 'SOLD'
}

export type CopyTradeExecutionsFiltersInput = {
  readed?: InputMaybe<Scalars['Boolean']['input']>;
  reason?: InputMaybe<CopyTradeExecutionReason>;
  signature?: InputMaybe<Scalars['String']['input']>;
};

export enum CopyTradeExecutionsSortField {
  Id = 'ID'
}

export type CopyTradeExecutionsSortInput = {
  field?: InputMaybe<CopyTradeExecutionsSortField>;
  order?: InputMaybe<SortOrder>;
};

export type CopyTradeMainSettings = {
  __typename?: 'CopyTradeMainSettings';
  dynamicMevTip?: Maybe<DynamicMevTipEnum>;
  mevTip?: Maybe<Scalars['Float']['output']>;
  slippageAll?: Maybe<Scalars['Int']['output']>;
  slippagePumpfun?: Maybe<Scalars['Int']['output']>;
  tip?: Maybe<Scalars['Float']['output']>;
  useAntiMev?: Maybe<Scalars['Boolean']['output']>;
  useDynamicMevTip?: Maybe<Scalars['Boolean']['output']>;
};

export type CopyTradeMainSettingsInput = {
  dynamicMevTip?: InputMaybe<DynamicMevTipEnum>;
  mevTip?: InputMaybe<Scalars['Float']['input']>;
  slippageAll?: InputMaybe<Scalars['Int']['input']>;
  slippagePumpfun?: InputMaybe<Scalars['Int']['input']>;
  tip?: InputMaybe<Scalars['Float']['input']>;
  useAntiMev?: InputMaybe<Scalars['Boolean']['input']>;
  useDynamicMevTip?: InputMaybe<Scalars['Boolean']['input']>;
};

export enum CopyTradeSide {
  Buy = 'BUY',
  BuyAndSell = 'BUY_AND_SELL',
  Sell = 'SELL'
}

export type CopyTradeTagUpdateInput = {
  add?: InputMaybe<Array<Scalars['String']['input']>>;
  remove?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type CopyTradeTemplate = {
  __typename?: 'CopyTradeTemplate';
  activeUntil?: Maybe<Scalars['Time']['output']>;
  advancedSettings: CopyTradeAdvancedSettings;
  amountIn: Scalars['String']['output'];
  blacklistTokens: CopyTradeTemplateBlacklistTokenConnection;
  buySettings: CopyTradeMainSettings;
  id: Scalars['UUID']['output'];
  isEnabled: Scalars['Boolean']['output'];
  maxExecutions?: Maybe<Scalars['Uint64']['output']>;
  name: Scalars['String']['output'];
  sellSettings: CopyTradeMainSettings;
  side: CopyTradeSide;
  tags: Array<Scalars['String']['output']>;
  targetWallet: Scalars['String']['output'];
  type: CopyTradeType;
};


export type CopyTradeTemplateBlacklistTokensArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<CopyTradeTemplateBlacklistTokenFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};

export type CopyTradeTemplateBlacklistToken = {
  __typename?: 'CopyTradeTemplateBlacklistToken';
  copyTradeTemplate: CopyTradeTemplate;
  id: Scalars['UUID']['output'];
  token: Token;
};

export type CopyTradeTemplateBlacklistTokenConnection = {
  __typename?: 'CopyTradeTemplateBlacklistTokenConnection';
  edges: Array<CopyTradeTemplateBlacklistTokenEdge>;
  pageInfo: PageInfo;
};

export type CopyTradeTemplateBlacklistTokenEdge = {
  __typename?: 'CopyTradeTemplateBlacklistTokenEdge';
  cursor: Scalars['UUID']['output'];
  node: CopyTradeTemplateBlacklistToken;
};

export type CopyTradeTemplateBlacklistTokenFiltersInput = {
  token?: InputMaybe<Scalars['String']['input']>;
};

export enum CopyTradeTemplateBlacklistTokenSortField {
  CreatedAt = 'CREATED_AT',
  Id = 'ID'
}

export type CopyTradeTemplateBlacklistTokenSortInput = {
  field?: InputMaybe<CopyTradeTemplateBlacklistTokenSortField>;
  order?: InputMaybe<SortOrder>;
};

export type CopyTradeTemplateUpdateInput = {
  advancedSettings?: InputMaybe<CopyTradeAdvancedSettingsInput>;
  amountIn?: InputMaybe<Scalars['String']['input']>;
  buySettings?: InputMaybe<CopyTradeMainSettingsInput>;
  expiration?: InputMaybe<Scalars['Uint64']['input']>;
  isEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  maxExecutions?: InputMaybe<Scalars['Uint64']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  sellSettings?: InputMaybe<CopyTradeMainSettingsInput>;
  side?: InputMaybe<CopyTradeSide>;
  targetWallet?: InputMaybe<Scalars['String']['input']>;
  type?: InputMaybe<CopyTradeType>;
};

export enum CopyTradeType {
  Exact = 'EXACT',
  Percentage = 'PERCENTAGE',
  UserInput = 'USER_INPUT'
}

export type CopyTradeUpdateInput = {
  advancedSettings?: InputMaybe<CopyTradeAdvancedSettingsInput>;
  amountIn?: InputMaybe<Scalars['String']['input']>;
  buySettings?: InputMaybe<CopyTradeMainSettingsInput>;
  expiration?: InputMaybe<Scalars['Uint64']['input']>;
  isEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  maxExecutions?: InputMaybe<Scalars['Uint64']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  sellSettings?: InputMaybe<CopyTradeMainSettingsInput>;
  side?: InputMaybe<CopyTradeSide>;
  tags?: InputMaybe<CopyTradeTagUpdateInput>;
  targetWallet?: InputMaybe<Scalars['String']['input']>;
  type?: InputMaybe<CopyTradeType>;
};

export type CopyTradesFiltersInput = {
  readed?: InputMaybe<Scalars['Boolean']['input']>;
  reason?: InputMaybe<CopyTradeDisableReason>;
  targetWallet?: InputMaybe<Scalars['String']['input']>;
  type?: InputMaybe<CopyTradeType>;
};

export enum CopyTradesSortField {
  Id = 'ID'
}

export type CopyTradesSortInput = {
  field?: InputMaybe<CopyTradesSortField>;
  order?: InputMaybe<SortOrder>;
};

export type CreatorTarget = {
  __typename?: 'CreatorTarget';
  actionAmount: Scalars['Float']['output'];
  actionPercent: Scalars['Float']['output'];
  actionType: CreatorTargetActionType;
  activeUntil?: Maybe<Scalars['Time']['output']>;
  createdAt: Scalars['Time']['output'];
  creatorAddress?: Maybe<Scalars['String']['output']>;
  currentExecutions: Scalars['Uint64']['output'];
  executions: CreatorTargetExecutionConnection;
  extra?: Maybe<CreatorTargetExtra>;
  id: Scalars['UUID']['output'];
  isEnabled: Scalars['Boolean']['output'];
  maxExecutions?: Maybe<Scalars['Uint64']['output']>;
  minSellAmount: Scalars['Float']['output'];
  portfolio: Portfolio;
  readed: Scalars['Boolean']['output'];
  reason?: Maybe<CreatorTargetDisableReason>;
  side: CreatorTargetSide;
  targetType: CreatorTargetType;
  thresholdPercent: Scalars['Float']['output'];
  tokenMint: Scalars['String']['output'];
  updatedAt: Scalars['Time']['output'];
};


export type CreatorTargetExecutionsArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<CreatorTargetExecutionsFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};

export enum CreatorTargetActionType {
  FixedAmount = 'FIXED_AMOUNT',
  MirrorPercent = 'MIRROR_PERCENT'
}

export type CreatorTargetConnection = {
  __typename?: 'CreatorTargetConnection';
  edges: Array<CreatorTargetEdge>;
  pageInfo: PageInfo;
};

export enum CreatorTargetDisableReason {
  ReasonAll = 'REASON_ALL',
  ReasonExpired = 'REASON_EXPIRED',
  ReasonFailed = 'REASON_FAILED',
  ReasonMaxExecutionsReached = 'REASON_MAX_EXECUTIONS_REACHED',
  ReasonNone = 'REASON_NONE',
  ReasonNoBalance = 'REASON_NO_BALANCE'
}

export type CreatorTargetEdge = {
  __typename?: 'CreatorTargetEdge';
  cursor: Scalars['UUID']['output'];
  node: CreatorTarget;
};

export type CreatorTargetExecution = {
  __typename?: 'CreatorTargetExecution';
  createdAt: Scalars['Time']['output'];
  creatorSellPercentage: Scalars['Float']['output'];
  creatorTarget: CreatorTarget;
  error?: Maybe<Scalars['String']['output']>;
  id: Scalars['UUID']['output'];
  readed: Scalars['Boolean']['output'];
  reason: CreatorTargetExecutionReason;
  side: CreatorTargetSide;
  transaction?: Maybe<Transaction>;
  updatedAt: Scalars['Time']['output'];
};

export type CreatorTargetExecutionConnection = {
  __typename?: 'CreatorTargetExecutionConnection';
  edges: Array<CreatorTargetExecutionEdge>;
  pageInfo: PageInfo;
};

export type CreatorTargetExecutionEdge = {
  __typename?: 'CreatorTargetExecutionEdge';
  cursor: Scalars['UUID']['output'];
  node: CreatorTargetExecution;
};

export enum CreatorTargetExecutionReason {
  Expired = 'EXPIRED',
  Failed = 'FAILED',
  NoBalance = 'NO_BALANCE',
  ReasonAll = 'REASON_ALL',
  ReasonNone = 'REASON_NONE',
  Rug = 'RUG',
  Triggered = 'TRIGGERED'
}

export type CreatorTargetExecutionsFiltersInput = {
  creatorTargetId?: InputMaybe<Scalars['Uint64']['input']>;
  readed?: InputMaybe<Scalars['Boolean']['input']>;
  reason?: InputMaybe<CreatorTargetExecutionReason>;
  signature?: InputMaybe<Scalars['String']['input']>;
  transactionId?: InputMaybe<Scalars['Uint64']['input']>;
};

export enum CreatorTargetExecutionsSortField {
  Id = 'ID'
}

export type CreatorTargetExecutionsSortInput = {
  field?: InputMaybe<CreatorTargetExecutionsSortField>;
  order?: InputMaybe<SortOrder>;
};

export type CreatorTargetExtra = {
  __typename?: 'CreatorTargetExtra';
  dynamicMevTip?: Maybe<DynamicMevTipEnum>;
  mevTip?: Maybe<Scalars['Float']['output']>;
  slippage?: Maybe<Scalars['Int']['output']>;
  tip?: Maybe<Scalars['Float']['output']>;
  useAntiMev?: Maybe<Scalars['Boolean']['output']>;
  useDynamicMevTip?: Maybe<Scalars['Boolean']['output']>;
};

export enum CreatorTargetSide {
  Buy = 'BUY',
  Sell = 'SELL'
}

export enum CreatorTargetType {
  SellAll = 'SELL_ALL',
  SellAny = 'SELL_ANY'
}

export type CreatorTargetUpdateExtra = {
  dynamicMevTip?: InputMaybe<DynamicMevTipEnum>;
  mevTip?: InputMaybe<Scalars['Float']['input']>;
  slippage?: InputMaybe<Scalars['Int']['input']>;
  tip?: InputMaybe<Scalars['Float']['input']>;
  useAntiMev?: InputMaybe<Scalars['Boolean']['input']>;
  useDynamicMevTip?: InputMaybe<Scalars['Boolean']['input']>;
};

export type CreatorTargetUpdateInput = {
  actionAmount?: InputMaybe<Scalars['Float']['input']>;
  actionPercent?: InputMaybe<Scalars['Float']['input']>;
  actionType?: InputMaybe<CreatorTargetActionType>;
  activeUntil?: InputMaybe<Scalars['Uint64']['input']>;
  extra?: InputMaybe<CreatorTargetUpdateExtra>;
  isEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  maxExecutions?: InputMaybe<Scalars['Uint64']['input']>;
  minSellAmount?: InputMaybe<Scalars['Float']['input']>;
  side?: InputMaybe<CreatorTargetSide>;
  targetType?: InputMaybe<CreatorTargetType>;
  thresholdPercent?: InputMaybe<Scalars['Float']['input']>;
};

export type CreatorTargetsFiltersInput = {
  creatorAddress?: InputMaybe<Scalars['String']['input']>;
  isEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  portfolio?: InputMaybe<Scalars['String']['input']>;
  readed?: InputMaybe<Scalars['Boolean']['input']>;
  reason?: InputMaybe<CreatorTargetDisableReason>;
  targetType?: InputMaybe<CreatorTargetType>;
  tokenMint?: InputMaybe<Scalars['String']['input']>;
};

export enum CreatorTargetsSortField {
  Id = 'ID'
}

export type CreatorTargetsSortInput = {
  field?: InputMaybe<CreatorTargetsSortField>;
  order?: InputMaybe<SortOrder>;
};

export type DefaultCreatorTarget = {
  __typename?: 'DefaultCreatorTarget';
  actionAmount: Scalars['Float']['output'];
  actionPercent: Scalars['Float']['output'];
  actionType: CreatorTargetActionType;
  extra?: Maybe<CreatorTargetExtra>;
  id: Scalars['UUID']['output'];
  isEnabled: Scalars['Boolean']['output'];
  maxExecutions?: Maybe<Scalars['Uint64']['output']>;
  minSellAmount: Scalars['Float']['output'];
  side: CreatorTargetSide;
  slippage?: Maybe<Scalars['Uint64']['output']>;
  targetType: CreatorTargetType;
  thresholdPercent: Scalars['Float']['output'];
  wallet: Wallet;
};

export type DefaultCreatorTargetConnection = {
  __typename?: 'DefaultCreatorTargetConnection';
  edges: Array<DefaultCreatorTargetEdge>;
  pageInfo: PageInfo;
};

export type DefaultCreatorTargetEdge = {
  __typename?: 'DefaultCreatorTargetEdge';
  cursor: Scalars['UUID']['output'];
  node: DefaultCreatorTarget;
};

export type DefaultCreatorTargetUpdateInput = {
  actionAmount?: InputMaybe<Scalars['Float']['input']>;
  actionPercent?: InputMaybe<Scalars['Float']['input']>;
  actionType?: InputMaybe<CreatorTargetActionType>;
  extra?: InputMaybe<CreatorTargetUpdateExtra>;
  isEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  maxExecutions?: InputMaybe<Scalars['Uint64']['input']>;
  minSellAmount?: InputMaybe<Scalars['Float']['input']>;
  side?: InputMaybe<CreatorTargetSide>;
  slippage?: InputMaybe<Scalars['Uint64']['input']>;
  targetType?: InputMaybe<CreatorTargetType>;
  thresholdPercent?: InputMaybe<Scalars['Float']['input']>;
};

export type DefaultCreatorTargetsFiltersInput = {
  targetType?: InputMaybe<CreatorTargetType>;
};

export enum DefaultCreatorTargetsSortField {
  Id = 'ID'
}

export type DefaultCreatorTargetsSortInput = {
  field?: InputMaybe<DefaultCreatorTargetsSortField>;
  order?: InputMaybe<SortOrder>;
};

export type DefaultTarget = {
  __typename?: 'DefaultTarget';
  extra?: Maybe<TargetExtra>;
  id: Scalars['UUID']['output'];
  isEnabled?: Maybe<Scalars['Boolean']['output']>;
  slippage?: Maybe<Scalars['Uint64']['output']>;
  target?: Maybe<Scalars['Float']['output']>;
  type: TargetType;
  value?: Maybe<Scalars['Uint64']['output']>;
};

export type DefaultTargetConnection = {
  __typename?: 'DefaultTargetConnection';
  edges: Array<DefaultTargetEdge>;
  pageInfo: PageInfo;
};

export type DefaultTargetEdge = {
  __typename?: 'DefaultTargetEdge';
  cursor: Scalars['UUID']['output'];
  node: DefaultTarget;
};

export type DefaultTargetUpdateInput = {
  extra?: InputMaybe<TargetUpdateExtra>;
  isEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  slippage?: InputMaybe<Scalars['Uint64']['input']>;
  target?: InputMaybe<Scalars['Float']['input']>;
  value?: InputMaybe<Scalars['Uint64']['input']>;
};

export type DefaultTargetsFiltersInput = {
  type?: InputMaybe<TargetType>;
};

export enum DefaultTargetsSortField {
  Id = 'ID'
}

export type DefaultTargetsSortInput = {
  field?: InputMaybe<DefaultTargetsSortField>;
  order?: InputMaybe<SortOrder>;
};

export enum DexChartType {
  Birdeye = 'BIRDEYE',
  Dexscreener = 'DEXSCREENER',
  Photon = 'PHOTON'
}

export enum DynamicMevTipEnum {
  High = 'HIGH',
  Medium = 'MEDIUM',
  VeryHigh = 'VERY_HIGH'
}

export type DynamicMevTips = {
  __typename?: 'DynamicMevTips';
  high: Scalars['String']['output'];
  medium: Scalars['String']['output'];
  veryHigh: Scalars['String']['output'];
};

export type GlobalStats = {
  __typename?: 'GlobalStats';
  totalNoRefSum: Scalars['Float']['output'];
  totalPending: Scalars['Float']['output'];
  totalRefSum: Scalars['Float']['output'];
  totalTaxes: Scalars['Float']['output'];
  totalWithdrawn: Scalars['Float']['output'];
};

export type LpMCap = {
  __typename?: 'LpMCap';
  value: Scalars['Float']['output'];
};

export type LpPair = {
  __typename?: 'LpPair';
  baseToken: Token;
  baseVault: Scalars['Float']['output'];
  id: Scalars['UUID']['output'];
  isLaunchpad: Scalars['Boolean']['output'];
  isMigrating?: Maybe<Scalars['Boolean']['output']>;
  isRugged: Scalars['Boolean']['output'];
  mCap: LpMCap;
  portfolioId?: Maybe<Scalars['UUID']['output']>;
  price: LpPrice;
  priceImpact: LpPriceImpact;
  quoteToken: Token;
  quoteVault: Scalars['Float']['output'];
  routes: Array<LpRoute>;
  tax: LpTax;
  type: LpType;
};

export type LpPrice = {
  __typename?: 'LpPrice';
  native: Scalars['Float']['output'];
  value: Scalars['Float']['output'];
};

export type LpPriceImpact = {
  __typename?: 'LpPriceImpact';
  native: Scalars['Float']['output'];
  value: Scalars['Float']['output'];
};

export type LpRoute = {
  __typename?: 'LpRoute';
  baseToken: Token;
  mint: Scalars['String']['output'];
  quoteToken: Token;
  type: LpType;
};

export type LpTax = {
  __typename?: 'LpTax';
  platform?: Maybe<Scalars['Float']['output']>;
  total?: Maybe<Scalars['Float']['output']>;
  transfer?: Maybe<Scalars['Float']['output']>;
};

export enum LpType {
  Meteora = 'Meteora',
  MeteoraDbc = 'MeteoraDbc',
  MeteoraDlmm = 'MeteoraDlmm',
  MeteoraDyn2 = 'MeteoraDyn2',
  Moonshot = 'Moonshot',
  Orca = 'Orca',
  PumpAmm = 'PumpAmm',
  Pumpfun = 'Pumpfun',
  Ray = 'Ray',
  RayClmm = 'RayClmm',
  RayCpmm = 'RayCpmm',
  RayLaunchpad = 'RayLaunchpad'
}

export type Mutation = {
  __typename?: 'Mutation';
  addCopyTradeTemplateBlacklistToken: CopyTradeTemplateBlacklistToken;
  apiKeyCreate: ApiKeyCreateResponse;
  apiKeyDelete: Scalars['Boolean']['output'];
  apiKeyRevoke: Scalars['Boolean']['output'];
  apiKeyUpdate: ApiKey;
  authOnceTokenSystem: Scalars['String']['output'];
  authProvider: Auth;
  authSystem: Auth;
  confirmCopyTradeTemplate: CopyTrade;
  confirmOrderTemplate: Order;
  confirmOrderTemplateByToken: Order;
  copyTradeBlacklistTokenAdd: CopyTradeBlacklistToken;
  copyTradeBlacklistTokenRemove: CopyTradeBlacklistToken;
  copyTradeBlacklistTokenRemoveAll: CopyTradeBlacklistTokenConnection;
  copyTradeCreate: CopyTrade;
  copyTradeDelete: Scalars['Boolean']['output'];
  copyTradeMarkReaded?: Maybe<Scalars['Boolean']['output']>;
  copyTradeUpdate: CopyTrade;
  createOrUpdateCopyTradeTemplate: CopyTradeTemplate;
  createOrUpdateOrderTemplateByToken: OrderTemplate;
  creatorTargetExecutionMarkReaded?: Maybe<Scalars['Boolean']['output']>;
  creatorTargetMarkReaded?: Maybe<Scalars['Boolean']['output']>;
  creatorTargetUpdate: CreatorTarget;
  defaultCreatorTargetUpdate: DefaultCreatorTarget;
  defaultTargetUpdate: DefaultTarget;
  importWallet: Wallet;
  isValidPrivateKey: Scalars['Boolean']['output'];
  isValidWallet: Scalars['Boolean']['output'];
  orderCreate: Order;
  orderDelete: Scalars['Boolean']['output'];
  orderDeleteAll: Scalars['Boolean']['output'];
  orderMarkReaded?: Maybe<Scalars['Boolean']['output']>;
  orderUpdate: Order;
  portfolioDelete: Scalars['Boolean']['output'];
  portfolioImportWithSol: Portfolio;
  portfolioInitialSell: Transaction;
  portfolioInitialSellByToken: Transaction;
  quickBuy: Transaction;
  quickSell: Transaction;
  quickSellPreview: SellPreview;
  quickTransfer: Scalars['String']['output'];
  referralsRequestWithdraw: ReferralWithdraw;
  referralsUpdateCustomTag: Referrals;
  refreshToken: RefreshTokenResponse;
  removeCopyTradeTemplateBlacklistToken: CopyTradeTemplateBlacklistToken;
  removeCopyTradeTemplateBlacklistTokenAll: CopyTradeTemplateBlacklistTokenConnection;
  resetCopyTradeTemplate: Scalars['Boolean']['output'];
  resetOrderTemplate: Scalars['Boolean']['output'];
  resetWallet: Wallet;
  settingsProfileActivate: SettingProfile;
  settingsProfileUpdate: SettingProfile;
  systemCreateCampaignReferral: ReferralCampaing;
  systemCreateNonceForWallet: Scalars['Boolean']['output'];
  systemUserReferralMoveToTagByRefference: Referrals;
  systemUserReferralSetBonusByRefference: Referrals;
  systemUserReferralWithdrawConfirmByRefference: ReferralWithdrawConfirmed;
  targetMarkReaded?: Maybe<Scalars['Boolean']['output']>;
  targetUpdate: Target;
  updateOrderTemplate: OrderTemplate;
  walletExportPk: Scalars['String']['output'];
};


export type MutationAddCopyTradeTemplateBlacklistTokenArgs = {
  templateId: Scalars['UUID']['input'];
  token: Scalars['String']['input'];
};


export type MutationApiKeyCreateArgs = {
  input: ApiKeyCreateInput;
};


export type MutationApiKeyDeleteArgs = {
  id: Scalars['ID']['input'];
};


export type MutationApiKeyRevokeArgs = {
  id: Scalars['ID']['input'];
};


export type MutationApiKeyUpdateArgs = {
  id: Scalars['ID']['input'];
  input: ApiKeyUpdateInput;
};


export type MutationAuthOnceTokenSystemArgs = {
  input: AuthSystemInput;
};


export type MutationAuthProviderArgs = {
  input: AuthProviderInput;
};


export type MutationAuthSystemArgs = {
  input: AuthSystemInput;
};


export type MutationConfirmCopyTradeTemplateArgs = {
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
};


export type MutationConfirmOrderTemplateArgs = {
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
  uuid: Scalars['UUID']['input'];
};


export type MutationConfirmOrderTemplateByTokenArgs = {
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
  token: Scalars['String']['input'];
};


export type MutationCopyTradeBlacklistTokenAddArgs = {
  copyTradeId: Scalars['UUID']['input'];
  token: Scalars['String']['input'];
};


export type MutationCopyTradeBlacklistTokenRemoveArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationCopyTradeBlacklistTokenRemoveAllArgs = {
  copyTradeId: Scalars['UUID']['input'];
};


export type MutationCopyTradeCreateArgs = {
  input: CopyTradeCreateInput;
};


export type MutationCopyTradeDeleteArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationCopyTradeMarkReadedArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationCopyTradeUpdateArgs = {
  id: Scalars['UUID']['input'];
  input: CopyTradeUpdateInput;
};


export type MutationCreateOrUpdateCopyTradeTemplateArgs = {
  input: CopyTradeTemplateUpdateInput;
};


export type MutationCreateOrUpdateOrderTemplateByTokenArgs = {
  input: OrderTemplateUpdateInput;
  token: Scalars['String']['input'];
};


export type MutationCreatorTargetExecutionMarkReadedArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationCreatorTargetMarkReadedArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationCreatorTargetUpdateArgs = {
  id: Scalars['UUID']['input'];
  input: CreatorTargetUpdateInput;
};


export type MutationDefaultCreatorTargetUpdateArgs = {
  id: Scalars['UUID']['input'];
  input: DefaultCreatorTargetUpdateInput;
};


export type MutationDefaultTargetUpdateArgs = {
  id: Scalars['UUID']['input'];
  input: DefaultTargetUpdateInput;
};


export type MutationImportWalletArgs = {
  privateKey: Scalars['String']['input'];
};


export type MutationIsValidPrivateKeyArgs = {
  privateKey: Scalars['String']['input'];
};


export type MutationIsValidWalletArgs = {
  publicKey: Scalars['String']['input'];
};


export type MutationOrderCreateArgs = {
  input: OrderCreateInput;
};


export type MutationOrderDeleteArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationOrderMarkReadedArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationOrderUpdateArgs = {
  id: Scalars['UUID']['input'];
  input: OrderUpdateInput;
};


export type MutationPortfolioDeleteArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationPortfolioImportWithSolArgs = {
  amountIn: Scalars['String']['input'];
  token: Scalars['String']['input'];
};


export type MutationPortfolioInitialSellArgs = {
  extra?: InputMaybe<QuickRequestExtra>;
  id: Scalars['UUID']['input'];
  tokenOut: Scalars['String']['input'];
};


export type MutationPortfolioInitialSellByTokenArgs = {
  extra?: InputMaybe<QuickRequestExtra>;
  token: Scalars['String']['input'];
  tokenOut: Scalars['String']['input'];
};


export type MutationQuickBuyArgs = {
  request: BuyRequest;
};


export type MutationQuickSellArgs = {
  request: SellRequest;
};


export type MutationQuickSellPreviewArgs = {
  token: Scalars['String']['input'];
};


export type MutationQuickTransferArgs = {
  request: TransferRequest;
};


export type MutationReferralsUpdateCustomTagArgs = {
  input: Scalars['String']['input'];
};


export type MutationRefreshTokenArgs = {
  token: Scalars['String']['input'];
};


export type MutationRemoveCopyTradeTemplateBlacklistTokenArgs = {
  tokenId: Scalars['UUID']['input'];
};


export type MutationRemoveCopyTradeTemplateBlacklistTokenAllArgs = {
  templateId: Scalars['UUID']['input'];
};


export type MutationResetOrderTemplateArgs = {
  token: Scalars['String']['input'];
};


export type MutationResetWalletArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationSettingsProfileActivateArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationSettingsProfileUpdateArgs = {
  id: Scalars['UUID']['input'];
  input: SettingUpdateInput;
};


export type MutationSystemCreateCampaignReferralArgs = {
  tag: Scalars['String']['input'];
};


export type MutationSystemCreateNonceForWalletArgs = {
  force: Scalars['Boolean']['input'];
  wallet: Scalars['UUID']['input'];
};


export type MutationSystemUserReferralMoveToTagByRefferenceArgs = {
  refference: Scalars['String']['input'];
  tag: Scalars['String']['input'];
};


export type MutationSystemUserReferralSetBonusByRefferenceArgs = {
  refference: Scalars['String']['input'];
  value: Scalars['Float']['input'];
};


export type MutationSystemUserReferralWithdrawConfirmByRefferenceArgs = {
  amount: Scalars['Float']['input'];
  refference: Scalars['String']['input'];
};


export type MutationTargetMarkReadedArgs = {
  id: Scalars['UUID']['input'];
};


export type MutationTargetUpdateArgs = {
  id: Scalars['UUID']['input'];
  input: TargetUpdateInput;
};


export type MutationUpdateOrderTemplateArgs = {
  input: OrderTemplateUpdateInput;
  uuid: Scalars['UUID']['input'];
};


export type MutationWalletExportPkArgs = {
  id: Scalars['UUID']['input'];
};

export type Order = {
  __typename?: 'Order';
  activeUntil: Scalars['Time']['output'];
  amountIn: Scalars['String']['output'];
  extra?: Maybe<OrderExtra>;
  id: Scalars['UUID']['output'];
  lpPair: LpPair;
  readed: Scalars['Boolean']['output'];
  reason?: Maybe<OrderDisableReason>;
  sign?: Maybe<Scalars['String']['output']>;
  slippage: Scalars['Uint64']['output'];
  tags: Array<Scalars['String']['output']>;
  target: Scalars['String']['output'];
  token: Token;
  type: OrderType;
  wallet: Wallet;
};

export type OrderConnection = {
  __typename?: 'OrderConnection';
  edges: Array<OrderEdge>;
  pageInfo: PageInfo;
};

export type OrderCreateInput = {
  amountIn: Scalars['String']['input'];
  expiration: Scalars['Uint64']['input'];
  extra?: InputMaybe<OrderUpdateExtra>;
  slippage?: InputMaybe<Scalars['Uint64']['input']>;
  tags?: InputMaybe<Array<Scalars['String']['input']>>;
  target: Scalars['String']['input'];
  token: Scalars['String']['input'];
  type: OrderType;
};

export enum OrderDisableReason {
  ReasonAll = 'REASON_ALL',
  ReasonBought = 'REASON_BOUGHT',
  ReasonExpired = 'REASON_EXPIRED',
  ReasonLowBalance = 'REASON_LOW_BALANCE',
  ReasonNone = 'REASON_NONE',
  ReasonRug = 'REASON_RUG'
}

export type OrderEdge = {
  __typename?: 'OrderEdge';
  cursor: Scalars['UUID']['output'];
  node: Order;
};

export type OrderExtra = {
  __typename?: 'OrderExtra';
  dynamicMevTip?: Maybe<DynamicMevTipEnum>;
  mevTip?: Maybe<Scalars['Float']['output']>;
  slippage?: Maybe<Scalars['Int']['output']>;
  tip?: Maybe<Scalars['Float']['output']>;
  useAntiMev?: Maybe<Scalars['Boolean']['output']>;
  useDynamicMevTip?: Maybe<Scalars['Boolean']['output']>;
};

export type OrderTemplate = {
  __typename?: 'OrderTemplate';
  activeUntil: Scalars['Time']['output'];
  amountIn: Scalars['String']['output'];
  extra: OrderExtra;
  id: Scalars['UUID']['output'];
  tags: Array<Scalars['String']['output']>;
  target: Scalars['String']['output'];
  token: Token;
  type: OrderType;
};

export type OrderTemplateUpdateInput = {
  amountIn?: InputMaybe<Scalars['String']['input']>;
  expiration?: InputMaybe<Scalars['Uint64']['input']>;
  extra?: InputMaybe<OrderUpdateExtra>;
  target?: InputMaybe<Scalars['String']['input']>;
  type?: InputMaybe<OrderType>;
};

export enum OrderType {
  LaunchpadBuy = 'LAUNCHPAD_BUY',
  LimitMcap = 'LIMIT_MCAP',
  LimitUsd = 'LIMIT_USD',
  LimitUsdPercentage = 'LIMIT_USD_PERCENTAGE'
}

export type OrderUpdateExtra = {
  dynamicMevTip?: InputMaybe<DynamicMevTipEnum>;
  mevTip?: InputMaybe<Scalars['Float']['input']>;
  slippage?: InputMaybe<Scalars['Int']['input']>;
  tip?: InputMaybe<Scalars['Float']['input']>;
  useAntiMev?: InputMaybe<Scalars['Boolean']['input']>;
  useDynamicMevTip?: InputMaybe<Scalars['Boolean']['input']>;
};

export type OrderUpdateInput = {
  amountIn?: InputMaybe<Scalars['String']['input']>;
  expiration?: InputMaybe<Scalars['Uint64']['input']>;
  extra?: InputMaybe<OrderUpdateExtra>;
  slippage?: InputMaybe<Scalars['Uint64']['input']>;
  tags?: InputMaybe<OrderUpdateTagInput>;
  target?: InputMaybe<Scalars['String']['input']>;
  type?: InputMaybe<OrderType>;
};

export type OrderUpdateTagInput = {
  add?: InputMaybe<Array<Scalars['String']['input']>>;
  remove?: InputMaybe<Array<Scalars['String']['input']>>;
};

export type OrdersFiltersInput = {
  readed?: InputMaybe<Scalars['Boolean']['input']>;
  reason?: InputMaybe<OrderDisableReason>;
  token?: InputMaybe<Scalars['String']['input']>;
  type?: InputMaybe<OrderType>;
};

export enum OrdersSortField {
  Id = 'ID'
}

export type OrdersSortInput = {
  field?: InputMaybe<OrdersSortField>;
  order?: InputMaybe<SortOrder>;
};

export type PageInfo = {
  __typename?: 'PageInfo';
  endCursor?: Maybe<Scalars['UUID']['output']>;
  hasNextPage: Scalars['Boolean']['output'];
  hasPreviousPage: Scalars['Boolean']['output'];
  startCursor?: Maybe<Scalars['UUID']['output']>;
  totalCount: Scalars['Uint64']['output'];
};

export enum Permission {
  CopyTradeCreate = 'COPY_TRADE_CREATE',
  CopyTradeDelete = 'COPY_TRADE_DELETE',
  CopyTradeUpdate = 'COPY_TRADE_UPDATE',
  DefaultTargetUpdate = 'DEFAULT_TARGET_UPDATE',
  FullAccess = 'FULL_ACCESS',
  OrderCancel = 'ORDER_CANCEL',
  OrderCreate = 'ORDER_CREATE',
  OrderUpdate = 'ORDER_UPDATE',
  PortfolioDelete = 'PORTFOLIO_DELETE',
  QuickBuy = 'QUICK_BUY',
  QuickSell = 'QUICK_SELL',
  ReferralUpdate = 'REFERRAL_UPDATE',
  SettingsUpdate = 'SETTINGS_UPDATE',
  TargetUpdate = 'TARGET_UPDATE',
  WalletExportPrivateKey = 'WALLET_EXPORT_PRIVATE_KEY',
  WalletImport = 'WALLET_IMPORT',
  WalletReset = 'WALLET_RESET',
  WalletTransfer = 'WALLET_TRANSFER'
}

export type PorfolioAvgPrice = {
  __typename?: 'PorfolioAvgPrice';
  value: Scalars['Float']['output'];
};

export type PorfolioBalance = {
  __typename?: 'PorfolioBalance';
  percentage: Scalars['Float']['output'];
  value: Scalars['Float']['output'];
};

export type PorfolioCashedOut = {
  __typename?: 'PorfolioCashedOut';
  native: Scalars['Float']['output'];
};

export type PorfolioInitial = {
  __typename?: 'PorfolioInitial';
  isSold: Scalars['Boolean']['output'];
  native: Scalars['Float']['output'];
  totalNative: Scalars['Float']['output'];
};

export type PorfolioMCap = {
  __typename?: 'PorfolioMCap';
  native: Scalars['Float']['output'];
  value: Scalars['Float']['output'];
};

export type PorfolioPriceImpact = {
  __typename?: 'PorfolioPriceImpact';
  native: Scalars['Float']['output'];
  value: Scalars['Float']['output'];
};

export type PorfolioProfit = {
  __typename?: 'PorfolioProfit';
  native: Scalars['Float']['output'];
  percentage: Scalars['Float']['output'];
  profitable: Scalars['Boolean']['output'];
};

export type PorfolioWorth = {
  __typename?: 'PorfolioWorth';
  native: Scalars['Float']['output'];
  value: Scalars['Float']['output'];
};

export type Portfolio = {
  __typename?: 'Portfolio';
  active: Scalars['Boolean']['output'];
  avgPrice: PorfolioAvgPrice;
  balance: PorfolioBalance;
  cashedOut: PorfolioCashedOut;
  hasError: Scalars['Boolean']['output'];
  id: Scalars['UUID']['output'];
  initial: PorfolioInitial;
  lpPair?: Maybe<LpPair>;
  mCap: PorfolioMCap;
  priceImpact: PorfolioPriceImpact;
  profit: PorfolioProfit;
  token?: Maybe<Token>;
  wallet: Wallet;
  worth: PorfolioWorth;
};

export type PortfolioConnection = {
  __typename?: 'PortfolioConnection';
  edges: Array<PortfolioEdge>;
  pageInfo: PageInfo;
};

export type PortfolioEdge = {
  __typename?: 'PortfolioEdge';
  cursor: Scalars['UUID']['output'];
  node: Portfolio;
};

export type PortfolioTransactionDelta = {
  __typename?: 'PortfolioTransactionDelta';
  amountIn: Scalars['Float']['output'];
  amountOut: Scalars['Float']['output'];
  baseHoldingAmount: Scalars['Float']['output'];
  profit: Scalars['Float']['output'];
  quoteHoldingAmount: Scalars['Float']['output'];
};

export enum PortfoliosSortField {
  Id = 'ID'
}

export type PortfoliosSortInput = {
  field?: InputMaybe<PortfoliosSortField>;
  order?: InputMaybe<SortOrder>;
};

export type Query = {
  __typename?: 'Query';
  activeSettingProfile: SettingProfile;
  apiKey: ApiKey;
  apiKeys: ApiKeyConnection;
  authChallange: AuthChallangeResponse;
  authProviders: Array<Scalars['String']['output']>;
  copyTrade: CopyTrade;
  copyTradeTemplate: CopyTradeTemplate;
  copyTrades: CopyTradeConnection;
  creatorTarget: CreatorTarget;
  creatorTargetExecutions: CreatorTargetExecutionConnection;
  creatorTargets: CreatorTargetConnection;
  defaultCreatorTargets: DefaultCreatorTargetConnection;
  defaultTargets: DefaultTargetConnection;
  defaultWallet: Wallet;
  dynamicMevTips: DynamicMevTips;
  globalStats: GlobalStats;
  lpPair: LpPair;
  order: Order;
  orderTemplate: OrderTemplate;
  orderTemplateByToken: OrderTemplate;
  orders: OrderConnection;
  ping: Scalars['Boolean']['output'];
  portfolio: Portfolio;
  portfolioByToken: Portfolio;
  portfolios: PortfolioConnection;
  referrals: Referrals;
  settings: Array<SettingProfile>;
  systemCopyTradeExecutions: CopyTradeExecutionConnection;
  systemCopyTrades: CopyTradeConnection;
  systemCreatorTargetExecutions: CreatorTargetExecutionConnection;
  systemCreatorTargets: CreatorTargetConnection;
  systemOrders: OrderConnection;
  systemReferralCampaigns: ReferralCampaingConnection;
  systemTargets: TargetConnection;
  systemUserReferralsByRefference: Referrals;
  systemUserReferralsByTag: Referrals;
  systemUserReferralsWithdraws: SystemReferralWithdrawItems;
  systemUserStatsByRefference: UserStat;
  systemWallet: SystemWallet;
  systemWalletByRefference: SystemWallet;
  target: Target;
  targets: TargetConnection;
  transaction: Transaction;
  transactionBySign: Transaction;
  transactions: TransactionConnection;
  transationStatus: TxStatus;
  wallets: WalletConnection;
};


export type QueryApiKeyArgs = {
  id: Scalars['ID']['input'];
};


export type QueryApiKeysArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<ApiKeyFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  sorters?: InputMaybe<Array<InputMaybe<ApiKeySortInput>>>;
};


export type QueryAuthChallangeArgs = {
  provider: Scalars['String']['input'];
};


export type QueryCopyTradeArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryCopyTradesArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<CopyTradesFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  sorters?: InputMaybe<Array<InputMaybe<CopyTradesSortInput>>>;
};


export type QueryCreatorTargetArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryCreatorTargetExecutionsArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<CreatorTargetExecutionsFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  sorters?: InputMaybe<Array<InputMaybe<CreatorTargetExecutionsSortInput>>>;
};


export type QueryCreatorTargetsArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<CreatorTargetsFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  sorters?: InputMaybe<Array<InputMaybe<CreatorTargetsSortInput>>>;
};


export type QueryDefaultCreatorTargetsArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<DefaultCreatorTargetsFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  sorters?: InputMaybe<Array<InputMaybe<DefaultCreatorTargetsSortInput>>>;
};


export type QueryDefaultTargetsArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<DefaultTargetsFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  sorters?: InputMaybe<Array<InputMaybe<DefaultTargetsSortInput>>>;
};


export type QueryLpPairArgs = {
  id?: InputMaybe<Scalars['UUID']['input']>;
  tokenIn: Scalars['String']['input'];
  tokenOut: Scalars['String']['input'];
};


export type QueryOrderArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryOrderTemplateArgs = {
  uuid: Scalars['UUID']['input'];
};


export type QueryOrderTemplateByTokenArgs = {
  token: Scalars['String']['input'];
};


export type QueryOrdersArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<OrdersFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  sorters?: InputMaybe<Array<InputMaybe<OrdersSortInput>>>;
};


export type QueryPortfolioArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryPortfolioByTokenArgs = {
  token: Scalars['String']['input'];
};


export type QueryPortfoliosArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  sorters?: InputMaybe<Array<InputMaybe<PortfoliosSortInput>>>;
};


export type QuerySystemCopyTradeExecutionsArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<CopyTradeExecutionsFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QuerySystemCopyTradesArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<CopyTradesFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QuerySystemCreatorTargetExecutionsArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<CreatorTargetExecutionsFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QuerySystemCreatorTargetsArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<CreatorTargetsFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QuerySystemOrdersArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<OrdersFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QuerySystemReferralCampaignsArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QuerySystemTargetsArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<TargetsFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QuerySystemUserReferralsByRefferenceArgs = {
  refference: Scalars['String']['input'];
};


export type QuerySystemUserReferralsByTagArgs = {
  tag: Scalars['String']['input'];
};


export type QuerySystemUserReferralsWithdrawsArgs = {
  first?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QuerySystemUserStatsByRefferenceArgs = {
  refference: Scalars['String']['input'];
};


export type QuerySystemWalletArgs = {
  id: Scalars['UUID']['input'];
};


export type QuerySystemWalletByRefferenceArgs = {
  refference: Scalars['String']['input'];
};


export type QueryTargetArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryTargetsArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<TargetsFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
  sorters?: InputMaybe<Array<InputMaybe<TargetsSortInput>>>;
};


export type QueryTransactionArgs = {
  id: Scalars['UUID']['input'];
};


export type QueryTransactionBySignArgs = {
  sign: Scalars['String']['input'];
};


export type QueryTransactionsArgs = {
  Offset?: InputMaybe<Scalars['Int']['input']>;
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  filters?: InputMaybe<Array<InputMaybe<TransactionsFiltersInput>>>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  sorters?: InputMaybe<Array<InputMaybe<TransactionsSortInput>>>;
};


export type QueryTransationStatusArgs = {
  sign: Scalars['String']['input'];
};


export type QueryWalletsArgs = {
  after?: InputMaybe<Scalars['UUID']['input']>;
  before?: InputMaybe<Scalars['UUID']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  last?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};

export type QuickRequestExtra = {
  bypassDublicateGuard?: InputMaybe<Scalars['Boolean']['input']>;
  dynamicMevTip?: InputMaybe<DynamicMevTipEnum>;
  mevTip?: InputMaybe<Scalars['Float']['input']>;
  slippage?: InputMaybe<Scalars['Int']['input']>;
  tip?: InputMaybe<Scalars['Float']['input']>;
  useAntiMev?: InputMaybe<Scalars['Boolean']['input']>;
  useDynamicMevTip?: InputMaybe<Scalars['Boolean']['input']>;
};

export type ReferralCampaing = {
  __typename?: 'ReferralCampaing';
  amount: Scalars['Float']['output'];
  id: Scalars['UUID']['output'];
  tag: Scalars['String']['output'];
};

export type ReferralCampaingConnection = {
  __typename?: 'ReferralCampaingConnection';
  edges: Array<ReferralCampaingEdge>;
  pageInfo: PageInfo;
};

export type ReferralCampaingEdge = {
  __typename?: 'ReferralCampaingEdge';
  cursor: Scalars['UUID']['output'];
  node: ReferralCampaing;
};

export type ReferralLevel = {
  __typename?: 'ReferralLevel';
  amount: Scalars['Float']['output'];
  bonus: Scalars['Uint64']['output'];
  counter: Scalars['Uint64']['output'];
};

export type ReferralWithdraw = {
  __typename?: 'ReferralWithdraw';
  amount: Scalars['Float']['output'];
};

export type ReferralWithdrawConfirmed = {
  __typename?: 'ReferralWithdrawConfirmed';
  amount: Scalars['Float']['output'];
  refference: Scalars['String']['output'];
  userId: Scalars['UUID']['output'];
};

export type Referrals = {
  __typename?: 'Referrals';
  amount: Scalars['Float']['output'];
  customTag?: Maybe<Scalars['String']['output']>;
  lastWithdrawn?: Maybe<Scalars['String']['output']>;
  level1: ReferralLevel;
  level2: ReferralLevel;
  level3: ReferralLevel;
  level4: ReferralLevel;
  pending: Scalars['Float']['output'];
  tag: Scalars['String']['output'];
  withdrawn: Scalars['Float']['output'];
};

export type RefreshTokenResponse = {
  __typename?: 'RefreshTokenResponse';
  accessToken: Scalars['String']['output'];
};

export type SellPreview = {
  __typename?: 'SellPreview';
  balance: TokenBalance;
  lpPair: LpPair;
  token: Token;
  wallet: Wallet;
  worth: TokenWorth;
};

export type SellRequest = {
  amountIn: AmountRequest;
  extra?: InputMaybe<QuickRequestExtra>;
  tokenIn: Scalars['String']['input'];
  tokenOut: Scalars['String']['input'];
};

export type SettingAutobuy = {
  __typename?: 'SettingAutobuy';
  dublicateGuard: Scalars['Boolean']['output'];
  enabled: Scalars['Boolean']['output'];
  value: Scalars['String']['output'];
};

export type SettingAutobuyInput = {
  dublicateGuard?: InputMaybe<Scalars['Boolean']['input']>;
  enabled?: InputMaybe<Scalars['Boolean']['input']>;
  value?: InputMaybe<Scalars['String']['input']>;
};

export type SettingBuy = {
  __typename?: 'SettingBuy';
  buttons: SettingBuyButtons;
  lpRange: SettingLpRange;
  maxPriceImpact: SettingMaxPriceImpact;
  maxTax: SettingMaxTax;
  mcap: SettingMcap;
  slippages: SettingSwapSlippages;
  swapTip: SettingSwapTip;
  swapType: SettingSwapType;
};

export type SettingBuyButtons = {
  __typename?: 'SettingBuyButtons';
  left: Scalars['String']['output'];
  leftTop: Scalars['String']['output'];
  middle: Scalars['String']['output'];
  right: Scalars['String']['output'];
  rightTop: Scalars['String']['output'];
};

export type SettingBuyButtonsInput = {
  left?: InputMaybe<Scalars['String']['input']>;
  leftTop?: InputMaybe<Scalars['String']['input']>;
  middle?: InputMaybe<Scalars['String']['input']>;
  right?: InputMaybe<Scalars['String']['input']>;
  rightTop?: InputMaybe<Scalars['String']['input']>;
};

export type SettingBuyInput = {
  buttons?: InputMaybe<SettingBuyButtonsInput>;
  lpRange?: InputMaybe<SettingLpRangeInput>;
  maxPriceImpact?: InputMaybe<SettingMaxPriceImpactInput>;
  maxTax?: InputMaybe<SettingMaxTaxInput>;
  mcap?: InputMaybe<SettingMcapInput>;
  slippages?: InputMaybe<SettingSwapSlippagesInput>;
  swapTip?: InputMaybe<SettingSwapTipInput>;
  swapType?: InputMaybe<SettingSwapTypeInput>;
};

export type SettingLpRange = {
  __typename?: 'SettingLpRange';
  max: Scalars['Float']['output'];
  min: Scalars['Float']['output'];
};

export type SettingLpRangeInput = {
  max?: InputMaybe<Scalars['Float']['input']>;
  min?: InputMaybe<Scalars['Float']['input']>;
};

export type SettingMaxPriceImpact = {
  __typename?: 'SettingMaxPriceImpact';
  value: Scalars['Float']['output'];
};

export type SettingMaxPriceImpactInput = {
  value?: InputMaybe<Scalars['Float']['input']>;
};

export type SettingMaxTax = {
  __typename?: 'SettingMaxTax';
  value: Scalars['Float']['output'];
};

export type SettingMaxTaxInput = {
  value?: InputMaybe<Scalars['Float']['input']>;
};

export type SettingMcap = {
  __typename?: 'SettingMcap';
  max: Scalars['Float']['output'];
  min: Scalars['Float']['output'];
};

export type SettingMcapInput = {
  max?: InputMaybe<Scalars['Float']['input']>;
  min?: InputMaybe<Scalars['Float']['input']>;
};

export type SettingProfile = {
  __typename?: 'SettingProfile';
  autoBuy: SettingAutobuy;
  buy: SettingBuy;
  dexChart: DexChartType;
  id: Scalars['UUID']['output'];
  isActive: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  sell: SettingSell;
};

export type SettingSell = {
  __typename?: 'SettingSell';
  buttons: SettingSellyButtons;
  maxTax: SettingMaxTax;
  mcap: SettingMcap;
  slippages: SettingSwapSlippages;
  swapTip: SettingSwapTip;
  swapType: SettingSwapType;
};

export type SettingSellInput = {
  buttons?: InputMaybe<SettingSellyButtonsInput>;
  maxTax?: InputMaybe<SettingMaxTaxInput>;
  mcap?: InputMaybe<SettingMcapInput>;
  slippages?: InputMaybe<SettingSwapSlippagesInput>;
  swapTip?: InputMaybe<SettingSwapTipInput>;
  swapType?: InputMaybe<SettingSwapTypeInput>;
};

export type SettingSellyButtons = {
  __typename?: 'SettingSellyButtons';
  left: Scalars['String']['output'];
  right: Scalars['String']['output'];
};

export type SettingSellyButtonsInput = {
  left?: InputMaybe<Scalars['String']['input']>;
  right?: InputMaybe<Scalars['String']['input']>;
};

export type SettingSwapSlippages = {
  __typename?: 'SettingSwapSlippages';
  all: Scalars['Float']['output'];
  limit: Scalars['Float']['output'];
  pumpfun: Scalars['Float']['output'];
};

export type SettingSwapSlippagesInput = {
  all?: InputMaybe<Scalars['Float']['input']>;
  limit?: InputMaybe<Scalars['Float']['input']>;
  pumpfun?: InputMaybe<Scalars['Float']['input']>;
};

export type SettingSwapTip = {
  __typename?: 'SettingSwapTip';
  custom: SettingSwapTipCustom;
  dynamic: SettingSwapTipDynamic;
};

export type SettingSwapTipCustom = {
  __typename?: 'SettingSwapTipCustom';
  value: Scalars['String']['output'];
};

export type SettingSwapTipDynamic = {
  __typename?: 'SettingSwapTipDynamic';
  enabled: Scalars['Boolean']['output'];
  type: DynamicMevTipEnum;
};

export type SettingSwapTipInput = {
  custom?: InputMaybe<SettingSwapTipInputCustom>;
  dynamic?: InputMaybe<SettingSwapTipInputDynamic>;
};

export type SettingSwapTipInputCustom = {
  value?: InputMaybe<Scalars['String']['input']>;
};

export type SettingSwapTipInputDynamic = {
  type: DynamicMevTipEnum;
};

export type SettingSwapType = {
  __typename?: 'SettingSwapType';
  antimev: SettingSwapTypeAntimev;
  turbo: SettingSwapTypeTurbo;
};

export type SettingSwapTypeAntimev = {
  __typename?: 'SettingSwapTypeAntimev';
  enabled: Scalars['Boolean']['output'];
};

export type SettingSwapTypeInput = {
  antimev?: InputMaybe<SettingSwapTypeInputAntimev>;
  turbo?: InputMaybe<SettingSwapTypeInputTurbo>;
};

export type SettingSwapTypeInputAntimev = {
  enabled?: InputMaybe<Scalars['Boolean']['input']>;
};

export type SettingSwapTypeInputTurbo = {
  priority?: InputMaybe<Scalars['String']['input']>;
};

export type SettingSwapTypeTurbo = {
  __typename?: 'SettingSwapTypeTurbo';
  priority: Scalars['String']['output'];
};

export type SettingUpdateInput = {
  autoBuy?: InputMaybe<SettingAutobuyInput>;
  buy?: InputMaybe<SettingBuyInput>;
  dexChart?: InputMaybe<DexChartType>;
  sell?: InputMaybe<SettingSellInput>;
};

export type SimplePageInfo = {
  __typename?: 'SimplePageInfo';
  hasNextPage: Scalars['Boolean']['output'];
  hasPreviousPage: Scalars['Boolean']['output'];
  totalCount: Scalars['Uint64']['output'];
};

export enum SortOrder {
  Asc = 'ASC',
  Desc = 'DESC'
}

export type Subscription = {
  __typename?: 'Subscription';
  health: Scalars['Boolean']['output'];
  subCopyTradeCreated: CopyTrade;
  subCopyTradeUpdate: CopyTrade;
  subCopyTradesDelete: CopyTrade;
  subCopyTradesUpdate: CopyTrade;
  subCreatorTargetExecutionsUpdate: CreatorTargetExecution;
  subCreatorTargetUpdate: CreatorTarget;
  subCreatorTargetsUpdate: CreatorTarget;
  subDefaultCreatorTargetsUpdate: DefaultCreatorTarget;
  subDefaultTargetsUpdate: DefaultTarget;
  subLpPairUpdate: LpPair;
  subOrderCreated: Order;
  subOrderUpdate: Order;
  subOrdersDelete: Order;
  subOrdersUpdate: Order;
  subPortfolioCreated: Portfolio;
  subPortfolioUpdate: Portfolio;
  subPortfoliosDelete: Portfolio;
  subPortfoliosUpdate: Portfolio;
  subSystemCopyTradeExecutionsCreate: CopyTradeExecution;
  subSystemCopyTradeExecutionsUpdate: CopyTradeExecution;
  subSystemCopyTradesUpdate: CopyTrade;
  subSystemCreatorTargetExecutionsCreate: CreatorTargetExecution;
  subSystemCreatorTargetExecutionsUpdate: CreatorTargetExecution;
  subSystemCreatorTargetsUpdate: CreatorTarget;
  subSystemOrderCreated: Order;
  subSystemOrdersUpdate: Order;
  subSystemTargetsUpdate: Target;
  subSystemTransactionsUpdate: Transaction;
  subSystemUserReferralUpdate: Referrals;
  subTargetUpdate: Target;
  subTargetsUpdate: Target;
  subTransactionCreated: Transaction;
  subTransactionUpdate: Transaction;
  subTransactionUpdateBySign: Transaction;
  subTransactionsUpdate: Transaction;
};


export type SubscriptionSubCopyTradeUpdateArgs = {
  id: Scalars['UUID']['input'];
};


export type SubscriptionSubCreatorTargetUpdateArgs = {
  id: Scalars['UUID']['input'];
};


export type SubscriptionSubLpPairUpdateArgs = {
  id?: InputMaybe<Scalars['UUID']['input']>;
  tokenIn: Scalars['String']['input'];
  tokenOut: Scalars['String']['input'];
};


export type SubscriptionSubOrderUpdateArgs = {
  id: Scalars['UUID']['input'];
};


export type SubscriptionSubPortfolioUpdateArgs = {
  id: Scalars['UUID']['input'];
};


export type SubscriptionSubTargetUpdateArgs = {
  id: Scalars['UUID']['input'];
};


export type SubscriptionSubTransactionUpdateArgs = {
  id: Scalars['UUID']['input'];
  preload?: InputMaybe<Scalars['Boolean']['input']>;
};


export type SubscriptionSubTransactionUpdateBySignArgs = {
  preload?: InputMaybe<Scalars['Boolean']['input']>;
  sign: Scalars['String']['input'];
};

export type SystemReferralWithdraw = {
  __typename?: 'SystemReferralWithdraw';
  amount: Scalars['Float']['output'];
  refference: Scalars['String']['output'];
  userId: Scalars['UUID']['output'];
};

export type SystemReferralWithdrawItems = {
  __typename?: 'SystemReferralWithdrawItems';
  items: Array<SystemReferralWithdraw>;
  pageInfo: SimplePageInfo;
};

export type SystemWallet = {
  __typename?: 'SystemWallet';
  balance: WalletBalance;
  id: Scalars['UUID']['output'];
  publicKey: Scalars['String']['output'];
  refference?: Maybe<Scalars['String']['output']>;
};

export type Target = {
  __typename?: 'Target';
  currentPriceUsd?: Maybe<Scalars['Float']['output']>;
  extra?: Maybe<TargetExtra>;
  id: Scalars['UUID']['output'];
  isEnabled: Scalars['Boolean']['output'];
  portfolio: Portfolio;
  readed: Scalars['Boolean']['output'];
  reason?: Maybe<TargetDisableReason>;
  sign?: Maybe<Scalars['String']['output']>;
  slippage?: Maybe<Scalars['Uint64']['output']>;
  target: Scalars['Float']['output'];
  targetPrice?: Maybe<Scalars['Float']['output']>;
  targetPriceUsd?: Maybe<Scalars['Float']['output']>;
  type: TargetType;
  value: Scalars['Uint64']['output'];
};

export type TargetConnection = {
  __typename?: 'TargetConnection';
  edges: Array<TargetEdge>;
  pageInfo: PageInfo;
};

export enum TargetDisableReason {
  All = 'ALL',
  Expired = 'EXPIRED',
  None = 'NONE',
  NoBalance = 'NO_BALANCE',
  Rug = 'RUG',
  Sold = 'SOLD',
  Triggered = 'TRIGGERED',
  Worthless = 'WORTHLESS'
}

export type TargetEdge = {
  __typename?: 'TargetEdge';
  cursor: Scalars['UUID']['output'];
  node: Target;
};

export type TargetExtra = {
  __typename?: 'TargetExtra';
  dynamicMevTip?: Maybe<DynamicMevTipEnum>;
  mevTip?: Maybe<Scalars['Float']['output']>;
  slippage?: Maybe<Scalars['Int']['output']>;
  tip?: Maybe<Scalars['Float']['output']>;
  useAntiMev?: Maybe<Scalars['Boolean']['output']>;
  useDynamicMevTip?: Maybe<Scalars['Boolean']['output']>;
};

export enum TargetType {
  LaunchpadSell = 'LAUNCHPAD_SELL',
  Pt = 'PT',
  PtFixed = 'PT_FIXED',
  Sl = 'SL',
  SlProfit = 'SL_PROFIT',
  SlProfitDelay = 'SL_PROFIT_DELAY',
  SlTrailing = 'SL_TRAILING',
  SlTrailingDelay = 'SL_TRAILING_DELAY'
}

export type TargetUpdateExtra = {
  dynamicMevTip?: InputMaybe<DynamicMevTipEnum>;
  mevTip?: InputMaybe<Scalars['Float']['input']>;
  slippage?: InputMaybe<Scalars['Int']['input']>;
  tip?: InputMaybe<Scalars['Float']['input']>;
  useAntiMev?: InputMaybe<Scalars['Boolean']['input']>;
  useDynamicMevTip?: InputMaybe<Scalars['Boolean']['input']>;
};

export type TargetUpdateInput = {
  extra?: InputMaybe<TargetUpdateExtra>;
  isEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  slippage?: InputMaybe<Scalars['Uint64']['input']>;
  target?: InputMaybe<Scalars['Float']['input']>;
  value?: InputMaybe<Scalars['Uint64']['input']>;
};

export type TargetsFiltersInput = {
  isEnabled?: InputMaybe<Scalars['Boolean']['input']>;
  portfolio?: InputMaybe<Scalars['String']['input']>;
  readed?: InputMaybe<Scalars['Boolean']['input']>;
  reason?: InputMaybe<TargetDisableReason>;
  type?: InputMaybe<TargetType>;
};

export enum TargetsSortField {
  Id = 'ID'
}

export type TargetsSortInput = {
  field?: InputMaybe<TargetsSortField>;
  order?: InputMaybe<SortOrder>;
};

export type TipInput = {
  DynamicMevTip?: InputMaybe<DynamicMevTipEnum>;
  MevTip?: InputMaybe<Scalars['String']['input']>;
  Tip?: InputMaybe<Scalars['String']['input']>;
  UseAntimev?: InputMaybe<Scalars['Boolean']['input']>;
};

export type Token = {
  __typename?: 'Token';
  decimals: Scalars['Int']['output'];
  hasError: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  mint: Scalars['String']['output'];
  name: Scalars['String']['output'];
  symbol: Scalars['String']['output'];
};

export type TokenBalance = {
  __typename?: 'TokenBalance';
  percentage: Scalars['Float']['output'];
  value: Scalars['Float']['output'];
};

export type TokenPrice = {
  __typename?: 'TokenPrice';
  native: Scalars['Float']['output'];
  value: Scalars['Float']['output'];
};

export type TokenWorth = {
  __typename?: 'TokenWorth';
  native: Scalars['Float']['output'];
  value: Scalars['Float']['output'];
};

export type Transaction = {
  __typename?: 'Transaction';
  baseAmount: Scalars['Float']['output'];
  baseToken: Token;
  copyTradeExecution?: Maybe<CopyTradeExecution>;
  createdAt: Scalars['Time']['output'];
  id: Scalars['UUID']['output'];
  isBuy: Scalars['Boolean']['output'];
  mCap: TransactionMCap;
  order?: Maybe<Order>;
  porfolioDelta?: Maybe<PortfolioTransactionDelta>;
  portfolio?: Maybe<Portfolio>;
  quoteAmount: Scalars['Float']['output'];
  quotePriceUsd: Scalars['Float']['output'];
  quoteToken: Token;
  replacedBy?: Maybe<Scalars['String']['output']>;
  sellPercentage?: Maybe<Scalars['Int']['output']>;
  sign: Scalars['String']['output'];
  status: TxStatus;
  target?: Maybe<Target>;
};

export type TransactionConnection = {
  __typename?: 'TransactionConnection';
  edges: Array<TransactionEdge>;
  pageInfo: PageInfo;
};

export type TransactionEdge = {
  __typename?: 'TransactionEdge';
  cursor: Scalars['UUID']['output'];
  node: Transaction;
};

export type TransactionMCap = {
  __typename?: 'TransactionMCap';
  value: Scalars['Float']['output'];
};

export type TransactionsFiltersInput = {
  portfolio?: InputMaybe<Scalars['String']['input']>;
};

export enum TransactionsSortField {
  Id = 'ID'
}

export type TransactionsSortInput = {
  field?: InputMaybe<TransactionsSortField>;
  order?: InputMaybe<SortOrder>;
};

export type TransferRequest = {
  amountIn: AmountRequest;
  extra?: InputMaybe<QuickRequestExtra>;
  recipient: Scalars['String']['input'];
  token: Scalars['String']['input'];
};

export type TxStatus = {
  __typename?: 'TxStatus';
  confirmed: Scalars['Boolean']['output'];
  error?: Maybe<Scalars['String']['output']>;
  timeout?: Maybe<Scalars['Boolean']['output']>;
};

export type UserStat = {
  __typename?: 'UserStat';
  buyCounter: Scalars['Uint64']['output'];
  buyFailCounter: Scalars['Uint64']['output'];
  buySuccessCounter: Scalars['Uint64']['output'];
  refference: Scalars['String']['output'];
  sellCounter: Scalars['Uint64']['output'];
  sellFailCounter: Scalars['Uint64']['output'];
  sellSuccessCounter: Scalars['Uint64']['output'];
  userId: Scalars['UUID']['output'];
};

export type Wallet = {
  __typename?: 'Wallet';
  balance: WalletBalance;
  id: Scalars['UUID']['output'];
  publicKey: Scalars['String']['output'];
};

export type WalletBalance = {
  __typename?: 'WalletBalance';
  native: Scalars['Float']['output'];
};

export type WalletConnection = {
  __typename?: 'WalletConnection';
  edges: Array<WalletEdge>;
  pageInfo: PageInfo;
};

export type WalletEdge = {
  __typename?: 'WalletEdge';
  cursor: Scalars['UUID']['output'];
  node: Wallet;
};

export type AuthSystemMutationVariables = Exact<{
  input: AuthSystemInput;
}>;


export type AuthSystemMutation = { __typename?: 'Mutation', authSystem: { __typename?: 'Auth', accessToken: string, refreshToken: string } };

export type RefreshTokenQueryMutationVariables = Exact<{
  token: Scalars['String']['input'];
}>;


export type RefreshTokenQueryMutation = { __typename?: 'Mutation', refreshToken: { __typename?: 'RefreshTokenResponse', accessToken: string } };

export type QuickBuyMutationMutationVariables = Exact<{
  request: BuyRequest;
}>;


export type QuickBuyMutationMutation = { __typename?: 'Mutation', quickBuy: { __typename?: 'Transaction', id: any, sign: string, status: { __typename?: 'TxStatus', confirmed: boolean, error?: string | null }, baseToken: { __typename?: 'Token', mint: string, name: string, symbol: string, decimals: number }, quoteToken: { __typename?: 'Token', mint: string, name: string, symbol: string }, porfolioDelta?: { __typename?: 'PortfolioTransactionDelta', profit: number, baseHoldingAmount: number, quoteHoldingAmount: number } | null } };

export type TokenQueryVariables = Exact<{
  tokenIn: Scalars['String']['input'];
  tokenOut: Scalars['String']['input'];
}>;


export type TokenQuery = { __typename?: 'Query', lpPair: { __typename?: 'LpPair', quoteToken: { __typename?: 'Token', id: string, mint: string, name: string, symbol: string } } };
