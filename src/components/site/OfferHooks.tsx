import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { Course } from '../../types';
import { CoursePurchaseButton } from '../course/CoursePurchase';
import { formatINR } from '../../utils/currency';
import { calculateDiscountPercent } from '../../utils/courseUtils';

/**
 * Conversion hooks for the ₹9 internship landing page (/internship only).
 * - OfferBar: dismissible announcement strip with an Enroll CTA.
 * - OfferMarquee: smooth scrolling highlights (pauses for reduced-motion users).
 * - OfferPopup: ONE offer modal — exit-intent on desktop, a timed fallback on mobile — shown once per
 *   browser and fully dismissible. No fake countdowns or scarcity: only the genuine ₹9 vs ₹2,499 offer.
 * All CTAs reuse the existing enrollment flow (CoursePurchaseButton); nothing about checkout changes.
 */

const seen = (k: string): boolean => {
  try {
    return window.localStorage.getItem(k) === '1';
  } catch {
    return false;
  }
};
const remember = (k: string) => {
  try {
    window.localStorage.setItem(k, '1');
  } catch {
    /* storage unavailable */
  }
};

export const OfferBar: React.FC<{ course: Course }> = ({ course }) => {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="bg-[#FFC400] text-[#1A1A1A]">
      <div className="max-w-[1100px] mx-auto px-4 py-2.5 flex items-center gap-3">
        <Sparkles className="w-5 h-5 shrink-0" aria-hidden="true" />
        <p className="flex-1 min-w-0 text-[13px] sm:text-[14px] font-extrabold leading-snug">
          Limited offer — complete Internship course at just {formatINR(course.price)}
        </p>
        <CoursePurchaseButton course={course} label="Enroll now" size="sm" className="!bg-[#0A1F44] !text-white hover:!bg-[#06163a] shrink-0" />
        <button type="button" onClick={() => setOpen(false)} aria-label="Dismiss offer banner" className="w-8 h-8 rounded-full hover:bg-black/10 flex items-center justify-center shrink-0">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export const OfferMarquee: React.FC<{ course: Course }> = ({ course }) => {
  const parts = [`${formatINR(course.originalPrice)} VALUE COURSE`, `NOW ${formatINR(course.price)}`, 'LIMITED-TIME LAUNCH OFFER', `${course.totalLessons} LESSONS`, 'CERTIFICATE INCLUDED'];
  const text = parts.join('   •   ');
  return (
    <div className="bg-[#0A1F44] text-white overflow-hidden" aria-label="Offer highlights">
      <style>{`@keyframes ed-marq{from{transform:translateX(0)}to{transform:translateX(-50%)}}@media (prefers-reduced-motion:reduce){.ed-marq{animation:none!important;justify-content:center}}`}</style>
      <div className="ed-marq flex w-max py-2" style={{ animation: 'ed-marq 26s linear infinite' }}>
        {[0, 1].map((g) => (
          <span key={g} aria-hidden={g === 1} className="flex">
            {Array.from({ length: 3 }).map((_, j) => (
              <span key={j} className="px-6 text-[12px] font-bold tracking-wide whitespace-nowrap">{text}</span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
};

export const OfferPopup: React.FC<{ course: Course }> = ({ course }) => {
  const KEY = 'edufy.internshipOffer.popup.v1';
  const [open, setOpen] = useState(false);
  const fired = useRef(false);
  const discount = calculateDiscountPercent(course.price, course.originalPrice);

  useEffect(() => {
    if (seen(KEY)) return;
    const show = () => {
      if (fired.current || seen(KEY)) return;
      fired.current = true;
      remember(KEY);
      setOpen(true);
    };
    const timer = window.setTimeout(show, 18000); // mobile / engaged-visitor fallback
    const onLeave = (e: MouseEvent) => {
      if (!e.relatedTarget && e.clientY <= 0) show(); // desktop exit-intent
    };
    document.addEventListener('mouseout', onLeave);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mouseout', onLeave);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="ed-offer-pop-title" className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4" onClick={() => setOpen(false)}>
      <div className="relative w-full max-w-md rounded-[24px] bg-white p-7 sm:p-8 text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] flex items-center justify-center text-[#475569]">
          <X className="w-5 h-5" />
        </button>
        <div className="inline-flex items-center gap-2 h-7 px-3 rounded-full bg-[#FFF7E0] text-[#92700E] text-[11px] font-extrabold uppercase tracking-wide">
          <Sparkles className="w-4 h-4" /> Limited-time launch offer
        </div>
        <h2 id="ed-offer-pop-title" className="mt-4 font-display text-[22px] font-extrabold text-[#111827] leading-tight">
          Wait! Don't miss your internship preparation opportunity
        </h2>
        <div className="mt-4 flex items-end justify-center gap-2.5">
          <span className="font-display text-[44px] leading-none font-extrabold text-[#111827]">{formatINR(course.price)}</span>
          <span className="pb-1.5 text-[18px] text-[#94A3B8] line-through">{formatINR(course.originalPrice)}</span>
          {discount > 0 && <span className="pb-1.5 inline-flex items-center h-6 px-2 rounded-md bg-emerald-50 text-emerald-700 text-[12px] font-bold">{discount}% OFF</span>}
        </div>
        <p className="mt-3 text-[14px] text-[#475569]">{course.totalLessons} lessons · Certificate of completion · Taught in English</p>
        <div className="mt-6">
          <CoursePurchaseButton course={course} label="Enroll now" fullWidth className="!h-[52px] !text-[16px]" />
        </div>
        <button type="button" onClick={() => setOpen(false)} className="mt-3 text-[13px] text-[#94A3B8] hover:text-[#64748B]">No thanks, maybe later</button>
      </div>
    </div>
  );
};
