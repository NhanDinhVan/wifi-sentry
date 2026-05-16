import { gql } from 'graphql-request';

/**
 * User Fragments
 */

export const USER_BASIC_FIELDS = gql`
  fragment UserBasicFields on User {
    id
    email
    firstName
    lastName
  }
`;

export const USER_FULL_FIELDS = gql`
  fragment UserFullFields on User {
    id
    email
    firstName
    lastName
    createdAt
    updatedAt
  }
`;
