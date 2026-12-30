/**
 * KlipChat Modular Payment Webhook — Supabase Edge Function (Deno)
 * Supports: Creem.io (`checkout.completed`, `creem-signature`),
 *           Polar.sh (`order.paid`, Standard Webhooks),
 *           Stripe (`checkout.session.completed`),
 *           LemonSqueezy (`order_created`),
 *           Paystack (`charge.success`).
 *
 * Deploy:
 *   npx supabase functions deploy payment-webhook --no-verify-jwt
 * Secrets:
 *   CREEM_WEBHOOK_SECRET | POLAR_WEBHOOK_SECRET | STRIPE_WEBHOOK_SECRET | LEMONSQUEEZY_WEBHOOK_SECRET | PAYSTACK_SECRET_KEY
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

interface NormalizedOrder {
  provider: 'creem' | 'polar' | 'stripe' | 'lemonsqueezy' | 'paystack';
  orderId: string;
  userId: string;
  customerEmail?: string;
  credits: number;
  amountCents: number;
  currency: string;
  packId: string;
}

const PACK_CREDITS: Record<string, number> = {
  starter: 5,
  creator: 15,
  viral: 40,
};

// Authoritative Creem product ID -> pack mapping (immune to discount coupons or FX rounding!)
const CREEM_PRODUCT_PACKS: Record<string, 'starter' | 'creator' | 'viral'> = {
  prod_3ZXN6D3xzix9MVHuWfnj5O: 'starter',
  prod_5XE3xcbRGQ6hIX1uVBDAJP: 'creator',
  prod_3iuuDZEqtleOsuPziRa679: 'viral',
};

function inferPackIdFromAmount(amountCents: number): string {
  if (amountCents >= 1800) return 'viral';
  if (amountCents >= 900) return 'creator';
  return 'starter';
}

async function hmacBytes(keyBytes: Uint8Array, payload: string, algo: 'SHA-256' | 'SHA-512' = 'SHA-256'): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: algo }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return new Uint8Array(sig);
}

async function hmacHex(secret: string, payload: string, algo: 'SHA-256' | 'SHA-512' = 'SHA-256'): Promise<string> {
  const bytes = await hmacBytes(new TextEncoder().encode(secret), payload, algo);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyPolarSignature(
  secret: string,
  webhookId: string,
  webhookTimestamp: string,
  webhookSignature: string,
  rawBody: string,
): Promise<boolean> {
  const ts = Number(webhookTimestamp);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(ts) || Math.abs(now - ts) > 300) {
    return false;
  }

  const signedContent = `${webhookId}.${webhookTimestamp}.${rawBody}`;
  // Polar signs with the literal UTF-8 bytes of `polar_whs_...`; support `whsec_` base64 too if ever used.
  const candidateKeys: Uint8Array[] = [new TextEncoder().encode(secret)];
  if (secret.startsWith('whsec_')) {
    try {
      candidateKeys.push(base64ToBytes(secret.slice(6)));
    } catch {
      // ignore invalid base64
    }
  }

  const expectedSigs: string[] = [];
  for (const keyBytes of candidateKeys) {
    const mac = await hmacBytes(keyBytes, signedContent, 'SHA-256');
    expectedSigs.push(bytesToBase64(mac));
  }

  for (const entry of webhookSignature.trim().split(/\s+/)) {
    const [version, sigVal] = entry.split(',');
    if (version !== 'v1' || !sigVal) continue;
    for (const expected of expectedSigs) {
      if (timingSafeEqual(expected, sigVal)) return true;
    }
  }
  return false;
}

async function verifyAndParse(req: Request, rawBody: string): Promise<NormalizedOrder | null> {
  // 0a. Creem.io (`creem-signature`: HMAC-SHA256 hex of rawBody)
  const creemSig = req.headers.get('creem-signature');
  if (creemSig) {
    const secret = (Deno.env.get('CREEM_WEBHOOK_SECRET') ?? '').trim();
    const expected = await hmacHex(secret, rawBody, 'SHA-256');
    if (!secret || !timingSafeEqual(expected, creemSig.trim().toLowerCase())) {
      throw new Error('Invalid Creem signature');
    }
    const evt = JSON.parse(rawBody);
    if (evt.eventType !== 'checkout.completed') return null;
    const obj = evt.object ?? {};
    const order = obj.order ?? {};
    const product = obj.product ?? {};
    const price = obj.price ?? {};
    if (obj.status && obj.status !== 'completed') return null;
    if (order.status && order.status !== 'paid') return null;
    // Use verified product ID first (immune to coupons/FX), with subtotal cents as fallback
    const verifiedCents = Number(
      order.sub_total ??
        order.amount ??
        order.amount_paid ??
        product.price ??
        price.amount ??
        obj.amount ??
        obj.total_amount ??
        0,
    );
    const productId = String(
      (typeof product === 'object' && product ? product.id : product) ??
        obj.product_id ??
        (typeof order.product === 'string' ? order.product : '') ??
        '',
    ).trim();
    const mappedPack = CREEM_PRODUCT_PACKS[productId];
    if (!mappedPack && verifiedCents < 100) return null;
    const packId = mappedPack ?? inferPackIdFromAmount(verifiedCents);
    const units = Math.max(1, Math.min(20, Math.floor(Number(obj.units ?? 1) || 1)));
    const meta = obj.metadata ?? order.metadata ?? {};
    const customer = obj.customer ?? {};
    return {
      provider: 'creem',
      orderId: String(order.id ?? obj.order_id ?? obj.id ?? evt.id ?? ''),
      userId: String(meta.user_id ?? meta.userId ?? '').trim(),
      customerEmail: typeof customer.email === 'string' ? customer.email.trim().toLowerCase() : undefined,
      credits: (PACK_CREDITS[packId] ?? 5) * units,
      amountCents: Math.max(0, verifiedCents),
      currency: String(order.currency ?? obj.currency ?? price.currency ?? 'USD').toUpperCase(),
      packId,
    };
  }

  // 0b. Polar.sh (Standard Webhooks: webhook-id, webhook-timestamp, webhook-signature)
  const polarSig = req.headers.get('webhook-signature');
  const polarId = req.headers.get('webhook-id');
  const polarTs = req.headers.get('webhook-timestamp');
  if (polarSig && polarId && polarTs) {
    const secret = (Deno.env.get('POLAR_WEBHOOK_SECRET') ?? '').trim();
    if (!secret || !(await verifyPolarSignature(secret, polarId, polarTs, polarSig, rawBody))) {
      throw new Error('Invalid Polar webhook signature');
    }
    const evt = JSON.parse(rawBody);
    if (evt.type !== 'order.paid') return null;
    const data = evt.data ?? {};
    if (data.paid === false) return null;
    const subtotalCents = Number(data.subtotal_amount ?? data.net_amount ?? data.amount ?? data.total_amount ?? 0);
    if (subtotalCents < 100) return null;
    const packId = inferPackIdFromAmount(subtotalCents);
    const customer = data.customer ?? {};
    const meta = data.metadata ?? {};
    return {
      provider: 'polar',
      orderId: String(data.id ?? ''),
      userId: String(customer.external_id ?? meta.user_id ?? '').trim(),
      customerEmail: typeof customer.email === 'string' ? customer.email.trim().toLowerCase() : undefined,
      credits: PACK_CREDITS[packId] ?? 5,
      amountCents: subtotalCents,
      currency: String(data.currency ?? 'usd').toUpperCase(),
      packId,
    };
  }

  // 1. Stripe
  const stripeSig = req.headers.get('stripe-signature');
  if (stripeSig) {
    const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '';
    const parts = Object.fromEntries(stripeSig.split(',').map((kv) => kv.split('=')));
    const expected = await hmacHex(secret, `${parts.t}.${rawBody}`, 'SHA-256');
    if (!secret || !parts.v1 || !timingSafeEqual(expected, parts.v1)) {
      throw new Error('Invalid Stripe signature');
    }
    const evt = JSON.parse(rawBody);
    if (evt.type !== 'checkout.session.completed') return null;
    const obj = evt.data.object;
    const amountCents = Number(obj.amount_subtotal ?? obj.amount_total ?? 0);
    const packId = inferPackIdFromAmount(amountCents);
    return {
      provider: 'stripe',
      orderId: String(obj.id),
      userId: String(obj.metadata?.user_id ?? obj.client_reference_id ?? ''),
      credits: PACK_CREDITS[packId] ?? 5,
      amountCents,
      currency: String(obj.currency ?? 'usd').toUpperCase(),
      packId,
    };
  }

  // 2. LemonSqueezy
  const lsSig = req.headers.get('x-signature');
  if (lsSig) {
    const secret = Deno.env.get('LEMONSQUEEZY_WEBHOOK_SECRET') ?? '';
    const expected = await hmacHex(secret, rawBody, 'SHA-256');
    if (!secret || !timingSafeEqual(expected, lsSig)) {
      throw new Error('Invalid LemonSqueezy signature');
    }
    const evt = JSON.parse(rawBody);
    if (evt.meta?.event_name !== 'order_created') return null;
    const custom = evt.meta?.custom_data ?? {};
    const attrs = evt.data?.attributes ?? {};
    if (attrs.status && attrs.status !== 'paid') return null;
    // Always infer pack & credits from verified USD subtotal (before VAT/tax) — never trust URL-passed credit counts
    const verifiedUsdCents = Number(
      attrs.subtotal_usd ?? attrs.total_usd ?? attrs.subtotal ?? attrs.total ?? 0,
    );
    if (verifiedUsdCents < 100) return null;
    const packId = inferPackIdFromAmount(verifiedUsdCents);
    return {
      provider: 'lemonsqueezy',
      orderId: String(evt.data?.id ?? ''),
      userId: String(custom.user_id ?? ''),
      credits: PACK_CREDITS[packId] ?? 5,
      amountCents: verifiedUsdCents,
      currency: 'USD',
      packId,
    };
  }

  // 3. Paystack
  const paystackSig = req.headers.get('x-paystack-signature');
  if (paystackSig) {
    const secret = Deno.env.get('PAYSTACK_SECRET_KEY') ?? '';
    const expected = await hmacHex(secret, rawBody, 'SHA-512');
    if (!secret || !timingSafeEqual(expected, paystackSig)) {
      throw new Error('Invalid Paystack signature');
    }
    const evt = JSON.parse(rawBody);
    if (evt.event !== 'charge.success') return null;
    const data = evt.data ?? {};
    const meta = data.metadata ?? {};
    const packId = meta.pack_id ?? 'starter';
    return {
      provider: 'paystack',
      orderId: String(data.reference ?? data.id ?? ''),
      userId: String(meta.user_id ?? ''),
      credits: Number(meta.credits ?? PACK_CREDITS[packId] ?? 5),
      amountCents: Number(data.amount ?? 0),
      currency: String(data.currency ?? 'NGN').toUpperCase(),
      packId,
    };
  }

  throw new Error('Unrecognized webhook provider');
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const rawBody = await req.text();
    const order = await verifyAndParse(req, rawBody);
    if (!order) {
      return Response.json({ ok: true, ignored: true });
    }
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    let resolvedUserId = order.userId;
    if (!resolvedUserId && order.customerEmail) {
      const { data: matchedProfile } = await supabase
        .from('profiles')
        .select('id')
        .ilike('email', order.customerEmail)
        .limit(1)
        .maybeSingle();
      if (matchedProfile?.id) {
        resolvedUserId = String(matchedProfile.id);
      }
    }

    if (!resolvedUserId) {
      return Response.json({ ok: false, error: 'Missing user_id or matching customer email' }, { status: 400 });
    }

    const { data, error } = await supabase.rpc('grant_purchased_credits', {
      p_user_id: resolvedUserId,
      p_credits: order.credits,
      p_provider: order.provider,
      p_external_order_id: order.orderId,
      p_amount_cents: order.amountCents,
      p_currency: order.currency,
      p_metadata: { pack_id: order.packId },
    });

    if (error) throw error;
    return Response.json({ ok: true, result: data });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Webhook failed';
    return Response.json({ ok: false, error: message }, { status: 400 });
  }
});
