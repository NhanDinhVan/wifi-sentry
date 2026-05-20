import { gql } from 'graphql-request';

export const ANALYZE_ACCESS_POINT = gql`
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
