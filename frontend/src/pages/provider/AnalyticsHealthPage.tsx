import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../i18n';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { listProviderApis } from '../../services/providerApi';
import { getProviderAnalyticsOverview, type ProviderAnalyticsOverview } from '../../services/providerAnalyticsApi';
import type { ProviderApi } from '../../services/providerTypes';

function formatBytes(bytesStr?: string | number): string {
  const bytes = Number(bytesStr || 0);
  if (!Number.isFinite(bytes) || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

function formatLatency(ms?: number): string {
  if (ms === undefined || ms === null || !Number.isFinite(ms)) return '0 ms';
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`;
  return `${Math.round(ms)} ms`;
}

export const AnalyticsHealthPage: React.FC = () => {
  const { t } = useLanguage();

  const [apis, setApis] = useState<ProviderApi[]>([]);
  const [selectedApiId, setSelectedApiId] = useState<string>('');
  const [timeRange, setTimeRange] = useState<'today' | '7d' | '30d'>('30d');
  const [data, setData] = useState<ProviderAnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load API list for filter dropdown
  useEffect(() => {
    const controller = new AbortController();
    listProviderApis(1, 100, controller.signal)
      .then(res => setApis(res.items || []))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const calculateDateRange = useCallback(() => {
    const now = new Date();
    const to = now.toISOString().slice(0, 10);
    let from = to;
    if (timeRange === '7d') {
      from = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10);
    } else if (timeRange === '30d') {
      from = new Date(now.getTime() - 29 * 86400000).toISOString().slice(0, 10);
    }
    return { from, to };
  }, [timeRange]);

  const fetchAnalytics = useCallback(async (signal?: AbortSignal) => {
    try {
      setLoading(true);
      setError(null);
      const { from, to } = calculateDateRange();
      const overview = await getProviderAnalyticsOverview({
        from,
        to,
        apiId: selectedApiId || undefined,
      }, signal);
      setData(overview);
    } catch (err: any) {
      if (!signal?.aborted) {
        setError(err.message || 'Không thể tải số liệu thống kê từ máy chủ.');
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [calculateDateRange, selectedApiId]);

  useEffect(() => {
    const controller = new AbortController();
    fetchAnalytics(controller.signal);
    return () => controller.abort();
  }, [fetchAnalytics]);

  const selectedApi = apis.find(a => a.id === selectedApiId);
  const reqTotal = Number(data?.requests?.requestCount || 0);
  const reqSuccess = Number(data?.requests?.successCount || 0);
  const reqError = Number(data?.requests?.errorCount || 0);
  const successRate = reqTotal > 0 ? ((reqSuccess / reqTotal) * 100).toFixed(1) + '%' : '100.0%';

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Page Header & Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-outline-variant/30">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-headline-lg font-bold text-on-surface">
              {t('Thống kê Sử dụng & Hiệu năng API')}
            </h1>
            <Badge variant="primary" size="sm">Real-time Gateway</Badge>
          </div>
          <p className="text-body-md text-on-surface-variant">
            {t('Theo dõi lưu lượng người dùng, độ trễ phản hồi, tỷ lệ thành công và mức tiêu thụ tài nguyên theo từng API.')}
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          {/* API Selector */}
          <select
            value={selectedApiId}
            onChange={(e) => setSelectedApiId(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-outline-variant bg-surface-container text-on-surface text-body-sm outline-none focus:ring-2 focus:ring-primary font-medium"
          >
            <option value="">{t('Tất cả API của tôi')}</option>
            {apis.map(api => (
              <option key={api.id} value={api.id}>
                {api.name} (#{api.id} - {api.category})
              </option>
            ))}
          </select>

          {/* Time range buttons */}
          <div className="flex items-center p-1 bg-surface-container rounded-xl border border-outline-variant/40">
            {[
              { id: 'today', label: 'Hôm nay' },
              { id: '7d', label: '7 ngày qua' },
              { id: '30d', label: '30 ngày qua' },
            ].map(r => (
              <button
                key={r.id}
                type="button"
                onClick={() => setTimeRange(r.id as any)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  timeRange === r.id
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <Button
            variant="secondary"
            icon="refresh"
            onClick={() => fetchAnalytics()}
            disabled={loading}
          >
            {t('Làm mới')}
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-error/10 border border-error/30 text-error text-body-sm flex items-center justify-between">
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={() => fetchAnalytics()}>Thử lại</Button>
        </div>
      )}

      {/* API Context Banner */}
      {selectedApi && (
        <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-xl">
              {selectedApi.name.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-body-lg font-bold text-on-surface">{selectedApi.name}</h3>
                <Badge variant="primary" size="sm">ID: #{selectedApi.id}</Badge>
                <span className="text-[12px] bg-surface-container px-2 py-0.5 rounded-full text-on-surface-variant font-medium">
                  {selectedApi.category}
                </span>
              </div>
              <div className="text-body-xs text-on-surface-variant mt-0.5">
                Upstream: <code className="font-mono text-primary font-semibold">{selectedApi.baseUrl}</code>
              </div>
            </div>
          </div>
          <div className="text-body-xs text-on-surface-variant bg-surface-container px-3.5 py-2 rounded-xl border border-outline-variant/30">
            {selectedApi.category.toLowerCase().includes('learning') || selectedApi.category.toLowerCase().includes('ai') ? (
              <span className="flex items-center gap-1.5 text-primary font-medium">
                <span className="material-symbols-outlined text-[16px]">psychology</span>
                Đặc thù AI/LLM: Đo lường thời gian suy luận (Inference time), stream tokens và dữ liệu ngữ cảnh.
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px]">analytics</span>
                Đo lường thông lượng request, tỷ lệ mã 2xx/4xx/5xx và phân phối endpoint.
              </span>
            )}
          </div>
        </div>
      )}

      {/* KPI Cards Matrix */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Calls */}
        <div className="bg-surface-container-low border border-outline-variant/30 p-5 rounded-2xl shadow-sm flex flex-col justify-between">
          <span className="text-label-md font-semibold text-on-surface-variant uppercase block mb-1">
            {t('Tổng lượt gọi')}
          </span>
          <div className="my-2">
            <span className="text-3xl font-extrabold text-on-surface font-code-md">
              {loading ? '...' : reqTotal.toLocaleString('vi-VN')}
            </span>
            <span className="text-body-xs text-on-surface-variant ml-1.5">lượt</span>
          </div>
          <div className="text-[12px] text-emerald-600 font-medium flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px]">check</span>
            {reqSuccess} thành công ({successRate})
          </div>
        </div>

        {/* Success Rate */}
        <div className="bg-surface-container-low border border-outline-variant/30 p-5 rounded-2xl shadow-sm flex flex-col justify-between">
          <span className="text-label-md font-semibold text-on-surface-variant uppercase block mb-1">
            {t('Tỷ lệ thành công')}
          </span>
          <div className="my-2">
            <span className={`text-3xl font-extrabold font-code-md ${reqError > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
              {loading ? '...' : successRate}
            </span>
          </div>
          <div className="text-[12px] text-on-surface-variant flex items-center gap-1">
            {reqError > 0 ? (
              <span className="text-error font-medium">{reqError} lượt gặp lỗi</span>
            ) : (
              <span className="text-emerald-600">0 lỗi ghi nhận</span>
            )}
          </div>
        </div>

        {/* Average Latency */}
        <div className="bg-surface-container-low border border-outline-variant/30 p-5 rounded-2xl shadow-sm flex flex-col justify-between">
          <span className="text-label-md font-semibold text-on-surface-variant uppercase block mb-1">
            {t('Độ trễ trung bình')}
          </span>
          <div className="my-2">
            <span className="text-3xl font-extrabold text-primary font-code-md">
              {loading ? '...' : formatLatency(data?.requests?.averageLatencyMs)}
            </span>
          </div>
          <div className="text-[11px] text-on-surface-variant truncate" title={`Máy chủ gốc: ${formatLatency(data?.requests?.averageUpstreamLatencyMs)} | Gateway: ${formatLatency(data?.requests?.averageOverheadMs)}`}>
            Gốc: {formatLatency(data?.requests?.averageUpstreamLatencyMs)} · Gateway: {formatLatency(data?.requests?.averageOverheadMs)}
          </div>
        </div>

        {/* Data Transferred */}
        <div className="bg-surface-container-low border border-outline-variant/30 p-5 rounded-2xl shadow-sm flex flex-col justify-between">
          <span className="text-label-md font-semibold text-on-surface-variant uppercase block mb-1">
            {t('Băng thông truyền tải')}
          </span>
          <div className="my-2">
            <span className="text-3xl font-extrabold text-on-surface font-code-md">
              {loading ? '...' : formatBytes(data?.requests?.totalBytes)}
            </span>
          </div>
          <span className="text-[12px] text-on-surface-variant">
            Tổng dung lượng phản hồi
          </span>
        </div>

        {/* Active Subscribers */}
        <div className="bg-surface-container-low border border-outline-variant/30 p-5 rounded-2xl shadow-sm flex flex-col justify-between">
          <span className="text-label-md font-semibold text-on-surface-variant uppercase block mb-1">
            {t('Khách hàng sử dụng')}
          </span>
          <div className="my-2">
            <span className="text-3xl font-extrabold text-purple-600 font-code-md">
              {loading ? '...' : (data?.activeSubscribers || '0')}
            </span>
            <span className="text-body-xs text-on-surface-variant ml-1.5">người dùng</span>
          </div>
          <span className="text-[12px] text-on-surface-variant">
            Đăng ký gói đang hoạt động
          </span>
        </div>
      </div>

      {/* Daily Usage Trend Visualization */}
      <div className="bg-surface-container-low border border-outline-variant/30 p-6 rounded-2xl shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-title-lg font-bold text-on-surface">Xu hướng lưu lượng theo ngày</h3>
            <p className="text-body-xs text-on-surface-variant">Số lượng yêu cầu qua Gateway theo chu kỳ thời gian đã chọn</p>
          </div>
        </div>

        {(!data?.daily || data.daily.length === 0) ? (
          <div className="p-8 text-center text-on-surface-variant text-body-sm border border-dashed border-outline-variant/30 rounded-xl">
            Chưa có lưu lượng truy cập nào trong khoảng thời gian này.
          </div>
        ) : (
          <div className="space-y-3 pt-2">
            {data.daily.map(d => {
              const count = Number(d.requestCount);
              const maxCount = Math.max(...data.daily.map(x => Number(x.requestCount)), 1);
              const percentage = Math.min(100, Math.round((count / maxCount) * 100));
              return (
                <div key={d.date} className="flex items-center gap-4 text-body-sm">
                  <span className="font-mono text-xs text-on-surface-variant w-24 flex-shrink-0">{d.date}</span>
                  <div className="flex-1 bg-surface-container rounded-full h-3 overflow-hidden">
                    <div
                      className="bg-primary h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(percentage, 5)}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs font-bold text-on-surface w-16 text-right flex-shrink-0">
                    {count.toLocaleString()}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Grid: Endpoint Breakdown & HTTP Status Codes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Endpoint Breakdown (Takes 2 cols) */}
        <div className="lg:col-span-2 bg-surface-container-low border border-outline-variant/30 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-title-lg font-bold text-on-surface">Thống kê theo Tuyến đường (Endpoint)</h3>
                <p className="text-body-xs text-on-surface-variant">Chi tiết tần suất gọi và độ trễ trên từng API route</p>
              </div>
            </div>

            {(!data?.byEndpoint || data.byEndpoint.length === 0) ? (
              <p className="p-6 text-center text-on-surface-variant text-body-sm">Chưa có dữ liệu gọi endpoint.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-body-sm">
                  <thead className="border-b border-outline-variant/30 text-[11px] uppercase font-bold text-on-surface-variant">
                    <tr>
                      <th className="pb-3">Phương thức</th>
                      <th className="pb-3">Đường dẫn Route</th>
                      <th className="pb-3 text-right">Lượt gọi</th>
                      <th className="pb-3 text-right">Thành công</th>
                      <th className="pb-3 text-right">Độ trễ TB</th>
                      <th className="pb-3 text-right">Dung lượng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/15 font-code-sm text-xs">
                    {data.byEndpoint.map((ep, idx) => (
                      <tr key={idx} className="hover:bg-surface-container/40">
                        <td className="py-3">
                          <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            ep.method === 'GET' ? 'bg-blue-500/10 text-blue-600' :
                            ep.method === 'POST' ? 'bg-emerald-500/10 text-emerald-600' :
                            'bg-surface-container text-on-surface-variant'
                          }`}>
                            {ep.method}
                          </span>
                        </td>
                        <td className="py-3 font-semibold text-on-surface">{ep.path}</td>
                        <td className="py-3 text-right font-bold">{Number(ep.requestCount).toLocaleString()}</td>
                        <td className="py-3 text-right text-emerald-600 font-semibold">{ep.successCount}</td>
                        <td className="py-3 text-right text-primary">{formatLatency(ep.averageLatencyMs)}</td>
                        <td className="py-3 text-right text-on-surface-variant">{formatBytes(ep.totalBytes)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* HTTP Status Code Breakdown */}
        <div className="bg-surface-container-low border border-outline-variant/30 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-title-lg font-bold text-on-surface mb-1">Phân phối Mã phản hồi HTTP</h3>
            <p className="text-body-xs text-on-surface-variant mb-4">Tỷ lệ các mã trạng thái Gateway trả về cho khách</p>

            {(!data?.byStatusCode || data.byStatusCode.length === 0) ? (
              <p className="p-6 text-center text-on-surface-variant text-body-sm">Chưa có mã trạng thái nào.</p>
            ) : (
              <div className="space-y-3">
                {data.byStatusCode.map(s => {
                  const count = Number(s.count);
                  const is2xx = s.statusCode >= 200 && s.statusCode < 300;
                  const is4xx = s.statusCode >= 400 && s.statusCode < 500;
                  const is5xx = s.statusCode >= 500;
                  const pct = reqTotal > 0 ? ((count / reqTotal) * 100).toFixed(1) : '0';

                  return (
                    <div key={s.statusCode} className="p-3 rounded-xl bg-surface-container/60 border border-outline-variant/20 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-3 h-3 rounded-full ${
                          is2xx ? 'bg-emerald-500' : is4xx ? 'bg-amber-500' : 'bg-red-500'
                        }`} />
                        <div>
                          <span className="font-bold font-code-sm text-sm text-on-surface">HTTP {s.statusCode}</span>
                          <span className="text-[11px] text-on-surface-variant block">
                            {is2xx ? 'Thành công (OK)' : is4xx ? 'Lỗi phía Client' : 'Lỗi phía Máy chủ'}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-bold font-code-sm text-sm text-on-surface">{count.toLocaleString()}</span>
                        <span className="text-[11px] text-on-surface-variant block">{pct}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live Recent Traffic Logs (Gateway Activity Feed) */}
      <div className="bg-surface-container-low border border-outline-variant/30 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-title-lg font-bold text-on-surface">Nhật ký Lượt gọi Gần nhất (Traffic Feed)</h3>
            <p className="text-body-xs text-on-surface-variant">50 yêu cầu gần nhất gửi tới API của bạn qua Gateway</p>
          </div>
          <span className="text-xs bg-emerald-500/10 text-emerald-600 px-2.5 py-1 rounded-full font-semibold border border-emerald-500/20">
            ● Real-time Logs
          </span>
        </div>

        {(!data?.recentLogs || data.recentLogs.length === 0) ? (
          <p className="p-8 text-center text-on-surface-variant text-body-sm border border-dashed border-outline-variant/30 rounded-xl">
            Chưa có lượt gọi nào được ghi nhận qua Gateway.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body-sm">
              <thead className="border-b border-outline-variant/30 text-[11px] uppercase font-bold text-on-surface-variant bg-surface-container/30">
                <tr>
                  <th className="p-3">Thời gian</th>
                  <th className="p-3">API</th>
                  <th className="p-3">Phương thức</th>
                  <th className="p-3">Endpoint</th>
                  <th className="p-3 text-center">Trạng thái</th>
                  <th className="p-3 text-right">Tổng trễ</th>
                  <th className="p-3 text-right">Trễ Upstream</th>
                  <th className="p-3 text-right">Dung lượng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/15 font-code-sm text-xs">
                {data.recentLogs.map((log) => {
                  const is2xx = log.statusCode >= 200 && log.statusCode < 300;
                  const is4xx = log.statusCode >= 400 && log.statusCode < 500;
                  return (
                    <tr key={log.id} className="hover:bg-surface-container/40">
                      <td className="p-3 text-on-surface-variant">
                        {new Date(log.occurredAt).toLocaleTimeString('vi-VN')} · {new Date(log.occurredAt).toLocaleDateString('vi-VN')}
                      </td>
                      <td className="p-3 font-semibold text-on-surface">{log.apiName}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          log.method === 'GET' ? 'bg-blue-500/10 text-blue-600' : 'bg-emerald-500/10 text-emerald-600'
                        }`}>
                          {log.method}
                        </span>
                      </td>
                      <td className="p-3 font-semibold text-primary">{log.path}</td>
                      <td className="p-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          is2xx ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' :
                          is4xx ? 'bg-amber-500/10 text-amber-600 border border-amber-500/20' :
                          'bg-error/10 text-error border border-error/20'
                        }`}>
                          {log.statusCode}
                        </span>
                      </td>
                      <td className="p-3 text-right text-on-surface">{formatLatency(log.latencyMs)}</td>
                      <td className="p-3 text-right text-on-surface-variant">{formatLatency(log.upstreamLatencyMs)}</td>
                      <td className="p-3 text-right text-on-surface-variant">{formatBytes(log.responseBytes)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
