import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Globe,
  Linkedin,
  MessageCircle,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { courseService } from '../../services/api';
import { supabase } from '../../lib/supabase';
import { Course } from '../../types';
import { useCartWishlist } from '../../context/CartWishlistContext';
import { useAuth } from '../../context/AuthContext';
import { useResumePurchase } from '../../hooks/usePurchaseFlow';
import { CoursePurchaseButton, EnrollNowButton, StickyPurchaseBar } from '../../components/course/CoursePurchase';
import { OfferBar, OfferMarquee, OfferPopup } from '../../components/site/OfferHooks';
import { GoogleCheckoutSignin } from '../../components/site/GoogleCheckoutSignin';
import { captureCheckoutContext } from '../../lib/checkoutContext';
import { track } from '../../lib/track';
import { displayInstructor } from '../../config/leadInstructor';
import { calculateDiscountPercent, formatDuration } from '../../utils/courseUtils';
import { formatINR } from '../../utils/currency';
import { trackViewContent } from '../../lib/metaEvents';
import { useSeo } from '../../lib/seo';

/**
 * Dedicated, conversion-focused landing page for the paid-ad ₹9 internship offer (/how-to-land-your-first-internship).
 * It reuses the real course data (curriculum, instructor, price) and the existing enrollment flow
 * (CoursePurchaseButton / EnrollNowButton → server order → Razorpay → verification). Nothing about the
 * checkout, database or other courses is changed. No invented lessons, credentials or fake scarcity.
 *
 * SEO: this page mirrors the course page's content, so it is noindex (ads, not search, bring traffic here)
 * to avoid duplicate content; the canonical course page stays the indexable one.
 */

