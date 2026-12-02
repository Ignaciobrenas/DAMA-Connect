import { randomBytes, createHmac, timingSafeEqual } from 'crypto';
import { prisma } from '../../../prisma';
import { wsService } from '../../../services/websocket.service';
import { ConnectorRegistry } from '../../integrations/core/connector.registry';
import { ConnectorType } from '../../integrations/integrations.types';
import { getDefaultCapabilities } from '../config-schema/capability-config.schema';
import { validateCapabilityConfig } from '../config-schema/capability-config.util';
import { SecretCipher } from '../crypto/secret-cipher';
import { ensureTenantSyncDefaults } from '../seeds/sync-defaults.seed';
import {
  ChannelCapabilities,
  ConnectionStatus,
  ConnectionTransportType,
  safeJsonParse,
  SyncHttpError,
} from '../types/sync.types';
import { validateConnectionCredentials } from '../validators/credentials.validator';
import { assertSafeOutboundUrl } from '../validators/ssrf-guard';
import {
  buildTestUrl,
  computeLicenseAlertLevel,
  detectLegacyAuthType,
  extractExpiryFromBody,
  extractVersionFromBody,
  fetchWithSslOption,
  parseLicenseDate,
  probeApiConnection,
  probeDatabaseConnection,
  probeFileConnection,
  probeFtpOrSftpConnection,
  probeWebhookConnection,
  resolveLicenseField,
  resolveVersionField,
} from './connection-probers.util';

export interface InlineChannelPayload {
  name: string;
  description?: string;
  typeId: string;
  versionId: string;
  status?: 'active' | 'inactive' | 'maintenance';
}

export interface CreateConnectionInput {
  endpoint: string;
  type?: ConnectionTransportType;
  status?: ConnectionStatus;
  credentials?: Record<string, unknown>;
  config?: Record<string, unknown>;
  environmentId: string;
  channelId?: string;
  /** Atomic creation of a Channel + Connection in a single transaction */
  channel?: InlineChannelPayload;
  rateLimitMax?: number;
  licenseExpiresAt?: string | Date | null;
}

export interface UpdateConnectionInput {
  endpoint?: string;
  type?: ConnectionTransportType;
  status?: ConnectionStatus;
  credentials?: Record<string, unknown>;
  config?: Record<string, unknown>;
  environmentId?: string;
  rateLimitMax?: number;
  warningMessage?: string | null;
  licenseExpiresAt?: string | Date | null;
}

export interface ConnectionTestResult {
  success: boolean;
  status: ConnectionStatus;
  latencyMs: number;
  message: string;
  reportedVersion?: string;
  connectorUsed?: string;
  licenseAlertLevel?: string | null;
  details?: Record<string, unknown>;
}

function formatConnectionResponse(conn: any) {
  const decrypted = SecretCipher.decryptCredentials(conn.credentials);
  const sanitizedCredentials = SecretCipher.sanitizeCredentials(decrypted);
  const parsedConfig = safeJsonParse<Record<string, unknown>>(conn.config, {});
  const channelCapabilities = conn.channel?.channelType
    ? {
        ...getDefaultCapabilities(conn.channel.channelType.type),
        ...safeJsonParse<Partial<ChannelCapabilities>>(
          conn.channel.channelType.capabilities,
          {}
        ),
      }
    : undefined;

  const uptimePercentage =
    conn.healthChecksTotal > 0
      ? Math.round((conn.healthChecksOk / conn.healthChecksTotal) * 10000) / 100
      : null;

  return {
    ...conn,
    credentials: sanitizedCredentials,
    hasCredentials: Object.keys(decrypted).length > 0,
    config: parsedConfig,
    uptimePercentage,
    channel: conn.channel
      ? {
          ...conn.channel,
          channelType: conn.channel.channelType
            ? { ...conn.channel.channelType, capabilities: channelCapabilities }
            : undefined,
        }
      : undefined,
  };
}

