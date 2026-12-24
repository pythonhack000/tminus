import { useState } from 'react';
import { supabase } from '../lib/supabase';

/** Вход без Телеграма, с мака или из браузера: код приходит от бота. */
export function Door() {
  const [email, setEmail] = useState(''), [code, setCode] = useState('');
  const [sent, setSent] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');

  const attempt = (job, refusal) => async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: failed } = await job();
    setBusy(false);
    if (failed) { console.error('sign-in', failed.message); setError(refusal); }
    return !failed;
  };
  const ask = async e => {
    if (await attempt(() => supabase.functions.invoke('login-code', { body: { email: email.trim() } }), 'Код не ушёл. Проверь почту и интернет.')(e)) setSent(true);
  };
  const enter = async e => {
    if (await attempt(() => supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' }), 'Код не подошёл. Возьми последний из чата.')(e)) location.reload();
  };

  return (
    <form className="door" onSubmit={sent ? enter : ask}>
      {sent
        ? <input key="code" autoFocus required inputMode="numeric" autoComplete="one-time-code" aria-label="Код из Телеграма" placeholder="Код из Телеграма" value={code} onChange={e => setCode(e.target.value)} />
        : <input key="email" autoFocus required type="email" autoComplete="email" aria-label="Почта" placeholder="Почта" value={email} onChange={e => setEmail(e.target.value)} />}
      <button className="btn solid" disabled={busy}>{sent ? 'Войти' : 'Прислать код'}</button>
      {error && <span role="alert">{error}</span>}
      {sent && <button type="button" className="doorback" onClick={() => { setSent(false); setCode(''); setError(''); }}>Другая почта</button>}
    </form>
  );
}
