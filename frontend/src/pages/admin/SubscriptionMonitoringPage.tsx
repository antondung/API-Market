import React, { useEffect, useState } from "react";
import * as api from "../../services/operationsApi";
import { formatBackendErrorMessage } from "../../services/authApi";
import { useLanguage } from "../../i18n";

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())} Â· ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function subStatusPill(status: string, label: string) {
  const map: Record<string, { cls: string; icon: string }> = {
    Active: { cls: "bg-emerald-500/10 text-emerald-700 border-emerald-500/25", icon: "check_circle" },
    Suspended: { cls: "bg-error-container/50 text-error border-error/30", icon: "block" },
    Pending: { cls: "bg-amber-500/15 text-amber-800 border-amber-500/30", icon: "schedule" },
    "Past Due": { cls: "bg-amber-500/15 text-amber-800 border-amber-500/30", icon: "warning" },
    Canceled: { cls: "bg-surface-container-high text-on-surface-variant border-outline-variant/40", icon: "cancel" },
    Expired: { cls: "bg-surface-container-high text-on-surface-variant border-outline-variant/40", icon: "history" },
  };
  const m = map[status] ?? {
    cls: "bg-surface-container-high text-on-surface-variant border-outline-variant/40",
    icon: "info",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[12px] font-semibold whitespace-nowrap ${m.cls}`}>
      <span aria-hidden="true" className="material-symbols-outlined text-[14px]">
        {m.icon}
      </span>
      {label}
    </span>
  );
}

function paymentStatusPill(status: string, label: string) {
  const map: Record<string, string> = {
    Succeeded: "bg-emerald-500/10 text-emerald-700 border-emerald-500/25",
    Pending: "bg-amber-500/15 text-amber-800 border-amber-500/30",
    Failed: "bg-error-container/50 text-error border-error/30",
    Refunded: "bg-indigo-500/10 text-indigo-700 border-indigo-500/25",
  };
  const cls = map[status] ?? "bg-surface-container-high text-on-surface-variant border-outline-variant/40";
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[12px] font-semibold whitespace-nowrap ${cls}`}>
      {label}
    </span>
  );
}

