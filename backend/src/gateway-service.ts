import type { Pool } from 'pg';
import { ApiError } from './auth.js';
import { RoutingRegistry } from './routing-registry.js';
import { ApiKeyService } from './consumer-service.js';
import { SafeProxy, type ProxyInput } from './safe-proxy.js';
import type { GatewayAdmission } from './gateway-entitlement.js';

export interface GatewayRequest {
  method: string;
  /** Path below the API id, e.g. `/weather/Hanoi`. */
  path: string;
  query: Record<string, string>;
  headers: Record<string, string | string[] | undefined>;
  body?: Buffer;
}

export interface GatewayResponse {
  status: number;
  headers: Record<string, string>;
  body: Buffer;
}

/** Structural contract so tests can substitute a transport stub for SafeProxy. */
export interface UpstreamProxy {
  prepare(baseUrl: string, registeredPath: string, input: ProxyInput, timeoutMs: number): Promise<unknown>;
  execute(target: unknown): Promise<{ status: number; headers: Record<string, string>; body: string; bodyEncoding: 'utf8' | 'base64' }>;
}

// Callers may only supply presentation headers. Everything else is either set by the Gateway
// or dropped, so a caller can never impersonate internal context (X-Internal-Actor) or leak
// their own session (authorization, cookie) to a third-party provider.
const ALLOWED_REQUEST_HEADERS = ['accept', 'accept-language', 'content-type'];
const METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);

/** Matches a registered template such as `/weather/{city}` against a concrete path. */
export function matchTemplate(template: string, actual: string): Record<string, string> | null {
  const templateParts = template.split('/').filter(Boolean);
  const actualParts = actual.split('/').filter(Boolean);
  if (templateParts.length !== actualParts.length) return null;
  const params: Record<string, string> = {};
  for (let index = 0; index < templateParts.length; index += 1) {
    const expected = templateParts[index]!;
    const received = actualParts[index]!;
    // OpenAPI template names may contain '-' and '.', matching what Playground accepts.
    const placeholder = /^\{([A-Za-z_][A-Za-z0-9_.-]*)\}$/.exec(expected);
    if (placeholder) {
      if (!received || received.length > 200 || /[/\\\x00-\x1f]/.test(received)) return null;
      // Express already decoded the segment; decoding again turns '100%25' into a URIError.
      params[placeholder[1]!] = received;
      continue;
    }
    if (expected !== received) return null;
  }
  return params;
}

/**
 * Gateway forwards a Consumer call to a Published API after checking the API key and route.
 * Upstream transport is delegated to SafeProxy so the Gateway inherits the same SSRF policy
 * as the Playground (public-address validation, DNS pinning, redirect refusal, streamed size
 * limit). A Gateway that skipped those checks would reopen the hole they close.
 */
export class GatewayService {
  private readonly registry: RoutingRegistry;
  private readonly keys: ApiKeyService;
  private readonly proxy: UpstreamProxy;

  constructor(readonly pool: Pool, keys = new ApiKeyService(pool), proxy: UpstreamProxy = new SafeProxy(), private readonly admission?: GatewayAdmission) {
    this.registry = new RoutingRegistry(pool);
    this.keys = keys;
    this.proxy = proxy;
  }

  /**
   * Finds the registered endpoint matching this method and concrete path. Without this a key
   * issued for one API could reach arbitrary paths on the provider host.
   */
  private async registeredEndpoint(apiId: string, method: string, path: string) {
    const result = await this.pool.query(
      `SELECT e.id::text,e.path FROM api_endpoints e JOIN api_versions v ON v.id=e.version_id
       WHERE e.api_id=$1 AND e.method=$2 AND v.api_id=$1`,
      [apiId, method]
    );
    for (const row of result.rows as { id:string; path: string }[]) {
      let params = matchTemplate(row.path, path);
      if (params) return { id: row.id, registeredPath: row.path, pathParams: params };
      if (path.startsWith('/v1/') && !row.path.startsWith('/v1/')) {
        params = matchTemplate(row.path, path.slice(3));
        if (params) return { id: row.id, registeredPath: row.path, pathParams: params };
      }
    }
    throw new ApiError(404, 'ENDPOINT_NOT_FOUND', 'Endpoint is not registered for this API');
  }

  async forward(apiKey: string, apiId: string, request: GatewayRequest): Promise<GatewayResponse> {
    const started=performance.now();
    const method = request.method.toUpperCase();
    if (!METHODS.has(method)) throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'Unsupported method');