const INTERNSHIP_COURSE_ID = 'course-adilo-39nitmwa';
const WHATSAPP_NUMBER = '919118618691';
const WHATSAPP_MESSAGE = 'Hi Edufy Academy, I want to know more about the ₹9 Internship Preparation Course.';
const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`;

const PROBLEMS: { icon: React.ElementType; text: string }[] = [
  { icon: FileText, text: "Don't know how to prepare a professional resume." },
  { icon: Linkedin, text: "Don't know how to optimise their LinkedIn profile." },
  { icon: Target, text: "Don't know where to find internships." },
  { icon: Users, text: "Don't know how to apply effectively." },
  { icon: MessageCircle, text: 'Feel unprepared for interviews.' },
];

const WHY_CHOOSE: { icon: React.ElementType; title: string }[] = [
  { icon: Target, title: 'Practical internship preparation' },
  { icon: FileText, title: 'Resume building' },
  { icon: Linkedin, title: 'LinkedIn optimisation' },
  { icon: Users, title: 'Internship application guidance' },
  { icon: MessageCircle, title: 'Interview preparation' },
  { icon: Sparkles, title: 'Career development tips' },
  { icon: Award, title: 'Certificate of completion' },
];

const FAQS: { q: string; a: string }[] = [
  { q: 'Is the course free or paid?', a: 'It is a paid course. As a limited-time launch offer you get full lifetime access for just ₹9 instead of the regular price of ₹2,499.' },
  { q: 'Why is the price only ₹9?', a: 'It is a special introductory launch offer to help as many students as possible start preparing for internships. It is available for a limited time.' },
  { q: 'What language is the course taught in?', a: 'The course is taught in English.' },
  { q: 'How many lessons are included?', a: 'There are 29 lessons across 7 sections, about 2 hours 12 minutes of content in total.' },
  { q: 'Will I receive a certificate?', a: 'Yes. A Certificate of Completion is issued after you complete all the lessons in the course.' },
  { q: 'How do I access the lessons?', a: 'After your ₹9 payment is confirmed, the course is added to your account instantly. Sign in and open it from your student dashboard on any device.' },
  { q: 'Can I watch the lessons again?', a: 'Yes. You get full access and can re-watch every lesson as many times as you like, at your own pace.' },
  { q: 'Does this course guarantee an internship?', a: 'No. This course teaches you how to prepare and apply with confidence, but it does not guarantee an internship or a job placement.' },
  { q: 'How do I contact support?', a: 'Message us on WhatsApp at +91 91186 18691 and our team will help you.' },
];

const Stat: React.FC<{ icon: React.ElementType; label: string; value: string }> = ({ icon: Icon, label, value }) => (
  <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm">
    <Icon className="w-5 h-5 text-white/80 shrink-0" aria-hidden="true" />
    <div className="leading-tight">
      <div className="text-[15px] font-bold text-white">{value}</div>
      <div className="text-[12px] text-white/70">{label}</div>
    </div>
  </div>
);

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

export const InternshipOfferPage: React.FC = () => {
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  // Genuine first-100 launch counter — backed by real active enrollments (get_internship_offer_status RPC).
  // Fail-safe: if it can't load, the offer is treated as open and no counter is shown (never fabricated).
  const [offer, setOffer] = useState<{ seatsTotal: number; seatsLeft: number; enrolled: number; offerOpen: boolean } | null>(null);
  const navigate = useNavigate();
  const { initiateCourseEnrollment, isEnrolled } = useCartWishlist();
  const { isAuthenticated } = useAuth();

  useSeo({
    title: 'Land Your First Internship — ₹9 Launch Offer | Edufy Academy',
    description: 'Resume, LinkedIn, internship search and interview preparation in 29 video lessons. Full course for a limited-time ₹9. English. Certificate of completion included.',
    robots: 'noindex, follow',
    canonicalPath: null,
    image: course?.thumbnail,
    ld: [],
  });

  useEffect(() => {
    setLoading(true);
    courseService.getCourseById(INTERNSHIP_COURSE_ID).then((data) => {
      setCourse(data);
      if (data?.curriculum?.[0]) setExpanded({ [data.curriculum[0].id]: true });
      setLoading(false);
    });
  }, []);

  // Genuine first-100 offer status from the backend (real enrollment count). Silent on failure.
  useEffect(() => {
    let active = true;
    supabase
      .rpc('get_internship_offer_status')
      .then(({ data, error }) => {
        if (!active || error || !data) return;
        const d = data as { seats_total?: number; seats_left?: number; enrolled?: number; offer_open?: boolean };
        setOffer({
          seatsTotal: Number(d.seats_total ?? 100),
          seatsLeft: Math.max(0, Number(d.seats_left ?? 0)),
          enrolled: Math.max(0, Number(d.enrolled ?? 0)),
          offerOpen: d.offer_open !== false,
        });
      })
      .catch(() => {/* fail-safe: no counter, offer treated as open */});
    return () => { active = false; };
  }, []);

  // Capture campaign (UTM) + device once on landing (survives sign-in, attached to the order) and record an
  // anonymous page view for the conversion dashboard. No personal data is sent.
  useEffect(() => {
    captureCheckoutContext();
    track('page_view', { courseId: INTERNSHIP_COURSE_ID });
  }, []);

  // Record a funnel "registration" when a guest signs in while on this page (anonymous; counts once per session).
  const wasAuthed = useRef(isAuthenticated);
  useEffect(() => {
    if (isAuthenticated && !wasAuthed.current) track('registration', { courseId: INTERNSHIP_COURSE_ID });
    wasAuthed.current = isAuthenticated;
  }, [isAuthenticated]);

  // Guests who tap Enroll are sent to sign in and resumed here afterwards
  useResumePurchase(
    'course',
    course?.id,
    () => (course ? initiateCourseEnrollment(course) : Promise.resolve(false)),
    () => course && navigate(`/learn/${course.id}`)
  );

  const viewKey = useLocation().key;
  useEffect(() => {
    if (loading || !course) return;
    trackViewContent({ id: course.id, title: course.title, category: course.category, price: course.price, isPublished: course.isPublished }, viewKey);
  }, [loading, course, viewKey]);

  const offerOpen = offer ? offer.offerOpen : true;
  const discount = course && offerOpen ? calculateDiscountPercent(course.price, course.originalPrice) : 0;
  const instructor = course ? displayInstructor(course.instructor) : null;
  const outcomes = useMemo(() => (course?.learningOutcomes || []).filter(Boolean), [course]);

  if (loading) {
    return (
      <div className="max-w-[1100px] mx-auto px-5 py-16" aria-busy="true" aria-label="Loading offer">
        <div className="h-10 w-3/4 rounded-xl bg-slate-200 animate-pulse" />
        <div className="mt-4 h-6 w-1/2 rounded bg-slate-100 animate-pulse" />
        <div className="mt-8 h-40 w-full rounded-2xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="max-w-2xl mx-auto px-5 py-24 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#111827]">This offer isn't available right now</h1>
        <Link to="/courses" className="inline-block px-5 py-2.5 text-sm font-semibold text-white bg-[#004AAD] rounded-full">Browse all courses</Link>
      </div>
    );
  }

  const enrolled = isEnrolled(course.id);
  // When the first-100 launch offer is open, show ₹9 with the ₹2,499 strike; once it closes, the backend
  // charges the regular ₹2,499 (enforced in create-order), so the page shows that price with no strike.
  const priceNow = offerOpen ? course.price : course.originalPrice;
  const priceWas = offerOpen ? course.originalPrice : 0;
  const onEnrollClick = () => track('enroll_click', { courseId: INTERNSHIP_COURSE_ID });

  return (
    <div className="pb-28 bg-[#F7F9FC]">
      {offer && !offerOpen && (
        <div className="bg-[#1A1A1A] text-white text-center text-[13.5px] px-4 py-2.5">
          The ₹9 launch offer has ended. This course is now available at its regular price of {formatINR(course.originalPrice)}.
        </div>
      )}
      {offerOpen && <OfferBar course={course} />}
      {offerOpen && <OfferMarquee course={course} />}
      {offerOpen && <OfferPopup course={course} />}
      {/* ── Section 1: Hero ─────────────────────────────────────────────── */}
      <section className="relative overflow-hidden text-white bg-[linear-gradient(135deg,#0A1F44_0%,#004AAD_55%,#5E17EB_120%)]">
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 right-0 w-96 h-96 rounded-full bg-[#5271FF]/30 blur-3xl" />
        <div className="relative max-w-[1100px] mx-auto px-5 sm:px-8 pt-10 pb-12 sm:pt-14 sm:pb-16 grid lg:grid-cols-2 gap-10 items-center">
          <div className="min-w-0">
            {offerOpen && (
              <span className="inline-flex items-center gap-2 h-8 px-3.5 rounded-full bg-[#FFC400] text-[#1A1A1A] text-[12px] font-extrabold tracking-wide uppercase">
                <Sparkles className="w-4 h-4" /> Limited-time launch offer
              </span>
            )}
            <h1 className="mt-5 font-display text-[2rem] sm:text-[2.75rem] font-extrabold leading-[1.08] [text-wrap:balance]">
              Your First Internship Starts With the Right Preparation
            </h1>
            <p className="mt-4 text-[16px] sm:text-[18px] text-white/85 leading-relaxed max-w-xl">
              Learn how to build your resume, optimise LinkedIn, find internship opportunities, prepare for interviews and
              confidently apply — in {course.totalLessons} focused video lessons.
            </p>

            <div className="mt-6 flex items-end gap-3 flex-wrap">
              <span className="font-display text-[56px] leading-none font-extrabold text-white">{formatINR(priceNow)}</span>
              {priceWas > 0 && <span className="pb-2 text-[20px] text-white/60 line-through">{formatINR(priceWas)}</span>}
              {discount > 0 && <span className="pb-2 inline-flex items-center h-7 px-2.5 rounded-lg bg-[#FFC400] text-[#1A1A1A] text-[13px] font-extrabold">{discount}% OFF</span>}
            </div>

            {/* Genuine first-100 launch counter (real enrollments; shown only while the offer is open) */}
            {offerOpen && offer && offer.seatsLeft > 0 && offer.seatsLeft <= offer.seatsTotal && (
              <div className="mt-5 max-w-sm">
                <div className="flex items-center justify-between text-[13px] font-semibold text-white/85">
                  <span>{offer.enrolled} of {offer.seatsTotal} enrolled at {formatINR(course.price)}</span>
                  <span className="text-[#FFC400]">{offer.seatsLeft} spots left</span>
                </div>
                <div className="mt-2 h-2 w-full rounded-full bg-white/15 overflow-hidden" role="progressbar" aria-valuenow={offer.enrolled} aria-valuemin={0} aria-valuemax={offer.seatsTotal} aria-label="Launch offer seats claimed">
                  <div className="h-full rounded-full bg-[#FFC400]" style={{ width: `${Math.min(100, Math.round((offer.enrolled / offer.seatsTotal) * 100))}%` }} />
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-2.5">
              <Stat icon={PlayCircle} value={`${course.totalLessons} lessons`} label="video lessons" />
              <Stat icon={Clock} value={course.durationHours > 0 ? formatDuration(course.durationHours) : '2h 12m'} label="total length" />
              <Stat icon={Award} value="Certificate" label="on completion" />
              <Stat icon={Globe} value={course.language || 'English'} label="language" />
            </div>

            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <span className="contents" onClickCapture={onEnrollClick}>
                <EnrollNowButton course={course} className="w-full sm:w-auto !h-14 !px-8 !text-[16px]" />
              </span>
              <button
                type="button"
                onClick={() => scrollToId('curriculum')}
                className="w-full sm:w-auto h-14 px-7 rounded-full bg-white/10 hover:bg-white/15 border border-white/25 text-white font-bold text-[15px] transition-colors"
              >
                Explore course curriculum
              </button>
            </div>
            <p className="mt-3 text-[13px] text-white/70 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Secure payment · Instant access after payment
            </p>
          </div>

          {/* Price / offer card */}
          <div className="lg:justify-self-end w-full max-w-md">
            <div className="rounded-[24px] bg-white text-[#111827] p-6 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.5)]">
              {course.thumbnail && (
                <img
                  src={course.thumbnail}
                  alt={course.title}
                  width={640}
                  height={360}
                  loading="eager"
                  referrerPolicy="no-referrer"
                  className="mb-5 w-full aspect-video object-cover rounded-2xl ring-1 ring-black/5"
                />
              )}
              <div className="text-[13px] font-bold uppercase tracking-wide text-[#5E17EB]">Complete internship course</div>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="font-display text-[44px] font-extrabold">{formatINR(priceNow)}</span>
                {priceWas > 0 && <span className="text-[18px] text-[#94A3B8] line-through">{formatINR(priceWas)}</span>}
              </div>
              {discount > 0 && <div className="mt-1 text-[14px] font-bold text-emerald-700">You save {formatINR(course.originalPrice - course.price)} ({discount}% off)</div>}
              <ul className="mt-5 space-y-2.5 text-[15px] text-[#334155]">
                {[`${course.totalLessons} video lessons across ${course.curriculum.length} sections`, `${course.durationHours > 0 ? formatDuration(course.durationHours) : '2h 12m'} of content`, 'Certificate of completion', 'Learn on mobile or desktop', 'Lifetime access — re-watch anytime'].map((f) => (
                  <li key={f} className="flex items-start gap-2.5"><CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" /><span>{f}</span></li>
                ))}
              </ul>
              <div className="mt-6 space-y-3">
                <GoogleCheckoutSignin course={course} onSignedIn={() => { void initiateCourseEnrollment(course); }} />
                <span className="contents" onClickCapture={onEnrollClick}>
                  <CoursePurchaseButton course={course} label="Enroll now" fullWidth className="!h-[52px] !text-[16px]" />
                </span>
              </div>
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="mt-3 w-full inline-flex items-center justify-center gap-2 h-11 rounded-full border border-[#CBD5E1] text-[14px] font-semibold text-[#111827] hover:bg-[#F8FAFC]">
                <MessageCircle className="w-4 h-4 text-[#25D366]" /> Ask a question on WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1100px] mx-auto px-5 sm:px-8 space-y-14 py-14">
        {/* ── Section 2: Problem & solution ─────────────────────────────── */}
        <section>
          <h2 className="font-display text-[26px] sm:text-[30px] font-extrabold text-[#111827] text-center">Most students struggle with the same things</h2>
          <p className="mt-2 text-center text-[16px] text-[#64748B] max-w-2xl mx-auto">If any of these sound familiar, this course is built for you.</p>
          <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {PROBLEMS.map((p) => (
              <div key={p.text} className="rounded-2xl bg-white border border-[#E2E8F0] p-5 flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-[#FFF1F2] text-[#E11D48] flex items-center justify-center shrink-0"><p.icon className="w-5 h-5" /></span>
                <p className="text-[15px] text-[#334155] leading-snug">{p.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 rounded-[20px] bg-gradient-to-r from-[#EEF3FF] to-[#F5F0FF] border border-[#D6E2F8] p-6 text-center">
            <p className="text-[17px] font-semibold text-[#111827]">This course walks you through each step — resume, LinkedIn, finding internships, applying and interviewing — so you can apply with confidence.</p>
            <div className="mt-4 flex justify-center"><CoursePurchaseButton course={course} label="Enroll now" /></div>
          </div>
        </section>

        {/* ── Section 3: What you'll learn + curriculum ─────────────────── */}
        {outcomes.length > 0 && (
          <section>
            <h2 className="font-display text-[26px] sm:text-[30px] font-extrabold text-[#111827] text-center">What you'll learn</h2>
            <ul className="mt-8 grid sm:grid-cols-2 gap-3">
              {outcomes.map((o, i) => (
                <li key={i} className="flex items-start gap-3 rounded-2xl bg-white border border-[#EEF2F7] p-4 text-[15px] text-[#1F2937]">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" /><span>{o}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section id="curriculum" className="scroll-mt-24">
          <h2 className="font-display text-[26px] sm:text-[30px] font-extrabold text-[#111827] text-center">Course curriculum</h2>
          <p className="mt-2 text-center text-[15px] text-[#64748B]">
            {course.curriculum.length} sections · {course.totalLessons} lessons
            {course.durationHours > 0 ? ` · ${formatDuration(course.durationHours)} total` : ''}
          </p>
          <div className="mt-7 space-y-3">
            {course.curriculum.map((section, sIdx) => {
              const open = !!expanded[section.id];
              const mins = section.lessons.reduce((a, l) => a + (l.durationMinutes || 0), 0);
              return (
                <div key={section.id} className={`bg-white border rounded-2xl overflow-hidden ${open ? 'border-[#C9D7F2]' : 'border-[#E2E8F0]'}`}>
                  <button type="button" onClick={() => setExpanded((p) => ({ ...p, [section.id]: !p[section.id] }))} aria-expanded={open} className="w-full p-4 flex items-start justify-between gap-3 text-left hover:bg-[#F8FAFC]">
                    <span className="flex items-start gap-3 min-w-0">
                      <span className="mt-0.5 w-7 h-7 shrink-0 rounded-lg bg-[#EEF3FF] text-[#004AAD] text-[12px] font-bold flex items-center justify-center tabular-nums">{sIdx + 1}</span>
                      <span className="font-display text-[15px] font-bold text-[#111827]">{section.title}</span>
                    </span>
                    <span className="flex items-center gap-3 shrink-0">
                      <span className="hidden sm:inline text-[13px] text-[#64748B] tabular-nums">{section.lessons.length} lessons{mins > 0 ? ` · ${mins} min` : ''}</span>
                      <ChevronDown className={`w-5 h-5 text-[#64748B] transition-transform ${open ? 'rotate-180' : ''}`} />
                    </span>
                  </button>
                  {open && (
                    <ul className="divide-y divide-[#EEF2F7]">
                      {section.lessons.map((l) => (
                        <li key={l.id} className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-[14px] text-[#111827]">
                          <span className="flex items-center gap-3 min-w-0"><PlayCircle className="w-4 h-4 text-[#004AAD] shrink-0" /><span className="font-medium">{l.title}</span></span>
                          {l.durationMinutes > 0 && <span className="text-[#64748B] tabular-nums text-[13px] shrink-0">{l.durationMinutes} min</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* ── Section 4: Why choose ─────────────────────────────────────── */}
        <section>
          <h2 className="font-display text-[26px] sm:text-[30px] font-extrabold text-[#111827] text-center">Why choose this course?</h2>
          <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {WHY_CHOOSE.map((w) => (
              <div key={w.title} className="rounded-2xl bg-white border border-[#E2E8F0] p-5 flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-[#EEF3FF] text-[#004AAD] flex items-center justify-center shrink-0"><w.icon className="w-5 h-5" /></span>
                <span className="text-[15px] font-semibold text-[#1F2937]">{w.title}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ── Section 5: Instructor (real data only) ────────────────────── */}
        {instructor && (
          <section className="rounded-[24px] bg-white border border-[#E2E8F0] p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
            <img src={instructor.avatar} alt={instructor.name} width={96} height={96} className="w-24 h-24 rounded-full object-cover ring-4 ring-[#EEF3FF] shrink-0" referrerPolicy="no-referrer" />
            <div>
              <div className="text-[13px] font-bold uppercase tracking-wide text-[#5E17EB]">Your instructor</div>
              <h2 className="mt-1 font-display text-[24px] font-extrabold text-[#111827]">{instructor.name}</h2>
              <p className="mt-1 text-[16px] font-semibold text-[#004AAD]">{instructor.title} · Edufy Academy</p>
              <p className="mt-3 text-[15px] text-[#475569] max-w-xl">Guiding students through practical, step-by-step internship preparation at Edufy Academy.</p>
            </div>
          </section>
        )}

        {/* ── Section 6: Certificate ────────────────────────────────────── */}
        <section className="rounded-[24px] bg-gradient-to-br from-[#0A1F44] to-[#5E17EB] text-white p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
          <span className="w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center shrink-0"><Award className="w-8 h-8 text-[#FFC400]" /></span>
          <div className="text-center sm:text-left">
            <h2 className="font-display text-[24px] font-extrabold">Certificate of Completion</h2>
            <p className="mt-2 text-[15px] text-white/85 max-w-xl">Finish all {course.totalLessons} lessons and Edufy Academy issues your Certificate of Completion — downloadable and shareable on LinkedIn. The certificate is awarded only after you complete the full course.</p>
          </div>
        </section>

        {/* ── Section 7: Offer ──────────────────────────────────────────── */}
        <section className="rounded-[28px] bg-white border-2 border-[#FFC400] p-8 text-center shadow-[0_24px_60px_-30px_rgba(0,74,173,0.4)]">
          <div className="inline-flex items-center gap-2 h-8 px-3.5 rounded-full bg-[#FFF7E0] text-[#92700E] text-[12px] font-extrabold uppercase tracking-wide"><Sparkles className="w-4 h-4" /> {offerOpen ? 'Limited-time launch offer' : 'Enroll today'}</div>
          <div className="mt-5 flex items-end justify-center gap-3">
            <span className="font-display text-[64px] leading-none font-extrabold text-[#111827]">{formatINR(priceNow)}</span>
            {priceWas > 0 && <span className="pb-2 text-[22px] text-[#94A3B8] line-through">{formatINR(priceWas)}</span>}
          </div>
          {discount > 0 && <div className="mt-2 text-[16px] font-bold text-emerald-700">Save {formatINR(course.originalPrice - course.price)} — {discount}% off the regular price</div>}
          {offerOpen && offer && offer.seatsLeft > 0 && (
            <div className="mt-3 text-[14px] font-semibold text-[#92700E]">Only {offer.seatsLeft} of {offer.seatsTotal} launch spots left at {formatINR(course.price)}</div>
          )}
          <div className="mt-7 flex justify-center" onClickCapture={onEnrollClick}><EnrollNowButton course={course} className="!h-14 !px-10 !text-[16px]" /></div>
          <p className="mt-3 text-[13px] text-[#64748B]">Taught in English. This course helps you prepare and apply — it does not guarantee an internship or job placement.</p>
        </section>

        {/* ── Section 8: FAQ ────────────────────────────────────────────── */}
        <section>
          <h2 className="font-display text-[26px] sm:text-[30px] font-extrabold text-[#111827] text-center">Frequently asked questions</h2>
          <div className="mt-8 max-w-2xl mx-auto space-y-3">
            {FAQS.map((f, i) => {
              const open = openFaq === i;
              return (
                <div key={i} className={`bg-white border rounded-2xl overflow-hidden ${open ? 'border-[#C9D7F2]' : 'border-[#E2E8F0]'}`}>
                  <button type="button" onClick={() => setOpenFaq(open ? null : i)} aria-expanded={open} className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#F8FAFC]">
                    <span className="font-semibold text-[15px] text-[#111827]">{f.q}</span>
                    <ChevronDown className={`w-5 h-5 text-[#64748B] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>
                  {open && <div className="px-4 pb-4 -mt-1 text-[15px] text-[#475569] leading-relaxed">{f.a}</div>}
                </div>
              );
            })}
          </div>
        </section>

        {/* Final CTA */}
        <section className="rounded-[28px] bg-[linear-gradient(135deg,#004AAD,#5271FF,#5E17EB)] text-white px-6 py-10 sm:px-12 text-center">
          <h2 className="font-display text-[26px] sm:text-[32px] font-extrabold">Start preparing for your first internship today</h2>
          <p className="mt-3 text-[16px] text-white/85">Full course for {formatINR(priceNow)} · {course.totalLessons} lessons · Certificate of completion</p>
          <div className="mt-7 flex justify-center">{!enrolled && <EnrollNowButton course={course} className="!h-14 !px-10 !text-[16px]" />}
            {enrolled && <CoursePurchaseButton course={course} label="Enroll now" variant="light" />}
          </div>
        </section>
      </div>

      {/* Floating WhatsApp help (offer-specific number) */}
      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with Edufy Academy on WhatsApp about the ₹9 internship course"
        className="fixed left-4 z-40 w-14 h-14 rounded-full bg-[#25D366] text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
        style={{ bottom: 'calc(var(--ed-bottom-bar, 0px) + 1rem)' }}
      >
        <MessageCircle className="w-7 h-7" />
      </a>

      <StickyPurchaseBar course={course} />
    </div>
  );
};
