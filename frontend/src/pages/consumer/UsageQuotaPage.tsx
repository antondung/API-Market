import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useLanguage } from '../../i18n';
import { getConsumerUsageSummary, type ConsumerUsageSummary } from '../../services/consumerUsageApi';

export const UsageQuotaPage: React.FC = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [data, setData] = useState<ConsumerUsageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async (signal?: AbortSignal) => {
    try {
      setLoading(true);
      setError(null);
      const res = await getConsumerUsageSummary(undefined, signal);
      setData(res);
    } catch (err: any) {
      if (!signal?.aborted) {
        setError(err.message || 'Không thể tải dữ liệu hạn ngạch sử dụng.');
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchSummary(controller.signal);
    return () => controller.abort();
  }, [fetchSummary]);

  const subscriptions = data?.subscriptions || [];
  const daily = data?.daily || [];

  const totalUsed = subscriptions.reduce((acc, s) => acc + Number(s.quotaUsed || 0), 0);
  const totalLimit = subscriptions.reduce((acc, s) => acc + Number(s.quotaLimit || 0), 0);
  const totalRemaining = Math.max(0, totalLimit - totalUsed);

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Header */}
      <div className="pb-6 border-b border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-headline-lg font-bold text-on-surface">{t('Hạn ngạch & Mức độ Sử dụng API')}</h1>
            <Badge variant="primary" size="sm">Consumer Quota</Badge>
          </div>
          <p className="text-body-md text-on-surface-variant">
            {t('Theo dõi số lượng yêu cầu API đã tiêu thụ, dung lượng hạn ngạch còn lại và chu kỳ sử dụng gói cước.')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            icon="refresh"
            onClick={() => fetchSummary()}
            disabled={loading}
          >
            {t('Làm mới')}
          </Button>
          <Button
            variant="primary"
            icon="explore"
            onClick={() => navigate('/marketplace')}
          >
            {t('Khám phá Chợ API')}
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-error/10 border border-error/30 text-error text-body-sm flex items-center justify-between">
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={() => fetchSummary()}>Thử lại</Button>
        </div>
      )}

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-surface-container-low border border-outline-variant/30 p-6 rounded-2xl shadow-sm">
          <span className="text-label-md font-semibold text-on-surface-variant uppercase block mb-1">
            {t('Tổng đã sử dụng')}
          </span>
          <div className="my-2">
            <span className="text-3xl font-extrabold text-on-surface font-code-md">
              {loading ? '...' : totalUsed.toLocaleString('vi-VN')}
            </span>
            <span className="text-body-xs text-on-surface-variant ml-1.5">lượt gọi</span>
          </div>
          <span className="text-body-xs text-on-surface-variant">
            Tính trên các gói dịch vụ đang hoạt động
          </span>
        </div>

        <div className="bg-surface-container-low border border-outline-variant/30 p-6 rounded-2xl shadow-sm">
          <span className="text-label-md font-semibold text-on-surface-variant uppercase block mb-1">
            {t('Hạn mức còn lại')}
          </span>
          <div className="my-2">
            <span className="text-3xl font-extrabold text-emerald-600 font-code-md">
              {loading ? '...' : totalRemaining.toLocaleString('vi-VN')}
            </span>
            <span className="text-body-xs text-on-surface-variant ml-1.5">lượt</span>
          </div>
          <span className="text-body-xs text-on-surface-variant">
            Tổng hạn mức khả dụng trong chu kỳ hiện tại
          </span>
        </div>

        <div className="bg-surface-container-low border border-outline-variant/30 p-6 rounded-2xl shadow-sm">
          <span className="text-label-md font-semibold text-on-surface-variant uppercase block mb-1">
            {t('Gói API đang kích hoạt')}
          </span>
          <div className="my-2">
            <span className="text-3xl font-extrabold text-primary font-code-md">
              {loading ? '...' : subscriptions.length}
            </span>
            <span className="text-body-xs text-on-surface-variant ml-1.5">dịch vụ</span>
          </div>
          <span className="text-body-xs text-on-surface-variant">
            Tất cả các gói Free và Pro của bạn
          </span>
        </div>
      </div>

      {/* Active Subscriptions Breakdown */}
      <div className="space-y-4">
        <h2 className="text-headline-sm font-bold text-on-surface">{t('Chi tiết Hạn ngạch theo từng API')}</h2>

        {loading ? (
          <div className="p-12 text-center text-on-surface-variant">
            <div className="animate-spin w-8 h-8 border-3 border-primary border-t-transparent rounded-full mx-auto mb-3" />
            <p>Đang tải thông tin gói cước...</p>
          </div>
        ) : subscriptions.length === 0 ? (
          <div className="bg-surface-container-low border border-dashed border-outline-variant/40 rounded-2xl p-12 text-center">
            <span className="material-symbols-outlined text-[48px] text-outline mb-3 block">pie_chart</span>
            <h3 className="text-body-lg font-bold text-on-surface mb-1">{t('Bạn chưa đăng ký gói API nào')}</h3>
            <p className="text-body-sm text-on-surface-variant max-w-md mx-auto mb-5">
              Hãy dạo qua Chợ API và bấm &quot;Đăng ký gói&quot; để bắt đầu trải nghiệm và sử dụng các dịch vụ API qua Gateway.
            </p>
            <Button variant="primary" icon="explore" onClick={() => navigate('/marketplace')}>
              {t('Khám phá Chợ API')}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {subscriptions.map(sub => {
              const used = Number(sub.quotaUsed || 0);
              const limit = Number(sub.quotaLimit || 1);
              const remaining = Math.max(0, limit - used);
              const percent = Math.min(100, Math.round((used / limit) * 100));

              return (
                <div key={sub.id} className="bg-surface-container-low border border-outline-variant/30 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-body-lg font-bold text-on-surface">
                            {sub.apiName || `API #${sub.apiId}`}
                          </h3>
                          <Badge variant="primary" size="sm">ID: #{sub.apiId}</Badge>
                        </div>
                        {sub.category && (
                          <span className="text-[12px] text-on-surface-variant block mt-0.5">
                            {sub.category}
                          </span>
                        )}
                      </div>
                      <Badge variant={sub.status === 'Active' ? 'success' : 'warning'} size="sm">
                        {sub.status === 'Active' ? 'Đang hoạt động' : sub.status}
                      </Badge>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center justify-between text-body-sm">
                        <span className="text-on-surface-variant">Đã dùng: <strong className="text-on-surface">{used.toLocaleString()}</strong> / {limit.toLocaleString()}</span>
                        <span className="font-bold text-primary font-code-sm">{percent}%</span>
                      </div>
                      <div className="w-full bg-surface-container rounded-full h-3 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            percent > 90 ? 'bg-error' : percent > 75 ? 'bg-amber-500' : 'bg-primary'
                          }`}
                          style={{ width: `${Math.max(percent, 2)}%` }}
                        />
                      </div>
                    </div>

                    {/* Period & Remaining */}
                    <div className="grid grid-cols-2 gap-3 text-body-xs text-on-surface-variant pt-3 border-t border-outline-variant/20">
                      <div>
                        <span className="block text-on-surface-variant/70">Còn lại</span>
                        <strong className="text-body-sm text-emerald-600 font-code-md">
                          {remaining.toLocaleString()} lượt
                        </strong>
                      </div>
                      <div>
                        <span className="block text-on-surface-variant/70">Hết hạn chu kỳ</span>
                        <span className="font-code-sm">
                          {sub.periodEnd ? new Date(sub.periodEnd).toLocaleDateString('vi-VN') : 'Không giới hạn'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-outline-variant/20 flex items-center justify-between">
                    <Button
                      size="sm"
                      variant="outline"
                      icon="history"
                      onClick={() => navigate('/dashboard/requests')}
                    >
                      Xem lịch sử gọi
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon="key"
                      onClick={() => navigate('/dashboard/keys')}
                    >
                      Lấy API Key
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Daily Usage History Chart for Consumer */}
      {daily.length > 0 && (
        <div className="bg-surface-container-low border border-outline-variant/30 p-6 rounded-2xl shadow-sm">
          <h3 className="text-title-lg font-bold text-on-surface mb-1">Tần suất gọi API theo ngày của bạn</h3>
          <p className="text-body-xs text-on-surface-variant mb-4">Tổng hợp số lượng request thành công và lỗi trong tháng</p>

          <div className="space-y-3">
            {daily.map(d => {
              const reqCount = Number(d.requestCount);
              const maxReq = Math.max(...daily.map(x => Number(x.requestCount)), 1);
              const pct = Math.min(100, Math.round((reqCount / maxReq) * 100));

              return (
                <div key={d.date} className="flex items-center gap-4 text-body-sm">
                  <span className="font-mono text-xs text-on-surface-variant w-24 flex-shrink-0">{d.date}</span>
                  <div className="flex-1 bg-surface-container rounded-full h-3 overflow-hidden">
                    <div
                      className="bg-primary h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(pct, 5)}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs font-bold text-on-surface w-20 text-right flex-shrink-0">
                    {reqCount} lượt
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
