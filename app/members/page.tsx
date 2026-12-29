'use client';
import { useEffect, useMemo, useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';

type M = Record<string, any>;
const CHAPTERS = ['Lagos', 'Kwara', 'Ogun', 'Ondo', 'Oyo', 'Osun', 'Ekiti', 'Kogi', 'Kano', 'FCT', 'Abroad'];
const COLS = 'id, member_code, full_name, matric_number, chapter, occupation, location, phone_e164, email, birthday, executive_role, status, whatsapp_opt_in';
const FIELDS: [string, string][] = [
  ['full_name', 'Full name'], ['matric_number', 'Matric number'], ['phone_e164', 'WhatsApp phone (+234…)'],
  ['email', 'Email'], ['birthday', 'Birthday (YYYY-MM-DD)'], ['occupation', 'Occupation'],
  ['location', 'Location'], ['executive_role', 'Executive role'],
];

const box: React.CSSProperties = { background: '#fff', border: '1px solid #e2e8e3', borderRadius: 14, padding: 16, marginBottom: 14 };
const inp: React.CSSProperties = { width: '100%', padding: 10, border: '1px solid #cfd8d1', borderRadius: 8, font: 'inherit', boxSizing: 'border-box' };
const gold: React.CSSProperties = { background: '#ffc400', color: '#064215', border: 0, borderRadius: 10, padding: '10px 16px', fontWeight: 800, cursor: 'pointer' };
const link: React.CSSProperties = { background: 'none', border: 0, color: '#0b5d1e', cursor: 'pointer', textDecoration: 'underline', font: 'inherit' };

export default function Members() {
  const sb = useMemo(() => createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!), []);
  const [list, setList] = useState<M[]>([]);
  const [q, setQ] = useState('');
  const [chap, setChap] = useState('All');
  const [edit, setEdit] = useState<M | null>(null);
  const [msg, setMsg] = useState('');
  const [show, setShow] = useState(100);

  async function load() {
    const { data, error } = await sb.from('members').select(COLS).order('full_name').limit(3000);
    if (error) setMsg('Could not load members: ' + error.message);
    setList(data ?? []);
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return list.filter((m) => (chap === 'All' || m.chapter === chap) &&
      (!t || [m.full_name, m.matric_number, m.occupation, m.location, m.phone_e164, m.member_code].some((v) => String(v ?? '').toLowerCase().includes(t))));
  }, [list, q, chap]);

  async function save() {
    if (!edit?.full_name?.trim()) { setMsg('Name is required.'); return; }
    const payload: M = { chapter: edit.chapter || null, status: edit.status || 'active', whatsapp_opt_in: !!edit.whatsapp_opt_in };
    FIELDS.forEach(([k]) => { payload[k] = String(edit[k] ?? '').trim() || null; });
    let error;
    if (edit.id) ({ error } = await sb.from('members').update(payload).eq('id', edit.id));
    else {
      const max = Math.max(0, ...list.map((m) => Number(/(\d+)$/.exec(m.member_code ?? '')?.[1] ?? 0)));
      payload.member_code = 'COED-' + String(max + 1).padStart(3, '0');
      ({ error } = await sb.from('members').insert(payload));
    }
    if (error) { setMsg('Not saved: ' + error.message); return; }
    setMsg('Saved.'); setEdit(null); load();
  }

  return (
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: 20, fontFamily: 'system-ui, sans-serif', color: '#14231a' }}>
      <a href="/" style={{ color: '#0b5d1e' }}>← Back to dashboard</a>
      <h1 style={{ color: '#064215' }}>Members</h1>
      <div style={{ ...box, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <input style={{ ...inp, flex: '1 1 220px', width: 'auto' }} placeholder="Search name, matric, occupation, location, phone…" value={q} onChange={(e) => { setQ(e.target.value); setShow(100); }} />
        <select style={{ ...inp, width: 'auto' }} value={chap} onChange={(e) => { setChap(e.target.value); setShow(100); }}>
          <option>All</option>{CHAPTERS.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button style={gold} onClick={() => setEdit({ status: 'active', chapter: 'Lagos' })}>+ Add member</button>
        <a href="/import" style={{ ...link, textDecoration: 'none', border: '1px solid #cfd8d1', borderRadius: 10, padding: '9px 14px' }}>Import from Excel</a>
      </div>
      {msg && <div style={{ ...box, background: '#fff3c4' }}>{msg}</div>}
      <div style={{ ...box, overflow: 'auto' }}>
        <p style={{ marginTop: 0, color: '#5b6b61' }}>{rows.length} of {list.length} members</p>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead><tr>{['Code', 'Name', 'Chapter', 'Role / Occupation', 'Phone', 'WhatsApp OK', ''].map((h) => <th key={h} style={{ textAlign: 'left', padding: 8, background: '#f4f6f3', whiteSpace: 'nowrap' }}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.slice(0, show).map((m) => (
              <tr key={m.id}>
                <td style={{ padding: 8, borderTop: '1px solid #e2e8e3' }}>{m.member_code}</td>
                <td style={{ padding: 8, borderTop: '1px solid #e2e8e3' }}><b>{m.full_name}</b><div style={{ color: '#5b6b61', fontSize: 12 }}>{m.matric_number}</div></td>
                <td style={{ padding: 8, borderTop: '1px solid #e2e8e3' }}>{m.chapter ?? '—'}</td>
                <td style={{ padding: 8, borderTop: '1px solid #e2e8e3' }}>{m.executive_role || m.occupation || '—'}</td>
                <td style={{ padding: 8, borderTop: '1px solid #e2e8e3', whiteSpace: 'nowrap' }}>{m.phone_e164 ?? '—'}</td>
                <td style={{ padding: 8, borderTop: '1px solid #e2e8e3' }}>{m.whatsapp_opt_in ? 'Yes' : 'No'}</td>
                <td style={{ padding: 8, borderTop: '1px solid #e2e8e3', whiteSpace: 'nowrap' }}>
                  <button style={link} onClick={() => setEdit(m)}>Edit</button>
                  {m.phone_e164 && <> · <a style={{ color: '#0b5d1e' }} target="_blank" rel="noreferrer" href={`https://wa.me/${String(m.phone_e164).replace(/\D/g, '')}`}>Chat</a></>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length > show && <p><button style={link} onClick={() => setShow(show + 100)}>Show more</button></p>}
      </div>

      {edit && (
        <div style={{ position: 'fixed', inset: 0, background: '#06421590', display: 'grid', placeItems: 'center', padding: 16, zIndex: 20 }}>
          <div style={{ background: '#fff', borderRadius: 14, padding: 20, width: 'min(100%, 520px)', maxHeight: '90vh', overflow: 'auto', borderTop: '6px solid #ffc400' }}>
            <h3 style={{ marginTop: 0 }}>{edit.id ? 'Edit member' : 'Add member'}</h3>
            {FIELDS.map(([k, label]) => (
              <label key={k} style={{ display: 'block', fontSize: 13, color: '#5b6b61', marginTop: 8 }}>{label}
                <input style={inp} value={edit[k] ?? ''} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />
              </label>
            ))}
            <label style={{ display: 'block', fontSize: 13, color: '#5b6b61', marginTop: 8 }}>Chapter
              <select style={inp} value={edit.chapter ?? ''} onChange={(e) => setEdit({ ...edit, chapter: e.target.value })}>
                {!CHAPTERS.includes(edit.chapter ?? '') && edit.chapter && <option>{edit.chapter}</option>}
                {CHAPTERS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label style={{ display: 'block', fontSize: 13, color: '#5b6b61', marginTop: 8 }}>Status
              <select style={inp} value={edit.status ?? 'active'} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                <option>active</option><option>inactive</option>
              </select>
            </label>
            <label style={{ display: 'block', marginTop: 10 }}>
              <input type="checkbox" checked={!!edit.whatsapp_opt_in} onChange={(e) => setEdit({ ...edit, whatsapp_opt_in: e.target.checked })} /> Agreed to receive WhatsApp messages
            </label>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 16 }}>
              <button style={{ ...link }} onClick={() => setEdit(null)}>Cancel</button>
              <button style={gold} onClick={save}>Save</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
