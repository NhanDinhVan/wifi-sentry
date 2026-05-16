/**
 * Auth Feature Types
 */

export type AuthView = 'login' | 'register' | 'forgot-password';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  user?: AuthUser;
}
