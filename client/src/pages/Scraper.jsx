import { Download, Search } from 'lucide-react';
import ScrapeForm from '../components/ScrapeForm';
import ProspectsTable from '../components/ProspectsTable';
import { NO_FILTERS, downloadCsv, website } from '../lib/leads';

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

function options(leads, key) {
  const seen = new Map();
  leads.forEach((l) => l[key] && !seen.has(l[key].toLowerCase()) && seen.set(l[key].toLowerCase(), l[key]));
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

function RunStatus({ run, stalled, onRetry }) {
  if (!run) return null;
  const what = `${run.niche} in ${run.city}`;
  if (stalled) {
    return (
      <div className="run" role="status">
        <p>Still working on {what}.</p>
        <button type="button" className="btn" onClick={onRetry}>Check again</button>
      </div>
    );
  }
  if (['RUNNING', 'READY'].includes(run.status)) {
    return (
      <div className="run" role="status">
        <p>Searching Google Maps for {what}. This usually takes 30 to 90 seconds.</p>
        <div className="progress" />
      </div>
    );
  }
  if (run.status === 'SUCCEEDED') {
    return (
      <div className="run run-ok" role="status">
        <p><strong>{run.insertedCount} new {run.insertedCount === 1 ? 'lead' : 'leads'}</strong> for {what}.
          {run.skippedCount > 0 && ` ${run.skippedCount} skipped, mostly ones you already have.`}</p>
      </div>
    );
  }
  return <div className="run run-bad" role="alert"><p>The search for {what} didn't finish. Try it again.</p></div>;
}

export default function Scraper({
  leads, stages, run, stalled, busy, filters, onFilters, onStart, onRetry, onOpen, onToggleQualified,
}) {
  const set = (patch) => onFilters({ ...filters, ...patch });
  const q = filters.q.trim().toLowerCase();
  const shown = leads.filter((l) =>
    (!q || [l.name, l.phone, l.address, l.website, l.notes].some((v) => v?.toLowerCase().includes(q)))
    && (!filters.niche || same(l.niche, filters.niche))
    && (!filters.city || same(l.city, filters.city))
    && (!filters.noSite || !website(l)));
  // A search in progress can filter by a niche or city that has no leads yet.
  const withCurrent = (list, value) => (value && !list.some((v) => same(v, value)) ? [...list, value] : list);

  return (
    <>
      <h1>Find leads</h1>
      <ScrapeForm onStart={onStart} busy={busy} />
      <RunStatus run={run} stalled={stalled} onRetry={onRetry} />

      <section className="card results">
        <div className="toolbar">
          <h2>{shown.length === leads.length ? `${leads.length} saved leads` : `${shown.length} of ${leads.length} leads`}</h2>
          <label className="filter-search"><Search size={16} />
            <input type="search" placeholder="Search saved leads" aria-label="Search saved leads"
              value={filters.q} onChange={(e) => set({ q: e.target.value })} /></label>
          <select aria-label="Business type" value={filters.niche} onChange={(e) => set({ niche: e.target.value })}>
            <option value="">All types</option>
            {withCurrent(options(leads, 'niche'), filters.niche).map((n) => <option key={n}>{n}</option>)}
          </select>
          <select aria-label="City" value={filters.city} onChange={(e) => set({ city: e.target.value })}>
            <option value="">All cities</option>
            {withCurrent(options(leads, 'city'), filters.city).map((c) => <option key={c}>{c}</option>)}
          </select>
          <label className="check"><input type="checkbox" checked={filters.noSite}
            onChange={(e) => set({ noSite: e.target.checked })} />No website</label>
          <button type="button" className="btn" disabled={!shown.length} onClick={() => downloadCsv(shown, stages)}>
            <Download size={16} />Export CSV</button>
        </div>
        {shown.length > 0
          ? <ProspectsTable leads={shown} stages={stages} onOpen={onOpen} onToggleQualified={onToggleQualified} />
          : busy
            ? <div className="empty"><p>New leads will appear here when the search finishes.</p></div>
          : leads.length === 0
            ? <div className="empty"><h3>No leads yet</h3><p>Enter a business type and a city above to find your first ones.</p></div>
            : <div className="empty"><h3>No leads match</h3>
                <button type="button" className="btn" onClick={() => onFilters(NO_FILTERS)}>Clear filters</button></div>}
      </section>
    </>
  );
}
