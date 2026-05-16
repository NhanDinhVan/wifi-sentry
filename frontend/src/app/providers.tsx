'use client';

import { ReactNode } from 'react';
import { QueryProvider } from '@/lib/query-client';

interface ProvidersProps {
  children: ReactNode;
}

/**
 * Root Providers Component
 *
 * Wraps the application with all necessary providers:
 * - QueryProvider (TanStack Query)
 * - Add more providers here as needed (Theme, Auth, etc.)
 */
export function Providers({ children }: ProvidersProps) {
  return <QueryProvider>{children}</QueryProvider>;
}
