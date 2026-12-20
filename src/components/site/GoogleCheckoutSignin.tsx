import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSiteSettings } from '../../context/SettingsContext';
import { prepareGoogle, cancelOneTap, GOOGLE_CLIENT_ID_RE } from '../../lib/googleIdentity';
import { saveIntent } from '../../lib/purchaseIntent';
import { captureCheckoutContext } from '../../lib/checkoutContext';

/**
 * Fast Google sign-in for the ₹9 checkout journey. Shown only to signed-out visitors; it never changes pricing
 * or the Razorpay flow, and payment only ever starts after a successful sign-in.
 *
 * Two modes, chosen automatically and safely:
 *  - In-place (Google Identity Services): used when a Google Web Client ID is configured in Settings → Auth.
 *    The official Google button (and optional One Tap) signs the student in without leaving the page, then
 *    checkout resumes. A passive One Tap sign-in signs them in but does NOT auto-open payment.
 *  - Redirect fallback: used when no Client ID is configured or GIS can't load. Uses the existing, working
 *    Supabase Google OAuth redirect and returns to this page to resume checkout.
 *
 * Existing accounts are linked by verified email by Supabase, so no duplicate student accounts are created.
 */
interface Props {
  course: { id: string; title: string; price: number };
  /** Called after a successful, user-initiated sign-in so the page can continue to Razorpay. */
  onSignedIn: () => void;
  className?: string;
}

export const GoogleCheckoutSignin: React.FC<Props> = ({ course, onSignedIn, className }) => {
  const { isAuthenticated, loginWithGoogleIdToken, loginWithGoogle } = useAuth();
  const { settings } = useSiteSettings();
  const auth = settings.auth;
  const btnRef = useRef<HTMLDivElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [gisRendered, setGisRendered] = useState(false);

  const onSignedInRef = useRef(onSignedIn);
  onSignedInRef.current = onSignedIn;

  const googleEnabled = !!auth?.googleEnabled;
  const hasClientId = !!auth?.googleClientId && GOOGLE_CLIENT_ID_RE.test(auth.googleClientId);

  // In-place Google Identity Services flow (only when a Web Client ID is configured).
  useEffect(() => {
    if (isAuthenticated || !googleEnabled || !hasClientId) return;
    let cancelled = false;
    captureCheckoutContext();

    prepareGoogle(auth.googleClientId, async (credential, nonce, selectBy) => {
      setErr(null);
      setBusy(true);
      const r = await loginWithGoogleIdToken(credential, nonce);
      setBusy(false);
      if (!r.success) {
        setErr(r.error || 'Google sign-in failed. Please try again.');
        return;
      }
      // Continue to payment only for an explicit button click; a passive One Tap just signs in (no auto-charge).
      const fromButton = typeof selectBy === 'string' && selectBy.startsWith('btn');
      if (fromButton) onSignedInRef.current();
    })
      .then((google) => {
        if (cancelled || !btnRef.current) return;
        btnRef.current.innerHTML = '';
        google.accounts.id.renderButton(btnRef.current, {
          type: 'standard',
          theme: 'filled_blue',
          size: 'large',
          shape: 'pill',
          text: auth.googleButtonText || 'continue_with',
          logo_alignment: 'left',
          width: 320,
        });
        setGisRendered(true);
        if (auth.oneTapEnabled) {
          try {
            google.accounts.id.prompt();
          } catch {
            /* One Tap unavailable: the button above still works */
          }
        }
      })
      .catch(() => {
        // GIS blocked or misconfigured → the redirect fallback button is shown instead
        if (!cancelled) setGisRendered(false);
      });

    return () => {
      cancelled = true;
      cancelOneTap();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, googleEnabled, hasClientId, auth?.googleClientId, auth?.oneTapEnabled]);

  if (isAuthenticated || !googleEnabled) return null;

  // Redirect fallback: existing Supabase Google OAuth; returns here with the resume marker so checkout continues.
  const redirectSignin = () => {
    setErr(null);
    captureCheckoutContext();
    saveIntent('course', course.id);
    const next = `${window.location.pathname}?enroll=1`;
    loginWithGoogle(next).then((r) => {
      if (!r.success) setErr(r.error || 'Google sign-in is unavailable right now. Please use email instead.');
    });
  };

  const GoogleGlyph = (
    <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" />
    </svg>
  );

  return (
    <div className={className}>
      {hasClientId ? (
        <div ref={btnRef} className="flex justify-center min-h-[44px]" aria-label="Continue with Google" />
      ) : (
        <button
          type="button"
          onClick={redirectSignin}
          disabled={busy}
          className="w-full inline-flex items-center justify-center gap-2.5 h-12 rounded-full bg-white border border-[#DADCE0] text-[#3C4043] font-semibold text-[15px] hover:bg-[#F8FAFC] transition-colors disabled:opacity-60"
        >
          {GoogleGlyph}
          Continue with Google
        </button>
      )}
      {err && <p className="mt-2 text-[13px] text-red-600 text-center">{err}</p>}
    </div>
  );
};
