'use client';

import { useState, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Save,
  TriangleAlert,
  Wifi,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogPopup,
  DialogTitle,
  DialogDescription,
  DialogHeader,
  DialogFooter,
  DialogCloseButton,
  DialogClose,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { aiConfigSchema, type AiConfigFormValues } from '@/lib/validators';
import { useAiConfig, useTestConnection } from '../hooks/use-ai-config';
import { AI_CONFIG_DEFAULTS, type LlmProvider } from '../types';
import { toLlmProviderEnum } from '../utils/provider.utils';

const PROVIDER_LABELS: Record<LlmProvider, string> = {
  ollama: 'Ollama (local)',
  openai: 'OpenAI',
  claude: 'Claude (Anthropic)',
  custom: 'Custom (OpenAI-compatible)',
};

const PROVIDER_DESCRIPTIONS: Record<LlmProvider, string> = {
  ollama: 'Run models locally with Ollama',
  openai: 'Use OpenAI GPT models',
  claude: 'Use Anthropic Claude models',
  custom: 'Any OpenAI-compatible endpoint',
};

const BASE_URL_PLACEHOLDERS: Record<LlmProvider, string> = {
  ollama: 'http://localhost:11434',
  openai: 'https://api.openai.com',
  claude: 'https://api.anthropic.com',
  custom: 'https://your-custom-endpoint.com',
};

type ConnectionState = 'idle' | 'pending' | 'success';

function ConnectionErrorDialog({
  open,
  onOpenChange,
  errorMessage,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  errorMessage: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup>
        <DialogCloseButton />
        <DialogHeader>
          <div className="bg-destructive/10 mb-3 flex h-11 w-11 items-center justify-center rounded-full">
            <XCircle className="text-destructive h-5 w-5" />
          </div>
          <DialogTitle>Connection Failed</DialogTitle>
          <DialogDescription>
            WiFi Sentry could not reach the configured AI provider. Check your settings and try
            again.
          </DialogDescription>
        </DialogHeader>

        <div className="border-border bg-muted/50 mb-4 rounded-lg border px-3 py-2.5">
          <p className="text-muted-foreground mb-0.5 text-xs font-medium">Error detail</p>
          <p className="text-foreground font-mono text-xs break-all">{errorMessage}</p>
        </div>

        <p className="text-muted-foreground mb-4 text-sm">Common causes:</p>
        <ul className="text-muted-foreground mb-4 list-none space-y-1 text-sm">
          <li className="flex items-start gap-2">
            <span className="bg-muted-foreground mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" />
            The provider is not running or the base URL is incorrect
          </li>
          <li className="flex items-start gap-2">
            <span className="bg-muted-foreground mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" />
            The API key is missing or invalid
          </li>
          <li className="flex items-start gap-2">
            <span className="bg-muted-foreground mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" />
            The model name is incorrect or not available on this provider
          </li>
        </ul>

        <DialogFooter>
          <DialogClose render={<Button variant="outline">Close</Button>} />
          <DialogClose render={<Button>Update Settings</Button>} />
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

export function AiConfigForm() {
  const { config, savedAt, saveConfig } = useAiConfig();
  const testMutation = useTestConnection();
  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [connectionMessage, setConnectionMessage] = useState('');
  const [errorDialogOpen, setErrorDialogOpen] = useState(false);
  const [lastErrorMessage, setLastErrorMessage] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<AiConfigFormValues>({
    resolver: zodResolver(aiConfigSchema),
    defaultValues: {
      provider: 'ollama',
      baseUrl: 'http://localhost:11434',
      apiKey: '',
      model: 'llama3.2',
    },
  });

  useEffect(() => {
    if (config) {
      reset(config);
    }
  }, [config, reset]);

  const provider = watch('provider') as LlmProvider;

  const onSubmit = (values: AiConfigFormValues) => {
    saveConfig(values);
    toast.success('AI configuration saved');
  };

  const handleTestConnection = () => {
    const values = {
      provider: watch('provider'),
      baseUrl: watch('baseUrl'),
      apiKey: watch('apiKey'),
      model: watch('model'),
    };
    setConnectionState('pending');
    testMutation.mutate(
      {
        input: {
          llmConfig: {
            provider: toLlmProviderEnum(values.provider as LlmProvider),
            baseUrl: values.baseUrl || undefined,
            apiKey: values.apiKey || undefined,
            model: values.model,
          },
        },
      },
      {
        onSuccess: (data) => {
          if (!data.testAiConnection.success) {
            setLastErrorMessage(data.testAiConnection.message || 'Connection failed');
            setConnectionState('idle');
            setErrorDialogOpen(true);
            return;
          }
          const latency = data.testAiConnection.latencyMs;
          setConnectionState('success');
          setConnectionMessage(latency !== undefined ? `${latency}ms` : 'Connected');
          setTimeout(() => setConnectionState('idle'), 3000);
        },
        onError: (err) => {
          const msg = err instanceof Error ? err.message : 'Connection failed';
          setLastErrorMessage(msg);
          setConnectionState('idle');
          setErrorDialogOpen(true);
        },
      }
    );
  };

  const savedAtFormatted = savedAt
    ? new Date(savedAt).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null;

  return (
    <>
      <ConnectionErrorDialog
        open={errorDialogOpen}
        onOpenChange={setErrorDialogOpen}
        errorMessage={lastErrorMessage}
      />

      <div className="max-w-xl space-y-8">
        {/* Header card */}
        <div className="border-border bg-card flex items-start gap-4 rounded-xl border p-5">
          <div className="bg-primary/10 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
            <Bot className="text-primary h-5 w-5" />
          </div>
          <div>
            <p className="text-foreground text-sm font-semibold">AI Provider</p>
            <p className="text-muted-foreground mt-0.5 text-sm">
              Connect WiFi Sentry to a local or cloud LLM for AI-enhanced compliance analysis. API
              keys are stored locally and never sent to any external service.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {/* Provider selector */}
          <div className="space-y-2">
            <Label htmlFor="provider">Provider</Label>
            <Controller
              name="provider"
              control={control}
              render={({ field }) => (
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(PROVIDER_LABELS) as LlmProvider[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        field.onChange(p);
                        setValue('baseUrl', AI_CONFIG_DEFAULTS[p].baseUrl ?? '');
                        setValue('model', AI_CONFIG_DEFAULTS[p].model ?? '');
                      }}
                      className={cn(
                        'rounded-lg border px-3 py-2.5 text-left transition-colors',
                        field.value === p
                          ? 'border-primary bg-primary/5 text-foreground'
                          : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-muted/40'
                      )}
                    >
                      <p className="text-sm leading-none font-medium">{PROVIDER_LABELS[p]}</p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {PROVIDER_DESCRIPTIONS[p]}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            />
          </div>

          {/* Base URL */}
          <div className="space-y-2">
            <Label htmlFor="baseUrl">Base URL</Label>
            <Input
              id="baseUrl"
              type="text"
              placeholder={BASE_URL_PLACEHOLDERS[provider] ?? ''}
              aria-invalid={!!errors.baseUrl}
              {...register('baseUrl')}
            />
            {errors.baseUrl && (
              <p className="text-destructive flex items-center gap-1.5 text-sm">
                <TriangleAlert className="h-3.5 w-3.5 shrink-0" />
                {errors.baseUrl.message}
              </p>
            )}
          </div>

          {/* API Key */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="apiKey">API Key</Label>
              {provider === 'ollama' && (
                <span className="text-muted-foreground text-xs">Not required for Ollama</span>
              )}
            </div>
            <div className="relative">
              <Input
                id="apiKey"
                type={showApiKey ? 'text' : 'password'}
                placeholder={provider === 'ollama' ? 'Optional' : 'Enter API key'}
                className="pr-10"
                {...register('apiKey')}
              />
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2 transition-colors"
                onClick={() => setShowApiKey((s) => !s)}
                tabIndex={-1}
                aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
              >
                {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Model */}
          <div className="space-y-2">
            <Label htmlFor="model">Model</Label>
            <Input
              id="model"
              type="text"
              placeholder="e.g. llama3.2, gpt-4o-mini"
              aria-invalid={!!errors.model}
              {...register('model')}
            />
            {errors.model && (
              <p className="text-destructive flex items-center gap-1.5 text-sm">
                <TriangleAlert className="h-3.5 w-3.5 shrink-0" />
                {errors.model.message}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3 pt-1">
            <Button type="submit">
              <Save className="mr-1.5 h-3.5 w-3.5" />
              Save Configuration
            </Button>

            <Button
              type="button"
              variant={connectionState === 'success' ? 'outline' : 'outline'}
              disabled={connectionState === 'pending'}
              onClick={handleTestConnection}
              className={cn(
                connectionState === 'success' &&
                  'border-emerald-500 text-emerald-600 dark:border-emerald-700 dark:text-emerald-400'
              )}
            >
              {connectionState === 'pending' && (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Testing…
                </>
              )}
              {connectionState === 'success' && (
                <>
                  <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                  {connectionMessage}
                </>
              )}
              {connectionState === 'idle' && (
                <>
                  <Wifi className="mr-1.5 h-3.5 w-3.5" />
                  Test Connection
                </>
              )}
            </Button>
          </div>

          {savedAtFormatted && (
            <p className="text-muted-foreground text-xs">Last saved: {savedAtFormatted}</p>
          )}
        </form>
      </div>
    </>
  );
}