    const path = request.path.startsWith('/') ? request.path : `/${request.path}`;
    if (path.includes('..') || path.includes('//') || /[\\\x00-\x1f]/.test(path)) {
      throw new ApiError(400, 'INVALID_PATH', 'Path contains an unsafe segment');
    }

    // Authenticate before resolving the route so an unauthenticated caller cannot probe which
    // APIs exist.
    const identity=await this.keys.authenticate(apiKey, apiId);
    const matched = await this.registeredEndpoint(apiId, method, path);
    const route = await this.registry.resolve(apiId);

    const headers: Record<string, string> = {};
    for (const name of ALLOWED_REQUEST_HEADERS) {
      const raw = request.headers[name];
      const value = Array.isArray(raw) ? raw[0] : raw;
      if (typeof value === 'string' && value.length <= 1000) headers[name] = value;
    }

    const upstreamHeaders: Record<string, string> = {};
    if (route.upstreamAuthValue && route.upstreamAuthType && route.upstreamAuthType !== 'none') {
      const headerName = (route.upstreamAuthHeader || 'Authorization').toLowerCase();
      let headerValue = route.upstreamAuthValue.trim();
      if (route.upstreamAuthType === 'bearer' && !headerValue.toLowerCase().startsWith('bearer ')) {
        headerValue = `Bearer ${headerValue}`;
      }
      upstreamHeaders[headerName] = headerValue;
    }

    const body = method === 'GET' || method === 'HEAD' ? undefined : request.body;

    const target = await this.proxy.prepare(route.upstreamBaseUrl, matched.registeredPath, {
      method,
      pathParams: matched.pathParams,
      query: request.query,
      headers,
      upstreamHeaders,
      body: body ? sanitizePayload(asJson(body)) : undefined,
    }, route.timeoutMs);

    if(!this.admission)throw new ApiError(503,'QUOTA_UNAVAILABLE','Subscription metering is unavailable');
    const reservation=await this.admission.reserve(identity,matched.id);
    const upstreamStarted=performance.now();let statusCode=502,errorCode:string|undefined,responseBytes=0;
    try {
      const result = await this.proxy.execute(target);statusCode=result.status;
      const body=Buffer.from(result.body,result.bodyEncoding);responseBytes=body.length;
      return { status:result.status,headers:result.headers,body };
    }catch(error){if(error instanceof ApiError){statusCode=error.status;errorCode=error.code;}throw error;}
    finally {
      const end=performance.now(),latencyMs=Math.ceil(end-started),upstreamLatencyMs=Math.floor(end-upstreamStarted);
      try{await reservation.complete({statusCode,errorCode,responseBytes,latencyMs,upstreamLatencyMs,gatewayOverheadMs:Math.max(0,latencyMs-upstreamLatencyMs)});}
      catch{console.error('Usage completion pending recovery');}
    }
  }
}

/** SafeProxy accepts JSON bodies; a non-JSON caller body is rejected rather than silently dropped. */
function asJson(body: Buffer): unknown {
  try { return JSON.parse(body.toString('utf8')); }
  catch { throw new ApiError(400, 'VALIDATION_ERROR', 'Request body must be JSON'); }
}

function sanitizeSchemaNode(node: any): any {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map(sanitizeSchemaNode);

  const clean: Record<string, any> = {};
  for (const [k, v] of Object.entries(node)) {
    if (k === '$schema') continue;
    if (k === 'type' && Array.isArray(v)) {
      clean.type = v.find((t: string) => t !== 'null') || v[0] || 'string';
      if (v.includes('null')) clean.nullable = true;
      continue;
    }
    if (k === 'items') {
      if (node.type === 'array') {
        if (Array.isArray(v)) {
          clean.items = v[0] ? sanitizeSchemaNode(v[0]) : { type: 'string' };
        } else if (v && typeof v === 'object') {
          clean.items = sanitizeSchemaNode(v);
        } else {
          clean.items = { type: 'string' };
        }
      }
      continue;
    }
    if (v && typeof v === 'object') {
      clean[k] = sanitizeSchemaNode(v);
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

function sanitizePayload(data: unknown): unknown {
  if (!data || typeof data !== 'object') return data;
  const obj = data as Record<string, any>;
  if (Array.isArray(obj.tools)) {
    obj.tools = obj.tools.map((tool: any) => {
      if (tool && tool.type === 'function' && tool.function?.parameters) {
        return {
          ...tool,
          function: {
            ...tool.function,
            parameters: sanitizeSchemaNode(tool.function.parameters)
          }
        };
      }
      return tool;
    });
  }
  return obj;
}
