'use client';

import { FormEvent, useEffect, useState } from 'react';
import { createClient } from '../../lib/supabase/client';
import { LockKeyhole, Users } from 'lucide-react';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [setup, setSetup] = useState(false);
  useEffect(() => { setSetup(new URLSearchParams(window.location.search).get('setup') === 'supabase'); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      window.location.assign('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to sign in. Please try again.');
    } finally { setBusy(false); }
  }

  return <main className="loginShell">
    <section className="loginCard">
      <div className="loginBrand"><div className="loginMark">O</div><div><b>COED ORO 2005</b><small>COMMUNITY PORTAL</small></div></div>
      <div className="loginIcon"><Users size={23}/></div>
      <h1>Administrator sign in</h1>
      <p>Use the email and password assigned to your authorised admin account.</p>
      {setup && <div className="loginAlert">Connect your Supabase project first. Add the project URL and anon key to <code>.env.local</code>, then restart the app.</div>}
      <form onSubmit={submit}>
        <label htmlFor="email">Email address</label>
        <input id="email" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="admin@example.com"/>
        <label htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password"/>
        {error && <div className="loginError">{error}</div>}
        <button type="submit" disabled={busy}><LockKeyhole size={16}/>{busy?'Signing in…':'Sign in securely'}</button>
      </form>
      <small className="loginFoot">Access is restricted to approved COED Oro 2005 Set administrators.</small>
    </section>
  </main>;
}
