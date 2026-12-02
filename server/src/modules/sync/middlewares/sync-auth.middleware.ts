import { NextFunction, Request, Response } from 'express';
import { prisma } from '../../../prisma';
import { authMiddleware } from '../../../middlewares/auth.middleware';
import { SecretCipher } from '../crypto/secret-cipher';
import { safeJsonParse } from '../types/sync.types';

/**
 * Combined auth guard modeled on Stoam Connect @TenantApiAuth():
 * Accepts EITHER standard DAMA-CRM user JWT OR an active SyncApiKey
 * (`X-API-Key: dama_...` or `Authorization: Bearer dama_...`) so n8n workflows
 * can report task callbacks, health checks, and sync operations autonomously.
 */
export async function syncAuthMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const apiKeyHeader = (req.headers['x-api-key'] as string | undefined)?.trim();
  const authHeader = req.headers.authorization?.trim();
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const candidateApiKey =
    apiKeyHeader || (bearerToken && bearerToken.startsWith('dama_') ? bearerToken : undefined);

  if (!candidateApiKey) {
    return authMiddleware(req, res, next);
  }

  try {
    const activeKeys = await prisma.syncApiKey.findMany({
      where: { status: { in: ['active', 'expiring'] } },
    });

    for (const keyRow of activeKeys) {
      if (keyRow.expiresAt && keyRow.expiresAt.getTime() < Date.now()) continue;
      let plain = '';
      try {
        plain = SecretCipher.decryptString(keyRow.keyValue);
      } catch {
        continue;
      }
      if (plain === candidateApiKey) {
        const rules = safeJsonParse<Array<{ category?: string; resource?: string; action?: string; granted?: boolean }>>(
          keyRow.permissions,
          []
        );
        const mappedPerms = rules
          .filter((r) => r.granted !== false && r.resource && r.action)
          .map((r) => ({ resource: r.resource!, action: r.action! }));

        await prisma.syncApiKey
          .update({ where: { id: keyRow.id }, data: { lastUsedAt: new Date() } })
          .catch(() => {});

        req.user = {
          id: `apikey:${keyRow.id}`,
          email: `n8n-service@${keyRow.tenantId}.local`,
          name: keyRow.name,
          tenantId: keyRow.tenantId,
          roleId: 'sync-api-key',
          role: mappedPerms.length === 0 ? 'ADMIN' : 'SERVICE',
          permissions:
            mappedPerms.length > 0
              ? mappedPerms
              : [
                  { resource: 'integrations', action: 'manage' },
                  { resource: 'integrations', action: 'read' },
                ],
        };
        next();
        return;
      }
    }

    res.status(401).json({ success: false, message: 'Invalid or expired SyncApiKey' });
  } catch {
    res.status(401).json({ success: false, message: 'Failed to validate SyncApiKey' });
  }
}
