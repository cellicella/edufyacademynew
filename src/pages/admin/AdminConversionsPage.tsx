import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Users, Eye, MousePointerClick, UserPlus, CreditCard, CheckCircle2, IndianRupee, RefreshCcw, Filter } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { formatINR } from '../../utils/currency';

/**
 * Conversion & campaign dashboard for the ₹9 internship funnel. Reads only aggregates from the admin-guarded
 * admin_conversion_overview() RPC (no student personal or payment-sensitive data ever leaves the database).
 * Purchases/revenue come from backend-verified captured payments; clicks are never counted as purchases.
 * Times shown in India Standard Time (Asia/Kolkata).
 */

type Mode = 'real' | 'test' | 'all';

// IST (UTC+5:30, no DST) date helpers for the filters.
const istToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const istDaysAgo = (n: number) => {
  const d = new Date(Date.now() - n * 86400000);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
};
const istStartUtc = (ymd: string) => new Date(`${ymd}T00:00:00+05:30`).toISOString();
const istEndUtc = (ymd: string) => new Date(`${ymd}T23:59:59.999+05:30`).toISOString();

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
const n = (v: unknown) => Number(v || 0);

export const AdminConversionsPage: React.FC = () => {
  const [fromDate, setFromDate] = useState(istDaysAgo(30));
  const [toDate, setToDate] = useState(istToday());
  const [mode, setMode] = useState<Mode>('real');
  const [campaign, setCampaign] = useState<string>('');
  const [spend, setSpend] = useState<string>('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data: res, error: err } = await supabase.rpc('admin_conversion_overview', {
      p_from: istStartUtc(fromDate),
      p_to: istEndUtc(toDate),
      p_mode: mode,
      p_campaign: campaign || null,
      p_spend: spend ? Number(spend) : null,
    });
    if (err) {
      setError(/admin only/i.test(err.message) ? 'Admin access required to view this dashboard.' : err.message);
      setData(null);
    } else {
      setData(res);
    }
    setLoading(false);
  }, [fromDate, toDate, mode, campaign, spend]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const funnel = data?.funnel || {};
  const ps = data?.payment_status || {};
  const traffic = data?.traffic || {};
  const rates = data?.rates || {};
  const campaignList: string[] = useMemo(() => (Array.isArray(data?.campaign_list) ? data.campaign_list : []), [data]);

  const funnelSteps = [
    { key: 'page_views', label: 'Page views', icon: Eye, value: n(funnel.page_views) },
    { key: 'enroll_clicks', label: 'Enroll clicks', icon: MousePointerClick, value: n(funnel.enroll_clicks) },
    { key: 'registrations', label: 'Registrations', icon: UserPlus, value: n(funnel.registrations) },
    { key: 'checkout_initiated', label: 'Checkout initiated', icon: CreditCard, value: n(funnel.checkout_initiated) },
    { key: 'purchases', label: 'Purchases (verified)', icon: CheckCircle2, value: n(funnel.purchases) },
  ];
  const funnelTop = Math.max(1, ...funnelSteps.map((s) => s.value));

  const Tile: React.FC<{ icon: React.ElementType; label: string; value: string; sub?: string; accent?: string }> = ({ icon: Icon, label, value, sub, accent }) => (
    <div className="bg-white p-5 rounded-2xl border border-[#E2E8F0]">
      <div className="flex items-center gap-2 text-xs text-[#64748B]"><Icon className="w-4 h-4" /> {label}</div>
      <div className={`font-display text-2xl font-bold mt-1 tabular-nums ${accent || 'text-[#111827]'}`}>{value}</div>
      {sub && <div className="text-[12px] text-[#64748B] mt-0.5">{sub}</div>}
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#111827]">Conversion & Campaign Dashboard</h1>
        <p className="text-xs text-[#64748B] mt-0.5">
          ₹9 internship funnel · verified payment data · times in IST (Asia/Kolkata)
          {data?.range?.from_ist && <> · showing {data.range.from_ist} → {data.range.to_ist} ({data.range.mode})</>}
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] flex flex-wrap items-end gap-3">
        <label className="text-xs font-semibold text-[#475569]">From
          <input type="date" value={fromDate} max={toDate} onChange={(e) => setFromDate(e.target.value)} className="block mt-1 h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
        </label>
        <label className="text-xs font-semibold text-[#475569]">To
          <input type="date" value={toDate} min={fromDate} max={istToday()} onChange={(e) => setToDate(e.target.value)} className="block mt-1 h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm" />
        </label>
        <label className="text-xs font-semibold text-[#475569]">Data
          <select value={mode} onChange={(e) => setMode(e.target.value as Mode)} className="block mt-1 h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm">
            <option value="real">Real</option>
            <option value="test">Test</option>
            <option value="all">All</option>
          </select>
        </label>
        <label className="text-xs font-semibold text-[#475569]">Campaign
          <select value={campaign} onChange={(e) => setCampaign(e.target.value)} className="block mt-1 h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm min-w-[160px]">
            <option value="">All campaigns</option>
            {campaignList.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-[#475569]">Ad spend (₹, optional)
          <input type="number" min="0" value={spend} onChange={(e) => setSpend(e.target.value)} placeholder="for cost / purchase" className="block mt-1 h-10 px-3 rounded-lg border border-[#CBD5E1] text-sm w-44" />
        </label>
        <button onClick={load} disabled={loading} className="h-10 px-4 rounded-lg bg-[#004AAD] text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60">
          <Filter className="w-4 h-4" /> {loading ? 'Loading…' : 'Apply'}
        </button>
      </div>

      {error && <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-xl p-4">{error}</div>}

      {data && !error && (
        <>
          {/* Headline tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Tile icon={Users} label="Unique visitors" value={n(traffic.unique_visitors).toLocaleString('en-IN')} sub={`${n(traffic.sessions).toLocaleString('en-IN')} sessions`} />
            <Tile icon={CheckCircle2} label="Verified purchases" value={n(funnel.purchases).toLocaleString('en-IN')} sub={`${n(funnel.active_enrollments).toLocaleString('en-IN')} active enrollments`} accent="text-emerald-600" />
            <Tile icon={IndianRupee} label="Revenue (captured)" value={formatINR(n(data.revenue_captured), 2)} sub={`Refunds: ${formatINR(n(data.refunds?.amount), 2)} (${n(data.refunds?.count)})`} accent="text-[#004AAD]" />
            <Tile icon={RefreshCcw} label="Cost / purchase" value={data.cost_per_purchase != null ? formatINR(n(data.cost_per_purchase), 2) : '—'} sub={data.ad_spend != null ? `spend ${formatINR(n(data.ad_spend), 2)}` : 'enter ad spend'} />
          </div>

          {/* Funnel with drop-off */}
          <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0]">
            <h2 className="font-display text-sm font-bold text-[#111827] mb-4">Conversion funnel (drop-off)</h2>
            <div className="space-y-3">
              {funnelSteps.map((s, i) => {
                const prev = i === 0 ? s.value : funnelSteps[i - 1].value;
                const drop = i === 0 || prev === 0 ? 0 : 1 - s.value / prev;
                return (
                  <div key={s.key}>
                    <div className="flex items-center justify-between text-[13px] mb-1">
                      <span className="flex items-center gap-2 text-[#334155] font-medium"><s.icon className="w-4 h-4 text-[#64748B]" />{s.label}</span>
                      <span className="tabular-nums text-[#111827] font-semibold">
                        {s.value.toLocaleString('en-IN')}
                        {i > 0 && <span className="ml-2 text-[12px] text-rose-500">−{pct(drop)}</span>}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#EEF2F7] overflow-hidden">
                      <div className="h-full rounded-full bg-[#5271FF]" style={{ width: `${Math.max(2, Math.round((s.value / funnelTop) * 100))}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 text-[12px] text-[#64748B] flex flex-wrap gap-x-5 gap-y-1">
              <span>View→Purchase: <b className="text-[#111827]">{pct(n(rates.view_to_purchase))}</b></span>
              <span>Click→Register: <b className="text-[#111827]">{pct(n(rates.click_to_register))}</b></span>
              <span>Initiation→Purchase: <b className="text-[#111827]">{pct(n(rates.initiation_to_purchase))}</b></span>
              <span>Enrollments vs captured: <b className="text-[#111827]">{pct(n(rates.enrollment_vs_captured))}</b></span>
            </div>
          </div>

          {/* Payment status classification */}
          <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0]">
            <h2 className="font-display text-sm font-bold text-[#111827] mb-4">Payment status (created orders are only "abandoned" after 30 min)</h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
              {[
                { k: 'pending', label: 'Pending', color: 'text-amber-600' },
                { k: 'abandoned', label: 'Abandoned', color: 'text-orange-600' },
                { k: 'failed', label: 'Failed', color: 'text-rose-600' },
                { k: 'captured', label: 'Captured', color: 'text-emerald-600' },
                { k: 'refunded', label: 'Refunded', color: 'text-slate-500' },
              ].map((c) => (
                <div key={c.k} className="rounded-xl border border-[#EEF2F7] p-4">
                  <div className={`font-display text-2xl font-bold tabular-nums ${c.color}`}>{n(ps[c.k]).toLocaleString('en-IN')}</div>
                  <div className="text-[12px] text-[#64748B] mt-1">{c.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Breakdown tables */}
          <div className="grid lg:grid-cols-2 gap-5">
            <BreakdownTable title="By campaign" rows={data.by_campaign} cols={[['campaign', 'Campaign'], ['initiated', 'Init.'], ['purchases', 'Buys'], ['conversion', 'Conv.'], ['revenue', 'Revenue']]} />
            <BreakdownTable title="By state" rows={data.by_state} cols={[['state', 'State'], ['initiated', 'Init.'], ['purchases', 'Buys'], ['conversion', 'Conv.'], ['revenue', 'Revenue']]} />
            <BreakdownTable title="By language" rows={data.by_language} cols={[['language', 'Language'], ['initiated', 'Init.'], ['purchases', 'Buys'], ['revenue', 'Revenue']]} />
            <BreakdownTable title="By device" rows={data.by_device} cols={[['device', 'Device'], ['initiated', 'Init.'], ['purchases', 'Buys'], ['conversion', 'Conv.']]} />
          </div>

          {/* Mobile vs desktop */}
          {data.mobile_vs_desktop && (
            <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0]">
              <h2 className="font-display text-sm font-bold text-[#111827] mb-3">Mobile vs desktop</h2>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl border border-[#EEF2F7] p-4">
                  <div className="text-[#64748B] text-xs">Mobile</div>
                  <div className="mt-1 text-[#111827]">{n(data.mobile_vs_desktop.mobile_purchases)} / {n(data.mobile_vs_desktop.mobile_initiated)} purchased</div>
                </div>
                <div className="rounded-xl border border-[#EEF2F7] p-4">
                  <div className="text-[#64748B] text-xs">Desktop</div>
                  <div className="mt-1 text-[#111827]">{n(data.mobile_vs_desktop.desktop_purchases)} / {n(data.mobile_vs_desktop.desktop_initiated)} purchased</div>
                </div>
              </div>
            </div>
          )}

          <p className="text-[12px] text-[#64748B]">
            Generated {data.generated_at_ist} IST. Purchases and revenue reflect backend-verified captured payments only;
            button clicks are never counted as purchases. No student personal data is shown.
          </p>
        </>
      )}
    </div>
  );
};

const BreakdownTable: React.FC<{ title: string; rows: any[]; cols: [string, string][] }> = ({ title, rows, cols }) => {
  const list = Array.isArray(rows) ? rows : [];
  const fmt = (key: string, v: any) =>
    key === 'revenue' ? formatINR(Number(v || 0), 0) : key === 'conversion' ? `${Math.round(Number(v || 0) * 1000) / 10}%` : typeof v === 'number' ? v.toLocaleString('en-IN') : String(v ?? '—');
  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
      <div className="px-5 py-3 border-b border-[#E2E8F0]"><h2 className="font-display text-sm font-bold text-[#111827]">{title}</h2></div>
      {list.length === 0 ? (
        <div className="p-6 text-center text-xs text-[#64748B]">No data in this range.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] text-[#64748B]">{cols.map(([, label]) => <th key={label} className="p-3 font-semibold">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {list.map((r, i) => (
                <tr key={i} className="hover:bg-[#F8FAFC]">
                  {cols.map(([key]) => <td key={key} className="p-3 tabular-nums text-[#111827]">{fmt(key, r[key])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
