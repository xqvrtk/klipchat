import type { CreditPack } from '../types/klipchat';
import { getStoredReferralCode } from './supabase';

export type PaymentProvider = 'creem' | 'polar' | 'stripe' | 'lemonsqueezy' | 'paystack' | 'demo';

export const CREDIT_PACKS: CreditPack[] = [
  {
    id: 'starter',
    name: 'Starter Pack',
    credits: 5,
    priceUsd: 4.99,
    perExportLabel: '$1.00 / video',
    description: 'Test a week of daily Shorts in 1080p or 4K at 60fps.',
  },
  {
    id: 'creator',
    name: 'Creator Pack',
    credits: 15,
    priceUsd: 9.99,
    perExportLabel: '$0.67 / video',
    badge: 'Most popular',
    description: 'Best for daily posting across Shorts, TikTok, and Reels.',
  },
  {
    id: 'viral',
    name: 'Viral Pack',
    credits: 40,
    priceUsd: 19.99,
    perExportLabel: '$0.50 / video',
    description: 'High-volume batching for multi-channel creators and agencies.',
  },
];

export function getActivePaymentProvider(): PaymentProvider {
  const raw = (import.meta.env.VITE_PAYMENT_PROVIDER as string | undefined)?.toLowerCase();
  if (raw === 'creem' || raw === 'polar' || raw === 'stripe' || raw === 'lemonsqueezy' || raw === 'paystack') {
    return raw;
  }
  return 'demo';
}

function getPackCheckoutBaseUrl(packId: CreditPack['id']): string | undefined {
  if (packId === 'starter') return import.meta.env.VITE_CHECKOUT_URL_STARTER as string | undefined;
  if (packId === 'creator') return import.meta.env.VITE_CHECKOUT_URL_CREATOR as string | undefined;
  return import.meta.env.VITE_CHECKOUT_URL_VIRAL as string | undefined;
}

export interface CheckoutResult {
  mode: 'redirect' | 'demo_granted' | 'error';
  message?: string;
  grantedCredits?: number;
}

/**
 * Modular checkout dispatcher:
 * - If VITE_CHECKOUT_API_ENDPOINT is set, POSTs to create a Stripe / LemonSqueezy / Paystack session.
 * - Else if a static pack checkout URL is configured, appends user_id & referral metadata and redirects.
 * - Else runs in local Demo Sandbox mode so you can test credit top-ups and watermark unlock locally.
 */
export async function launchPackCheckout(params: {
  pack: CreditPack;
  userId: string;
  userEmail: string;
  onDemoGrant?: (pack: CreditPack) => void;
}): Promise<CheckoutResult> {
  const { pack, userId, userEmail, onDemoGrant } = params;
  const provider = getActivePaymentProvider();
  const refCode = getStoredReferralCode();
  const apiEndpoint = import.meta.env.VITE_CHECKOUT_API_ENDPOINT as string | undefined;

  if (apiEndpoint) {
    try {
      const res = await fetch(apiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          pack_id: pack.id,
          credits: pack.credits,
          amount_cents: Math.round(pack.priceUsd * 100),
          user_id: userId,
          email: userEmail,
          referral_code: refCode,
          success_url: `${window.location.origin}/?checkout=success&pack=${pack.id}`,
          cancel_url: `${window.location.origin}/#pricing`,
        }),
      });
      if (!res.ok) throw new Error(`Checkout endpoint returned ${res.status}`);
      const data = (await res.json()) as { checkoutUrl?: string; url?: string };
      const targetUrl = data.checkoutUrl ?? data.url;
      if (!targetUrl) throw new Error('No checkoutUrl returned from endpoint');
      window.location.href = targetUrl;
      return { mode: 'redirect' };
    } catch (err) {
      return {
        mode: 'error',
        message: err instanceof Error ? err.message : 'Unable to start checkout session.',
      };
    }
  }

  const staticUrl = getPackCheckoutBaseUrl(pack.id);
  if (staticUrl) {
    const url = new URL(staticUrl);
    if (provider === 'creem') {
      url.searchParams.set('metadata[user_id]', userId);
      url.searchParams.set('metadata[pack_id]', pack.id);
      if (userEmail) url.searchParams.set('email', userEmail);
    } else if (provider === 'polar') {
      if (userEmail) url.searchParams.set('customer_email', userEmail);
      url.searchParams.set('customer_external_id', userId);
    } else if (provider === 'stripe') {
      url.searchParams.set('client_reference_id', userId);
      if (userEmail) url.searchParams.set('prefilled_email', userEmail);
    } else if (provider === 'lemonsqueezy') {
      url.searchParams.set('checkout[custom][user_id]', userId);
      url.searchParams.set('checkout[custom][pack_id]', pack.id);
      if (userEmail) url.searchParams.set('checkout[email]', userEmail);
    } else if (provider === 'paystack') {
      url.searchParams.set('email', userEmail);
      url.searchParams.set('metadata[user_id]', userId);
      url.searchParams.set('metadata[pack_id]', pack.id);
    }
    if (refCode) url.searchParams.set('ref', refCode);
    window.location.href = url.toString();
    return { mode: 'redirect' };
  }

  // Only grant sandbox credits when explicitly enabled in local dev via VITE_ENABLE_DEMO_CHECKOUT=true
  const demoCheckoutEnabled =
    (import.meta.env.VITE_ENABLE_DEMO_CHECKOUT as string | undefined)?.toLowerCase() === 'true';

  if (demoCheckoutEnabled) {
    onDemoGrant?.(pack);
    return {
      mode: 'demo_granted',
      grantedCredits: pack.credits,
      message: `Sandbox checkout: added ${pack.credits} export credits to your account.`,
    };
  }

  return {
    mode: 'error',
    message:
      'Paid credit pack checkout is activating soon — you can keep exporting free in Studio in the meantime.',
  };
}
