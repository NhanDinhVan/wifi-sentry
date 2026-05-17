'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { gqlRequest } from '@/graphql/client';
import { SCAN_WIFI } from '../services/wifi.operations';
import type { AccessPoint, ScanWifiQuery } from '../types';

export const wifiKeys = {
  all: ['wifi'] as const,
  lists: () => [...wifiKeys.all, 'list'] as const,
};

interface UseWifiScanOptions {
  enabled?: boolean;
}

export function useWifiScan({ enabled = true }: UseWifiScanOptions = {}) {
  return useQuery<ScanWifiQuery, Error, AccessPoint[]>({
    queryKey: wifiKeys.lists(),
    queryFn: () => gqlRequest<ScanWifiQuery>(SCAN_WIFI),
    select: (data) => data.scanWifi,
    staleTime: 0,
    refetchOnWindowFocus: false,
    enabled,
  });
}

export function useRefreshWifi() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: wifiKeys.lists() });
}
