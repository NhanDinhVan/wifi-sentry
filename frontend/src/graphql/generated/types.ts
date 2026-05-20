export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string };
  String: { input: string; output: string };
  Boolean: { input: boolean; output: boolean };
  Int: { input: number; output: number };
  Float: { input: number; output: number };
  DateTime: { input: string; output: string };
};

export type AccessPointResponseDto = {
  __typename?: 'AccessPointResponseDto';
  authentication?: Maybe<Scalars['String']['output']>;
  bssid?: Maybe<Scalars['String']['output']>;
  channel?: Maybe<Scalars['Int']['output']>;
  encryption?: Maybe<Scalars['String']['output']>;
  frequency?: Maybe<Scalars['String']['output']>;
  platform: Scalars['String']['output'];
  signalStrength?: Maybe<Scalars['Float']['output']>;
  ssid: Scalars['String']['output'];
};

export type AnalyzeAccessPointRequestDto = {
  authentication?: InputMaybe<Scalars['String']['input']>;
  bssid?: InputMaybe<Scalars['String']['input']>;
  channel?: InputMaybe<Scalars['Int']['input']>;
  encryption?: InputMaybe<Scalars['String']['input']>;
  frequency?: InputMaybe<Scalars['String']['input']>;
  llmConfig: LlmConfigInputDto;
  platform: Scalars['String']['input'];
  signalStrength?: InputMaybe<Scalars['Float']['input']>;
  ssid: Scalars['String']['input'];
};

export type LlmConfigInputDto = {
  apiKey?: InputMaybe<Scalars['String']['input']>;
  baseUrl?: InputMaybe<Scalars['String']['input']>;
  model: Scalars['String']['input'];
  provider: LlmProvider;
};

export type LlmProvider = 'CLAUDE' | 'CUSTOM' | 'OLLAMA' | 'OPENAI';

export type Mutation = {
  __typename?: 'Mutation';
  analyzeAccessPoint: SecurityAnalysisResponseDto;
  testAiConnection: TestConnectionResponseDto;
  updateUser: UserResponseDto;
};

export type MutationAnalyzeAccessPointArgs = {
  input: AnalyzeAccessPointRequestDto;
};

export type MutationTestAiConnectionArgs = {
  input: TestConnectionRequestDto;
};

export type AttackScenarioResponseDto = {
  __typename?: 'AttackScenarioResponseDto';
  detail: Scalars['String']['output'];
  findingIds: Array<Scalars['String']['output']>;
  technique: Scalars['String']['output'];
  title: Scalars['String']['output'];
};

export type Query = {
  __typename?: 'Query';
  getAllUsers: Array<UserResponseDto>;
  scanWifi: Array<AccessPointResponseDto>;
};

export type RemediationStepResponseDto = {
  __typename?: 'RemediationStepResponseDto';
  action: Scalars['String']['output'];
  priority: Scalars['Int']['output'];
  rationale: Scalars['String']['output'];
};

export type SecurityAnalysisResponseDto = {
  __typename?: 'SecurityAnalysisResponseDto';
  attackScenarios: Array<AttackScenarioResponseDto>;
  findings: Array<SecurityFindingResponseDto>;
  llmAvailable: Scalars['Boolean']['output'];
  rawResponse: Scalars['String']['output'];
  remediationRoadmap: Array<RemediationStepResponseDto>;
  riskNarrative: Scalars['String']['output'];
};

export type SecurityFindingResponseDto = {
  __typename?: 'SecurityFindingResponseDto';
  analystNote?: Maybe<Scalars['String']['output']>;
  category: Scalars['String']['output'];
  detail: Scalars['String']['output'];
  id: Scalars['String']['output'];
  recommendation: Scalars['String']['output'];
  severity: Scalars['String']['output'];
  standard: Scalars['String']['output'];
  title: Scalars['String']['output'];
};

export type TestConnectionRequestDto = {
  llmConfig: LlmConfigInputDto;
};

export type TestConnectionResponseDto = {
  __typename?: 'TestConnectionResponseDto';
  latencyMs?: Maybe<Scalars['Int']['output']>;
  message: Scalars['String']['output'];
  success: Scalars['Boolean']['output'];
};

export type UpdateUserRequestDto = {
  dayOfBirth?: InputMaybe<Scalars['DateTime']['input']>;
  firstName?: InputMaybe<Scalars['String']['input']>;
  lastName?: InputMaybe<Scalars['String']['input']>;
};

export type UserResponseDto = {
  __typename?: 'UserResponseDto';
  createdAt?: Maybe<Scalars['DateTime']['output']>;
  dayOfBirth?: Maybe<Scalars['DateTime']['output']>;
  email: Scalars['String']['output'];
  firstName: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  lastName: Scalars['String']['output'];
  updatedAt?: Maybe<Scalars['DateTime']['output']>;
};
