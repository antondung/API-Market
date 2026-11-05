import { authenticatedRequest } from './authApi';

export interface ConsumerUsageSubscription {
  id: string;
  apiId: string;
  apiName?: string;
  category?: string;
  status: string;
  quotaUsed: string;
  quotaLimit: string;
  remainingRequests: string;
  periodStart: string;
  periodEnd: string;
}

export interface ConsumerUsageDaily {
  date: string;
  requestCount: string;
  successCount: string;
  errorCount: string;
}

export interface ConsumerUsageSummary {
  subscriptions: ConsumerUsageSubscription[];
  daily: ConsumerUsageDaily[];
}

export interface ConsumerRequestHistoryItem {
  id: string;
  requestId: string;
  occurredAt: string;
  apiId: string;
  apiName: string;
  method: string | null;
  path: string | null;
  statusCode: number;
  errorCode: string | null;
  latencyMs: number;
}

export interface ConsumerRequestHistoryResponse {
  items: ConsumerRequestHistoryItem[];
  total: number;
  page: number;
  pageSize: number;
}

export async function getConsumerUsageSummary(params?: {
  apiId?: string;
  from?: string;
  to?: string;
}, signal?: AbortSignal): Promise<ConsumerUsageSummary> {
  const query = new URLSearchParams();
  if (params?.apiId) query.set('apiId', params.apiId);
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  const qs = query.toString();
  const res = await authenticatedRequest<{ data: ConsumerUsageSummary }>(
    `/api/consumer/usage/summary${qs ? `?${qs}` : ''}`,
    { signal }
  );
  return res.data;
}

export async function getConsumerRequestHistory(params?: {
  page?: number;
  pageSize?: number;
  apiId?: string;
  status?: number;
  from?: string;
  to?: string;
}, signal?: AbortSignal): Promise<ConsumerRequestHistoryResponse> {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', String(params.page));
  if (params?.pageSize) query.set('pageSize', String(params.pageSize));
  if (params?.apiId) query.set('apiId', params.apiId);
  if (params?.status) query.set('status', String(params.status));
  if (params?.from) query.set('from', params.from);
  if (params?.to) query.set('to', params.to);
  const qs = query.toString();
  const res = await authenticatedRequest<{ data: ConsumerRequestHistoryResponse }>(
    `/api/consumer/usage/history${qs ? `?${qs}` : ''}`,
    { signal }
  );
  return res.data;
}

