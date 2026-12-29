'use client';
import { useEffect, useMemo, useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';

type M = Record<string, any>;
// If your contributions.status column only accepts other words, change these two:
const STATUS_VERIFIED = 'verified';
const DUES = 1000;
const CHAPTERS = ['Lagos', 'Kwara', 'Ogun', 'Ondo', 'Oyo', 'Osun', 'Ekiti', 'Kogi', 'Kano', 'FCT', 'Abroad'];
const naira = (n: number) => '₦' + n.toLocaleString('en-NG');
const box: React.CSSProperties = { background: '#fff', border: '1px solid #e2e8e3', borderRadius: 14, padding: 16, marginBottom: 14 };
const inp: React.CSSProperties = { padding: 10, border: '1px solid #cfd8d1', borderRadius: 8, font: 'inherit' };
const gold: React.CSSProperties = { background: '#ffc400', color: '#064215', border: 0, borderRadius: 8, padding: '7px 12px', fontWeight: 800, cursor: 'pointer' };
const link: React.CSSProperties = { background: 'none', border: 0, color: '#b3261e', cursor: 'pointer', textDecoration: 'underline', font: 'inherit' };

export default function Dues() {
  const sb = useMemo(() => createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!), []);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [chap, setChap] = useState('All');
  const [onlyUnpaid, setOnlyUnpaid] = useState(false);
  const [members, setMembers] = useState<M[]>([]);
  const [paid, setPaid] = useState<Record<string, M>>({});
  const [catId, setCatId] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  async function load() {
    setMsg('');
    const cat = await sb.from('contribution_categories').select('id').eq('name', 'Monthly Dues').maybeSingle();
    if (!cat.data) { setMsg('Category "Monthly Dues" not found, or you do not have finance access.'); return; }
    setCatId(cat.data.id);
    const [mem, con] = await Promise.all([
      sb.from('members').select('id, full_name, chapter, phone_e164, whatsapp_opt_in, status').order('full_name').limit(3000),
      sb.from('contributions').select('id, member_id, amount, verified_at, payment_reference').eq('category_id', cat.data.id).eq('period_month', month + '-01'),
    ]);
    if (mem.error) setMsg('Members: ' + mem.error.message);
    if (con.error) setMsg('Contributions: ' + con.error.message);
    setMembers((mem.data ?? []).filter((m: M) => (m.status ?? 'active') === 'active'));
    const map: Record<string, M> = {};
    (con.data ?? []).forEach((c: M) => { map[c.member_id] = c; });
    setPaid(map);
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [month]);

  async function markPaid(m: M) {
    const ref = window.prompt('Payment reference (optional):', '') ?? null;
    if (ref === null) return;
    const { data: { user } } = await sb.auth.getUser();
    const { error } = await sb.from('contributions').insert({
      member_id: m.id, category_id: catId, amount: DUES, currency: 'NGN', period_month: month + '-01',
      payment_date: new Date().toISOString().slice(0, 10), payment_reference: ref || null,
      status: STATUS_VERIFIED, verified_by: user?.id ?? null, verified_at: new Date().toISOString(),
    });
    if (error) setMsg('Not saved: ' + error.message); else load();
  }
  async function undo(m: M) {
    if (!window.confirm(`Remove the payment for ${m.full_name}?`)) return;
    const { error } = await sb.from('contributions').delete().eq('id', paid[m.id].id);
    if (error) setMsg('Not removed: ' + error.message); else load();
  }

  const label = new Date(month + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const inChap = members.filter((m) => chap === 'All' || m.chapter === chap);
  const isPaid = (m: M) => !!paid[m.id]?.verified_at;
  const nPaid = inChap.filter(isPaid).length;
  const rows = inChap.filter((m) => !onlyUnpaid || !isPaid(m));
  const byChap = CHAPTERS.map((c) => { const l = members.filter((m) => m.chapter === c); return [c, l.filter(isPaid).length, l.length] as const; }).filter((x) => x[2] > 0);

  return (
    <main style={{ maxWidth: 1000, margin: '0 auto', padding: 20, fontFamily: 'system-ui, sans-serif', color: '#14231a' }}>
      <a href="/" style={{ color: '#0b5d1e' }}>← Back to dashboard</a>
      <h1 style={{ color: '#064215' }}>Dues & Contributions</h1>
      <div style={{ ...box, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <input type="month" style={inp} value={month} onChange={(e) => setMonth(e.target.value)} />
        <select style={inp} value={chap} onChange={(e) => setChap(e.target.value)}><option>All</option>{CHAPTERS.map((c) => <option key={c}>{c}</option>)}</select>
        <label><input type="checkbox" checked={onlyUnpaid} onChange={(e) => setOnlyUnpaid(e.target.checked)} /> Unpaid only</label>
      </div>
      {msg && <div style={{ ...box, background: '#fff3c4' }}>{msg}</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 12, marginBottom: 14 }}>
        <div style={box}><small>Collected, {label}</small><div style={{ font: '800 26px system-ui' }}>{naira(nPaid * DUES)}</div></div>
        <div style={box}><small>Target</small><div style={{ font: '800 26px system-ui' }}>{naira(inChap.length * DUES)}</div></div>
        <div style={box}><small>Paid</small><div style={{ font: '800 26px system-ui' }}>{nPaid} / {inChap.length}</div></div>
        <div style={box}><small>Outstanding</small><div style={{ font: '800 26px system-ui' }}>{naira((inChap.length - nPaid) * DUES)}</div></div>
      </div>
      <details style={box}><summary style={{ cursor: 'pointer' }}><b>By chapter</b></summary>
        {byChap.map(([c, p, t]) => <div key={c} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid #e2e8e3' }}><span>{c}</span><span>{p} / {t} paid</span></div>)}
      </details>
      <div style={{ ...box, overflow: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead><tr>{['Member', 'Chapter', 'Status', ''].map((h) => <th key={h} style={{ textAlign: 'left', padding: 8, background: '#f4f6f3' }}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((m) => (
            <tr key={m.id}>
              <td style={{ padding: 8, borderTop: '1px solid #e2e8e3' }}><b>{m.full_name}</b></td>
              <td style={{ padding: 8, borderTop: '1px solid #e2e8e3' }}>{m.chapter ?? '—'}</td>
              <td style={{ padding: 8, borderTop: '1px solid #e2e8e3' }}>
                {isPaid(m) ? <span style={{ background: '#cdf2d4', borderRadius: 99, padding: '3px 10px' }}>Paid{paid[m.id].payment_reference ? ' · ' + paid[m.id].payment_reference : ''}</span>
                  : <span style={{ background: '#fff3c4', borderRadius: 99, padding: '3px 10px' }}>Unpaid</span>}
              </td>
              <td style={{ padding: 8, borderTop: '1px solid #e2e8e3', whiteSpace: 'nowrap' }}>
                {isPaid(m) ? <button style={link} onClick={() => undo(m)}>Undo</button> : (<>
                  <button style={gold} onClick={() => markPaid(m)}>Mark paid</button>{' '}
                  {m.whatsapp_opt_in && m.phone_e164
                    ? <a target="_blank" rel="noreferrer" style={{ color: '#0b5d1e' }} href={`https://wa.me/${String(m.phone_e164).replace(/\D/g, '')}?text=${encodeURIComponent(`Hello ${String(m.full_name).split(' ')[0]}, a friendly reminder that the ${label} COED Oro 2005 monthly dues of ${naira(DUES)} are due. Please send your payment to the Treasurer and share your receipt. Thank you!`)}`}>Remind</a>
                    : <span style={{ color: '#9aa5a0', fontSize: 12 }}>no WhatsApp opt-in</span>}
                </>)}
              </td>
            </tr>
          ))}</tbody>
        </table>
        {!rows.length && <p style={{ color: '#5b6b61' }}>No members to show.</p>}
      </div>
    </main>
  );
}
