import fs from 'fs/promises';
import http from 'http';
import https from 'https';
import net from 'net';
import { SyncHttpError } from '../types/sync.types';
import { assertSafeOutboundUrl } from '../validators/ssrf-guard';

export interface ProbeResponse {
  ok: boolean;
  status: number;
  json: () => Promise<any>;
  text: () => Promise<string>;
}

export interface ConnectionProbeOutcome {
  success: boolean;
  status: 'connected' | 'error' | 'warning';
  message: string;
  licenseExpiresAt?: Date;
  reportedVersion?: string;
  details?: Record<string, unknown>;
}

const MAX_VERSION_LENGTH = 64;

export function escapeXml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildTestUrl(baseEndpoint: string, verificationEndpoint?: string): string {
  if (!verificationEndpoint) return baseEndpoint;
  if (/^https?:\/\//i.test(verificationEndpoint)) {
    return verificationEndpoint;
  }
  const base = baseEndpoint.replace(/\/$/, '');
  const pathPart = verificationEndpoint.startsWith('/') ? verificationEndpoint : `/${verificationEndpoint}`;
  return `${base}${pathPart}`;
}

export function detectLegacyAuthType(credentials: any): string | null {
  if (!credentials) return null;
  if (credentials.token) return 'bearer';
  if (credentials.key && credentials.body_field_name) return 'api_key_body';
  if (credentials.key && credentials.header_name) return 'api_key';
  if (credentials.username && credentials.password && credentials.token_url && !credentials.auth_url) {
    return 'oauth_password';
  }
  if (credentials.username && credentials.password && !credentials.token_url && !credentials.host) {
    return 'basic_auth';
  }
  if (credentials.client_id && credentials.client_secret && credentials.token_url) {
    if (credentials.auth_url) return 'oauth_authorization_code';
    return 'oauth_client_credentials';
  }
  if (credentials.headers && typeof credentials.headers === 'object' && Object.keys(credentials.headers).length > 0) {
    return 'custom';
  }
  if (credentials.api_key) return 'bearer';
  return null;
}

export function applyAuthQueryParams(
  url: string,
  credentials: any,
  config?: Record<string, any>
): string {
  if (config?.auth_in_query !== true) return url;
  const authType = credentials?.auth_type || detectLegacyAuthType(credentials);
  if (authType === 'api_key_body' && credentials?.key) {
    const u = new URL(url);
    u.searchParams.set(credentials.body_field_name || 'API_KEY', String(credentials.key));
    return u.toString();
  }
  if (authType !== 'basic_auth' || !credentials?.username || !credentials?.password) {
    return url;
  }
  const usernameParam = String(config?.auth_query_username_param || 'consumer_key');
  const passwordParam = String(config?.auth_query_password_param || 'consumer_secret');
  const u = new URL(url);
  u.searchParams.set(usernameParam, String(credentials.username));
  u.searchParams.set(passwordParam, String(credentials.password));
  return u.toString();
}

export function buildAuthBody(authType: string | null, credentials: any): string | null {
  if (authType !== 'api_key_body' || !credentials?.key) return null;
  const fieldName = credentials.body_field_name || 'API_KEY';
  return JSON.stringify({ [fieldName]: credentials.key });
}

/**
 * Single outbound HTTP egress entry point enforcing SSRF guard, mandatory User-Agent,
 * configurable timeout, and optional skipSslVerify for internal self-signed ERP certs.
 */
