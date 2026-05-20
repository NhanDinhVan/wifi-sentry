/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> =
  | T
  | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
import { GraphQLClient, RequestOptions } from 'graphql-request';
import gql from 'graphql-tag';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
type GraphQLClientRequestHeaders = RequestOptions['requestHeaders'];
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

export type AttackScenarioResponseDto = {
  __typename?: 'AttackScenarioResponseDto';
  detail: Scalars['String']['output'];
  findingIds: Array<Scalars['String']['output']>;
  technique: Scalars['String']['output'];
  title: Scalars['String']['output'];
};

export type RemediationStepResponseDto = {
  __typename?: 'RemediationStepResponseDto';
  action: Scalars['String']['output'];
  priority: Scalars['Int']['output'];
  rationale: Scalars['String']['output'];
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

export enum LlmProvider {
  Claude = 'CLAUDE',
  Custom = 'CUSTOM',
  Ollama = 'OLLAMA',
  Openai = 'OPENAI',
}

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

export type MutationUpdateUserArgs = {
  id: Scalars['ID']['input'];
  input: UpdateUserRequestDto;
};

export type Query = {
  __typename?: 'Query';
  getAllUsers: Array<UserResponseDto>;
  scanWifi: Array<AccessPointResponseDto>;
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

export type AnalyzeAccessPointRequestDto = {
  authentication?: string | null | undefined;
  bssid?: string | null | undefined;
  channel?: number | null | undefined;
  encryption?: string | null | undefined;
  frequency?: string | null | undefined;
  llmConfig: LlmConfigInputDto;
  platform: string;
  signalStrength?: number | null | undefined;
  ssid: string;
};

export type LlmConfigInputDto = {
  apiKey?: string | null | undefined;
  baseUrl?: string | null | undefined;
  model: string;
  provider: LlmProvider;
};

export type LlmProvider = 'CLAUDE' | 'CUSTOM' | 'OLLAMA' | 'OPENAI';

export type TestConnectionRequestDto = {
  llmConfig: LlmConfigInputDto;
};

export type TestAiConnectionMutationVariables = Exact<{
  input: TestConnectionRequestDto;
}>;

export type TestAiConnectionMutation = {
  testAiConnection: { success: boolean; message: string; latencyMs: number | null };
};

export type AnalyzeAccessPointMutationVariables = Exact<{
  input: AnalyzeAccessPointRequestDto;
}>;

export type AnalyzeAccessPointMutation = {
  analyzeAccessPoint: {
    llmAvailable: boolean;
    riskNarrative: string;
    rawResponse: string;
    findings: Array<{
      id: string;
      severity: string;
      category: string;
      title: string;
      detail: string;
      recommendation: string;
      standard: string;
      analystNote: string | null;
    }>;
    attackScenarios: Array<{
      title: string;
      findingIds: Array<string>;
      technique: string;
      detail: string;
    }>;
    remediationRoadmap: Array<{
      priority: number;
      action: string;
      rationale: string;
    }>;
  };
};

export type ScanWifiQueryVariables = Exact<{ [key: string]: never }>;

export type ScanWifiQuery = {
  scanWifi: Array<{
    ssid: string;
    bssid: string | null;
    authentication: string | null;
    encryption: string | null;
    signalStrength: number | null;
    channel: number | null;
    frequency: string | null;
    platform: string;
  }>;
};

export const TestAiConnectionDocument = gql`
  mutation TestAiConnection($input: TestConnectionRequestDto!) {
    testAiConnection(input: $input) {
      success
      message
      latencyMs
    }
  }
`;
export const AnalyzeAccessPointDocument = gql`
  mutation AnalyzeAccessPoint($input: AnalyzeAccessPointRequestDto!) {
    analyzeAccessPoint(input: $input) {
      llmAvailable
      findings {
        id
        severity
        category
        title
        detail
        recommendation
        standard
        analystNote
      }
      riskNarrative
      attackScenarios {
        title
        findingIds
        technique
        detail
      }
      remediationRoadmap {
        priority
        action
        rationale
      }
      rawResponse
    }
  }
`;
export const ScanWifiDocument = gql`
  query ScanWifi {
    scanWifi {
      ssid
      bssid
      authentication
      encryption
      signalStrength
      channel
      frequency
      platform
    }
  }
`;

export type SdkFunctionWrapper = <T>(
  action: (requestHeaders?: Record<string, string>) => Promise<T>,
  operationName: string,
  operationType?: string,
  variables?: any
) => Promise<T>;

const defaultWrapper: SdkFunctionWrapper = (action, _operationName, _operationType, _variables) =>
  action();

export function getSdk(client: GraphQLClient, withWrapper: SdkFunctionWrapper = defaultWrapper) {
  return {
    TestAiConnection(
      variables: TestAiConnectionMutationVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
      signal?: RequestInit['signal']
    ): Promise<TestAiConnectionMutation> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<TestAiConnectionMutation>({
            document: TestAiConnectionDocument,
            variables,
            requestHeaders: { ...requestHeaders, ...wrappedRequestHeaders },
            signal,
          }),
        'TestAiConnection',
        'mutation',
        variables
      );
    },
    AnalyzeAccessPoint(
      variables: AnalyzeAccessPointMutationVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
      signal?: RequestInit['signal']
    ): Promise<AnalyzeAccessPointMutation> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<AnalyzeAccessPointMutation>({
            document: AnalyzeAccessPointDocument,
            variables,
            requestHeaders: { ...requestHeaders, ...wrappedRequestHeaders },
            signal,
          }),
        'AnalyzeAccessPoint',
        'mutation',
        variables
      );
    },
    ScanWifi(
      variables?: ScanWifiQueryVariables,
      requestHeaders?: GraphQLClientRequestHeaders,
      signal?: RequestInit['signal']
    ): Promise<ScanWifiQuery> {
      return withWrapper(
        (wrappedRequestHeaders) =>
          client.request<ScanWifiQuery>({
            document: ScanWifiDocument,
            variables,
            requestHeaders: { ...requestHeaders, ...wrappedRequestHeaders },
            signal,
          }),
        'ScanWifi',
        'query',
        variables
      );
    },
  };
}
export type Sdk = ReturnType<typeof getSdk>;
