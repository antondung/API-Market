import { authenticatedRequest } from './authApi';

export interface ProviderAnalyticsOverview {
  requests: {
    requestCount: string;
    successCount: string;
    errorCount: string;
    averageLatencyMs: number;
    averageUpstreamLatencyMs?: number;
    averageOverheadMs?: number;
    totalBytes?: string;
  };
  daily: Array<{
    date: string;
    requestCount: string;
    successCount?: string;
    errorCount?: string;
    totalBytes?: string;
  }>;
  revenue: Array<{
    currency: string;
    amount: string;
  }>;
  activeSubscribers: string;
  byEndpoint?: Array<{
    path: string;
    method: string;
    requestCount: string;
    successCount: string;
    errorCount: string;
    averageLatencyMs: number;
    totalBytes: string;
  }>;
  byStatusCode?: Array<{
    statusCode: number;
    count: string;
  }>;
  byApi?: Array<{
    apiId: string;
    apiName: string;
    category: string;
    requestCount: string;
    successCount: string;
    errorCount: string;
    averageLatencyMs: number;
    totalBytes: string;
  }>;
  recentLogs?: Array<{
    id: string;
    occurredAt: string;
    apiId: string;
    apiName: string;
    method: string;
    path: string;
    statusCode: number;
    errorCode?: string | null;
    latencyMs: number;
    upstreamLatencyMs?: number;
    responseBytes?: number;
  }>;
}

export async function getProviderAnalyticsOverview(params?: {
  from?: string;
  to?: string;
  apiId?: string;
}, signal?: AbortSignal): Promise<ProviderAnalyticsOverview> {
  const query = new URLSearchParams();
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  if (params?.apiId) query.set('apiId', params.apiId);

  const qs = query.toString();
  const url = `/api/provider/analytics/overview${qs ? `?${qs}` : ''}`;
  const res = await authenticatedRequest<{ data: ProviderAnalyticsOverview }>(url, { signal });
  return res.data;
}

