'use client';

import { useState, useCallback } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { LoginForm } from './login-form';
import { RegisterForm } from './register-form';
import { ForgotPasswordForm } from './forgot-password-form';
import type { AuthView } from '../types';

interface AuthContainerProps {
  defaultView?: AuthView;
}

export function AuthContainer({ defaultView = 'login' }: AuthContainerProps) {
  const [currentView, setCurrentView] = useState<AuthView>(defaultView);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleViewChange = useCallback((view: AuthView, message?: string) => {
    setIsTransitioning(true);
    // Wait for fade out, then change view
    setTimeout(() => {
      setCurrentView(view);
      if (message) {
        setSuccessMessage(message);
        // Auto-hide success message after 5 seconds
        setTimeout(() => setSuccessMessage(null), 5000);
      }
      setIsTransitioning(false);
    }, 150);
  }, []);

  const renderForm = () => {
    switch (currentView) {
      case 'login':
        return <LoginForm onViewChange={handleViewChange} />;
      case 'register':
        return <RegisterForm onViewChange={handleViewChange} />;
      case 'forgot-password':
        return <ForgotPasswordForm onViewChange={handleViewChange} />;
      default:
        return <LoginForm onViewChange={handleViewChange} />;
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-4 dark:from-slate-950 dark:to-slate-900">
      {/* Background Pattern */}
      <div className="fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-violet-100/40 via-transparent to-transparent dark:from-violet-950/20" />

      {/* Auth Card */}
      <Card className="relative w-full max-w-md overflow-hidden shadow-xl">
        {/* Decorative Top Border */}
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-500 via-indigo-500 to-violet-500" />

        {/* Success Message Popup */}
        {successMessage && (
          <div className="animate-in fade-in slide-in-from-top-2 absolute inset-x-0 top-2 z-10 mx-4 duration-300">
            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 shadow-lg dark:bg-emerald-950 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5 flex-shrink-0" />
              <span>{successMessage}</span>
              <button
                onClick={() => setSuccessMessage(null)}
                className="ml-auto text-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-200"
              >
                &times;
              </button>
            </div>
          </div>
        )}

        {/* Form Content with Transitions */}
        <div
          className={`px-6 py-8 transition-all duration-150 ease-in-out sm:px-8 ${
            successMessage ? 'pt-16' : ''
          } ${
            isTransitioning
              ? 'translate-y-2 scale-[0.98] opacity-0'
              : 'translate-y-0 scale-100 opacity-100'
          }`}
        >
          {renderForm()}
        </div>

        {/* Footer */}
        <div className="bg-muted/30 text-muted-foreground border-t px-6 py-4 text-center text-xs sm:px-8">
          <p>
            By continuing, you agree to our{' '}
            <a href="#" className="hover:text-primary underline underline-offset-4">
              Terms of Service
            </a>{' '}
            and{' '}
            <a href="#" className="hover:text-primary underline underline-offset-4">
              Privacy Policy
            </a>
          </p>
        </div>
      </Card>
    </div>
  );
}
