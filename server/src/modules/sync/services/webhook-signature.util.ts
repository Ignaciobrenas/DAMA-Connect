import { createHmac, timingSafeEqual } from 'crypto';

export interface InboundFilterRule {
  path: string;
  op: 'equals' | 'in' | 'not_equals' | 'not_in';
  value: string | string[];
}

export interface InboundFilterConfig {
  mode: 'allow' | 'deny';
  rules: InboundFilterRule[];
}

export interface FilterDecision {
  allowed: boolean;
  ruleIndex?: number | null;
  path?: string;
  value?: string;
  reason?: string;
}

/**
 * WooCommerce sends an unsigned POST with body `webhook_id=<n>` when activating a webhook.
 * Responding 200 without executing tasks lets WooCommerce save cleanly while keeping HMAC fail-closed.
 */
export function isWooCommerceActivationPing(
  platform: string | undefined,
  headers: Record<string, unknown>,
  rawBody: Buffer | undefined
): boolean {
  if (platform !== 'woocommerce') return false;
  if (headers['x-wc-webhook-signature']) return false;
  if (!rawBody || rawBody.length === 0 || rawBody.length > 64) return false;
  return /^webhook_id=\d+$/.test(rawBody.toString('utf-8').trim());
}

function safeCompare(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export function verifyWebhookSignature(
  rawBody: Buffer,
  headers: Record<string, string | string[] | undefined>,
  secret: string,
  platform: string
): boolean {
  if (!secret) return false;
  const h = (name: string): string => {
    const v = headers[name.toLowerCase()] ?? headers[name];
    return Array.isArray(v) ? v[0] || '' : String(v || '');
  };

  switch (platform) {
    case 'shopify': {
      const sig = h('x-shopify-hmac-sha256');
      if (!sig) return false;
      const computed = createHmac('sha256', secret).update(rawBody).digest('base64');
      return safeCompare(sig, computed);
    }
    case 'woocommerce': {
      const sig = h('x-wc-webhook-signature');
      if (!sig) return false;
      const computed = createHmac('sha256', secret).update(rawBody).digest('base64');
      return safeCompare(sig, computed);
    }
    case 'github': {
      const sig = h('x-hub-signature-256');
      if (!sig) return false;
      const computed = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
      return safeCompare(sig.toLowerCase(), computed.toLowerCase());
    }
    case 'stripe': {
      const header = h('stripe-signature');
      if (!header) return false;
      const parts = Object.fromEntries(header.split(',').map((p) => p.split('=')));
      if (!parts.t || !parts.v1) return false;
      const signedPayload = `${parts.t}.${rawBody.toString('utf8')}`;
      const computed = createHmac('sha256', secret).update(signedPayload).digest('hex');
      return safeCompare(String(parts.v1).toLowerCase(), computed.toLowerCase());
    }
    default: {
      const sig = h('x-webhook-signature') || h('x-hub-signature-256') || h('x-dama-signature');
      if (!sig) return false;
      const hex = createHmac('sha256', secret).update(rawBody).digest('hex');
      const b64 = createHmac('sha256', secret).update(rawBody).digest('base64');
      const cleaned = sig.replace(/^sha256=/i, '');
      return safeCompare(cleaned.toLowerCase(), hex.toLowerCase()) || safeCompare(sig, b64);
    }
  }
}

function readNested(obj: unknown, dotPath: string): unknown {
  let cursor: any = obj;
  for (const part of dotPath.split('.')) {
    if (cursor == null || typeof cursor !== 'object') return undefined;
    cursor = cursor[part];
  }
  return cursor;
}

export function decideInboundFilter(
  input: { body: Record<string, unknown>; headers: Record<string, string | string[] | undefined> },
  filter?: InboundFilterConfig
): FilterDecision {
  if (!filter || !Array.isArray(filter.rules) || filter.rules.length === 0) {
    return { allowed: true };
  }

  for (let i = 0; i < filter.rules.length; i++) {
    const rule = filter.rules[i];
    const source = rule.path.startsWith('headers.')
      ? readNested({ headers: input.headers }, rule.path)
      : readNested(input.body, rule.path);
    const valStr = source !== undefined && source !== null ? String(source) : '';
    const values = Array.isArray(rule.value) ? rule.value.map(String) : [String(rule.value)];

    let matches = false;
    if (rule.op === 'equals' || rule.op === 'in') {
      matches = values.includes(valStr);
    } else if (rule.op === 'not_equals' || rule.op === 'not_in') {
      matches = !values.includes(valStr);
    }

    if (matches) {
      return {
        allowed: filter.mode === 'allow',
        ruleIndex: i,
        path: rule.path,
        value: valStr,
        reason: filter.mode === 'allow' ? 'Matched allow rule' : 'Matched deny rule',
      };
    }
  }

  return {
    allowed: filter.mode !== 'allow',
    ruleIndex: null,
    reason: filter.mode === 'allow' ? 'No allow rule matched' : 'No deny rule matched',
  };
}
