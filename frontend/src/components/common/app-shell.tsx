'use client';

import { useState } from 'react';
import { Sidebar } from './sidebar';
import { ThemeToggle } from './theme-toggle';

interface AppShellProps {
  children: React.ReactNode;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
}

export function AppShell({ children, title, description, icon, actions }: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-50 dark:bg-zinc-950">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />

      {/* Main area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-14 flex-shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-3">
            {icon && (
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
                {icon}
              </span>
            )}
            <div>
              <h1 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h1>
              {description && (
                <p className="text-xs text-zinc-500 dark:text-zinc-500">{description}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {actions}
            <div className="h-5 w-px bg-zinc-200 dark:bg-zinc-700" />
            <ThemeToggle />
          </div>
        </header>

        {/* Scrollable content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
