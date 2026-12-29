'use client';
import { useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import readXlsxFile from 'read-excel-file';

const CHAPTERS = ['Lagos', 'Kwara', 'Ogun', 'Ondo', 'Oyo', 'Osun', 'Ekiti', 'Kogi', 'Kano', 'FCT'];
type Row = {
  full_name: string; matric_number: string | null; birthday: string | null; chapter: string | null;
  occupation: string | null; location: string | null; phone_e164: string | null;
  executive_role: string | null; email: string | null;
};
const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z]/g, '');
const txt = (v: unknown) => { const s = String(v ?? '').trim(); return s || null; };
const p2 = (n: number | string) => String(n).padStart(2, '0');

function toDate(v: unknown): string | null {
  if (v instanceof Date && !isNaN(+v)) return `${v.getUTCFullYear()}-${p2(v.getUTCMonth() + 1)}-${p2(v.getUTCDate())}`;
  const s = String(v ?? '').trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${p2(m[2])}-${p2(m[3])}`;
  m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/); // day/month/year
  if (m) { let y = +m[3]; if (y < 100) y += y > 30 ? 1900 : 2000; return `${y}-${p2(m[2])}-${p2(m[1])}`; }
  return null;
}
function toPhone(v: unknown): string | null {
  const raw = String(v ?? '').trim();
  const d = raw.replace(/\D/g, '');
  if (d.length < 10) return null;
  if (raw.startsWith('+')) return '+' + d;
  if (d.startsWith('234')) return '+' + d;
  if (d.startsWith('0') && d.length === 11) return '+234' + d.slice(1);
  return '+' + d;
}
function toChapter(s: string | null): string | null {
  if (!s) return null;
  const l = s.toLowerCase();
  if (/fct|abuja/.test(l)) return 'FCT';
  return CHAPTERS.find((c) => l.includes(c.toLowerCase())) ?? s;
}

export default function ImportMembers() {
  const sb = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!
  );
  const [rows, setRows] = useState<Row[]>([]);
  const [info, setInfo] = useState({ total: 0, dup: 0, blank: 0, badDob: 0, other: [] as string[] });
  const [codeStart, setCodeStart] = useState(1);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setMsg(''); setRows([]);
    try {
      const data = await readXlsxFile(f);
      const head = (data[0] ?? []).map(norm);
      const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
      const c = {
        name: col('name', 'fullname'), matric: col('matricnumber', 'matric', 'matricno'),
        dob: col('dob', 'dateofbirth', 'birthday'), state: col('state', 'chapter'),
        occ: col('occupation'), loc: col('location'), phone: col('phone', 'phonenumber', 'whatsapp', 'mobile'),
        role: col('executiverole', 'role'), email: col('email'),
      };
      if (c.name < 0) { setMsg('Could not find a "Name" column in the first row.'); return; }

      const { data: existing, error } = await sb.from('members').select('member_code, matric_number').limit(5000);
      if (error) { setMsg('Could not read members: ' + error.message); return; }
      const have = new Set((existing ?? []).map((m: { matric_number: string | null }) => (m.matric_number ?? '').toLowerCase()).filter(Boolean));
      const maxNo = Math.max(0, ...(existing ?? []).map((m: { member_code: string | null }) => Number(/(\d+)$/.exec(m.member_code ?? '')?.[1] ?? 0)));
      setCodeStart(maxNo + 1);

      let dup = 0, blank = 0, badDob = 0;
      const out: Row[] = []; const seen = new Set<string>(); const other = new Set<string>();
      for (const r of data.slice(1)) {
        const name = txt(r[c.name]);
        if (!name) { blank++; continue; }
        const matric = c.matric >= 0 ? txt(r[c.matric]) : null;
        const k = (matric ?? '').toLowerCase();
        if (k && (have.has(k) || seen.has(k))) { dup++; continue; }
        if (k) seen.add(k);
        const dobRaw = c.dob >= 0 ? r[c.dob] : null;
        const birthday = toDate(dobRaw);
        if (dobRaw && !birthday) badDob++;
        const chapter = toChapter(c.state >= 0 ? txt(r[c.state]) : null);
        if (chapter && !CHAPTERS.includes(chapter)) other.add(chapter);
        out.push({
          full_name: name, matric_number: matric, birthday, chapter,
          occupation: c.occ >= 0 ? txt(r[c.occ]) : null, location: c.loc >= 0 ? txt(r[c.loc]) : null,
          phone_e164: c.phone >= 0 ? toPhone(r[c.phone]) : null,
          executive_role: c.role >= 0 ? txt(r[c.role]) : null, email: c.email >= 0 ? txt(r[c.email]) : null,
        });
      }
      setRows(out);
      setInfo({ total: data.length - 1, dup, blank, badDob, other: [...other] });
    } catch (e) { setMsg('Could not read that file. Please use an .xlsx file. ' + String(e)); }
  }

  async function run() {
    setBusy(true); setMsg('');
    let done = 0;
    for (let i = 0; i < rows.length; i += 100) {
      const batch = rows.slice(i, i + 100).map((r, j) => ({
        ...r, member_code: 'COED-' + String(codeStart + i + j).padStart(3, '0'), status: 'active', whatsapp_opt_in: false,
      }));
      const { error } = await sb.from('members').insert(batch);
      if (error) { setMsg(`Stopped after ${done} members. ${error.message}`); setBusy(false); return; }
      done += batch.length;
    }
    setMsg(`Done. ${done} members imported.`); setRows([]); setBusy(false);
  }

  const box: React.CSSProperties = { background: '#fff', border: '1px solid #e2e8e3', borderRadius: 14, padding: 18, marginBottom: 14 };
  const btn: React.CSSProperties = { background: '#ffc400', color: '#064215', border: 0, borderRadius: 10, padding: '11px 18px', fontWeight: 800, cursor: 'pointer' };
  return (
    <main style={{ maxWidth: 900, margin: '0 auto', padding: 20, fontFamily: 'system-ui, sans-serif', color: '#14231a' }}>
      <a href="/" style={{ color: '#0b5d1e' }}>← Back to dashboard</a>
      <h1 style={{ color: '#064215' }}>Import members from Excel</h1>
      <div style={box}>
        <p style={{ marginTop: 0 }}>Upload an <b>.xlsx</b> file. The first row must be headings. Recognised headings:
          Name, Matric Number, DOB, State, Occupation, Location, Phone (optional), Email (optional), Executive Role (optional).
          Dates are read as day/month/year. Members already in the system (same Matric Number) are skipped.</p>
        <input type="file" accept=".xlsx" onChange={(e) => onFile(e.target.files?.[0])} />
      </div>
      {msg && <div style={{ ...box, background: '#fff3c4' }}>{msg}</div>}
      {rows.length > 0 && (
        <div style={box}>
          <p style={{ marginTop: 0 }}><b>{rows.length}</b> new members ready · {info.dup} already exist (skipped) · {info.blank} blank rows · {info.badDob} dates not understood</p>
          {info.other.length > 0 && <p>States not matching a chapter (kept as typed): {info.other.join(', ')}</p>}
          <div style={{ overflow: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead><tr>{['Name', 'Matric', 'Birthday', 'Chapter', 'Occupation', 'Location', 'Phone'].map((h) => <th key={h} style={{ textAlign: 'left', padding: 6, background: '#f4f6f3' }}>{h}</th>)}</tr></thead>
              <tbody>{rows.slice(0, 8).map((r, i) => (
                <tr key={i}>{[r.full_name, r.matric_number, r.birthday, r.chapter, r.occupation, r.location, r.phone_e164].map((v, j) => <td key={j} style={{ padding: 6, borderTop: '1px solid #e2e8e3' }}>{v ?? '—'}</td>)}</tr>
              ))}</tbody>
            </table>
          </div>
          <p style={{ color: '#5b6b61' }}>Showing the first 8. Check the birthdays and chapters look right, then import.</p>
          <button style={btn} disabled={busy} onClick={run}>{busy ? 'Importing…' : `Import ${rows.length} members`}</button>
        </div>
      )}
    </main>
  );
}
