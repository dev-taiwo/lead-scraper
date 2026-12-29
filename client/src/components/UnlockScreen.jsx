import { useState } from 'react';
import { getStages, setStoredAccessCode } from '../api';

export default function UnlockScreen({ onUnlock }) {
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!code.trim()) return;
    setChecking(true);
    setError(null);
    setStoredAccessCode(code.trim());
    try {
      await getStages();
      onUnlock();
    } catch (err) {
      setError(err.message === 'UNAUTHORIZED'
        ? "That code isn't right. Check it and try again."
        : "Couldn't reach the server. Wait a moment and try again.");
      setChecking(false);
    }
  }

  return (
    <main className="unlock">
      <form className="unlock-card" onSubmit={handleSubmit}>
        <img src="/favicon.svg" alt="" width="40" height="40" />
        <h1>Lead Scraper</h1>
        <label htmlFor="code">Access code</label>
        <input id="code" type="password" value={code} autoFocus autoComplete="current-password"
          aria-invalid={!!error} aria-describedby="code-help"
          onChange={(e) => setCode(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={checking || !code.trim()}>
          {checking ? 'Checking…' : 'Unlock'}
        </button>
        <p id="code-help" className={error ? 'error' : 'hint'} role="status">
          {error || (checking ? 'The server may take up to a minute to wake up.' : '')}
        </p>
      </form>
    </main>
  );
}