export const SubscriptionMonitoringPage: React.FC = () => {
  const { t } = useLanguage();
  const [status, setStatus] = useState(""),
    [paymentStatus, setPaymentStatus] = useState(""),
    [consumer, setConsumer] = useState(""),
    [apiId, setApiId] = useState(""),
    [page, setPage] = useState(1),
    [version, setVersion] = useState(0);
  const [subs, setSubs] = useState<api.Page<api.SubscriptionRow>>(),
    [payments, setPayments] = useState<api.Page<api.PaymentRow>>(),
    [keyRows, setKeyRows] = useState<Record<string, api.KeyRow[]>>({});
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError("");
    setSubs(undefined);
    setPayments(undefined);
    setKeyRows({});
    const q = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (status) q.set("status", status);
    if (paymentStatus) q.set("paymentStatus", paymentStatus);
    if (consumer) q.set("consumerId", consumer);
    if (apiId) q.set("apiId", apiId);
    Promise.all([
      api.subscriptions(q.toString(), abort.signal),
      api.payments(q.toString(), abort.signal),
    ])
      .then(([s, p]) => {
        if (!abort.signal.aborted) {
          setSubs(s);
          setPayments(p);
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(formatBackendErrorMessage(e));
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [status, paymentStatus, consumer, apiId, page, version]);

  const act = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await work();
      setVersion((v) => v + 1);
    } catch (e) {
      setError(formatBackendErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const loadKeys = async (id: string) => {
    setBusy(true);
    try {
      const rows = await api.keys(id);
      setKeyRows((r) => ({ ...r, [id]: rows }));
    } catch (e) {
      setError(formatBackendErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const hasReason = Boolean(reason.trim());

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="pb-6 border-b border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-headline-lg font-bold text-on-surface tracking-tight">
            {t("Subscription & Payment Sandbox Ledger")}
          </h1>
          <p className="mt-1 text-body-md text-on-surface-variant max-w-3xl">
            {t(
              "Dá»¯ liá»‡u trá»±c tiáº¿p tá»« backend. ÄÃ¬nh chá»‰, má»Ÿ khÃ³a vÃ  thu há»“i key Ã¡p dá»¥ng cho yÃªu cáº§u Gateway tiáº¿p theo; yÃªu cáº§u Ä‘ang xá»­ lÃ½ cÃ³ thá»ƒ hoÃ n táº¥t.",
            )}
          </p>
        </div>
        <button
          type="button"
          disabled={loading || busy}
          onClick={() => setVersion((v) => v + 1)}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-body-sm font-semibold text-on-surface shadow-sm hover:bg-surface-container-low disabled:opacity-50 cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-primary self-start sm:self-auto"
        >
          <span
            aria-hidden="true"
            className={`material-symbols-outlined text-[18px] ${loading ? "animate-spin" : ""}`}
          >
            refresh
          </span>
          {t("Refresh")}
        </button>
      </div>

      {/* Filter & Governance Reason Panel */}
      <div className="bg-surface-container-low border border-outline-variant/30 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <label className="flex flex-col gap-1.5 text-body-sm font-medium text-on-surface">
            <span>{t("Status")}</span>
            <select
              aria-label="Subscription status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="min-h-[40px] rounded-xl border border-outline-variant/50 bg-surface-container-lowest px-3 py-2 text-body-sm text-on-surface outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">{t("All")}</option>
              {["Pending", "Active", "Past Due", "Suspended", "Canceled", "Expired"].map((s) => (
                <option key={s} value={s}>
                  {t(s)}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-body-sm font-medium text-on-surface">
            <span>{t("Payment status")}</span>
            <select
              aria-label="Payment status"
              value={paymentStatus}
              onChange={(e) => {
                setPaymentStatus(e.target.value);
                setPage(1);
              }}
              className="min-h-[40px] rounded-xl border border-outline-variant/50 bg-surface-container-lowest px-3 py-2 text-body-sm text-on-surface outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="">{t("All")}</option>
              {["Pending", "Succeeded", "Failed", "Refunded"].map((s) => (
                <option key={s} value={s}>
                  {t(s)}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-body-sm font-medium text-on-surface">
            <span>{t("Consumer ID")}</span>
            <input
              aria-label="Consumer ID"
              placeholder="VD: 2"
              value={consumer}
              onChange={(e) => {
                setConsumer(e.target.value);
                setPage(1);
              }}
              className="min-h-[40px] rounded-xl border border-outline-variant/50 bg-surface-container-lowest px-3 py-2 text-body-sm text-on-surface outline-none focus:ring-2 focus:ring-primary tabular-nums"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-body-sm font-medium text-on-surface">
            <span>API ID</span>
            <input
              aria-label="API ID"
              placeholder="VD: 12"
              value={apiId}
              onChange={(e) => {
                setApiId(e.target.value);
                setPage(1);
              }}
              className="min-h-[40px] rounded-xl border border-outline-variant/50 bg-surface-container-lowest px-3 py-2 text-body-sm text-on-surface outline-none focus:ring-2 focus:ring-primary tabular-nums"
            />
          </label>
        </div>

        <div className="pt-3 border-t border-outline-variant/25">
          <label className="block space-y-1.5">
            <span className="flex items-center justify-between gap-2 text-body-sm font-semibold text-on-surface">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary">
                  gavel
                </span>
                {t("LÃ½ do quáº£n trá»‹ (báº¯t buá»™c cho Suspend/Má»Ÿ khÃ³a/Revoke)")}
              </span>
              {!hasReason && (
                <span className="text-[12px] font-normal text-amber-700 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                  Nháº­p lÃ½ do Ä‘á»ƒ báº­t nÃºt Táº¡m dá»«ng / Má»Ÿ khÃ³a / Thu há»“i Key
                </span>
              )}
            </span>
            <input
              aria-label="Admin reason"
              maxLength={2000}
              placeholder="Nháº­p lÃ½ do kiá»ƒm toÃ¡n báº¯t buá»™c trÆ°á»›c khi thá»±c hiá»‡n thao tÃ¡c quáº£n trá»‹..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="min-h-[42px] rounded-xl border border-outline-variant/50 bg-surface-container-lowest px-3.5 py-2 text-body-sm text-on-surface w-full outline-none focus:ring-2 focus:ring-primary"
            />
          </label>
        </div>
      </div>

      {/* Alerts & Loading */}
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-error/30 bg-error-container/25 p-4 text-error flex items-center gap-3 text-body-sm font-medium"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
            error
          </span>
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div
          role="status"
          className="rounded-2xl border border-outline-variant/30 bg-surface-container-low p-6 flex items-center gap-3 text-body-md text-on-surface-variant"
        >
          <span aria-hidden="true" className="material-symbols-outlined animate-spin text-primary">
            progress_activity
          </span>
          <span>{t("Loading...")}</span>
        </div>
      )}

      {/* Subscriptions Ledger Table */}
      {!loading && subs && (
        <section className="bg-surface-container-low border border-outline-variant/30 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-outline-variant/20 flex items-center justify-between gap-3 bg-surface-container-lowest/60">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-primary">
                receipt_long
              </span>
              <h2 className="text-headline-sm font-bold text-on-surface">
                Danh sÃ¡ch gÃ³i Ä‘Äƒng kÃ½ há»‡ thá»‘ng
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full bg-primary-fixed text-on-primary-fixed text-label-md font-semibold tabular-nums">
              {subs.total} báº£n ghi
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] text-left text-body-sm">
              <thead className="bg-surface-container text-on-surface-variant text-[11px] uppercase font-semibold tracking-wider">
                <tr>
                  <th className="px-4 py-3.5">ID</th>
                  <th className="px-4 py-3.5">{t("Consumer")}</th>
                  <th className="px-4 py-3.5">API</th>
                  <th className="px-4 py-3.5">{t("Plan")}</th>
                  <th className="px-4 py-3.5">{t("Quota")}</th>
                  <th className="px-4 py-3.5">{t("Status")}</th>
                  <th className="px-4 py-3.5 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/15 bg-surface-container-lowest/40 text-on-surface">
                {subs.items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-on-surface-variant">
                      <span aria-hidden="true" className="material-symbols-outlined text-[32px] opacity-40 block mb-1">
                        inbox
                      </span>
                      {t("No subscriptions found")}
                    </td>
                  </tr>
                )}
                {subs.items.map((s) => {
                  const used = Number(s.quotaUsed) || 0;
                  const limit = Math.max(1, Number(s.quotaLimit) || 1);
                  const pct = Math.min(100, Math.round((used / limit) * 100));
                  return (
                    <React.Fragment key={s.id}>
                      <tr className="hover:bg-surface-container/45 transition-colors">
                        <td className="px-4 py-3.5 font-code-sm font-semibold text-on-surface-variant tabular-nums">
                          #{s.id}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container text-on-surface font-code-sm font-medium tabular-nums">
                            <span aria-hidden="true" className="material-symbols-outlined text-[14px] text-on-surface-variant">
                              person
                            </span>
                            User #{s.consumerId}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-on-surface">
                          {s.apiName} ({s.apiId})
                        </td>
                        <td className="px-4 py-3.5 tabular-nums whitespace-nowrap">
                          <span className="font-semibold text-on-surface">{t(s.planName)}</span>
                          <span className="text-on-surface-variant">: {s.priceAmount} {s.currency}</span>
                        </td>
                        <td className="px-4 py-3.5 tabular-nums">
                          <div className="flex flex-col gap-1 min-w-[110px]">
                            <span className="font-code-sm text-[12px] font-medium">
                              {s.quotaUsed}/{s.quotaLimit}
                            </span>
                            <div className="h-1.5 w-full rounded-full bg-surface-container-high overflow-hidden">
                              <div
                                className={`h-full rounded-full ${pct >= 90 ? "bg-error" : pct >= 70 ? "bg-amber-500" : "bg-primary"}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">{subStatusPill(s.status, t(s.status))}</td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-2 flex-wrap">
                            <button
                              type="button"
                              disabled={
                                busy ||
                                !hasReason ||
                                !["Active", "Past Due"].includes(s.status)
                              }
                              title={!hasReason ? "Nháº­p lÃ½ do quáº£n trá»‹ á»Ÿ trÃªn Ä‘á»ƒ kÃ­ch hoáº¡t" : undefined}
                              onClick={() =>
                                void act(() => api.suspend(s.id, reason.trim()))
                              }
                              className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 rounded-lg border border-error/35 bg-error-container/20 text-error text-[12px] font-semibold hover:bg-error-container/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-error"
                            >
                              {t("Suspend")}
                            </button>
                            {s.status === "Suspended" && (
                              <button
                                type="button"
                                disabled={busy || !hasReason}
                                title={!hasReason ? "Nháº­p lÃ½ do quáº£n trá»‹ á»Ÿ trÃªn Ä‘á»ƒ kÃ­ch hoáº¡t" : undefined}
                                onClick={() =>
                                  void act(() => api.restore(s.id, reason.trim()))
                                }
                                className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 rounded-lg border border-emerald-600/35 bg-emerald-500/15 text-emerald-800 text-[12px] font-semibold hover:bg-emerald-500/25 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-600"
                              >
                                {t("Má»Ÿ khÃ³a")}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void loadKeys(s.id)}
                              className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1.5 rounded-lg border border-outline-variant/60 bg-surface-container-lowest text-on-surface text-[12px] font-semibold hover:bg-surface-container-high disabled:opacity-50 cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-primary"
                            >
                              {t("API Keys")}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {keyRows[s.id] && (
                        <tr className="bg-surface-container/50">
                          <td colSpan={7} className="px-6 py-3.5">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="text-[12px] font-semibold text-on-surface-variant mr-1 inline-flex items-center gap-1">
                                <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-primary">
                                  vpn_key
                                </span>
                                API Keys cá»§a gÃ³i #{s.id}:
                              </span>
                              {keyRows[s.id]!.length === 0 ? (
                                <span className="text-[12px] text-on-surface-variant italic">
                                  {t("No API keys")}
                                </span>
                              ) : (
                                keyRows[s.id]!.map((k) => (
                                  <span
                                    key={k.id}
                                    className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 shadow-sm text-[12px]"
                                  >
                                    <span className="font-code-sm font-semibold text-on-surface">
                                      Key #{k.id}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                        k.isActive
                                          ? "bg-emerald-500/10 text-emerald-700"
                                          : "bg-surface-container-high text-on-surface-variant"
                                      }`}
                                    >
                                      {k.isActive ? t("Active") : t("Revoked")}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={busy || !k.isActive || !hasReason}
                                      onClick={() =>
                                        void act(() => api.revoke(k.id, reason.trim()))
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-error-container/30 text-error font-semibold hover:bg-error-container/50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                                    >
                                      {t("Revoke")}
                                    </button>
                                  </span>
                                ))
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Sandbox Payments Ledger Table */}
      {!loading && payments && (
        <section className="bg-surface-container-low border border-outline-variant/30 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-outline-variant/20 flex items-center justify-between gap-3 bg-surface-container-lowest/60">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-primary">
                payments
              </span>
              <h2 className="text-headline-sm font-bold text-on-surface">
                {t("Sandbox Payments")}
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full bg-surface-container-high text-on-surface text-label-md font-semibold tabular-nums">
              {payments.total} giao dá»‹ch
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-body-sm">
              <thead className="bg-surface-container text-on-surface-variant text-[11px] uppercase font-semibold tracking-wider">
                <tr>
                  <th className="px-4 py-3.5">ID</th>
                  <th className="px-4 py-3.5">{t("Subscription")}</th>
                  <th className="px-4 py-3.5">{t("Consumer")}</th>
                  <th className="px-4 py-3.5">API</th>
                  <th className="px-4 py-3.5">{t("Amount")}</th>
                  <th className="px-4 py-3.5">{t("Status")}</th>
                  <th className="px-4 py-3.5">{t("Created")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/15 bg-surface-container-lowest/40 text-on-surface">
                {payments.items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-on-surface-variant">
                      {t("No payments found")}
                    </td>
                  </tr>
                )}
                {payments.items.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-container/45 transition-colors tabular-nums">
                    <td className="px-4 py-3.5 font-code-sm font-semibold text-on-surface-variant">
                      #{p.id}
                    </td>
                    <td className="px-4 py-3.5 font-code-sm">Sub #{p.subscriptionId}</td>
                    <td className="px-4 py-3.5 font-code-sm">User #{p.consumerId}</td>
                    <td className="px-4 py-3.5 font-code-sm">API #{p.apiId}</td>
                    <td className="px-4 py-3.5 font-semibold text-on-surface">
                      {p.amount} {p.currency}
                    </td>
                    <td className="px-4 py-3.5">{paymentStatusPill(p.status, t(p.status))}</td>
                    <td className="px-4 py-3.5 text-on-surface-variant">
                      {formatDateTime(p.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Pagination Bar */}
      <div className="flex items-center justify-between gap-4 bg-surface-container-low border border-outline-variant/30 rounded-2xl px-5 py-3.5 text-body-sm">
        <span className="text-on-surface-variant font-medium tabular-nums">
          {t("Page")} <strong className="text-on-surface">{page}</strong>
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading || busy || page === 1}
            onClick={() => setPage((p) => p - 1)}
            className="min-h-[38px] px-4 py-1.5 rounded-xl border border-outline-variant/50 bg-surface-container-lowest font-semibold text-on-surface hover:bg-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            {t("Previous")}
          </button>
          <button
            type="button"
            disabled={
              loading ||
              busy ||
              page * 20 >= Math.max(subs?.total ?? 0, payments?.total ?? 0)
            }
            onClick={() => setPage((p) => p + 1)}
            className="min-h-[38px] px-4 py-1.5 rounded-xl border border-outline-variant/50 bg-surface-container-lowest font-semibold text-on-surface hover:bg-surface-container-high disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            {t("Next")}
          </button>
        </div>
      </div>
    </div>
  );
};
