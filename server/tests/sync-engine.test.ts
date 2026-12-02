process.env.NODE_ENV = 'test';

import { after, describe, it } from 'node:test';
import assert from 'node:assert';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { prisma } from '../src/prisma';
import '../src/modules/integrations/connectors';
import { SecretCipher } from '../src/modules/sync/crypto/secret-cipher';
import { assertSafeOutboundUrl } from '../src/modules/sync/validators/ssrf-guard';
import { validateConnectionCredentials } from '../src/modules/sync/validators/credentials.validator';
import {
  CAPABILITY_CONFIG_SCHEMA,
  getDefaultCapabilities,
} from '../src/modules/sync/config-schema/capability-config.schema';
import {
  readCapabilityValue,
  validateCapabilityConfig,
} from '../src/modules/sync/config-schema/capability-config.util';
import { resetSeededTenantsCache } from '../src/modules/sync/seeds/sync-defaults.seed';
import { environmentsService } from '../src/modules/sync/services/environments.service';
import { channelsService } from '../src/modules/sync/services/channels.service';
import { connectionsService } from '../src/modules/sync/services/connections.service';
import { apiKeysService } from '../src/modules/sync/services/api-keys.service';
import { taskTypesService } from '../src/modules/sync/services/task-types.service';
import { syncTasksService } from '../src/modules/sync/services/sync-tasks.service';
import { syncOperationsService } from '../src/modules/sync/services/sync-operations.service';
import { orchestratorService } from '../src/modules/sync/services/orchestrator.service';
import { webhookEndpointsService } from '../src/modules/sync/services/webhook-endpoints.service';
import { outgoingWebhooksService } from '../src/modules/sync/services/outgoing-webhooks.service';

const TEST_TENANT = `sync-test-${Date.now()}`;

