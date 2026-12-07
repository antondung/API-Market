import React, { useEffect, useState } from "react";
import { useLanguage } from "../../i18n";
import {
  operations,
  type OperationsSnapshot,
} from "../../services/operationsApi";
import { formatBackendErrorMessage } from "../../services/authApi";

function formatTimestamp(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} Â· ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function getStatusMeta(rawStatus?: string) {
  const s = (rawStatus ?? "unknown").toLowerCase();
  if (["online", "ready", "healthy", "ok", "succeeded", "idle"].includes(s)) {
    return {
      tone: "bg-emerald-500/10 text-emerald-700 border-emerald-500/25",
      dot: "bg-emerald-500",
      icon: "check_circle",
      healthy: true,
    };
  }
  if (["degraded", "warning", "starting", "running"].includes(s)) {
    return {
      tone: "bg-amber-500/15 text-amber-800 border-amber-500/30",
      dot: "bg-amber-500",
      icon: "warning",
      healthy: false,
    };
  }
  if (["unavailable", "offline", "error", "failed", "down"].includes(s)) {
    return {
      tone: "bg-error-container/50 text-error border-error/30",
      dot: "bg-error",
      icon: "error",
      healthy: false,
    };
  }
  return {
    tone: "bg-surface-container-high text-on-surface-variant border-outline-variant/40",
    dot: "bg-outline",
    icon: "help",
    healthy: false,
  };
}

