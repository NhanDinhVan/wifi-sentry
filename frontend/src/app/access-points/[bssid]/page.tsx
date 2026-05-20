import { AccessPointDetailPage } from '@/features/wifi';

interface Props {
  params: Promise<{ bssid: string }>;
}

export default async function AccessPointDetailRoute({ params }: Props) {
  const { bssid } = await params;
  const decodedBssid = bssid.replaceAll('-', ':');
  return <AccessPointDetailPage bssid={decodedBssid} />;
}
