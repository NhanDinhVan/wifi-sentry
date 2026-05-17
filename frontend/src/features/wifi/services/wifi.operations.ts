import { gql } from 'graphql-request';

export const SCAN_WIFI = gql`
  query ScanWifi {
    scanWifi {
      ssid
      bssid
      authentication
      encryption
      signalStrength
      channel
      frequency
      platform
    }
  }
`;