export const GatewayOperationsPage: React.FC = () => {
  const { t } = useLanguage();
  const [data, setData] = useState<OperationsSnapshot>(),
    [error, setError] = useState(""),
    [version, setVersion] = useState(0),
    [loading, setLoading] = useState(true);

  useEffect(() => {
    const abort = new AbortController();
    let running = false;
    const load = async () => {
      if (running) return;
      running = true;
      try {
        const result = await operations(abort.signal);
        if (!abort.signal.aborted) {
          setData(result);
          setError("");
        }
      } catch (e) {
        if (!abort.signal.aborted) {
          setData(undefined);
          setError(formatBackendErrorMessage(e));
        }
      } finally {
        running = false;
        if (!abort.signal.aborted) setLoading(false);
      }
    };
    void load();
    const timer = setInterval(() => void load(), 30000);
    return () => {
      abort.abort();
      clearInterval(timer);
    };
  }, [version]);

  const services: Array<{
    name: string;
    desc: string;
    icon: string;
    status?: string;
  }> = data
    ? [
        {
          name: "Control Plane",
          desc: "REST API quáº£n trá»‹, xÃ¡c thá»±c JWT & Ä‘iá»u phá»‘i nghiá»‡p vá»¥",
          icon: "dns",
          status: data.controlPlane,
        },
        {
          name: "PostgreSQL",
          desc: "LÆ°u trá»¯ bá»n vá»¯ng giao dá»‹ch, gÃ³i Ä‘Äƒng kÃ½ & nháº­t kÃ½ kiá»ƒm toÃ¡n",
          icon: "database",
          status: data.postgres,
        },
        {
          name: "Redis",
          desc: "Bá»™ Ä‘áº¿m Rate-limit cá»­a sá»• trÆ°á»£t & kiá»ƒm soÃ¡t háº¡n má»©c thá»i gian thá»±c",
          icon: "memory",
          status: data.redis,
        },
        {
          name: "Data Plane Gateway",
          desc: "Cá»•ng Ä‘á»‹nh tuyáº¿n SafeProxy, chá»‘ng SSRF & Ä‘o lÆ°á»ng Ä‘á»™ trá»…",
          icon: "hub",
          status: data.gateway,
        },
        {
          name: "Background Workers",
          desc: "Tiáº¿n trÃ¬nh Ä‘á»“ng bá»™ usage_outbox, tá»•ng há»£p doanh thu & chu ká»³ gÃ³i",
          icon: "engineering",
          status: data.worker.status,
        },
      ]
    : [];

  const allHealthy =
    services.length > 0 && services.every((item) => getStatusMeta(item.status).healthy);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-6 border-b border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-headline-lg font-bold text-on-surface tracking-tight">
            {t("System Monitoring & API Gateway Operations")}
          </h1>
          <p className="mt-1 text-body-md text-on-surface-variant">
            GiÃ¡m sÃ¡t sá»©c khá»e tá»©c thá»i cá»§a Control Plane, Data Plane Gateway, cÆ¡ sá»Ÿ dá»¯ liá»‡u vÃ  tiáº¿n trÃ¬nh ná»n (tá»± Ä‘á»™ng cáº­p nháº­t má»—i 30 giÃ¢y).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setVersion((v) => v + 1);
          }}
          disabled={loading}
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

      {/* Loading & Error states */}
      {loading && !data && (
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

      {!data && !loading && !error && (
        <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-low p-10 text-center text-on-surface-variant">
          <span aria-hidden="true" className="material-symbols-outlined text-[36px] opacity-50">
            sensors_off
          </span>
          <p className="mt-2 font-semibold text-on-surface">{t("ChÆ°a cÃ³ dá»¯ liá»‡u giÃ¡m sÃ¡t")}</p>
        </div>
      )}

      {data && (
        <>
          {/* Overall Status Summary Banner */}
          <div
            className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm ${
              allHealthy
                ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-900"
                : "bg-amber-500/10 border-amber-500/30 text-amber-900"
            }`}
          >
            <div className="flex items-center gap-3.5">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  allHealthy ? "bg-emerald-500/20 text-emerald-700" : "bg-amber-500/20 text-amber-800"
                }`}
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[24px]">
                  {allHealthy ? "verified_user" : "report_problem"}
                </span>
              </div>
              <div>
                <p className="text-body-lg font-bold">
                  {allHealthy
                    ? "ToÃ n bá»™ thÃ nh pháº§n há»‡ thá»‘ng Ä‘ang hoáº¡t Ä‘á»™ng bÃ¬nh thÆ°á»ng"
                    : "Cáº£nh bÃ¡o váº­n hÃ nh: PhÃ¡t hiá»‡n thÃ nh pháº§n suy giáº£m hoáº·c chÆ°a sáºµn sÃ ng"}
                </p>
                <p className="text-body-sm opacity-80 tabular-nums mt-0.5">
                  {t("Last checked")}: {formatTimestamp(data.checkedAt)}
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 border border-black/5 text-label-md font-semibold tabular-nums self-start sm:self-auto">
              <span
                className={`w-2 h-2 rounded-full ${
                  allHealthy ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                }`}
              />
              {services.filter((s) => getStatusMeta(s.status).healthy).length}/{services.length} Healthy
            </span>
          </div>

          {/* Subsystem Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {services.map((svc) => {
              const meta = getStatusMeta(svc.status);
              return (
                <section
                  key={svc.name}
                  className="p-5 rounded-2xl bg-surface-container-lowest border border-outline-variant/35 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary-fixed/60 text-primary flex items-center justify-center flex-shrink-0">
                        <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                          {svc.icon}
                        </span>
                      </div>
                      <div>
                        <h2 className="text-body-lg font-bold text-on-surface leading-snug">
                          {svc.name}
                        </h2>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-label-md font-semibold uppercase tracking-wide ${meta.tone}`}
                    >
                      <span aria-hidden="true" className="material-symbols-outlined text-[14px]">
                        {meta.icon}
                      </span>
                      <span>{t(svc.status ?? "unknown")}</span>
                    </span>
                  </div>
                  <p className="text-body-sm text-on-surface-variant leading-relaxed">
                    {svc.desc}
                  </p>
                </section>
              );
            })}
          </div>

          {/* Worker Last Success Footer */}
          <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-body-sm text-on-surface-variant">
            <div className="flex items-center gap-2.5">
              <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary">
                schedule
              </span>
              <span className="font-medium text-on-surface">{t("Worker last success")}:</span>
              <span className="font-code-sm tabular-nums text-on-surface">
                {data.worker.last_succeeded_at
                  ? formatTimestamp(data.worker.last_succeeded_at)
                  : t("ChÆ°a cÃ³ dá»¯ liá»‡u giÃ¡m sÃ¡t")}
              </span>
            </div>
            <span className="text-[12px] text-on-surface-variant/80">
              Chu ká»³ lÃ m má»›i tá»± Ä‘á»™ng: 30 giÃ¢y
            </span>
          </div>
        </>
      )}
    </div>
  );
};
