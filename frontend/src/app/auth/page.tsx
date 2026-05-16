import type { Metadata } from 'next';
import { AuthContainer } from '@/features/auth';

export const metadata: Metadata = {
  title: 'Authentication',
  description: 'Sign in or create an account',
};

export default function AuthPage() {
  return <AuthContainer />;
}
