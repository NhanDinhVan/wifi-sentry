import { gql } from 'graphql-request';

export const TEST_AI_CONNECTION = gql`
  mutation TestAiConnection($input: TestConnectionRequestDto!) {
    testAiConnection(input: $input) {
      success
      message
      latencyMs
    }
  }
`;

export interface TestConnectionVars {
  input: {
    llmConfig: {
      provider: string;
      baseUrl?: string;
      apiKey?: string;
      model: string;
    };
  };
}

export interface TestConnectionResult {
  testAiConnection: {
    success: boolean;
    message: string;
    latencyMs?: number;
  };
}
