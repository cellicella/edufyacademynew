/**
 * Lightweight, fire-and-forget funnel tracking for the ₹9 campaign. Sends anonymous events (no personal data)
 * to the server, which stores them de-duplicated. Never blocks or throws — analytics must not affect the page.
 *
 * Dedup strategy (prevents double counting):
 *  - page_view / registration: once per session + path (stable event_id).
 *  - enroll_click: one event per genuine click (unique event_id), guarded against rapid re-fire in-memory.
 */
import { API_BASE_URL } from '../services/api';
import { getCheckoutContext } from './checkoutContext';

export type TrackType = 'page_view' | 'enroll_click' | 'registration';

const sentThisLoad = new Set<string>();

export function track(type: TrackType, opts: { courseId?: string; path?: string } = {}): void {
  try {
    const ctx = getCheckoutContext();
    const path = opts.path || (typeof window !== 'undefined' ? window.location.pathname : '');
    const sessionPart = ctx.session_id || '';
    const base = `${type}:${sessionPart}:${opts.courseId || ''}:${path}`;
    const eventId = type === 'enroll_click' ? `${base}:${Date.now()}:${Math.random().toString(36).slice(2, 7)}` : base;

    // In-memory guard: page_view/registration fire at most once per load; rapid duplicate clicks are ignored.
    const guardKey = type === 'enroll_click' ? `${base}:click` : base;
    if (sentThisLoad.has(guardKey)) return;
    sentThisLoad.add(guardKey);
    if (type === 'enroll_click') {
      // allow the next genuine click after a short window
      setTimeout(() => sentThisLoad.delete(guardKey), 1500);
    }

    const isTest = typeof window !== 'undefined' && /[?&](test|qa)=1(&|$)/.test(window.location.search);
    const body = JSON.stringify({
      event_id: eventId,
      type,
      course_id: opts.courseId || null,
      path,
      is_test: isTest,
      context: {
        utm_source: ctx.utm_source,
        utm_medium: ctx.utm_medium,
        utm_campaign: ctx.utm_campaign,
        utm_term: ctx.utm_term,
        utm_content: ctx.utm_content,
        device: ctx.device,
        state: ctx.state,
        visitor_id: ctx.visitor_id,
        session_id: ctx.session_id,
      },
    });

    const url = `${API_BASE_URL}/track`;
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));
    } else {
      void fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
    }
  } catch {
    /* never affect the page */
  }
}
