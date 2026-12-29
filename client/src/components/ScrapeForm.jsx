import { useState } from 'react';
import { MapPin, Search } from 'lucide-react';

export default function ScrapeForm({ onStart, busy }) {
  const [niche, setNiche] = useState('');
  const [city, setCity] = useState('');
  const [maxResults, setMaxResults] = useState(20);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!niche.trim() || !city.trim()) {
      setError('Enter a business type and a city.');
      return;
    }
    setError(null);
    try {
      await onStart({ niche: niche.trim(), city: city.trim(), maxResults });
    } catch (err) {
      setError(`Couldn't start the search: ${err.message}`);
    }
  }

  return (
    <form className="search" onSubmit={handleSubmit}>
      <div className="search-bar">
        <label className="search-field">
          <span>Business type</span>
          <div><Search size={18} />
            <input type="text" placeholder="Plumbers" value={niche} disabled={busy}
              onChange={(e) => setNiche(e.target.value)} /></div>
        </label>
        <label className="search-field">
          <span>City</span>
          <div><MapPin size={18} />
            <input type="text" placeholder="Indianapolis, IN" value={city} disabled={busy}
              onChange={(e) => setCity(e.target.value)} /></div>
        </label>
        <label className="search-field search-count">
          <span>Results</span>
          <div>
            <select value={maxResults} disabled={busy} onChange={(e) => setMaxResults(Number(e.target.value))}>
              {[5, 10, 20, 30, 50].map((n) => <option key={n} value={n}>Up to {n}</option>)}
            </select>
          </div>
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Searching…' : 'Find leads'}</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
