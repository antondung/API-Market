import React, { useState, useEffect, useCallback } from 'react';
import { useLanguage } from '../../i18n';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { getConsumerRequestHistory, type ConsumerRequestHistoryItem } from '../../services/consumerUsageApi';

export const RequestHistoryPage: React.FC = () => {
  const { t } = useLanguage();

  const [items, setItems] = useState<ConsumerRequestHistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchEndpoint, setSearchEndpoint] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeLog, setActiveLog] = useState<ConsumerRequestHistoryItem | null>(null);

  const fetchHistory = useCallback(async (signal?: AbortSignal) => {
    try {
      setLoading(true);
      setError(null);
      const res = await getConsumerRequestHistory({
        page,
        pageSize,
        status: selectedStatus !== 'all' ? Number(selectedStatus) : undefined,
      }, signal);
      setItems(res.items);
      setTotal(res.total);
    } catch (err: any) {
      if (!signal?.aborted) {
        setError(err.message || 'Không thể tải lịch sử truy vấn.');
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [page, selectedStatus]);

  useEffect(() => {
    const controller = new AbortController();
    fetchHistory(controller.signal);
    return () => controller.abort();
  }, [fetchHistory]);

  const filteredLogs = items.filter(log => {
    if (searchEndpoint.trim() && !(log.path || '').toLowerCase().includes(searchEndpoint.toLowerCase()) && !(log.apiName || '').toLowerCase().includes(searchEndpoint.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header */}
      <div className="pb-6 border-b border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-headline-lg font-bold text-on-surface">{t('Nhật ký Lịch sử Gọi API')}</h1>
          <p className="text-body-md text-on-surface-variant">
            {t('Tra cứu chi tiết mọi yêu cầu gọi qua Gateway. Dữ liệu nhạy cảm và token được che giấu theo tiêu chuẩn bảo mật.')}
          </p>
        </div>
        <Button
          variant="secondary"
          icon="refresh"
          onClick={() => fetchHistory()}
          disabled={loading}
        >
          {t('Làm mới')}
        </Button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-error/10 border border-error/30 text-error text-body-sm flex items-center justify-between">
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={() => fetchHistory()}>Thử lại</Button>
        </div>
      )}

      {/* Filter Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-surface-container-low border border-outline-variant/30 p-4 rounded-2xl shadow-sm">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-body-sm font-semibold text-on-surface-variant">{t('Mã trạng thái:')}</span>
          {['all', '200', '400', '401', '413', '429', '500'].map(st => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setSelectedStatus(st);
                setPage(1);
              }}
              className={`px-3 py-1 rounded-lg text-body-sm transition-colors font-medium cursor-pointer ${
                selectedStatus === st
                  ? 'bg-primary text-on-primary font-bold shadow-xs'
                  : 'text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              {st === 'all' ? t('Tất cả') : `HTTP ${st}`}
            </button>
          ))}
        </div>

        <div className="flex items-center bg-surface-container rounded-xl border border-outline-variant/40 px-3 py-1.5 w-full sm:w-72">
          <span className="material-symbols-outlined text-on-surface-variant text-[18px] mr-2">search</span>
          <input
            type="text"
            placeholder={t('Lọc theo endpoint hoặc tên API...')}
            value={searchEndpoint}
            onChange={(e) => setSearchEndpoint(e.target.value)}
            className="w-full bg-transparent text-body-sm text-on-surface outline-none placeholder:text-on-surface-variant/50"
          />
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-surface-container-low border border-outline-variant/30 rounded-2xl overflow-hidden shadow-sm">
        <table className="w-full text-left text-body-sm">
          <thead className="bg-surface-container text-on-surface-variant text-[11px] uppercase font-semibold border-b border-outline-variant/20">
            <tr>
              <th className="px-5 py-3.5">{t('Thời gian')}</th>
              <th className="px-5 py-3.5">{t('Phương thức')}</th>
              <th className="px-5 py-3.5">{t('Đường dẫn Endpoint')}</th>
              <th className="px-5 py-3.5">{t('API')}</th>
              <th className="px-5 py-3.5 text-center">{t('Mã phản hồi')}</th>
              <th className="px-5 py-3.5 text-right">{t('Độ trễ')}</th>
              <th className="px-5 py-3.5 text-right">{t('Chi tiết')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/15 text-on-surface">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-on-surface-variant">
                  <div className="animate-spin w-8 h-8 border-3 border-primary border-t-transparent rounded-full mx-auto mb-3" />
                  <p>Đang tải nhật ký cuộc gọi...</p>
                </td>
              </tr>
            ) : filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-on-surface-variant">
                  <div className="flex flex-col items-center justify-center">
                    <span className="material-symbols-outlined text-[36px] text-on-surface-variant/40 mb-2">history</span>
                    <p className="font-semibold text-on-surface">{t('Chưa có lịch sử cuộc gọi nào')}</p>
                    <p className="text-body-sm text-on-surface-variant max-w-sm mt-1">
                      {t('Khi bạn thực hiện gọi API từ VS Code hoặc ứng dụng, nhật ký sẽ tự động xuất hiện tại đây.')}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredLogs.map(log => {
                const is2xx = log.statusCode >= 200 && log.statusCode < 300;
                const is4xx = log.statusCode >= 400 && log.statusCode < 500;
                return (
                  <tr
                    key={log.id}
                    onClick={() => setActiveLog(log)}
                    className="hover:bg-surface-container/60 transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3.5 font-code-sm text-on-surface-variant whitespace-nowrap">
                      {new Date(log.occurredAt).toLocaleTimeString('vi-VN')} · {new Date(log.occurredAt).toLocaleDateString('vi-VN')}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        log.method === 'GET' ? 'bg-blue-500/10 text-blue-600' : 'bg-emerald-500/10 text-emerald-600'
                      }`}>
                        {log.method || 'POST'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-code-md font-semibold text-primary">
                      {log.path || '/chat/completions'}
                    </td>
                    <td className="px-5 py-3.5 text-on-surface font-medium">
                      {log.apiName}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <span className={`px-2.5 py-0.5 rounded-full text-code-sm font-bold text-xs ${
                        is2xx ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' :
                        is4xx ? 'bg-amber-500/10 text-amber-600 border border-amber-500/20' :
                        'bg-error/10 text-error border border-error/20'
                      }`}>
                        HTTP {log.statusCode}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-code-md text-on-surface font-semibold">
                      {log.latencyMs >= 1000 ? `${(log.latencyMs / 1000).toFixed(2)} s` : `${log.latencyMs} ms`}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setActiveLog(log); }}
                        className="text-primary hover:underline font-code-sm text-xs cursor-pointer"
                      >
                        {t('Chi tiết')}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Pagination */}
        {total > pageSize && (
          <div className="flex items-center justify-between p-4 border-t border-outline-variant/20 bg-surface-container/20">
            <span className="text-body-sm text-on-surface-variant">
              Trang {page} / {Math.ceil(total / pageSize)} ({total} yêu cầu)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
              >
                Trước
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= Math.ceil(total / pageSize)}
                onClick={() => setPage(p => p + 1)}
              >
                Sau
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <Modal
        isOpen={Boolean(activeLog)}
        onClose={() => setActiveLog(null)}
        title="Chi tiết Yêu cầu API Gateway"
        maxWidth="lg"
      >
        {activeLog && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-body-sm bg-surface-container p-4 rounded-xl">
              <div>
                <span className="text-on-surface-variant text-[11px] block">Request ID</span>
                <code className="font-mono text-xs text-primary font-bold">{activeLog.requestId}</code>
              </div>
              <div>
                <span className="text-on-surface-variant text-[11px] block">Thời điểm thực hiện</span>
                <span className="font-code-sm">{new Date(activeLog.occurredAt).toLocaleString('vi-VN')}</span>
              </div>
              <div>
                <span className="text-on-surface-variant text-[11px] block">API Product</span>
                <span className="font-semibold text-on-surface">{activeLog.apiName} (ID: #{activeLog.apiId})</span>
              </div>
              <div>
                <span className="text-on-surface-variant text-[11px] block">Endpoint</span>
                <code className="font-mono text-xs text-on-surface font-semibold">{activeLog.method || 'POST'} {logPath(activeLog)}</code>
              </div>
              <div>
                <span className="text-on-surface-variant text-[11px] block">Mã phản hồi HTTP</span>
                <span className={`font-bold ${activeLog.statusCode < 400 ? 'text-emerald-600' : 'text-error'}`}>
                  HTTP {activeLog.statusCode} {activeLog.errorCode ? `(${activeLog.errorCode})` : ''}
                </span>
              </div>
              <div>
                <span className="text-on-surface-variant text-[11px] block">Tổng thời gian phản hồi (Latency)</span>
                <span className="font-bold text-primary">{activeLog.latencyMs} ms</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-body-xs text-on-surface-variant">
              <strong>Bảo mật thông tin (US-24): </strong>
              Toàn bộ nội dung body và Authorization token đã được mã hóa/ẩn khỏi bản lưu trữ log nhằm đảm bảo tuyệt đối an toàn dữ liệu người dùng.
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setActiveLog(null)}>
                Đóng
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

function logPath(log: ConsumerRequestHistoryItem): string {
  return log.path || '/chat/completions';
}