export class ConnectionsService {
  public async listConnections(
    tenantId: string,
    filters: { environmentId?: string; channelId?: string; status?: string; type?: string } = {}
  ) {
    await ensureTenantSyncDefaults(tenantId);

    const rows = await prisma.syncConnection.findMany({
      where: {
        tenantId,
        ...(filters.environmentId ? { environmentId: filters.environmentId } : {}),
        ...(filters.channelId ? { channelId: filters.channelId } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.type ? { type: filters.type } : {}),
      },
      include: {
        environment: true,
        channel: {
          include: {
            channelType: true,
            versionType: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map(formatConnectionResponse);
  }

  public async getConnectionById(tenantId: string, id: string) {
    const conn = await prisma.syncConnection.findFirst({
      where: { id, tenantId },
      include: {
        environment: true,
        channel: {
          include: {
            channelType: true,
            versionType: true,
          },
        },
        apiKeys: {
          select: { id: true, name: true, keyMask: true, type: true, status: true, expiresAt: true },
        },
      },
    });
    if (!conn) {
      throw new SyncHttpError(404, `Connection "${id}" not found`);
    }
    return formatConnectionResponse(conn);
  }

  /**
   * Internal helper used by execution engines to obtain decrypted credentials.
   * Never expose the return value directly in HTTP responses.
   */
  public async getDecryptedConnectionForExecution(tenantId: string, id: string) {
    const conn = await prisma.syncConnection.findFirst({
      where: { id, tenantId },
      include: {
        environment: true,
        channel: {
          include: { channelType: true, versionType: true },
        },
      },
    });
    if (!conn) {
      throw new SyncHttpError(404, `Connection "${id}" not found`);
    }
    return {
      ...conn,
      decryptedCredentials: SecretCipher.decryptCredentials(conn.credentials),
      parsedConfig: safeJsonParse<Record<string, unknown>>(conn.config, {}),
    };
  }

  public async createConnection(tenantId: string, input: CreateConnectionInput) {
    if (!input.endpoint?.trim()) {
      throw new SyncHttpError(400, 'Connection endpoint is required');
    }
    if (!input.environmentId) {
      throw new SyncHttpError(400, 'environmentId is required');
    }
    if (!input.channelId && !input.channel) {
      throw new SyncHttpError(400, 'Either channelId or inline channel payload is required');
    }

    const transportType: ConnectionTransportType = input.type || 'api';
    if (transportType === 'api' || transportType === 'webhook') {
      assertSafeOutboundUrl(input.endpoint);
    }

    const credCheck = validateConnectionCredentials(transportType, input.credentials, {
      allowEmpty: true,
    });
    if (!credCheck.valid) {
      throw new SyncHttpError(400, `Invalid credentials: ${credCheck.errors.join('; ')}`);
    }

    const environment = await prisma.syncEnvironment.findFirst({
      where: { id: input.environmentId, tenantId },
    });
    if (!environment) {
      throw new SyncHttpError(404, `Environment "${input.environmentId}" not found`);
    }

    const licenseDate = input.licenseExpiresAt ? new Date(input.licenseExpiresAt) : null;
    const encryptedCredentials = SecretCipher.encryptCredentials(input.credentials);

    const created = await prisma.$transaction(async (tx) => {
      let resolvedChannelId = input.channelId;
      let channelTypeCapabilities: Partial<ChannelCapabilities> = {};

      if (input.channel) {
        if (!input.channel.name?.trim() || !input.channel.typeId || !input.channel.versionId) {
          throw new SyncHttpError(
            400,
            'Inline channel requires name, typeId, and versionId'
          );
        }

        const version = await tx.syncChannelVersionType.findFirst({
          where: {
            id: input.channel.versionId,
            typeId: input.channel.typeId,
            tenantId,
          },
          include: { channelType: true },
        });
        if (!version) {
          throw new SyncHttpError(
            400,
            'Inline channel versionId does not belong to the specified typeId'
          );
        }

        const existingChannel = await tx.syncChannel.findUnique({
          where: { tenantId_name: { tenantId, name: input.channel.name.trim() } },
        });
        if (existingChannel) {
          throw new SyncHttpError(
            409,
            `Channel "${input.channel.name.trim()}" already exists`
          );
        }

        const newChannel = await tx.syncChannel.create({
          data: {
            tenantId,
            name: input.channel.name.trim(),
            description: input.channel.description?.trim() || null,
            status: input.channel.status || 'active',
            typeId: input.channel.typeId,
            versionId: input.channel.versionId,
          },
        });
        resolvedChannelId = newChannel.id;
        channelTypeCapabilities = {
          ...getDefaultCapabilities(version.channelType.type),
          ...safeJsonParse<Partial<ChannelCapabilities>>(
            version.channelType.capabilities,
            {}
          ),
        };
      } else if (resolvedChannelId) {
        const existingChannel = await tx.syncChannel.findFirst({
          where: { id: resolvedChannelId, tenantId },
          include: { channelType: true },
        });
        if (!existingChannel) {
          throw new SyncHttpError(404, `Channel "${resolvedChannelId}" not found`);
        }
        channelTypeCapabilities = {
          ...getDefaultCapabilities(existingChannel.channelType.type),
          ...safeJsonParse<Partial<ChannelCapabilities>>(
            existingChannel.channelType.capabilities,
            {}
          ),
        };
      }

      const capValidation = validateCapabilityConfig(channelTypeCapabilities, input.config);
      if (!capValidation.valid) {
        throw new SyncHttpError(
          400,
          `Invalid capability configuration: ${capValidation.errors.join('; ')}`
        );
      }

      const duplicate = await tx.syncConnection.findUnique({
        where: {
          channelId_environmentId: {
            channelId: resolvedChannelId!,
            environmentId: input.environmentId,
          },
        },
      });
      if (duplicate) {
        throw new SyncHttpError(
          409,
          'A connection already exists for this channel and environment pair'
        );
      }

      return tx.syncConnection.create({
        data: {
          tenantId,
          endpoint: input.endpoint.trim(),
          type: transportType,
          status: input.status || 'disconnected',
          credentials: encryptedCredentials,
          config: JSON.stringify(input.config || {}),
          channelId: resolvedChannelId!,
          environmentId: input.environmentId,
          rateLimitMax: input.rateLimitMax ?? 1000,
          licenseExpiresAt: licenseDate,
          licenseAlertLevel: computeLicenseAlertLevel(licenseDate),
        },
        include: {
          environment: true,
          channel: { include: { channelType: true, versionType: true } },
        },
      });
    });

    return formatConnectionResponse(created);
  }

  public async updateConnection(tenantId: string, id: string, input: UpdateConnectionInput) {
    const existing = await prisma.syncConnection.findFirst({
      where: { id, tenantId },
      include: { channel: { include: { channelType: true } } },
    });
    if (!existing) {
      throw new SyncHttpError(404, `Connection "${id}" not found`);
    }

    const nextType = (input.type || existing.type) as ConnectionTransportType;
    const nextEndpoint = input.endpoint !== undefined ? input.endpoint.trim() : existing.endpoint;
    if (nextType === 'api' || nextType === 'webhook') {
      assertSafeOutboundUrl(nextEndpoint);
    }

    let nextEncryptedCredentials = existing.credentials;
    if (input.credentials !== undefined) {
      const currentDecrypted = SecretCipher.decryptCredentials(existing.credentials);
      const merged = SecretCipher.mergeCredentialsPreservingSecrets(
        currentDecrypted,
        input.credentials
      );
      const credCheck = validateConnectionCredentials(nextType, merged, { allowEmpty: true });
      if (!credCheck.valid) {
        throw new SyncHttpError(400, `Invalid credentials: ${credCheck.errors.join('; ')}`);
      }
      nextEncryptedCredentials = SecretCipher.encryptCredentials(merged);
    }

    let nextConfigJson = existing.config;
    if (input.config !== undefined) {
      const capabilities = {
        ...getDefaultCapabilities(existing.channel.channelType.type),
        ...safeJsonParse<Partial<ChannelCapabilities>>(
          existing.channel.channelType.capabilities,
          {}
        ),
      };
      const capValidation = validateCapabilityConfig(capabilities, input.config);
      if (!capValidation.valid) {
        throw new SyncHttpError(
          400,
          `Invalid capability configuration: ${capValidation.errors.join('; ')}`
        );
      }
      nextConfigJson = JSON.stringify(input.config);
    }

    const nextLicenseDate =
      input.licenseExpiresAt !== undefined
        ? input.licenseExpiresAt
          ? new Date(input.licenseExpiresAt)
          : null
        : existing.licenseExpiresAt;

    const updated = await prisma.syncConnection.update({
      where: { id },
      data: {
        endpoint: nextEndpoint,
        type: nextType,
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.environmentId !== undefined ? { environmentId: input.environmentId } : {}),
        ...(input.rateLimitMax !== undefined ? { rateLimitMax: input.rateLimitMax } : {}),
        ...(input.warningMessage !== undefined ? { warningMessage: input.warningMessage } : {}),
        credentials: nextEncryptedCredentials,
        config: nextConfigJson,
        licenseExpiresAt: nextLicenseDate,
        licenseAlertLevel: computeLicenseAlertLevel(nextLicenseDate),
      },
      include: {
        environment: true,
        channel: { include: { channelType: true, versionType: true } },
      },
    });

    return formatConnectionResponse(updated);
  }

  public async deleteConnection(tenantId: string, id: string) {
    const existing = await prisma.syncConnection.findFirst({ where: { id, tenantId } });
    if (!existing) {
      throw new SyncHttpError(404, `Connection "${id}" not found`);
    }
    await prisma.syncConnection.delete({ where: { id } });
    return { deleted: true, id };
  }

  /**
   * Executes a genuinely truthful connection probe for a persisted connection ID.
   * Integrates Stoam Connect full protocol probing (SOAP, OAuth2, self-signed SSL, DB/FTP/File sockets)
   * AND DAMA-CRM modular connectors without ever faking success.
   */
  public async testConnection(
    tenantId: string,
    id: string
  ): Promise<ConnectionTestResult> {
    const conn = await this.getDecryptedConnectionForExecution(tenantId, id);
    const channelTypeName = conn.channel?.channelType?.name;
    const categoryType = conn.channel?.channelType?.type;
    const licenseFieldPath = resolveLicenseField(conn.parsedConfig, channelTypeName, categoryType);
    const versionFieldPath = resolveVersionField(conn.parsedConfig, channelTypeName, categoryType);

    const start = Date.now();
    const result = await this.executeProbe({
      endpoint: conn.endpoint,
      type: conn.type as ConnectionTransportType,
      credentials: conn.decryptedCredentials,
      config: conn.parsedConfig,
      connectorKey: conn.channel?.channelType?.connectorKey,
      licenseFieldPath,
      versionFieldPath,
    });
    const latencyMs = Date.now() - start;

    const totalChecks = conn.healthChecksTotal + 1;
    const okChecks = conn.healthChecksOk + (result.success ? 1 : 0);
    const prevAvg = conn.avgResponseTime || 0;
    const nextAvg =
      totalChecks === 1
        ? latencyMs
        : Math.round(((prevAvg * conn.healthChecksTotal + latencyMs) / totalChecks) * 100) / 100;
    const resolvedLicenseDate = (result as any).licenseExpiresAt || conn.licenseExpiresAt;
    const alertLevel = computeLicenseAlertLevel(resolvedLicenseDate);

    await prisma.syncConnection.update({
      where: { id: conn.id },
      data: {
        status: result.status,
        lastTest: new Date(),
        lastResponseTime: latencyMs,
        avgResponseTime: nextAvg,
        healthChecksTotal: totalChecks,
        healthChecksOk: okChecks,
        lastErrorMessage: result.success ? null : result.message,
        lastErrorAt: result.success ? conn.lastErrorAt : new Date(),
        reportedVersion: result.reportedVersion || conn.reportedVersion,
        ...(result.success && (result as any).licenseExpiresAt
          ? { licenseExpiresAt: (result as any).licenseExpiresAt }
          : {}),
        licenseCheckedAt: new Date(),
        licenseAlertLevel: alertLevel,
      },
    });

    wsService.broadcastToTenant(tenantId, 'sync:connection:updated', {
      connectionId: conn.id,
      status: result.status,
      latencyMs,
      lastTest: new Date().toISOString(),
      lastErrorMessage: result.success ? null : result.message,
      reportedVersion: result.reportedVersion || conn.reportedVersion,
      licenseAlertLevel: alertLevel,
    });

    return {
      ...result,
      latencyMs,
      licenseAlertLevel: alertLevel,
    };
  }

  public async testDraftConnection(payload: {
    endpoint: string;
    type?: ConnectionTransportType;
    credentials?: Record<string, unknown>;
    config?: Record<string, unknown>;
    connectorKey?: string | null;
  }): Promise<ConnectionTestResult> {
    if (!payload.endpoint?.trim()) {
      throw new SyncHttpError(400, 'Endpoint is required to test a connection');
    }
    const cfg = payload.config || {};
    const licenseFieldPath = resolveLicenseField(cfg);
    const versionFieldPath = resolveVersionField(cfg);
    const start = Date.now();
    const result = await this.executeProbe({
      endpoint: payload.endpoint.trim(),
      type: payload.type || 'api',
      credentials: payload.credentials || {},
      config: cfg,
      connectorKey: payload.connectorKey,
      licenseFieldPath,
      versionFieldPath,
    });
    const licenseAlertLevel = computeLicenseAlertLevel((result as any).licenseExpiresAt);
    return {
      ...result,
      latencyMs: Date.now() - start,
      licenseAlertLevel,
    };
  }

  private async executeProbe(params: {
    endpoint: string;
    type: ConnectionTransportType;
    credentials: Record<string, unknown>;
    config: Record<string, unknown>;
    connectorKey?: string | null;
    licenseFieldPath?: string | null;
    versionFieldPath?: string | null;
  }): Promise<Omit<ConnectionTestResult, 'latencyMs'> & { licenseExpiresAt?: Date }> {
    const {
      endpoint,
      type,
      credentials,
      config,
      connectorKey,
      licenseFieldPath,
      versionFieldPath,
    } = params;

    const credCheck = validateConnectionCredentials(type, credentials, { allowEmpty: true });
    if (!credCheck.valid) {
      return {
        success: false,
        status: 'error',
        message: `Credential validation failed: ${credCheck.errors.join('; ')}`,
      };
    }

    if (type === 'database') {
      return probeDatabaseConnection(endpoint, credentials);
    }
    if (type === 'ftp' || type === 'sftp') {
      return probeFtpOrSftpConnection(type, endpoint, credentials);
    }
    if (type === 'file') {
      return probeFileConnection(endpoint, credentials);
    }
    if (type === 'webhook') {
      return probeWebhookConnection(endpoint, credentials, config);
    }

    // API transport: prefer Stoam generic probe when explicit Stoam/custom schemes are configured
    const authType = String(credentials.auth_type || detectLegacyAuthType(credentials) || '');
    const usesStoamCustomFlow =
      Boolean(config.verification_endpoint) ||
      config.skip_ssl_verify === true ||
      config.auth_in_query === true ||
      [
        'soap_session',
        'oauth_password',
        'oauth_authorization_code',
        'oauth_client_credentials',
        'api_key_body',
        'custom',
      ].includes(authType);

    if (!usesStoamCustomFlow && connectorKey && ConnectorRegistry.has(connectorKey)) {
      const connector = ConnectorRegistry.get(connectorKey as ConnectorType)!;
      try {
        const connectorPayload = this.mapToConnectorConfig(connectorKey, endpoint, credentials, config);
        const testRes = await connector.testConnection(connectorPayload);
        return {
          success: testRes.success,
          status: testRes.success ? 'connected' : 'error',
          message: testRes.message,
          connectorUsed: connector.id,
          reportedVersion: (testRes.details as any)?.version || (testRes.details as any)?.apiVersion || (testRes.details as any)?.connectorVersion,
          details: testRes.details,
        };
      } catch (err: any) {
        return {
          success: false,
          status: 'error',
          message: err?.message || `Connector "${connectorKey}" probe failed`,
          connectorUsed: connectorKey,
        };
      }
    }

    return probeApiConnection(endpoint, credentials, config, licenseFieldPath, versionFieldPath);
  }

  private mapToConnectorConfig(
    connectorKey: string,
    endpoint: string,
    credentials: Record<string, unknown>,
    config: Record<string, unknown>
  ): Record<string, unknown> {
    const base: Record<string, unknown> = {
      ...config,
      enabled: true,
      skipSslVerify: config.skip_ssl_verify === true,
    };

    switch (connectorKey) {
      case 'shopify':
        return {
          ...base,
          endpoint,
          shopDomain: endpoint.replace(/^https?:\/\//i, '').replace(/\/.*$/, ''),
          accessToken: credentials.token || credentials.access_token || credentials.key,
          apiVersion: config.apiVersion || '2026-04',
        };
      case 'woocommerce':
        return {
          ...base,
          storeUrl: endpoint,
          consumerKey: credentials.username || credentials.client_id || credentials.api_key,
          consumerSecret: credentials.password || credentials.client_secret || credentials.api_secret,
        };
      case 'prestashop':
        return {
          ...base,
          storeUrl: endpoint,
          wsKey: credentials.key || credentials.username || credentials.api_key,
          adminClientId: credentials.client_id,
          adminClientSecret: credentials.client_secret,
          adminApiEnabled: credentials.auth_type === 'oauth_client_credentials',
        };
      case 'sage_200':
        return {
          ...base,
          baseUrl: endpoint,
          graphqlEndpoint: config.graphqlEndpoint || `${endpoint.replace(/\/$/, '')}/graphql`,
          clientId: credentials.client_id || credentials.username,
          clientSecret: credentials.client_secret || credentials.password,
          subscriptionKey: credentials.key || credentials.api_key || credentials.token,
        };
      case 'a3erp':
        return {
          ...base,
          baseUrl: endpoint,
          username: credentials.username,
          password: credentials.password,
          companyCode: config.companyCode,
        };
      case 'n8n':
        return {
          ...base,
          webhookUrl: endpoint,
          apiKey: credentials.key || credentials.token || credentials.api_key,
        };
      default:
        return { ...base, endpoint, ...credentials };
    }
  }

  /**
   * Tests ONLY the verification_endpoint without authentication (Stoam testHealth parity).
   */
  public async testHealth(
    tenantId: string,
    id: string
  ): Promise<{ success: boolean; message: string; responseTime: number; reportedVersion?: string }> {
    const conn = await this.getDecryptedConnectionForExecution(tenantId, id);
    const config = conn.parsedConfig;
    const testUrl = buildTestUrl(conn.endpoint, config.verification_endpoint as string | undefined);
    const startTime = Date.now();

    try {
      const response = await fetchWithSslOption(
        testUrl,
        { method: 'GET', timeout: 10000 },
        config.skip_ssl_verify === true
      );
      const responseTime = Date.now() - startTime;

      const patch: Record<string, any> = {};
      if (response.ok) {
        const channelTypeName = conn.channel?.channelType?.name;
        const categoryType = conn.channel?.channelType?.type;
        const licenseField = resolveLicenseField(config, channelTypeName, categoryType);
        const versionField = resolveVersionField(config, channelTypeName, categoryType);
        if (licenseField || versionField) {
          const body = await response.json().catch(() => null);
          if (licenseField) {
            const exp = extractExpiryFromBody(body, licenseField);
            if (exp) {
              patch.licenseExpiresAt = exp;
              patch.licenseAlertLevel = computeLicenseAlertLevel(exp);
              patch.licenseCheckedAt = new Date();
            }
          }
          if (versionField) {
            const ver = extractVersionFromBody(body, versionField);
            if (ver) patch.reportedVersion = ver;
          }
        }
        if (Object.keys(patch).length > 0) {
          await prisma.syncConnection.update({ where: { id: conn.id }, data: patch });
        }
      }

      return {
        success: response.ok,
        message: response.ok ? `OK (${response.status})` : `HTTP error ${response.status} at ${testUrl}`,
        responseTime,
        reportedVersion: patch.reportedVersion,
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || `Unable to reach ${testUrl}`,
        responseTime: Date.now() - startTime,
      };
    }
  }

  /**
   * Records external health-check telemetry pushed by n8n orchestrator workflows (Stoam reportHealthCheck).
   */
  public async reportHealthCheck(
    tenantId: string,
    id: string,
    dto: {
      success: boolean;
      responseTime?: number;
      errorMessage?: string;
      licenseExpiresAt?: string;
      version?: string;
    }
  ) {
    const conn = await prisma.syncConnection.findFirst({
      where: { id, tenantId },
    });
    if (!conn) {
      throw new SyncHttpError(404, `Connection "${id}" not found`);
    }

    const totalChecks = conn.healthChecksTotal + 1;
    const okChecks = conn.healthChecksOk + (dto.success ? 1 : 0);
    const nextAvg =
      dto.responseTime !== undefined
        ? conn.healthChecksTotal === 0
          ? dto.responseTime
          : Math.round(((conn.avgResponseTime || 0) * conn.healthChecksTotal + dto.responseTime) / totalChecks)
        : conn.avgResponseTime;

    const patch: Record<string, any> = {
      lastTest: new Date(),
      healthChecksTotal: totalChecks,
      healthChecksOk: okChecks,
      avgResponseTime: nextAvg,
      ...(dto.responseTime !== undefined ? { lastResponseTime: dto.responseTime } : {}),
    };

    if (dto.success) {
      patch.lastErrorMessage = null;
      patch.lastErrorAt = null;
      patch.warningMessage = null;
      if (conn.status === 'error' || conn.status === 'disconnected') patch.status = 'connected';
      if (dto.licenseExpiresAt) {
        const parsedExp = parseLicenseDate(dto.licenseExpiresAt);
        if (parsedExp) {
          patch.licenseExpiresAt = parsedExp;
          patch.licenseCheckedAt = new Date();
          patch.licenseAlertLevel = computeLicenseAlertLevel(parsedExp);
        }
      }
      if (dto.version && dto.version.trim()) {
        patch.reportedVersion = dto.version.trim().slice(0, 64);
      }
    } else {
      patch.lastErrorMessage = dto.errorMessage || 'Health check failed';
      patch.lastErrorAt = new Date();
      patch.status = 'error';
    }

    await prisma.syncConnection.update({ where: { id }, data: patch });
    wsService.broadcastToTenant(tenantId, 'sync:connection:updated', {
      connectionId: id,
      status: patch.status || conn.status,
      ...patch,
    });

    return this.getConnectionById(tenantId, id);
  }

  /**
   * Generates single-use OAuth2 Authorization Code URL with 10-minute state nonce (Stoam parity).
   */
  public async getOAuthAuthorizationUrl(
    tenantId: string,
    id: string,
    fallbackRedirectBase?: string
  ): Promise<{ authUrl: string }> {
    const conn = await this.getDecryptedConnectionForExecution(tenantId, id);
    if (conn.type !== 'api') {
      throw new SyncHttpError(400, 'OAuth authorization is only available for API connections');
    }
    const creds = conn.decryptedCredentials;
    if (creds.auth_type !== 'oauth_authorization_code') {
      throw new SyncHttpError(400, 'Connection is not configured with auth_type = oauth_authorization_code');
    }
    const authUrlBase = String(creds.auth_url || '').trim();
    const clientId = String(creds.client_id || '').trim();
    const redirectUri = String(
      creds.redirect_uri ||
        (fallbackRedirectBase ? `${fallbackRedirectBase.replace(/\/$/, '')}/api/sync/connections/oauth/callback` : '')
    ).trim();

    if (!clientId || !authUrlBase || !redirectUri) {
      throw new SyncHttpError(400, 'Missing client_id, auth_url, or redirect_uri in OAuth credentials');
    }

    const oauthState = randomBytes(32).toString('base64url');
    await prisma.syncConnection.update({
      where: { id: conn.id },
      data: {
        oauthState,
        oauthStateExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      state: oauthState,
      ...(creds.scope ? { scope: String(creds.scope) } : {}),
    });

    const sep = authUrlBase.includes('?') ? '&' : '?';
    return { authUrl: `${authUrlBase}${sep}${params.toString()}` };
  }

  /**
   * Public OAuth2 callback verifying state nonce, optional Shopify HMAC & timestamp, and exchanging code for token.
   */
  public async handleOAuthCallback(query: Record<string, string>): Promise<{
    statusCode: number;
    success: boolean;
    message: string;
  }> {
    const { code, state, hmac, timestamp } = query;
    if (!code || !state) {
      return { statusCode: 400, success: false, message: 'Missing required parameters (code, state).' };
    }

    const conn = await prisma.syncConnection.findFirst({ where: { oauthState: state } });
    if (!conn) {
      return { statusCode: 404, success: false, message: 'Connection not found or invalid OAuth state.' };
    }
    if (!conn.oauthStateExpiresAt || conn.oauthStateExpiresAt.getTime() < Date.now()) {
      return { statusCode: 400, success: false, message: 'OAuth state expired. Restart the authorization flow.' };
    }

    const creds = SecretCipher.decryptCredentials(conn.credentials);
    const config = safeJsonParse<Record<string, unknown>>(conn.config, {});
    if (creds.auth_type !== 'oauth_authorization_code' || !creds.client_secret || !creds.token_url) {
      return { statusCode: 400, success: false, message: 'Incomplete OAuth2 credentials on connection.' };
    }

    if (hmac) {
      const filtered = Object.entries(query)
        .filter(([k]) => k !== 'hmac' && k !== 'signature')
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]) => `${k}=${v}`)
        .join('&');
      const computed = createHmac('sha256', String(creds.client_secret)).update(filtered).digest('hex');
      try {
        const ok = timingSafeEqual(Buffer.from(hmac.toLowerCase()), Buffer.from(computed.toLowerCase()));
        if (!ok) return { statusCode: 400, success: false, message: 'OAuth HMAC verification failed.' };
      } catch {
        return { statusCode: 400, success: false, message: 'Invalid OAuth HMAC verification.' };
      }
    }

    if (timestamp) {
      const ts = Number.parseInt(timestamp, 10);
      if (!Number.isNaN(ts) && Math.abs(Date.now() / 1000 - ts) > 300) {
        return { statusCode: 400, success: false, message: 'OAuth callback timestamp expired (>5 min).' };
      }
    }

    // Consume single-use state nonce before exchanging code
    await prisma.syncConnection.update({
      where: { id: conn.id },
      data: { oauthState: null, oauthStateExpiresAt: null },
    });

    const params = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: String(creds.client_id),
      client_secret: String(creds.client_secret),
      ...(creds.redirect_uri ? { redirect_uri: String(creds.redirect_uri) } : {}),
    });

    try {
      const tokenRes = await fetchWithSslOption(
        String(creds.token_url),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
          body: params.toString(),
        },
        config.skip_ssl_verify === true
      );
      if (!tokenRes.ok) {
        return { statusCode: 400, success: false, message: `Failed exchanging OAuth code (HTTP ${tokenRes.status})` };
      }
      const tokenData = await tokenRes.json();
      if (!tokenData?.access_token) {
        return { statusCode: 400, success: false, message: 'OAuth2 response missing access_token' };
      }

      const nextCreds: Record<string, unknown> = {
        ...creds,
        access_token: tokenData.access_token,
        ...(tokenData.refresh_token ? { refresh_token: tokenData.refresh_token } : {}),
        ...(tokenData.expires_in
          ? { expires_at: new Date(Date.now() + Number(tokenData.expires_in) * 1000).toISOString() }
          : {}),
      };

      await prisma.syncConnection.update({
        where: { id: conn.id },
        data: {
          credentials: SecretCipher.encryptCredentials(nextCreds),
          status: 'connected',
          lastErrorMessage: null,
          lastTest: new Date(),
        },
      });
      wsService.broadcastToTenant(conn.tenantId, 'sync:connection:updated', {
        connectionId: conn.id,
        status: 'connected',
      });
      return { statusCode: 200, success: true, message: 'OAuth2 authorization completed successfully.' };
    } catch (err: any) {
      return { statusCode: 500, success: false, message: err?.message || 'Internal error during OAuth2 callback' };
    }
  }

  public async getConnectionSyncHistory(tenantId: string, connectionId: string, limit = 25) {
    const conn = await prisma.syncConnection.findFirst({
      where: { id: connectionId, tenantId },
    });
    if (!conn) {
      throw new SyncHttpError(404, `Connection "${connectionId}" not found`);
    }

    const [executions, operations] = await Promise.all([
      prisma.syncTaskExecution.findMany({
        where: {
          tenantId,
          task: {
            OR: [{ sourceConnectionId: connectionId }, { targetConnectionId: connectionId }],
          },
        },
        include: {
          task: { select: { id: true, name: true, executionType: true } },
        },
        orderBy: { startedAt: 'desc' },
        take: limit,
      }),
      prisma.syncOperation.findMany({
        where: { tenantId, connectionId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
    ]);

    return { connectionId, executions, operations };
  }
}

export const connectionsService = new ConnectionsService();
