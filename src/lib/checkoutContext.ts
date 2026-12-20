/**
 * Campaign (UTM) + device + anonymous visitor/session context for the checkout journey.
 *
 * Captured when a visitor lands (usually from a paid ad) and kept on this device so it survives sign-in and can
 * be attached to the payment order and to analytics events — for reporting only. It NEVER affects pricing and
 * contains NO personal data: the visitor/session ids are random, not linked to identity.
 *
 *  - visitor_id: a random id kept in localStorage → distinguishes unique visitors (best-effort, per browser).
 *  - session_id: a random id kept in sessionStorage → one per browser session (tab lifetime).
 *  - state:      the Indian state, read from a ?state= or ?utm_term= campaign parameter (for state-wise reports).
 */

export interface CheckoutContext {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  fbclid?: string;
  gclid?: string;
  device?: 'android' | 'ios' | 'desktop';
  state?: string;
  referrer?: string;
  visitor_id?: string;
  session_id?: string;
  at?: number;
}

const KEY = 'edufy_checkout_ctx';
const VISITOR_KEY = 'edufy_visitor_id';
const SESSION_KEY = 'edufy_session_id';
const FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid'] as const;

function local(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}
function session(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function randomId(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  } catch {
    /* fall through */
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** A stable anonymous visitor id for this browser (best-effort; private browsing may reset it). */
export function getVisitorId(): string {
  const s = local();
  try {
    let v = s?.getItem(VISITOR_KEY) || '';
    if (!v) {
      v = randomId();
      s?.setItem(VISITOR_KEY, v);
    }
    return v;
  } catch {
    return randomId();
  }
}

/** A session id for this browser session (resets when the tab/session ends). */
export function getSessionId(): string {
  const s = session();
  try {
    let v = s?.getItem(SESSION_KEY) || '';
    if (!v) {
      v = randomId();
      s?.setItem(SESSION_KEY, v);
    }
    return v;
  } catch {
    return randomId();
  }
}

/** Coarse device class from the user agent (for conversion-by-device reporting). */
export function detectDevice(ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''): 'android' | 'ios' | 'desktop' {
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
  if (/Macintosh/.test(ua) && typeof document !== 'undefined' && 'ontouchend' in document) return 'ios';
  return 'desktop';
}

/** Reads the stored context (merged with the current visitor/session ids). */
export function getCheckoutContext(): CheckoutContext {
  let ctx: CheckoutContext = {};
  try {
    const raw = local()?.getItem(KEY);
    ctx = raw ? (JSON.parse(raw) as CheckoutContext) : {};
  } catch {
    ctx = {};
  }
  ctx.visitor_id = getVisitorId();
  ctx.session_id = getSessionId();
  if (!ctx.device) ctx.device = detectDevice();
  return ctx;
}

/**
 * Captures UTM / click ids / state / device from the current URL, merges with anything already stored
 * (new campaign values overwrite) and persists. Safe to call on every landing-page mount.
 */
export function captureCheckoutContext(): CheckoutContext {
  const ctx = getCheckoutContext();
  try {
    const q = new URLSearchParams(window.location.search);
    let touched = false;
    for (const f of FIELDS) {
      const v = q.get(f);
      if (v) {
        ctx[f] = v.slice(0, 200);
        touched = true;
      }
    }
    const st = q.get('state') || q.get('utm_term');
    if (st) {
      ctx.state = st.slice(0, 60);
      touched = true;
    }
    ctx.device = detectDevice();
    if (!ctx.referrer && typeof document !== 'undefined' && document.referrer) {
      try {
        if (new URL(document.referrer).host !== window.location.host) ctx.referrer = document.referrer.slice(0, 300);
      } catch {
        /* ignore malformed referrer */
      }
    }
    if (touched || !ctx.at) {
      ctx.at = Date.now();
      local()?.setItem(KEY, JSON.stringify(ctx));
    }
  } catch {
    /* storage/URL unavailable: analytics context is best-effort, never blocks checkout */
  }
  return ctx;
}
