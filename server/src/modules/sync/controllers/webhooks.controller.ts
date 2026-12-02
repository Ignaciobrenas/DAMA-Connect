import { NextFunction, Request, Response } from 'express';
import { outgoingWebhooksService } from '../services/outgoing-webhooks.service';
import { webhookEndpointsService } from '../services/webhook-endpoints.service';

function getTenantId(req: Request): string {
  return req.user?.tenantId || 'master';
}

function getRequestBaseUrl(req: Request): string {
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host');
  return host ? `${proto}://${host}` : '';
}

// ---------------------------------------------------------------------------
// Inbound Webhook Endpoints (Shopify, WooCommerce, PrestaShop, Stripe, Outvio)
// ---------------------------------------------------------------------------

export async function listWebhookEndpoints(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await webhookEndpointsService.listEndpoints(getTenantId(req), {
      connectionId:
        typeof req.query.connectionId === 'string' ? req.query.connectionId : undefined,
      taskTypeId: typeof req.query.taskTypeId === 'string' ? req.query.taskTypeId : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getWebhookEndpointById(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await webhookEndpointsService.getEndpointById(getTenantId(req), req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function createWebhookEndpoint(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await webhookEndpointsService.createEndpoint(
      getTenantId(req),
      req.body,
      req.user?.id,
      getRequestBaseUrl(req) || undefined
    );
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function updateWebhookEndpoint(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await webhookEndpointsService.updateEndpoint(
      getTenantId(req),
      req.params.id,
      req.body
    );
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function deleteWebhookEndpoint(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await webhookEndpointsService.deleteEndpoint(getTenantId(req), req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getWebhookEndpointEvents(req: Request, res: Response, next: NextFunction) {
  try {
    const limit = req.query.limit ? Math.min(100, Number(req.query.limit)) : 30;
    const data = await webhookEndpointsService.getEvents(
      getTenantId(req),
      req.params.id,
      Number.isFinite(limit) ? limit : 30
    );
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function testWebhookEndpoint(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await webhookEndpointsService.testEndpoint(getTenantId(req), req.params.id);
    res.json({ success: data.success, data, message: data.message });
  } catch (error) {
    next(error);
  }
}

// ---------------------------------------------------------------------------
// Public Webhook Ingestion Endpoints (No JWT required; fail-closed HMAC)
// ---------------------------------------------------------------------------

export async function verifyPublicWebhookEndpoint(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const endpoint = await webhookEndpointsService.verifyPublicEndpoint(
      req.params.webhookEndpointId
    );
    if (!endpoint) {
      res.status(404).json({ error: 'Webhook endpoint not found' });
      return;
    }
    res.json({
      verified: true,
      webhookEndpointId: endpoint.id,
      status: endpoint.status,
    });
  } catch (error) {
    next(error);
  }
}

export async function receiveSignedWebhook(req: Request, res: Response, next: NextFunction) {
  try {
    const rawBody: Buffer | undefined = (req as any).rawBody;
    const result = await webhookEndpointsService.receiveSignedWebhook(
      req.params.webhookEndpointId,
      rawBody,
      (req.body || {}) as Record<string, unknown>,
      req.headers as Record<string, string | string[] | undefined>
    );
    res.status(result.statusCode).json(result.payload);
  } catch (error) {
    next(error);
  }
}

export async function receivePublicCodeWebhook(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await webhookEndpointsService.receivePublicCodeWebhook(
      req.params.accessCode,
      (req.body || {}) as Record<string, unknown>,
      req.headers as Record<string, string | string[] | undefined>
    );
    res.status(result.statusCode).json(result.payload);
  } catch (error) {
    next(error);
  }
}

// ---------------------------------------------------------------------------
// Outgoing Notification Webhooks
// ---------------------------------------------------------------------------

export async function listOutgoingWebhooks(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await outgoingWebhooksService.listWebhooks(getTenantId(req));
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function createOutgoingWebhook(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await outgoingWebhooksService.createWebhook(getTenantId(req), req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function updateOutgoingWebhook(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await outgoingWebhooksService.updateWebhook(
      getTenantId(req),
      req.params.id,
      req.body
    );
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function deleteOutgoingWebhook(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await outgoingWebhooksService.deleteWebhook(getTenantId(req), req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function testOutgoingWebhook(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await outgoingWebhooksService.testWebhook(getTenantId(req), req.params.id);
    res.json({ success: data.success, data, message: data.message });
  } catch (error) {
    next(error);
  }
}
