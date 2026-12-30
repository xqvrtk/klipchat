/**
 * KlipChat Modular Payment Webhook — Supabase Edge Function (Deno)
 * Supports: Stripe (`checkout.session.completed`),
 *           LemonSqueezy (`order_created`),
 *           Paystack (`charge.success`).
 *
 * Deploy:
 *   supabase functions deploy payment-webhook --no-verify-jwt
 * Secrets:
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 *   STRIPE_WEBHOOK_SECRET | LEMONSQUEEZY_WEBHOOK_SECRET | PAYSTACK_SECRET_KEY
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

interface NormalizedOrder {
  provider: 'stripe' | 'lemonsqueezy' | 'paystack';
  orderId: string;
  userId: string;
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

function inferPackIdFromAmount(amountCents: number): string {
  if (amountCents >= 1800) return 'viral';
  if (amountCents >= 900) return 'creator';
  return 'starter';
}

async function hmacHex(secret: string, payload: string, algo: 'SHA-256' | 'SHA-512' = 'SHA-256'): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: algo }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyAndParse(req: Request, rawBody: string): Promise<NormalizedOrder | null> {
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
    if (!order.userId) {
      return Response.json({ ok: false, error: 'Missing user_id metadata' }, { status: 400 });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data, error } = await supabase.rpc('grant_purchased_credits', {
      p_user_id: order.userId,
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
