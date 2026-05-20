import type { QueryClient } from '@tanstack/react-query';
import type { AccessPoint, ScanWifiQuery } from '../types';
import { wifiKeys } from '../hooks/use-wifi-scan';

/**
 * Reads the wifi scan cache and finds an AP by BSSID.
 * Decouples the detail page from query-key internals — future key changes
 * only require updating this utility.
 */
export function findAccessPointByBssid(
  queryClient: QueryClient,
  bssid: string
): AccessPoint | undefined {
  const data = queryClient.getQueryData<ScanWifiQuery>(wifiKeys.lists());
  return data?.scanWifi.find((ap) => ap.bssid === bssid);
}
