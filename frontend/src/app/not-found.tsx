'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { toast } from 'sonner';

/**
 * Not-found page — immediately redirects to the dashboard and shows a toast.
 * Next.js renders this for any unmatched route in the App Router.
 */
export default function NotFound() {
  const router = useRouter();

  useEffect(() => {
    toast.error('Page not found — redirected to dashboard.');
    router.replace('/');
  }, [router]);

  // Minimal fallback while the redirect completes
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950">
      <p className="text-sm text-zinc-500">Redirecting…</p>
    </div>
  );
}
