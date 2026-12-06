import React, { useState, useMemo } from 'react';
import { MethodBadge, Badge } from '../ui/Badge';
import type { ProviderDocumentation } from '../../services/providerTypes';
import type { HttpMethod } from '../../services/providerTypes';

interface DocumentationViewerProps {
  doc: ProviderDocumentation;
  apiName?: string;
  apiId?: string | number;
  baseUrl?: string;
}

type SectionKey = 'overview' | 'auth' | 'endpoints' | 'parameters' | 'request' | 'response' | 'errors';

export const DocumentationViewer: React.FC<DocumentationViewerProps> = ({ doc, apiName, apiId, baseUrl }) => {
  const [activeSection, setActiveSection] = useState<SectionKey>('overview');
  const [showUpstream, setShowUpstream] = useState<boolean>(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const copyToClipboard = (text: string) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedText(text);
    setTimeout(() => {
      setCopiedText(current => (current === text ? null : current));
    }, 2000);
  };

  const content = doc.content || {};
  const info = content.info || {};
  const rawServers: Array<{ url: string; description?: string }> = Array.isArray(content.servers)
    ? content.servers
    : (baseUrl ? [{ url: baseUrl }] : []);

  const effectiveApiId = apiId || doc.apiId;

  const defaultOrigin = typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin
    : 'https://api.apihub.vn';

  const isGatewayServer = (srv: { url?: string; description?: string }) => {
    const desc = (srv.description || '').toLowerCase();
    const url = (srv.url || '').toLowerCase();
    return url.includes('/api/gateway') || /gateway|cổng|api hub/i.test(desc);
  };

  const isUpstreamServer = (
    srv: { url?: string; description?: string },
    allServers: Array<{ url: string; description?: string }>
  ) => {
    const desc = (srv.description || '').toLowerCase();
    const url = (srv.url || '').toLowerCase();
    if (/upstream|origin|máy chủ gốc|server gốc|gốc/i.test(desc) || /upstream|origin/i.test(url)) {
      return true;
    }
    const isGw = isGatewayServer(srv);
    const hasGw = allServers.some(isGatewayServer);
    return !isGw && hasGw;
  };

  const hasExplicitGateway = rawServers.some(isGatewayServer);

  const servers = useMemo(() => {
    if (!hasExplicitGateway && effectiveApiId) {
      const syntheticGateway = {
        url: `${defaultOrigin}/api/gateway/${effectiveApiId}`,
        description: 'Gateway API Hub (Khuyên dùng)',
      };
      return [
        syntheticGateway,
        ...rawServers.map(s => ({
          ...s,
          description: s.description || 'Máy chủ gốc (Upstream Origin)',
        })),
      ];
    }
    return rawServers;
  }, [rawServers, hasExplicitGateway, effectiveApiId, defaultOrigin]);

  const gatewayServers = useMemo(() => servers.filter(isGatewayServer), [servers]);
  const upstreamServers = useMemo(() => servers.filter(s => isUpstreamServer(s, servers)), [servers]);
  const otherServers = useMemo(() => servers.filter(s => !isGatewayServer(s) && !isUpstreamServer(s, servers)), [servers]);
  const hasUpstream = upstreamServers.length > 0;

  const gatewayBaseUrl = useMemo(() => {
    const gw = gatewayServers[0];
    if (gw?.url) return gw.url.replace(/\/+$/, '');
    if (effectiveApiId) return `${defaultOrigin}/api/gateway/${effectiveApiId}`;
    if (baseUrl) return baseUrl.replace(/\/+$/, '');
    if (servers[0]?.url) return servers[0].url.replace(/\/+$/, '');
    return '';
  }, [gatewayServers, effectiveApiId, defaultOrigin, baseUrl, servers]);

  const upstreamBaseUrl = useMemo(() => {
    const up = upstreamServers[0];
    if (up?.url) return up.url.replace(/\/+$/, '');
    if (baseUrl && !baseUrl.includes('/api/gateway')) return baseUrl.replace(/\/+$/, '');
    return '';
  }, [upstreamServers, baseUrl]);

  const buildEndpointUrl = (path: string): string => {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    if (!gatewayBaseUrl) return cleanPath;
    return `${gatewayBaseUrl}${cleanPath}`;
  };

  const buildUpstreamUrl = (path: string): string => {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    if (!upstreamBaseUrl) return cleanPath;
    return `${upstreamBaseUrl}${cleanPath}`;
  };

  const paths = content.paths || {};
  const components = content.components || {};
  const securitySchemes = components.securitySchemes || content.securityDefinitions || {};

  // Extract endpoints list from paths
  const extractedEndpoints: Array<{
    path: string;
    method: HttpMethod;
    summary?: string;
    description?: string;
    operationId?: string;
    parameters?: any[];
    requestBody?: any;
    responses?: Record<string, any>;
    tags?: string[];
  }> = [];

  for (const [routePath, routeMethods] of Object.entries(paths as Record<string, any>)) {
    if (typeof routeMethods !== 'object' || routeMethods === null) continue;
    for (const [methodKey, methodObj] of Object.entries(routeMethods as Record<string, any>)) {
      const upperMethod = methodKey.toUpperCase();
      if (['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD'].includes(upperMethod)) {
        extractedEndpoints.push({
          path: routePath,
          method: upperMethod as HttpMethod,
          summary: methodObj?.summary,
          description: methodObj?.description,
          operationId: methodObj?.operationId,
          parameters: methodObj?.parameters || [],
          requestBody: methodObj?.requestBody,
          responses: methodObj?.responses || {},
          tags: methodObj?.tags || [],
        });
      }
    }
  }

  const sections: { key: SectionKey; label: string; icon: string; count?: number }[] = [
    { key: 'overview', label: '1. Tổng quan (Overview)', icon: 'info' },
    { key: 'auth', label: '2. Xác thực (Authentication)', icon: 'lock', count: Object.keys(securitySchemes).length },
    { key: 'endpoints', label: '3. Tuyến đường (Endpoints)', icon: 'alt_route', count: extractedEndpoints.length },
    { key: 'parameters', label: '4. Tham số (Parameters)', icon: 'tune' },
    { key: 'request', label: '5. Yêu cầu (Request Body)', icon: 'input' },
    { key: 'response', label: '6. Phản hồi (Responses)', icon: 'output' },
    { key: 'errors', label: '7. Mã lỗi (Error Codes)', icon: 'warning' },
  ];

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* Sidebar Navigation */}
      <nav aria-label="Documentation sections" className="w-full lg:w-64 bg-surface-container-low border border-outline-variant/30 rounded-2xl p-3 shrink-0 lg:sticky lg:top-6">
        <div className="text-body-xs font-bold text-on-surface-variant uppercase px-3 py-2">
          7 Mục Chuẩn OpenAPI
        </div>
        <div className="space-y-1">
          {sections.map(s => (
            <button
              key={s.key}
              type="button"
              onClick={() => setActiveSection(s.key)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-body-sm font-medium transition-colors text-left ${
                activeSection === s.key
                  ? 'bg-primary text-on-primary shadow-sm font-semibold'
                  : 'text-on-surface hover:bg-surface-container'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                <span className="material-symbols-outlined text-[18px]">{s.icon}</span>
                <span className="truncate">{s.label}</span>
              </div>
              {typeof s.count === 'number' && s.count > 0 && (
                <span
                  className={`text-[11px] px-1.5 py-0.2 rounded-md ${
                    activeSection === s.key
                      ? 'bg-on-primary/20 text-on-primary'
                      : 'bg-surface-container-high text-on-surface-variant'
                  }`}
                >
                  {s.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>

      {/* Main Content Area */}
      <div className="flex-1 w-full bg-surface-container-low border border-outline-variant/30 rounded-2xl p-6 lg:p-8 space-y-6">
        {/* ======================================================== */}
        {/* SECTION 1: OVERVIEW                                      */}
        {/* ======================================================== */}
        {activeSection === 'overview' && (
          <div className="space-y-6">
            <div className="border-b border-outline-variant/30 pb-4">
              <div className="flex items-center gap-2 text-primary font-mono text-body-sm mb-1">
                <span>OpenAPI Version: {content.openapi || content.swagger || '3.0.0'}</span>
                <span>•</span>
                <span>API Version: {info.version || '1.0.0'}</span>
              </div>
              <h2 className="text-headline-md font-bold text-on-surface">
                {info.title || apiName || 'API Service'}
              </h2>
              <p className="text-body-md text-on-surface-variant mt-2 whitespace-pre-line">
                {info.description || 'Chưa có mô tả tóm tắt cho tài liệu API này.'}
              </p>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <h3 className="text-title-md font-bold text-on-surface flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-[20px]">dns</span>
                  Máy chủ Base Servers
                </h3>
                {hasUpstream && (
                  <button
                    type="button"
                    onClick={() => setShowUpstream(prev => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-body-xs font-semibold border transition-all cursor-pointer ${
                      showUpstream
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                        : 'bg-surface-container-high border-outline-variant/30 text-on-surface hover:bg-surface-container-highest'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      {showUpstream ? 'visibility_off' : 'visibility'}
                    </span>
                    <span>{showUpstream ? 'Ẩn máy chủ gốc (Upstream Origin)' : 'Hiện máy chủ gốc (Upstream Origin)'}</span>
                  </button>
                )}
              </div>

              {servers.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant">Không có máy chủ nào được khai báo.</p>
              ) : (
                <div className="space-y-2">
                  {/* Gateway Servers & Regular Servers */}
                  {[...gatewayServers, ...otherServers].map((srv: any, idx: number) => (
                    <div
                      key={`gw-${idx}`}
                      className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/30 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className="font-mono text-primary font-bold text-body-sm truncate select-all">
                          {srv.url}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(srv.url)}
                          title={copiedText === srv.url ? 'Đã sao chép' : 'Sao chép URL Gateway'}
                          className="p-1 rounded text-on-surface-variant hover:text-primary hover:bg-surface-container-high transition-colors shrink-0 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            {copiedText === srv.url ? 'check' : 'content_copy'}
                          </span>
                        </button>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {srv.description && (
                          <span className="text-body-xs font-medium px-2.5 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20">
                            {srv.description}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => copyToClipboard(srv.url)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[12px] font-semibold bg-surface-container-high hover:bg-primary hover:text-on-primary text-on-surface transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            {copiedText === srv.url ? 'check' : 'content_copy'}
                          </span>
                          <span>{copiedText === srv.url ? 'Đã chép' : 'Sao chép'}</span>
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* Upstream Origin Servers */}
                  {hasUpstream && (
                    showUpstream ? (
                      upstreamServers.map((srv: any, idx: number) => (
                        <div
                          key={`up-${idx}`}
                          className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <span className="font-mono text-amber-800 dark:text-amber-300 font-semibold text-body-sm truncate select-all">
                              {srv.url}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(srv.url)}
                              title={copiedText === srv.url ? 'Đã sao chép' : 'Sao chép URL máy chủ gốc'}
                              className="p-1 rounded text-amber-700 dark:text-amber-400 hover:bg-amber-500/15 transition-colors shrink-0 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                {copiedText === srv.url ? 'check' : 'content_copy'}
                              </span>
                            </button>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                              {srv.description || 'Máy chủ gốc (Upstream Origin)'}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(srv.url)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[12px] font-semibold bg-amber-500/15 hover:bg-amber-500 hover:text-white text-amber-800 dark:text-amber-200 transition-colors cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[14px]">
                                {copiedText === srv.url ? 'check' : 'content_copy'}
                              </span>
                              <span>{copiedText === srv.url ? 'Đã chép' : 'Sao chép'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowUpstream(false)}
                              title="Ẩn máy chủ gốc"
                              className="p-1 rounded text-on-surface-variant hover:text-on-surface cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[16px]">visibility_off</span>
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-3 rounded-xl bg-surface-container/60 border border-dashed border-outline-variant/40 flex flex-wrap items-center justify-between gap-2 text-body-xs text-on-surface-variant">
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-outline text-[18px]">shield</span>
                          <span>Máy chủ gốc (Upstream Origin) đang được ẩn. Sử dụng cổng Gateway để gọi API.</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowUpstream(true)}
                          className="text-primary hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]">visibility</span>
                          Hiện máy chủ gốc
                        </button>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            {/* URL gọi chuẩn cho từng API ngay tại Tổng quan */}
            {extractedEndpoints.length > 0 && (
              <div className="pt-2 border-t border-outline-variant/20">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-title-md font-bold text-on-surface flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-[20px]">link</span>
                    URL Chuẩn Từng Loại API Để Copy Luôn ({extractedEndpoints.length})
                  </h3>
                  <span className="text-body-xs text-on-surface-variant">
                    Cổng Gateway chính thức
                  </span>
                </div>
                <div className="space-y-2">
                  {extractedEndpoints.map((ep, idx) => {
                    const canonicalUrl = buildEndpointUrl(ep.path);
                    return (
                      <div
                        key={`overview-ep-${idx}`}
                        className="p-3 rounded-xl bg-surface-container border border-outline-variant/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-primary/40 transition-colors"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <MethodBadge method={ep.method} />
                          <div className="flex-1 min-w-0">
                            <span className="font-mono text-primary font-bold text-body-sm block truncate select-all" title={canonicalUrl}>
                              {canonicalUrl}
                            </span>
                            {ep.summary && (
                              <span className="text-body-xs text-on-surface-variant truncate block">
                                {ep.summary}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <code className="text-[11px] font-mono text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded">
                            {ep.path}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(canonicalUrl)}
                            title="Sao chép URL chuẩn để gọi API"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary hover:text-on-primary text-primary text-body-xs font-semibold transition-colors cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">
                              {copiedText === canonicalUrl ? 'check' : 'content_copy'}
                            </span>
                            <span>{copiedText === canonicalUrl ? 'Đã sao chép' : 'Sao chép URL'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {info.contact && (
              <div className="pt-4 border-t border-outline-variant/20 text-body-xs text-on-surface-variant space-y-1">
                <div className="font-semibold text-on-surface">Thông tin liên hệ kỹ thuật:</div>
                {info.contact.name && <div>Người đại diện: {info.contact.name}</div>}
                {info.contact.email && <div>Email: {info.contact.email}</div>}
                {info.contact.url && <div>URL: {info.contact.url}</div>}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 2: AUTHENTICATION                                */}
        {/* ======================================================== */}
        {activeSection === 'auth' && (
          <div className="space-y-6">
            <div className="border-b border-outline-variant/30 pb-4">
              <h2 className="text-headline-md font-bold text-on-surface">Cơ chế Xác thực (Authentication)</h2>
              <p className="text-body-sm text-on-surface-variant mt-1">
                Các phương thức bảo mật bắt buộc khi gọi API thông qua API Gateway.
              </p>
            </div>

            {Object.keys(securitySchemes).length === 0 ? (
              <div className="p-6 text-center border border-dashed border-outline-variant/40 rounded-xl bg-surface-container">
                <p className="text-body-sm text-on-surface-variant">
                  Tài liệu không chỉ định Security Schemes riêng. Mặc định API Gateway sử dụng API Key trong header <code>X-API-Key</code> hoặc Bearer JWT Token.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {Object.entries(securitySchemes).map(([schemeName, scheme]: [string, any]) => (
                  <div key={schemeName} className="p-5 rounded-xl border border-outline-variant/30 bg-surface-container space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-primary text-body-md">{schemeName}</span>
                      <Badge variant="neutral">{scheme.type || 'apiKey'}</Badge>
                    </div>
                    {scheme.description && (
                      <p className="text-body-sm text-on-surface-variant">{scheme.description}</p>
                    )}
                    <div className="text-body-xs font-mono bg-surface-container-high p-3 rounded-lg text-on-surface space-y-1">
                      {scheme.in && <div>Vị trí truyền: <strong>{scheme.in}</strong></div>}
                      {scheme.name && <div>Tên Header/Tham số: <strong>{scheme.name}</strong></div>}
                      {scheme.scheme && <div>Định dạng scheme: <strong>{scheme.scheme}</strong></div>}
                      {scheme.bearerFormat && <div>Bearer format: <strong>{scheme.bearerFormat}</strong></div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 3: ENDPOINTS                                     */}
        {/* ======================================================== */}
        {activeSection === 'endpoints' && (
          <div className="space-y-6">
            <div className="border-b border-outline-variant/30 pb-4">
              <h2 className="text-headline-md font-bold text-on-surface">Danh sách Tuyến đường (Endpoints)</h2>
              <p className="text-body-sm text-on-surface-variant mt-1">
                Toàn bộ {extractedEndpoints.length} thao tác HTTP được khai báo trong OpenAPI specification kèm URL gọi chuẩn.
              </p>
            </div>

            {extractedEndpoints.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-outline-variant/40 rounded-xl bg-surface-container">
                <p className="text-body-sm text-on-surface-variant">Không tìm thấy Endpoint nào trong đặc tả này.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {extractedEndpoints.map((ep, idx) => {
                  const canonicalUrl = buildEndpointUrl(ep.path);
                  return (
                    <div
                      key={idx}
                      className="p-5 rounded-xl border border-outline-variant/30 bg-surface-container hover:border-primary/40 transition-colors space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 flex-1 min-w-0">
                          <MethodBadge method={ep.method} />
                          <div className="flex items-center gap-2 flex-1 min-w-0 bg-surface-container-high px-3 py-1.5 rounded-xl border border-outline-variant/30">
                            <span className="font-mono font-bold text-primary text-body-sm truncate select-all" title={canonicalUrl}>
                              {canonicalUrl}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(canonicalUrl)}
                              title={copiedText === canonicalUrl ? 'Đã sao chép URL' : 'Sao chép URL chuẩn để gọi API'}
                              className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-container-highest hover:bg-primary hover:text-on-primary text-on-surface-variant text-[12px] font-sans font-semibold transition-colors shrink-0 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[15px]">
                                {copiedText === canonicalUrl ? 'check' : 'content_copy'}
                              </span>
                              <span>{copiedText === canonicalUrl ? 'Đã sao chép' : 'Sao chép URL'}</span>
                            </button>
                          </div>
                        </div>
                        {ep.tags && ep.tags.length > 0 && (
                          <div className="flex items-center gap-1 shrink-0">
                            {ep.tags.map(t => (
                              <span key={t} className="text-[11px] px-2 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant">
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-body-xs text-on-surface-variant">
                        <span className="text-outline">Tuyến đường:</span>
                        <code className="font-mono font-bold text-on-surface bg-surface-container-high px-2 py-0.5 rounded">{ep.path}</code>
                        {showUpstream && upstreamBaseUrl && (
                          <span className="text-amber-700 dark:text-amber-400 font-mono text-[11px] ml-2">
                            (Máy chủ gốc: {buildUpstreamUrl(ep.path)})
                          </span>
                        )}
                      </div>

                      {ep.summary && (
                        <p className="text-body-sm text-on-surface font-medium">{ep.summary}</p>
                      )}
                      {ep.description && ep.description !== ep.summary && (
                        <p className="text-body-xs text-on-surface-variant">{ep.description}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 4: PARAMETERS                                    */}
        {/* ======================================================== */}
        {activeSection === 'parameters' && (
          <div className="space-y-6">
            <div className="border-b border-outline-variant/30 pb-4">
              <h2 className="text-headline-md font-bold text-on-surface">Cấu trúc Tham số (Parameters)</h2>
              <p className="text-body-sm text-on-surface-variant mt-1">
                Chi tiết các tham số Query, Path và Header trên từng tuyến đường.
              </p>
            </div>

            {extractedEndpoints.filter(e => e.parameters && e.parameters.length > 0).length === 0 ? (
              <div className="p-8 text-center border border-dashed border-outline-variant/40 rounded-xl bg-surface-container">
                <p className="text-body-sm text-on-surface-variant">Không có tham số nào được định nghĩa.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {extractedEndpoints
                  .filter(e => e.parameters && e.parameters.length > 0)
                  .map((ep, idx) => {
                    const canonicalUrl = buildEndpointUrl(ep.path);
                    return (
                      <div key={idx} className="border border-outline-variant/30 rounded-xl overflow-hidden bg-surface-container">
                        <div className="p-3 bg-surface-container-high flex flex-wrap items-center justify-between gap-2 font-mono text-body-xs border-b border-outline-variant/20">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <MethodBadge method={ep.method} />
                            <span className="font-bold text-primary truncate select-all">{canonicalUrl}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-on-surface-variant text-[11px]">{ep.path}</span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(canonicalUrl)}
                              className="p-1 rounded hover:bg-surface-container text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
                              title="Sao chép URL chuẩn"
                            >
                              <span className="material-symbols-outlined text-[15px]">
                                {copiedText === canonicalUrl ? 'check' : 'content_copy'}
                              </span>
                            </button>
                          </div>
                        </div>
                        <table className="w-full text-left text-body-xs">
                          <thead className="bg-surface-container text-on-surface-variant uppercase text-[10px] border-b border-outline-variant/10">
                            <tr>
                              <th className="px-4 py-2">Tên</th>
                              <th className="px-4 py-2">Vị trí</th>
                              <th className="px-4 py-2">Kiểu</th>
                              <th className="px-4 py-2">Bắt buộc</th>
                              <th className="px-4 py-2">Mô tả</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-outline-variant/10 font-mono">
                            {ep.parameters!.map((param: any, pIdx: number) => (
                              <tr key={pIdx}>
                                <td className="px-4 py-2 font-bold text-primary">{param.name}</td>
                                <td className="px-4 py-2 text-on-surface-variant">{param.in}</td>
                                <td className="px-4 py-2 text-on-surface-variant">{param.schema?.type || param.type || 'string'}</td>
                                <td className="px-4 py-2">
                                  {param.required ? (
                                    <span className="text-error font-semibold font-sans">Bắt buộc</span>
                                  ) : (
                                    <span className="text-outline font-sans">Tùy chọn</span>
                                  )}
                                </td>
                                <td className="px-4 py-2 text-on-surface font-sans">{param.description || '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 5: REQUEST BODY                                  */}
        {/* ======================================================== */}
        {activeSection === 'request' && (
          <div className="space-y-6">
            <div className="border-b border-outline-variant/30 pb-4">
              <h2 className="text-headline-md font-bold text-on-surface">Cấu trúc Yêu cầu (Request Body)</h2>
              <p className="text-body-sm text-on-surface-variant mt-1">
                Định dạng payload gửi lên trong các phương thức POST, PUT, PATCH.
              </p>
            </div>

            {extractedEndpoints.filter(e => e.requestBody).length === 0 ? (
              <div className="p-8 text-center border border-dashed border-outline-variant/40 rounded-xl bg-surface-container">
                <p className="text-body-sm text-on-surface-variant">Không có thao tác nào yêu cầu Request Body.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {extractedEndpoints
                  .filter(e => e.requestBody)
                  .map((ep, idx) => {
                    const canonicalUrl = buildEndpointUrl(ep.path);
                    return (
                      <div key={idx} className="border border-outline-variant/30 rounded-xl p-4 bg-surface-container space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-body-xs">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <MethodBadge method={ep.method} />
                            <span className="font-bold text-primary truncate select-all">{canonicalUrl}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-on-surface-variant text-[11px]">{ep.path}</span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(canonicalUrl)}
                              className="p-1 rounded hover:bg-surface-container text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
                              title="Sao chép URL chuẩn"
                            >
                              <span className="material-symbols-outlined text-[15px]">
                                {copiedText === canonicalUrl ? 'check' : 'content_copy'}
                              </span>
                            </button>
                          </div>
                        </div>
                        <pre className="p-3 rounded-lg bg-surface-container-high text-on-surface font-mono text-body-xs overflow-x-auto max-h-60">
                          {JSON.stringify(ep.requestBody, null, 2)}
                        </pre>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 6: RESPONSES                                     */}
        {/* ======================================================== */}
        {activeSection === 'response' && (
          <div className="space-y-6">
            <div className="border-b border-outline-variant/30 pb-4">
              <h2 className="text-headline-md font-bold text-on-surface">Cấu trúc Phản hồi (Responses)</h2>
              <p className="text-body-sm text-on-surface-variant mt-1">
                Các mã trạng thái HTTP (200, 201, 204...) và schema dữ liệu trả về tương ứng.
              </p>
            </div>

            {extractedEndpoints.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-outline-variant/40 rounded-xl bg-surface-container">
                <p className="text-body-sm text-on-surface-variant">Không có phản hồi nào được định nghĩa.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {extractedEndpoints.map((ep, idx) => {
                  const canonicalUrl = buildEndpointUrl(ep.path);
                  return (
                    <div key={idx} className="border border-outline-variant/30 rounded-xl p-4 bg-surface-container space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-body-xs">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <MethodBadge method={ep.method} />
                          <span className="font-bold text-primary truncate select-all">{canonicalUrl}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-on-surface-variant text-[11px]">{ep.path}</span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(canonicalUrl)}
                            className="p-1 rounded hover:bg-surface-container text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
                            title="Sao chép URL chuẩn"
                          >
                            <span className="material-symbols-outlined text-[15px]">
                              {copiedText === canonicalUrl ? 'check' : 'content_copy'}
                            </span>
                          </button>
                        </div>
                      </div>
                      <div className="space-y-2">
                        {Object.entries(ep.responses || {}).map(([statusCode, resObj]: [string, any]) => (
                          <div key={statusCode} className="p-3 rounded-lg bg-surface-container-high border border-outline-variant/20 space-y-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-mono font-bold text-body-xs px-2 py-0.5 rounded ${
                                  statusCode.startsWith('2')
                                    ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                                    : statusCode.startsWith('4')
                                    ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                                    : 'bg-error-container/40 text-error'
                                }`}
                              >
                                HTTP {statusCode}
                              </span>
                              <span className="text-body-xs text-on-surface font-medium">{resObj?.description || 'Response'}</span>
                            </div>
                            {resObj?.content && (
                              <pre className="mt-2 text-[11px] font-mono p-2 rounded bg-surface text-on-surface overflow-x-auto max-h-40">
                                {JSON.stringify(resObj.content, null, 2)}
                              </pre>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* SECTION 7: ERRORS                                        */}
        {/* ======================================================== */}
        {activeSection === 'errors' && (
          <div className="space-y-6">
            <div className="border-b border-outline-variant/30 pb-4">
              <h2 className="text-headline-md font-bold text-on-surface">Mã Lỗi Tiêu chuẩn (Error Codes)</h2>
              <p className="text-body-sm text-on-surface-variant mt-1">
                Các mã lỗi trả về khi yêu cầu vi phạm chính sách xác thực, vượt giới hạn tần suất hoặc cấu trúc dữ liệu không hợp lệ.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-error/30 bg-error-container/10 space-y-2">
                <span className="font-mono font-bold text-error text-body-sm">400 Bad Request</span>
                <p className="text-body-xs text-on-surface">Tham số hoặc cấu trúc JSON trong Request Body không đúng định dạng Schema quy định.</p>
              </div>

              <div className="p-4 rounded-xl border border-error/30 bg-error-container/10 space-y-2">
                <span className="font-mono font-bold text-error text-body-sm">401 Unauthorized</span>
                <p className="text-body-xs text-on-surface">Thiếu hoặc API Key / JWT Token không hợp lệ. Hãy kiểm tra header xác thực.</p>
              </div>

              <div className="p-4 rounded-xl border border-error/30 bg-error-container/10 space-y-2">
                <span className="font-mono font-bold text-error text-body-sm">403 Forbidden</span>
                <p className="text-body-xs text-on-surface">Gói đăng ký của người dùng chưa kích hoạt hoặc không đủ quyền hạn truy cập tuyến đường này.</p>
              </div>

              <div className="p-4 rounded-xl border border-error/30 bg-error-container/10 space-y-2">
                <span className="font-mono font-bold text-error text-body-sm">429 Too Many Requests</span>
                <p className="text-body-xs text-on-surface">Vượt quá giới hạn Rate Limit (RPM) hoặc Quota hàng tháng của gói định giá.</p>
              </div>

              <div className="p-4 rounded-xl border border-error/30 bg-error-container/10 space-y-2">
                <span className="font-mono font-bold text-error text-body-sm">502 / 504 Bad Gateway / Gateway Timeout</span>
                <p className="text-body-xs text-on-surface">Máy chủ Upstream của nhà cung cấp không phản hồi kịp thời qua Gateway.</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