export async function fetchWithSslOption(
  url: string,
  options: {
    method: string;
    headers?: Record<string, string>;
    body?: string;
    timeout?: number;
    useNativeHttp?: boolean;
  },
  skipSslVerify?: boolean
): Promise<ProbeResponse> {
  assertSafeOutboundUrl(url);

  const headers: Record<string, string> = { ...(options.headers || {}) };
  if (!Object.keys(headers).some((h) => h.toLowerCase() === 'user-agent')) {
    headers['User-Agent'] = 'DAMA-Connect/2.0';
  }

  if (!skipSslVerify && !options.useNativeHttp) {
    const response = await fetch(url, {
      method: options.method,
      headers,
      body: options.body,
      signal: AbortSignal.timeout(options.timeout ?? 10000),
    });
    return {
      ok: response.ok,
      status: response.status,
      json: () => response.json(),
      text: () => response.text(),
    };
  }

  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const isHttps = urlObj.protocol === 'https:';
    const finalHeaders = { ...headers };
    if (options.body && !finalHeaders['Content-Length']) {
      finalHeaders['Content-Length'] = Buffer.byteLength(options.body).toString();
    }

    const requestOptions: https.RequestOptions = {
      hostname: urlObj.hostname,
      port: urlObj.port || (isHttps ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: options.method,
      headers: finalHeaders,
      timeout: options.timeout || 10000,
      ...(isHttps ? { rejectUnauthorized: !skipSslVerify } : {}),
    };

    const requestModule = isHttps ? https : http;
    const req = requestModule.request(requestOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        const status = res.statusCode || 0;
        resolve({
          ok: status >= 200 && status < 300,
          status,
          json: async () => JSON.parse(data),
          text: async () => data,
        });
      });
    });

    req.on('error', (error) => reject(error));
    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Timeout after ${options.timeout || 10000}ms calling ${url}`));
    });

    if (options.body) req.write(options.body);
    req.end();
  });
}

async function getOAuth2ClientCredentialsToken(
  credentials: { client_id: string; client_secret: string; token_url: string; scope?: string },
  config?: Record<string, any>
): Promise<string> {
  const skipSslVerify = config?.skip_ssl_verify === true;
  const params = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: credentials.client_id,
    client_secret: credentials.client_secret,
    ...(credentials.scope ? { scope: credentials.scope } : {}),
  });

  const response = await fetchWithSslOption(
    credentials.token_url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: params.toString(),
    },
    skipSslVerify
  );

  if (!response.ok) {
    throw new Error(`OAuth2 Client Credentials rejected (HTTP ${response.status})`);
  }
  const data = await response.json();
  if (!data?.access_token) {
    throw new Error('OAuth2 Client Credentials response did not include access_token');
  }
  return String(data.access_token);
}

async function getOAuth2PasswordToken(
  credentials: {
    username: string;
    password: string;
    client_id?: string;
    client_secret?: string;
    token_url: string;
    scope?: string;
  },
  config?: Record<string, any>
): Promise<string> {
  const skipSslVerify = config?.skip_ssl_verify === true;
  const useJsonBody = config?.use_json_body !== false;
  const skipGrantType = config?.skip_grant_type === true;
  const rawTokenResponse = config?.raw_token_response === true;
  const tokenResponseField = String(config?.token_response_field || 'access_token');
  const extraFields = (config?.token_request_extra_fields as Record<string, unknown>) || {};
  const tokenAuthMethod = String(config?.token_auth_method || 'body');
  const skipBodyCredentials = config?.skip_body_credentials === true;
  const tokenRequestMethod = String(config?.token_request_method || 'POST').toUpperCase();

  const resolveValue = (value: unknown): string =>
    String(value)
      .replace(/\{\{username\}\}/g, () => credentials.username)
      .replace(/\{\{password\}\}/g, () => credentials.password);

  let body: string;
  let contentType: string;

  if (useJsonBody) {
    const jsonBody: Record<string, string> = {};
    if (!skipBodyCredentials) {
      jsonBody.username = credentials.username;
      jsonBody.password = credentials.password;
    }
    if (!skipGrantType) jsonBody.grant_type = 'password';
    if (credentials.client_id) jsonBody.client_id = credentials.client_id;
    if (credentials.client_secret) jsonBody.client_secret = credentials.client_secret;
    if (credentials.scope) jsonBody.scope = credentials.scope;
    for (const [k, v] of Object.entries(extraFields)) jsonBody[k] = resolveValue(v);
    body = JSON.stringify(jsonBody);
    contentType = 'application/json';
  } else {
    const params = new URLSearchParams();
    if (!skipGrantType) params.append('grant_type', 'password');
    if (!skipBodyCredentials) {
      params.append('username', credentials.username);
      params.append('password', credentials.password);
    }
    if (credentials.client_id) params.append('client_id', credentials.client_id);
    if (credentials.client_secret) params.append('client_secret', credentials.client_secret);
    if (credentials.scope) params.append('scope', credentials.scope);
    for (const [k, v] of Object.entries(extraFields)) params.append(k, resolveValue(v));
    body = params.toString();
    contentType = 'application/x-www-form-urlencoded';
  }

  const tokenHeaders: Record<string, string> = {
    'Content-Type': contentType,
    Accept: 'application/json',
  };
  if (tokenAuthMethod === 'basic' && credentials.username && credentials.password) {
    tokenHeaders.Authorization = `Basic ${Buffer.from(`${credentials.username}:${credentials.password}`).toString('base64')}`;
  }

  const useNativeHttp = tokenRequestMethod === 'GET' && !!body;
  const response = await fetchWithSslOption(
    credentials.token_url,
    { method: tokenRequestMethod, headers: tokenHeaders, body, useNativeHttp },
    skipSslVerify
  );

  if (!response.ok) {
    throw new Error(`OAuth2 Password rejected (HTTP ${response.status})`);
  }

  if (rawTokenResponse) {
    let token = (await response.text()).trim();
    if (token.startsWith('"') && token.endsWith('"')) {
      try {
        token = JSON.parse(token);
      } catch {
        // leave unparsed if malformed
      }
    }
    if (!token) throw new Error('Empty plain-text token in login response');
    return token;
  }

  const data = await response.json();
  const token = tokenResponseField.split('.').reduce((obj: any, key: string) => obj?.[key], data);
  if (!token) {
    throw new Error(`Field "${tokenResponseField}" not found in token response`);
  }
  return String(token);
}

async function getOrRefreshOAuth2Token(
  credentials: {
    access_token?: string;
    refresh_token?: string;
    expires_at?: string;
    client_id?: string;
    client_secret?: string;
    token_url?: string;
  },
  config?: Record<string, any>
): Promise<string> {
  if (credentials.access_token) {
    if (!credentials.expires_at) return credentials.access_token;
    const expiresAt = new Date(credentials.expires_at);
    if (expiresAt.getTime() > Date.now() + 60_000) {
      return credentials.access_token;
    }
  }

  if (credentials.refresh_token && credentials.client_id && credentials.client_secret && credentials.token_url) {
    const skipSslVerify = config?.skip_ssl_verify === true;
    const params = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: credentials.refresh_token,
      client_id: credentials.client_id,
      client_secret: credentials.client_secret,
    });
    const res = await fetchWithSslOption(
      credentials.token_url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: params.toString(),
      },
      skipSslVerify
    );
    if (res.ok) {
      const data = await res.json();
      if (data?.access_token) return String(data.access_token);
    }
  }

  throw new Error('OAuth2 Authorization Code is missing a valid token. Authorize the connection first.');
}

async function buildApiAuthHeaders(
  credentials: any,
  config?: Record<string, any>
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (!credentials) return headers;
  const authType = credentials.auth_type || detectLegacyAuthType(credentials);

  switch (authType) {
    case 'bearer': {
      const token = credentials.token || credentials.api_key;
      if (token) headers.Authorization = `Bearer ${String(token)}`;
      break;
    }
    case 'basic_auth':
      if (credentials.username && credentials.password && config?.auth_in_query !== true) {
        headers.Authorization = `Basic ${Buffer.from(`${credentials.username}:${credentials.password}`).toString('base64')}`;
      }
      break;
    case 'api_key':
      if (credentials.key) {
        headers[String(credentials.header_name || 'X-API-Key')] = String(credentials.key);
      }
      break;
    case 'api_key_body':
      break;
    case 'oauth_client_credentials': {
      if (!credentials.client_id || !credentials.client_secret || !credentials.token_url) {
        throw new Error('OAuth2 Client Credentials requiere client_id, client_secret y token_url');
      }
      const token = await getOAuth2ClientCredentialsToken(credentials, config);
      headers.Authorization = `Bearer ${token}`;
      break;
    }
    case 'oauth_authorization_code': {
      const token = await getOrRefreshOAuth2Token(credentials, config);
      const headerName = config?.token_header_name as string | undefined;
      if (headerName) headers[headerName] = token;
      else headers.Authorization = `Bearer ${token}`;
      break;
    }
    case 'oauth_password': {
      if (!credentials.username || !credentials.password || !credentials.token_url) {
        throw new Error('OAuth2 Password requiere username, password y token_url');
      }
      const token = await getOAuth2PasswordToken(credentials, config);
      headers.Authorization = `Bearer ${token}`;
      break;
    }
    case 'custom':
      if (credentials.headers && typeof credentials.headers === 'object') {
        Object.assign(headers, credentials.headers);
      }
      break;
    default:
      if (credentials.api_key) headers.Authorization = `Bearer ${String(credentials.api_key)}`;
  }

  return headers;
}

export async function testSoapSessionLogin(
  endpoint: string,
  credentials: { username?: string; password?: string },
  config?: Record<string, any>
): Promise<ConnectionProbeOutcome> {
  const skipSslVerify = config?.skip_ssl_verify === true;
  const loginBody: string | undefined = config?.soap_login_body;
  if (!loginBody) {
    return {
      success: false,
      status: 'error',
      message: 'Missing XML login template (config.soap_login_body) for SOAP authentication.',
    };
  }

  const username = credentials?.username ?? '';
  const password = credentials?.password ?? '';
  const body = String(loginBody)
    .replace(/\{\{\s*username\s*\}\}/g, () => escapeXml(username))
    .replace(/\{\{\s*password\s*\}\}/g, () => escapeXml(password))
    .replace(/\{\{\s*config\.([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key) =>
      escapeXml(String(config?.[key] ?? ''))
    );

  const soapHeaders =
    config?.soap_headers && typeof config.soap_headers === 'object' ? { ...config.soap_headers } : {};
  const headers: Record<string, string> = {
    'Content-Type': 'text/xml; charset=utf-8',
    'Accept-Encoding': 'identity',
    ...soapHeaders,
  };

  const loginUrl = buildTestUrl(endpoint, config?.soap_login_path);
  const method = String(config?.soap_request_method || 'POST').toUpperCase();

  let response: ProbeResponse;
  try {
    response = await fetchWithSslOption(loginUrl, { method, headers, body, timeout: 10000 }, skipSslVerify);
  } catch (err: any) {
    return {
      success: false,
      status: 'error',
      message: `SOAP connection error against ${loginUrl}: ${err.message}`,
    };
  }

  const text = await response.text().catch(() => '');
  const compilePattern = (pattern?: string): RegExp | null => {
    if (!pattern) return null;
    try {
      return new RegExp(pattern);
    } catch {
      return null;
    }
  };
  const successRe = compilePattern(config?.soap_success_pattern);
  const sessionRe = compilePattern(config?.soap_session_pattern);
  const successMatches = successRe ? successRe.test(text) : response.ok;
  const sessionMatch = sessionRe ? sessionRe.exec(text) : null;
  const sessionCaptured = sessionRe ? Boolean(sessionMatch && sessionMatch[1]) : true;

  if (!response.ok && !successRe) {
    return {
      success: false,
      status: 'error',
      message: `SOAP login failed (HTTP ${response.status}) at ${loginUrl}`,
    };
  }
  if (!successMatches) {
    return {
      success: false,
      status: 'error',
      message: 'SOAP login failed: XML response does not match soap_success_pattern.',
    };
  }
  if (!sessionCaptured) {
    return {
      success: false,
      status: 'error',
      message: 'SOAP login succeeded but failed to capture session identifier (soap_session_pattern).',
    };
  }
  return {
    success: true,
    status: 'connected',
    message: `SOAP login verified live (HTTP ${response.status})`,
    details: { soapUrl: loginUrl, statusCode: response.status },
  };
}

export async function probeApiConnection(
  endpoint: string,
  credentials: any,
  config?: Record<string, any>,
  licenseFieldPath?: string | null,
  versionFieldPath?: string | null
): Promise<ConnectionProbeOutcome> {
  try {
    const skipSslVerify = config?.skip_ssl_verify === true;
    const authType = credentials?.auth_type || detectLegacyAuthType(credentials);

    if (authType === 'soap_session') {
      return testSoapSessionLogin(endpoint, credentials, config);
    }

    const headers = await buildApiAuthHeaders(credentials, config);

    if (!config?.verification_endpoint && ['oauth_password', 'oauth_client_credentials'].includes(String(authType))) {
      return {
        success: true,
        status: 'connected',
        message: `Live OAuth authentication verified (token acquired from ${credentials.token_url})`,
        details: { authType, tokenUrl: credentials.token_url },
      };
    }

    const baseTestUrl = buildTestUrl(endpoint, config?.verification_endpoint);
    const testUrl = applyAuthQueryParams(baseTestUrl, credentials, config);
    const authBody = config?.auth_in_query === true ? null : buildAuthBody(authType, credentials);

    const response = await fetchWithSslOption(
      testUrl,
      {
        method: authBody ? 'POST' : 'GET',
        headers,
        body: authBody ?? undefined,
        timeout: 10000,
      },
      skipSslVerify
    );

    if (!response.ok) {
      return {
        success: false,
        status: 'error',
        message: `Endpoint rejected request with HTTP ${response.status} (${testUrl})`,
        details: { statusCode: response.status, testedUrl: testUrl },
      };
    }

    let licenseExpiresAt: Date | undefined;
    let reportedVersion: string | undefined;
    if (licenseFieldPath || versionFieldPath) {
      const body = await response.json().catch(() => null);
      if (licenseFieldPath) licenseExpiresAt = extractExpiryFromBody(body, licenseFieldPath) ?? undefined;
      if (versionFieldPath) reportedVersion = extractVersionFromBody(body, versionFieldPath) ?? undefined;
    }

    return {
      success: true,
      status: 'connected',
      message: `API connection verified live (HTTP ${response.status} · ${testUrl})`,
      licenseExpiresAt,
      reportedVersion,
      details: { statusCode: response.status, testedUrl: testUrl, reportedVersion },
    };
  } catch (err: any) {
    return {
      success: false,
      status: 'error',
      message: err?.message || 'API connection failed: unreachable target',
    };
  }
}

export async function probeWebhookConnection(
  endpoint: string,
  credentials: any,
  config?: Record<string, any>
): Promise<ConnectionProbeOutcome> {
  try {
    const webhookUrl = String(credentials?.url || endpoint).trim();
    const method = String(credentials?.method || 'POST').toUpperCase();
    const customHeaders =
      credentials?.headers && typeof credentials.headers === 'object' ? credentials.headers : {};
    const skipSslVerify = config?.skip_ssl_verify === true;

    const response = await fetchWithSslOption(
      webhookUrl,
      {
        method,
        headers: { 'Content-Type': 'application/json', ...customHeaders },
        body:
          method === 'GET' || method === 'HEAD'
            ? undefined
            : JSON.stringify({
                test: true,
                event: 'dama.connection.ping',
                source: 'DAMA-Connect',
                timestamp: new Date().toISOString(),
              }),
        timeout: 10000,
      },
      skipSslVerify
    );

    if (!response.ok) {
      return {
        success: false,
        status: 'error',
        message: `Webhook rejected test request (HTTP ${response.status}) at ${webhookUrl}`,
        details: { statusCode: response.status, webhookUrl },
      };
    }

    return {
      success: true,
      status: 'connected',
      message: `Webhook responded HTTP ${response.status} live (${webhookUrl})`,
      details: { statusCode: response.status, webhookUrl },
    };
  } catch (err: any) {
    return {
      success: false,
      status: 'error',
      message: `Error reaching webhook: ${err?.message || 'Timeout or connection refused'}`,
    };
  }
}

function buildPostgresStartupPacket(user: string, database: string): Buffer {
  const fields = `user\0${user}\0database\0${database}\0\0`;
  const payload = Buffer.from(fields, 'utf8');
  const packet = Buffer.alloc(8 + payload.length);
  packet.writeInt32BE(8 + payload.length, 0);
  packet.writeInt32BE(196608, 4); // PostgreSQL protocol v3.0 (3 << 16)
  payload.copy(packet, 8);
  return packet;
}

function parsePostgresErrorMessage(buf: Buffer): string {
  const raw = buf.toString('utf8');
  const idx = raw.indexOf('M');
  if (idx >= 0) {
    const end = raw.indexOf('\0', idx + 1);
    return end > idx ? raw.slice(idx + 1, end) : raw.slice(idx + 1);
  }
  return 'PostgreSQL rejected the connection';
}

export async function probeDatabaseConnection(
  endpoint: string,
  credentials: any
): Promise<ConnectionProbeOutcome> {
  const host = String(credentials?.host || '').trim() || extractHostFromEndpoint(endpoint);
  const port = Number(credentials?.port || (String(credentials?.engine || '').includes('mysql') ? 3306 : 5432));
  const username = String(credentials?.username || '').trim();
  const database = String(credentials?.database || '').trim();
  const engine = String(credentials?.engine || (port === 3306 ? 'mysql' : 'postgresql')).toLowerCase();

  if (!host || !username || !database || !Number.isInteger(port) || port < 1 || port > 65535) {
    return {
      success: false,
      status: 'error',
      message: 'Valid database credentials (host, port, username, database) are required.',
    };
  }

  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let settled = false;
    const finish = (outcome: ConnectionProbeOutcome) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(outcome);
    };

    socket.setTimeout(5000);

    socket.on('timeout', () => {
      finish({
        success: false,
        status: 'error',
        message: `Timeout connecting to ${engine.toUpperCase()} database at ${host}:${port}`,
      });
    });

    socket.on('error', (err) => {
      finish({
        success: false,
        status: 'error',
        message: `Unable to connect to ${host}:${port} (${err.message})`,
      });
    });

    socket.on('connect', () => {
      if (engine.startsWith('postgre') || port === 5432) {
        socket.write(buildPostgresStartupPacket(username, database));
      } else if (engine === 'mysql' || port === 3306) {
        // Wait for MySQL server initial greeting packet
      } else {
        finish({
          success: true,
          status: 'connected',
          message: `TCP port ${host}:${port} (${engine.toUpperCase()}) reachable and accepting connections`,
          details: { host, port, database, engine },
        });
      }
    });

    socket.on('data', (data) => {
      if (engine.startsWith('postgre') || port === 5432) {
        const msgType = String.fromCharCode(data[0]);
        if (msgType === 'R') {
          const authCode = data.length >= 9 ? data.readInt32BE(5) : -1;
          finish({
            success: true,
            status: 'connected',
            message: `PostgreSQL active at ${host}:${port} (DB "${database}", auth challenge code=${authCode})`,
            details: { host, port, database, engine: 'postgresql', authChallenge: authCode },
          });
        } else if (msgType === 'E') {
          finish({
            success: false,
            status: 'error',
            message: `PostgreSQL rejected startup: ${parsePostgresErrorMessage(data)}`,
          });
        } else {
          finish({
            success: false,
            status: 'error',
            message: `Unexpected PostgreSQL response at ${host}:${port} (type '${msgType}')`,
          });
        }
      } else if (engine === 'mysql' || port === 3306) {
        const isErrorPacket = data.length > 4 && data[4] === 0xff;
        if (isErrorPacket) {
          finish({
            success: false,
            status: 'error',
            message: `MySQL rejected the connection at ${host}:${port}`,
          });
        } else {
          finish({
            success: true,
            status: 'connected',
            message: `MySQL server active and responding handshake at ${host}:${port}`,
            details: { host, port, database, engine: 'mysql' },
          });
        }
      }
    });
  });
}

export async function probeFtpOrSftpConnection(
  type: 'ftp' | 'sftp',
  endpoint: string,
  credentials: any
): Promise<ConnectionProbeOutcome> {
  const host = String(credentials?.host || '').trim() || extractHostFromEndpoint(endpoint);
  const port = Number(credentials?.port || (type === 'sftp' ? 22 : 21));
  const username = String(credentials?.username || '').trim();

  if (!host || !username || !Number.isInteger(port) || port < 1 || port > 65535) {
    return {
      success: false,
      status: 'error',
      message: `Valid ${type.toUpperCase()} credentials (host, port, username) are required.`,
    };
  }
  if (!credentials?.password && !credentials?.privateKey) {
    return {
      success: false,
      status: 'error',
      message: `Provide either password or privateKey for ${type.toUpperCase()}.`,
    };
  }

  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let settled = false;
    const finish = (outcome: ConnectionProbeOutcome) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(outcome);
    };

    socket.setTimeout(5000);
    socket.on('timeout', () => {
      finish({
        success: false,
        status: 'error',
        message: `Timeout connecting to ${type.toUpperCase()} server at ${host}:${port}`,
      });
    });
    socket.on('error', (err) => {
      finish({
        success: false,
        status: 'error',
        message: `Unable to connect to ${type.toUpperCase()} server at ${host}:${port} (${err.message})`,
      });
    });
    socket.on('data', (chunk) => {
      const banner = chunk.toString('utf8').trim();
      const validBanner =
        type === 'ftp' ? banner.startsWith('220') : banner.toUpperCase().startsWith('SSH-');
      if (!validBanner) {
        finish({
          success: false,
          status: 'error',
          message: `Port ${host}:${port} responded with a non-${type.toUpperCase()} protocol banner: "${banner.slice(0, 60)}"`,
        });
        return;
      }
      finish({
        success: true,
        status: 'connected',
        message: `${type.toUpperCase()} server active at ${host}:${port} (${banner.split(/\r?\n/)[0].slice(0, 80)})`,
        reportedVersion: banner.split(/\r?\n/)[0].slice(0, MAX_VERSION_LENGTH),
        details: { host, port, banner: banner.slice(0, 120) },
      });
    });
  });
}

export async function probeFileConnection(
  endpoint: string,
  credentials: any
): Promise<ConnectionProbeOutcome> {
  try {
    const targetPath = String(credentials?.path || endpoint || '').trim();
    if (!targetPath) {
      return { success: false, status: 'error', message: 'File or directory path is required.' };
    }
    await fs.access(targetPath);
    const stats = await fs.stat(targetPath);
    if (stats.isDirectory()) {
      return {
        success: true,
        status: 'connected',
        message: `Local/shared directory accessible: ${targetPath}`,
        details: { kind: 'directory', path: targetPath },
      };
    }
    if (stats.isFile()) {
      return {
        success: true,
        status: 'connected',
        message: `File accessible (${stats.size} bytes): ${targetPath}`,
        details: { kind: 'file', path: targetPath, size: stats.size },
      };
    }
    return {
      success: false,
      status: 'error',
      message: `Path "${targetPath}" exists but is neither a regular file nor a directory`,
    };
  } catch (err: any) {
    return {
      success: false,
      status: 'error',
      message: `Path inaccessible: ${err?.message || 'Not found or permission denied'}`,
    };
  }
}

export function resolveLicenseField(config: Record<string, any>, channelTypeName?: string, categoryType?: string): string | null {
  if (config?.license_check_disabled === true) return null;
  if (typeof config?.license_expiry_field === 'string' && config.license_expiry_field.trim()) {
    return config.license_expiry_field.trim();
  }
  if (categoryType === 'ERP' && channelTypeName?.toLowerCase().includes('sage')) {
    return 'license.validUntil';
  }
  return null;
}

export function resolveVersionField(config: Record<string, any>, channelTypeName?: string, categoryType?: string): string | null {
  if (config?.license_check_disabled === true) return null;
  if (typeof config?.version_field === 'string' && config.version_field.trim()) {
    return config.version_field.trim();
  }
  if (categoryType === 'ERP' && channelTypeName?.toLowerCase().includes('sage')) {
    return 'version';
  }
  return null;
}

export function extractByDotPath(body: unknown, dotPath: string): unknown {
  let cur: any = body;
  for (const key of dotPath.split('.')) {
    if (cur == null || typeof cur !== 'object') return null;
    cur = cur[key];
  }
  return cur;
}

export function parseLicenseDate(value: unknown): Date | null {
  if (value == null) return null;
  if (typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value !== 'string') return null;
  const v = value.trim();
  if (!v) return null;

  const dotNet = v.match(/\/Date\((\d+)\)\//);
  if (dotNet) {
    const d = new Date(Number(dotNet[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const dmy = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [, dd, mm, yyyy] = dmy;
    const d = new Date(Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd)));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const ymd = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (ymd) {
    const [, yyyy, mm, dd] = ymd;
    const d = new Date(Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd)));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function extractExpiryFromBody(body: unknown, dotPath: string): Date | null {
  if (!body || typeof body !== 'object' || !dotPath) return null;
  return parseLicenseDate(extractByDotPath(body, dotPath));
}

export function extractVersionFromBody(body: unknown, dotPath: string): string | null {
  if (!body || typeof body !== 'object' || !dotPath) return null;
  const value = extractByDotPath(body, dotPath);
  if (value == null || (typeof value !== 'string' && typeof value !== 'number')) return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed.slice(0, MAX_VERSION_LENGTH) : null;
}

export function computeLicenseAlertLevel(expiresAt: Date | null | undefined): string | null {
  if (!expiresAt) return null;
  const diffDays = (expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  if (diffDays < 0) return 'expired';
  if (diffDays <= 7) return 'critical';
  if (diffDays <= 30) return 'warning';
  return null;
}

function extractHostFromEndpoint(endpoint: string): string {
  try {
    return new URL(endpoint).hostname;
  } catch {
    return endpoint.split(':')[0]?.trim() || '';
  }
}

export function normalizeHttpsAgentError(error: any): Error {
  if (error instanceof SyncHttpError) return error;
  return new Error(error?.message || 'Error de transporte');
}