describe('Enterprise Sync Hub: Connections, Definitions, Tasks & Operations DAG', () => {
  after(async () => {
    // Clean up all records created for the isolated test tenant
    await prisma.syncWebhookEvent.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncWebhookEndpoint.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncOutgoingWebhook.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncOperationDependency.deleteMany({
      where: { operation: { tenantId: TEST_TENANT } },
    });
    await prisma.syncOperationEntity.deleteMany({
      where: { operation: { tenantId: TEST_TENANT } },
    });
    await prisma.syncOperation.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncTaskExecution.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncTask.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncTaskTypeParameter.deleteMany({
      where: { taskType: { tenantId: TEST_TENANT } },
    });
    await prisma.syncTaskType.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.orchestratorWorkflow.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncTaskTypeCategory.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncApiKey.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncChannelMetadataDefinition.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncConnection.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncChannel.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncChannelVersionType.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncChannelType.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.syncEnvironment.deleteMany({ where: { tenantId: TEST_TENANT } });
    await prisma.tenant.deleteMany({ where: { id: TEST_TENANT } });
    resetSeededTenantsCache();
    await prisma.$disconnect();
  });

  describe('SecretCipher, SSRF Guard & Credential Validation', () => {
    it('should encrypt/decrypt AES-256-GCM credentials, mask secrets via allowlist, and preserve secrets on update', () => {
      const original = {
        auth_type: 'oauth_client_credentials',
        client_id: 'erp-client-01',
        client_secret: 'super-secret-value-999',
        token_url: 'https://auth.erp.local/token',
        headers: { 'X-Custom-Secret': 'abc123' },
      };

      const encrypted = SecretCipher.encryptCredentials(original);
      assert.ok(encrypted && encrypted.startsWith('gcmv1:'), 'Expected gcmv1 encrypted payload');
      assert.ok(!encrypted.includes('super-secret-value-999'), 'Plaintext secret must not appear in ciphertext');

      const decrypted = SecretCipher.decryptCredentials(encrypted);
      assert.deepStrictEqual(decrypted, original);

      const sanitized = SecretCipher.sanitizeCredentials(decrypted);
      assert.strictEqual(sanitized.client_id, 'erp-client-01');
      assert.strictEqual(sanitized.auth_type, 'oauth_client_credentials');
      assert.strictEqual(sanitized.client_secret, '***');
      assert.deepStrictEqual(sanitized.headers, { 'X-Custom-Secret': '***' });

      const merged = SecretCipher.mergeCredentialsPreservingSecrets(decrypted, {
        auth_type: 'oauth_client_credentials',
        client_id: 'erp-client-02',
        client_secret: '***',
        headers: { 'X-Custom-Secret': '***' },
      });
      assert.strictEqual(merged.client_id, 'erp-client-02');
      assert.strictEqual(merged.client_secret, 'super-secret-value-999');
      assert.deepStrictEqual(merged.headers, { 'X-Custom-Secret': 'abc123' });
    });

    it('should block cloud metadata SSRF targets while allowing private LAN/loopback ERP servers', () => {
      assert.throws(() => assertSafeOutboundUrl('http://169.254.169.254/latest/meta-data'), /Blocked outbound/);
      assert.throws(() => assertSafeOutboundUrl('http://metadata.google.internal/computeMetadata/v1'), /Blocked outbound/);
      assert.throws(() => assertSafeOutboundUrl('http://0.0.0.0:8080'), /Blocked outbound/);
      assert.throws(() => assertSafeOutboundUrl('file:///etc/passwd'), /Disallowed URL protocol/);

      assert.doesNotThrow(() => assertSafeOutboundUrl('https://erp.company.example/api'));
      assert.doesNotThrow(() => assertSafeOutboundUrl('http://192.168.1.50:8443/api/v1'));
      assert.doesNotThrow(() => assertSafeOutboundUrl('http://localhost:9000/webhook'));
    });

    it('should validate transport credentials and capability configurations', () => {
      const badDb = validateConnectionCredentials('database', {
        host: 'db.internal',
        port: 99999,
        username: 'admin',
        database: 'erp',
      });
      assert.strictEqual(badDb.valid, false);

      const okDb = validateConnectionCredentials('database', {
        host: 'db.internal',
        port: 5432,
        username: 'admin',
        password: 'secret',
        database: 'erp',
      });
      assert.strictEqual(okDb.valid, true);

      const b2cCaps = getDefaultCapabilities('B2C');
      assert.strictEqual(b2cCaps.orders, true);
      assert.strictEqual(getDefaultCapabilities('3PL').shipments, true);

      const validCapCfg = validateCapabilityConfig(b2cCaps, {
        orders: { readiness: { releaseStatus: 'confirmed' } },
        stock: { syncMode: 'absolute', safetyBuffer: 5 },
      });
      assert.strictEqual(validCapCfg.valid, true);

      const invalidCapCfg = validateCapabilityConfig(b2cCaps, {
        orders: { readiness: { releaseStatus: 'nonexistent_status' } },
        stock: { safetyBuffer: -10 },
      });
      assert.strictEqual(invalidCapCfg.valid, false);
      assert.strictEqual(invalidCapCfg.errors.length, 2);

      const resolvedDefault = readCapabilityValue({}, CAPABILITY_CONFIG_SCHEMA.orders[0]);
      assert.strictEqual(resolvedDefault, 'confirmed');
    });
  });

  describe('Definitions, Atomic Connections, API Keys, Sync Tasks & Operations DAG', () => {
    let prodEnvId = '';
    let shopifyTypeId = '';
    let shopifyVersionId = '';
    let a3erpTypeId = '';
    let a3erpVersionId = '';
    let connectionId = '';
    let channelId = '';

    it('should idempotently bootstrap defaults and enforce channel version-type integrity', async () => {
      const envs = await environmentsService.listEnvironments(TEST_TENANT);
      assert.ok(envs.some((e) => e.name === 'Production'));
      assert.ok(envs.some((e) => e.name === 'Staging'));
      prodEnvId = envs.find((e) => e.name === 'Production')!.id;

      const types = await channelsService.listChannelTypes(TEST_TENANT);
      const shopify = types.find((t) => t.name === 'Shopify')!;
      const a3erp = types.find((t) => t.name === 'a3ERP')!;
      assert.ok(shopify && a3erp);
      shopifyTypeId = shopify.id;
      shopifyVersionId = shopify.versions[0].id;
      a3erpTypeId = a3erp.id;
      a3erpVersionId = a3erp.versions[0].id;

      // Reject mismatched versionId belonging to another channel type
      await assert.rejects(
        () =>
          channelsService.createChannel(TEST_TENANT, {
            name: 'Invalid Mismatch Channel',
            typeId: shopifyTypeId,
            versionId: a3erpVersionId,
          }),
        /does not belong/
      );
    });

    it('should atomically create Channel + Connection, encrypt credentials, preserve secrets, and probe health', async () => {
      const created = await connectionsService.createConnection(TEST_TENANT, {
        endpoint: 'https://demo-store.myshopify.com',
        type: 'api',
        environmentId: prodEnvId,
        channel: {
          name: 'Shopify Spain Storefront',
          description: 'Primary B2C storefront',
          typeId: shopifyTypeId,
          versionId: shopifyVersionId,
        },
        credentials: {
          auth_type: 'bearer',
          token: 'shpat_secret_live_token_12345',
        },
        config: {
          orders: { readiness: { releaseStatus: 'processing' } },
          stock: { syncMode: 'absolute', safetyBuffer: 2 },
        },
      });

      connectionId = created.id;
      channelId = created.channelId;
      assert.strictEqual(created.credentials.token, '***');
      assert.strictEqual(created.credentials.auth_type, 'bearer');
      assert.strictEqual(created.hasCredentials, true);

      // Verify encrypted ciphertext in DB
      const rawDbConn = await prisma.syncConnection.findUniqueOrThrow({ where: { id: connectionId } });
      assert.ok(rawDbConn.credentials?.startsWith('gcmv1:'));

      // Update passing '***' preserves original secret
      await connectionsService.updateConnection(TEST_TENANT, connectionId, {
        credentials: { auth_type: 'bearer', token: '***' },
        rateLimitMax: 2500,
      });
      const decryptedAfterUpdate = await connectionsService.getDecryptedConnectionForExecution(
        TEST_TENANT,
        connectionId
      );
      assert.strictEqual(decryptedAfterUpdate.decryptedCredentials.token, 'shpat_secret_live_token_12345');

      // Duplicate (channelId, environmentId) rejected with 409
      await assert.rejects(
        () =>
          connectionsService.createConnection(TEST_TENANT, {
            endpoint: 'https://demo-store.myshopify.com',
            type: 'api',
            environmentId: prodEnvId,
            channelId,
          }),
        (err: any) => err.statusCode === 409
      );

      // Metadata definition on created channel
      const meta = await channelsService.createMetadataDefinition(TEST_TENANT, {
        channelId,
        entityType: 'company',
        key: 'sage.customer_code',
        label: 'Sage Customer Code',
        dataType: 'string',
        namespace: 'sage',
      });
      assert.strictEqual(meta.key, 'sage.customer_code');

      // Probe connection health
      const testRes = await connectionsService.testConnection(TEST_TENANT, connectionId);
      assert.ok(typeof testRes.latencyMs === 'number');
      const afterProbe = await connectionsService.getConnectionById(TEST_TENANT, connectionId);
      assert.strictEqual(afterProbe.healthChecksTotal, 1);

      // Inbound API key lifecycle: create (reveal once), mask on read, test, renew
      const createdKey = await apiKeysService.createApiKey(TEST_TENANT, {
        name: 'Inbound Sync Webhook Key',
        environmentId: prodEnvId,
        connectionId,
        permissions: [{ category: 'sync', resource: 'tasks', action: 'execute', granted: true }],
      });
      assert.ok(createdKey.keyValue.startsWith('dama_'));
      const fetchedKey = await apiKeysService.getApiKeyById(TEST_TENANT, createdKey.id);
      assert.strictEqual(fetchedKey.keyValue, createdKey.keyMask);
      assert.ok(fetchedKey.keyValue.includes('***'));

      const keyCheck = await apiKeysService.testApiKey(TEST_TENANT, createdKey.id);
      assert.strictEqual(keyCheck.valid, true);

      const renewed = await apiKeysService.renewApiKey(TEST_TENANT, createdKey.id, {
        regenerateKey: true,
      });
      assert.notStrictEqual(renewed.keyValue, createdKey.keyValue);
    });

    it('should protect system task types, duplicate into custom templates, execute sync tasks, and persist real history', async () => {
      const taskTypes = await taskTypesService.listTaskTypes(TEST_TENANT);
      const systemType = taskTypes.find((tt) => tt.isSystem)!;
      assert.ok(systemType, 'Expected seeded system task type');

      // System task type cannot be modified or deleted
      await assert.rejects(
        () => taskTypesService.updateTaskType(TEST_TENANT, systemType.id, { name: 'Hacked' }),
        /System task types cannot be modified/
      );
      await assert.rejects(
        () => taskTypesService.deleteTaskType(TEST_TENANT, systemType.id),
        /System task types cannot be deleted/
      );

      // Duplicate into editable custom template
      const customType = await taskTypesService.duplicateTaskType(
        TEST_TENANT,
        systemType.id,
        'Custom a3ERP Customer Sync'
      );
      assert.strictEqual(customType.isSystem, false);

      // Bind to real a3ERP connector operation
      const updatedType = await taskTypesService.updateTaskType(TEST_TENANT, customType.id, {
        workflowConfig: {
          mode: 'connector',
          connectorKey: 'a3erp',
          operation: 'ensure_customer',
        },
      });
      assert.strictEqual(updatedType.workflowConfig.connectorKey, 'a3erp');

      // Create and run SyncTask
      const task = await syncTasksService.createTask(TEST_TENANT, {
        name: 'Hourly a3ERP Customer Reconciliation',
        taskTypeId: customType.id,
        executionType: 'cron',
        schedule: '0 * * * *',
        targetChannelId: channelId,
        targetConnectionId: connectionId,
        configuration: {
          nifCif: 'B12345678',
          firstName: 'Empresa',
          lastName: 'Demo SL',
          postalCode: '28001',
        },
      });

      const runResult = await syncTasksService.runTask(TEST_TENANT, task.id, {
        triggerType: 'manual',
      });
      assert.strictEqual(runResult.success, true);
      assert.strictEqual(runResult.execution.status, 'completed');

      // Real execution history persisted
      const history = await syncTasksService.getTaskExecutionHistory(TEST_TENANT, task.id);
      assert.strictEqual(history.executions.length, 1);
      assert.strictEqual(history.executions[0].id, runResult.execution.id);

      // Quick execute creates temporary quick task & executes immediately
      const quickRes = await syncTasksService.quickExecute(TEST_TENANT, {
        taskTypeId: systemType.id,
        configuration: { batchSize: 15 },
      });
      assert.strictEqual(quickRes.success, true);
      assert.strictEqual(quickRes.task.executionType, 'quick');
      assert.strictEqual(quickRes.execution.recordsProcessed, 15);
    });

    it('should enforce SyncOperation DAG dependencies, 409 idempotency, cycle detection, entity counters, and cascade cancel', async () => {
      // 1. Root operation opA (queued)
      const opA = await syncOperationsService.createOperation(TEST_TENANT, {
        operation: 'bulk_create',
        entityType: 'product',
        connectionId,
        entities: [{ entityId: 'prod-1' }, { entityId: 'prod-2' }, { entityId: 'prod-3' }],
      });
      assert.strictEqual(opA.status, 'queued');

      // 2. Active single-operation idempotency guard (same payloadHash -> 409)
      await assert.rejects(
        () =>
          syncOperationsService.createOperation(TEST_TENANT, {
            operation: 'bulk_create',
            entityType: 'product',
            connectionId,
            entities: [{ entityId: 'prod-3' }, { entityId: 'prod-1' }, { entityId: 'prod-2' }],
          }),
        (err: any) => err.statusCode === 409 && err.details?.existingOperationId === opA.id
      );

      // 3. Dependent operation opB starts as blocked
      const opB = await syncOperationsService.createOperation(TEST_TENANT, {
        operation: 'bulk_update',
        entityType: 'stock',
        connectionId,
        entities: [{ entityId: 'prod-1' }],
        dependsOnIds: [opA.id],
      });
      assert.strictEqual(opB.status, 'blocked');

      // 4. Cycle detection rejects opA depending on opB
      await assert.rejects(
        () => syncOperationsService.addDependency(TEST_TENANT, opA.id, opB.id),
        /cycle/
      );

      // 5. Bulk entity updates recompute operation counters
      const updatedA = await syncOperationsService.bulkUpdateEntities(TEST_TENANT, opA.id, [
        { entityId: 'prod-1', status: 'completed', externalId: 'ext-1' },
        { entityId: 'prod-2', status: 'failed', errorMessage: 'Missing SKU' },
        { entityId: 'prod-3', status: 'skipped' },
      ]);
      assert.strictEqual(updatedA.succeededEntities, 1);
      assert.strictEqual(updatedA.failedEntities, 1);
      assert.strictEqual(updatedA.skippedEntities, 1);

      // 6. Completing opA automatically unblocks opB (blocked -> queued)
      await syncOperationsService.transitionStatus(TEST_TENANT, opA.id, 'processing');
      await syncOperationsService.transitionStatus(TEST_TENANT, opA.id, 'completed');
      const opBAfter = await syncOperationsService.getOperationById(TEST_TENANT, opB.id);
      assert.strictEqual(opBAfter.status, 'queued');

      // 7. Failure cascade cancels transitive dependents (opC -> opD -> opE)
      const opC = await syncOperationsService.createOperation(TEST_TENANT, {
        operation: 'create',
        entityType: 'customer',
        connectionId,
        entities: [{ entityId: 'cust-100' }],
      });
      const opD = await syncOperationsService.createOperation(TEST_TENANT, {
        operation: 'create',
        entityType: 'order',
        connectionId,
        entities: [{ entityId: 'ord-200' }],
        dependsOnIds: [opC.id],
      });
      const opE = await syncOperationsService.createOperation(TEST_TENANT, {
        operation: 'create',
        entityType: 'invoice',
        connectionId,
        entities: [{ entityId: 'inv-300' }],
        dependsOnIds: [opD.id],
      });

      assert.strictEqual(opD.status, 'blocked');
      assert.strictEqual(opE.status, 'blocked');

      await syncOperationsService.transitionStatus(TEST_TENANT, opC.id, 'failed', {
        errorMessage: 'ERP customer creation rejected',
      });

      const [opDAfter, opEAfter] = await Promise.all([
        syncOperationsService.getOperationById(TEST_TENANT, opD.id),
        syncOperationsService.getOperationById(TEST_TENANT, opE.id),
      ]);
      assert.strictEqual(opDAfter.status, 'cancelled');
      assert.strictEqual(opEAfter.status, 'cancelled');
      assert.ok(opEAfter.errorMessage?.includes(opC.id));
    });

    it('should perform strictly honest verification for API, OAuth2 ERP quirks, SOAP, DB, SFTP/protocol mismatch, and Files', async () => {
      // 1. Unreachable HTTP endpoint MUST fail
      const closedHttp = await connectionsService.testDraftConnection({
        endpoint: 'http://127.0.0.1:1',
        type: 'api',
        credentials: { auth_type: 'bearer', token: 'tok_invalid' },
      });
      assert.strictEqual(closedHttp.success, false);
      assert.strictEqual(closedHttp.status, 'error');

      // 2. Live HTTP server testing Bearer + verification_endpoint + version + SOAP + oauth_password quirks
      const futureDate = new Date(Date.now() + 5 * 86400_000).toISOString();
      const apiServer = http.createServer((req, res) => {
        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', () => {
          if (req.url === '/health-bearer') {
            if (req.headers.authorization !== 'Bearer live-secret-123') {
              res.writeHead(401, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'Unauthorized' }));
              return;
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ meta: { version: '9.1.4', license: { expires_at: futureDate } } }));
            return;
          }

          if (req.url === '/erp-login') {
            const parsed = JSON.parse(body || '{}');
            if (parsed.username === 'erp_u' && parsed.password === 'erp_p' && parsed.company === 'DAMA') {
              res.writeHead(200, { 'Content-Type': 'text/plain' });
              res.end('"erp_raw_jwt_token_77"');
            } else {
              res.writeHead(401).end('Denied');
            }
            return;
          }

          if (req.url === '/erp-verify') {
            if (req.headers.authorization === 'Bearer erp_raw_jwt_token_77') {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: true }));
            } else {
              res.writeHead(403).end('Bad ERP token');
            }
            return;
          }

          if (req.url === '/soap/login') {
            res.writeHead(200, { 'Content-Type': 'text/xml' });
            if (body.includes('<user>soap_ok</user>')) {
              res.end('<Response><Status>OK</Status><SessionId>sess_999</SessionId></Response>');
            } else {
              res.end('<Response><Status>ERROR</Status></Response>');
            }
            return;
          }

          res.writeHead(404).end('Not found');
        });
      });
      await new Promise<void>((resolve) => apiServer.listen(0, '127.0.0.1', resolve));

      // 3. Local TCP servers simulating HTTP-on-SFTP mismatch vs valid SSH-2.0 banner
      const mismatchTcp = net.createServer((socket) => {
        socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      });
      const validSshTcp = net.createServer((socket) => {
        socket.write('SSH-2.0-OpenSSH_9.6p1 DAMA\r\n');
      });
      await Promise.all([
        new Promise<void>((resolve) => mismatchTcp.listen(0, '127.0.0.1', resolve)),
        new Promise<void>((resolve) => validSshTcp.listen(0, '127.0.0.1', resolve)),
      ]);

      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dama-file-probe-'));

      try {
        const apiPort = (apiServer.address() as net.AddressInfo).port;
        const mismatchPort = (mismatchTcp.address() as net.AddressInfo).port;
        const sshPort = (validSshTcp.address() as net.AddressInfo).port;

        const api401 = await connectionsService.testDraftConnection({
          endpoint: `http://127.0.0.1:${apiPort}`,
          type: 'api',
          credentials: { auth_type: 'bearer', token: 'wrong-token' },
          config: { verification_endpoint: '/health-bearer' },
        });
        assert.strictEqual(api401.success, false);

        const api200 = await connectionsService.testDraftConnection({
          endpoint: `http://127.0.0.1:${apiPort}`,
          type: 'api',
          credentials: { auth_type: 'bearer', token: 'live-secret-123' },
          config: {
            verification_endpoint: '/health-bearer',
            version_field: 'meta.version',
            license_expiry_field: 'meta.license.expires_at',
          },
        });
        assert.strictEqual(api200.success, true);
        assert.strictEqual(api200.reportedVersion, '9.1.4');
        assert.strictEqual(api200.licenseAlertLevel, 'critical');

        const erpOk = await connectionsService.testDraftConnection({
          endpoint: `http://127.0.0.1:${apiPort}`,
          type: 'api',
          credentials: {
            auth_type: 'oauth_password',
            username: 'erp_u',
            password: 'erp_p',
            token_url: `http://127.0.0.1:${apiPort}/erp-login`,
          },
          config: {
            use_json_body: true,
            skip_grant_type: true,
            raw_token_response: true,
            token_request_extra_fields: { company: 'DAMA' },
            verification_endpoint: '/erp-verify',
          },
        });
        assert.strictEqual(erpOk.success, true);

        const soapBad = await connectionsService.testDraftConnection({
          endpoint: `http://127.0.0.1:${apiPort}`,
          type: 'api',
          credentials: { auth_type: 'soap_session', username: 'soap_bad', password: 'pw' },
          config: {
            soap_login_path: '/soap/login',
            soap_login_body: '<Login><user>{{username}}</user><pass>{{password}}</pass></Login>',
            soap_success_pattern: '<Status>OK</Status>',
            soap_session_pattern: '<SessionId>([^<]+)</SessionId>',
          },
        });
        assert.strictEqual(soapBad.success, false);

        const soapOk = await connectionsService.testDraftConnection({
          endpoint: `http://127.0.0.1:${apiPort}`,
          type: 'api',
          credentials: { auth_type: 'soap_session', username: 'soap_ok', password: 'pw' },
          config: {
            soap_login_path: '/soap/login',
            soap_login_body: '<Login><user>{{username}}</user><pass>{{password}}</pass></Login>',
            soap_success_pattern: '<Status>OK</Status>',
            soap_session_pattern: '<SessionId>([^<]+)</SessionId>',
          },
        });
        assert.strictEqual(soapOk.success, true);

        const sftpWrongProto = await connectionsService.testDraftConnection({
          endpoint: `127.0.0.1:${mismatchPort}`,
          type: 'sftp',
          credentials: { host: '127.0.0.1', port: mismatchPort, username: 'u', password: 'p' },
        });
        assert.strictEqual(sftpWrongProto.success, false);

        const sftpOk = await connectionsService.testDraftConnection({
          endpoint: `127.0.0.1:${sshPort}`,
          type: 'sftp',
          credentials: { host: '127.0.0.1', port: sshPort, username: 'u', password: 'p' },
        });
        assert.strictEqual(sftpOk.success, true);
        assert.ok(sftpOk.reportedVersion?.includes('SSH-2.0'));

        const dbBad = await connectionsService.testDraftConnection({
          endpoint: '127.0.0.1:1',
          type: 'database',
          credentials: { host: '127.0.0.1', port: 1, username: 'u', password: 'p', database: 'd' },
        });
        assert.strictEqual(dbBad.success, false);

        const fileMissing = await connectionsService.testDraftConnection({
          endpoint: path.join(tempDir, 'missing-file.csv'),
          type: 'file',
          credentials: { path: path.join(tempDir, 'missing-file.csv') },
        });
        assert.strictEqual(fileMissing.success, false);

        const fileOk = await connectionsService.testDraftConnection({
          endpoint: tempDir,
          type: 'file',
          credentials: { path: tempDir },
        });
        assert.strictEqual(fileOk.success, true);
      } finally {
        apiServer.close();
        mismatchTcp.close();
        validSshTcp.close();
        await fs.rm(tempDir, { recursive: true, force: true });
      }
    });

    it('should execute Stoam n8n Orchestrator workflows, verify HMAC inbound webhooks, and deliver signed outgoing webhooks', async () => {
      const capturedN8nPayloads: any[] = [];
      const capturedOutgoingEvents: Array<{ headers: any; body: any }> = [];

      const n8nMockServer = http.createServer((req, res) => {
        let body = '';
        req.on('data', (c) => { body += c; });
        req.on('end', () => {
          if (req.url?.startsWith('/api/v1/workflows')) {
            if (req.headers['x-n8n-api-key'] !== 'secret-n8n-api-key') {
              res.writeHead(401).end('Unauthorized');
              return;
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                data: [
                  {
                    id: 'wf-101',
                    name: 'Stoam ERP Stock Sync',
                    active: true,
                    nodes: [{ type: 'n8n-nodes-base.webhook', parameters: { path: 'erp-stock-sync' } }],
                  },
                ],
              })
            );
            return;
          }

          if (req.url === '/webhook/erp-stock-sync') {
            const parsed = JSON.parse(body || '{}');
            if (parsed.test) {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ pong: true }));
              return;
            }
            capturedN8nPayloads.push(parsed);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'running', executionId: 'n8n-exec-8801' }));
            return;
          }

          if (req.url === '/outgoing-listener') {
            capturedOutgoingEvents.push({
              headers: req.headers,
              body: JSON.parse(body || '{}'),
            });
            res.writeHead(200).end('OK');
            return;
          }

          res.writeHead(404).end('Not found');
        });
      });
      await new Promise<void>((resolve) => n8nMockServer.listen(0, '127.0.0.1', resolve));

      try {
        const port = (n8nMockServer.address() as net.AddressInfo).port;
        const baseUrl = `http://127.0.0.1:${port}`;

        const savedSettings = await orchestratorService.updateSettings(TEST_TENANT, {
          baseUrl,
          apiKey: 'secret-n8n-api-key',
          callbackBaseUrl: 'http://localhost:4000',
        });
        assert.strictEqual(savedSettings.hasApiKey, true);
        assert.strictEqual(savedSettings.apiKey, '***');

        const instanceCheck = await orchestratorService.testOrchestratorInstance(TEST_TENANT);
        assert.strictEqual(instanceCheck.success, true);

        const discovered = await orchestratorService.discoverN8nWorkflows(TEST_TENANT);
        assert.strictEqual(discovered.length, 1);
        assert.strictEqual(discovered[0].webhookPaths[0], 'erp-stock-sync');

        const outgoingWh = await outgoingWebhooksService.createWebhook(TEST_TENANT, {
          name: 'Completion Notify Listener',
          url: `${baseUrl}/outgoing-listener`,
          events: ['task.completed'],
          secret: 'out_hmac_secret_123',
        });
        assert.strictEqual(outgoingWh.hasSecret, true);

        const categories = await taskTypesService.listCategories(TEST_TENANT);
        const n8nTaskType = await taskTypesService.createTaskType(TEST_TENANT, {
          name: 'n8n Order Sync Flow',
          categoryId: categories[0].id,
          dataEntityType: 'orders',
          operationType: 'incremental',
          workflow: {
            name: 'n8n ERP Order Flow',
            url: `${baseUrl}/workflow/wf-101`,
            webhookUrl: `${baseUrl}/webhook/erp-stock-sync`,
            authToken: 'wf-bearer-secret',
          },
        });
        assert.ok(n8nTaskType.orchestratorWorkflow?.id);
        assert.strictEqual(n8nTaskType.orchestratorWorkflow?.authToken, '***');

        const n8nTask = await syncTasksService.createTask(TEST_TENANT, {
          name: 'Async n8n Pipeline Task',
          taskTypeId: n8nTaskType.id,
          executionType: 'manual',
          sourceConnectionId: connectionId,
          targetConnectionId: connectionId,
          configuration: { warehouse: 'MAD-01' },
        });

        // Dispatch leaves task in 'running' awaiting n8n callback
        const runRes = await syncTasksService.runTask(TEST_TENANT, n8nTask.id);
        assert.strictEqual(runRes.success, true);
        assert.strictEqual(runRes.status, 'running');
        assert.strictEqual(runRes.executionId, 'n8n-exec-8801');
        assert.strictEqual(capturedN8nPayloads.length, 1);
        assert.strictEqual(capturedN8nPayloads[0].taskId, n8nTask.id);
        assert.strictEqual(capturedN8nPayloads[0].callbackUrl, `http://localhost:4000/api/sync/tasks/${n8nTask.id}/callback`);
        assert.strictEqual(capturedN8nPayloads[0].configuration.warehouse, 'MAD-01');

        // Reject executionId mismatch
        await assert.rejects(
          () =>
            syncTasksService.handleTaskCallback(TEST_TENANT, n8nTask.id, {
              executionId: 'wrong-exec-id',
              status: 'completed',
            }),
          /mismatch/
        );

        // Complete task via callback & verify outgoing HMAC webhook delivery
        const completedTask = await syncTasksService.handleTaskCallback(TEST_TENANT, n8nTask.id, {
          executionId: 'n8n-exec-8801',
          status: 'completed',
          processedRecords: 37,
          failedRecords: 1,
          message: 'n8n synced 37 orders cleanly',
        });
        assert.strictEqual(completedTask.status, 'completed');
        assert.strictEqual(completedTask.currentExecutionId, null);

        // Give best-effort outgoing webhook microtask a brief beat
        await new Promise((r) => setTimeout(r, 150));
        assert.strictEqual(capturedOutgoingEvents.length, 1);
        assert.strictEqual(capturedOutgoingEvents[0].body.event, 'task.completed');
        assert.strictEqual(capturedOutgoingEvents[0].body.data.recordsProcessed, 37);
        assert.ok(String(capturedOutgoingEvents[0].headers['x-dama-signature']).startsWith('sha256='));

        // Fail-closed inbound webhook + HMAC verification triggers n8n task automatically
        const whSecretKey = await apiKeysService.createApiKey(TEST_TENANT, {
          name: 'Shopify Webhook HMAC Key',
          type: 'webhook',
          environmentId: prodEnvId,
          connectionId,
        });
        const endpoint = await webhookEndpointsService.createEndpoint(TEST_TENANT, {
          name: 'Shopify Orders Created',
          connectionId,
          taskTypeId: n8nTaskType.id,
        });

        const rawPayload = Buffer.from(JSON.stringify({ id: 55501, total_price: '240.00' }));
        const forgedRes = await webhookEndpointsService.receiveSignedWebhook(
          endpoint.id,
          rawPayload,
          { id: 55501 },
          { 'x-shopify-hmac-sha256': 'forged-signature' }
        );
        assert.strictEqual(forgedRes.statusCode, 401);

        const validHmac = crypto
          .createHmac('sha256', whSecretKey.keyValue)
          .update(rawPayload)
          .digest('base64');
        const validWebhookRes = await webhookEndpointsService.receiveSignedWebhook(
          endpoint.id,
          rawPayload,
          { id: 55501, total_price: '240.00' },
          { 'x-shopify-hmac-sha256': validHmac, 'x-shopify-topic': 'orders/create' }
        );
        assert.strictEqual(validWebhookRes.statusCode, 200);
        assert.ok(validWebhookRes.payload.taskId);
        assert.strictEqual(capturedN8nPayloads.length, 2);
      } finally {
        n8nMockServer.close();
      }
    });
  });
});
