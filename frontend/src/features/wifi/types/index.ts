export interface AccessPoint {
  ssid: string;
  bssid?: string | null;
  authentication?: string | null;
  encryption?: string | null;
  /** Signal level in dBm (e.g. -48). Null when the scanner cannot determine it. */
  signalStrength?: number | null;
  channel?: number | null;
  /** e.g. "2.4GHz" or "5GHz" */
  frequency?: string | null;
  platform: string;
}

export interface ScanWifiQuery {
  scanWifi: AccessPoint[];
}
