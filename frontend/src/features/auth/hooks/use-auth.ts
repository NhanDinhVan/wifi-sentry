'use client';

import { useState, useCallback } from 'react';
import type { LoginFormData, RegisterFormData, ForgotPasswordFormData } from '@/lib/validators';
import type { AuthResponse, AuthUser } from '../types';

/**
 * Mock authentication functions with simulated 2-second delay
 */

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Mock login function
export async function handleLogin(data: LoginFormData): Promise<AuthResponse> {
  await delay(2000);

  // Simulate validation - accept any valid email/password combo
  if (data.email && data.password) {
    return {
      success: true,
      message: 'Login successful! Redirecting...',
      user: {
        id: '1',
        email: data.email,
        firstName: 'John',
        lastName: 'Doe',
      },
    };
  }

  return {
    success: false,
    message: 'Invalid email or password',
  };
}

// Mock register function
export async function handleRegister(data: RegisterFormData): Promise<AuthResponse> {
  await delay(2000);

  // Simulate registration
  if (data.email && data.password && data.firstName && data.lastName) {
    return {
      success: true,
      message: 'Account created successfully! Please sign in.',
      user: {
        id: '2',
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
      },
    };
  }

  return {
    success: false,
    message: 'Registration failed. Please try again.',
  };
}

// Mock forgot password function
export async function handleForgotPassword(data: ForgotPasswordFormData): Promise<AuthResponse> {
  await delay(2000);

  // Simulate sending reset email
  if (data.email) {
    return {
      success: true,
      message: `Password reset link sent to ${data.email}`,
    };
  }

  return {
    success: false,
    message: 'Failed to send reset link. Please try again.',
  };
}

/**
 * useAuth hook - manages authentication state
 */
export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const login = useCallback(async (data: LoginFormData) => {
    const response = await handleLogin(data);
    if (response.success && response.user) {
      setUser(response.user);
      setIsAuthenticated(true);
    }
    return response;
  }, []);

  const register = useCallback(async (data: RegisterFormData) => {
    const response = await handleRegister(data);
    return response;
  }, []);

  const forgotPassword = useCallback(async (data: ForgotPasswordFormData) => {
    const response = await handleForgotPassword(data);
    return response;
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  return {
    user,
    isAuthenticated,
    login,
    register,
    forgotPassword,
    logout,
  };
}
