import { useCallback, useEffect, useRef, useState } from 'react';
import { Kanban, LayoutDashboard, Lock, Search } from 'lucide-react';
import UnlockScreen from './components/UnlockScreen';
import LeadPanel from './components/LeadPanel';
import Toast from './components/Toast';
import Scraper from './pages/Scraper';
import Pipeline from './pages/Pipeline';
import Dashboard from './pages/Dashboard';
import {
  clearStoredAccessCode, getProspects, getScrapeRun, getScrapeRuns, getStages,
  getStoredAccessCode, startScrape, updateProspect,
} from './api';
import { NO_FILTERS } from './lib/leads';
import './App.css';

const TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'scraper', label: 'Find leads', icon: Search },
  { id: 'pipeline', label: 'Pipeline', icon: Kanban },
];
const POLL_MS = 3000;
const MAX_POLLS = 100;
const isRunning = (run) => ['RUNNING', 'READY'].includes(run?.status);

function Workspace({ onLock }) {
  const [tab, setTab] = useState('dashboard');
  const [stages, setStages] = useState([]);
  const [leads, setLeads] = useState([]);
  const [load, setLoad] = useState('loading'); // loading | ready | error
  const [openLead, setOpenLead] = useState(null);
  const [run, setRun] = useState(null);
  const [stalled, setStalled] = useState(false);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [toast, setToast] = useState(null);
  const pollTimer = useRef(null);
  const toastTimer = useRef(null);

  const notify = useCallback((message) => {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const poll = useCallback((runId) => {
    clearTimeout(pollTimer.current);
    setStalled(false);
    let polls = 0;
    let failures = 0;
    const check = async () => {
      polls += 1;
      try {
        const latest = await getScrapeRun(runId);
        failures = 0;
        if (latest.status === 'SUCCEEDED') setLeads(await getProspects());
        setRun(latest);
        if (!isRunning(latest)) return;
      } catch (err) {
        if (err.message === 'UNAUTHORIZED') { onLock(); return; }
        failures += 1;
      }
      if (polls >= MAX_POLLS || failures >= 3) { setStalled(true); return; }
      pollTimer.current = setTimeout(check, POLL_MS);
    };
    pollTimer.current = setTimeout(check, POLL_MS);
  }, [onLock]);

  const loadAll = useCallback(async () => {
    try {
      const [s, p, runs] = await Promise.all([getStages(), getProspects(), getScrapeRuns()]);
      setStages(s);
      setLeads(p);
      setLoad('ready');
      // Results are only saved when a run is checked, so pick up one left behind by a refresh.
      if (isRunning(runs[0])) { setRun(runs[0]); poll(runs[0].runId); }
    } catch (err) {
      if (err.message === 'UNAUTHORIZED') onLock();
      else setLoad('error');
    }
  }, [onLock, poll]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request resolves
    loadAll();
    return () => { clearTimeout(pollTimer.current); clearTimeout(toastTimer.current); };
  }, [loadAll]);

  const replaceLead = (updated) =>
    setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));

  // Show the change at once and put the old values back if saving fails.
  async function patchLead(lead, patch, message) {
    replaceLead({ ...lead, ...patch });
    try {
      replaceLead(await updateProspect(lead.id, patch));
      if (message) notify(message);
    } catch (err) {
      replaceLead(lead);
      if (err.message === 'UNAUTHORIZED') onLock();
      else notify(`Couldn't save ${lead.name}. Try again.`);
    }
  }

  async function handleStart(search) {
    try {
      const started = await startScrape(search);
      setRun(started);
      setFilters({ ...NO_FILTERS, niche: search.niche, city: search.city });
      poll(started.runId);
    } catch (err) {
      if (err.message === 'UNAUTHORIZED') { onLock(); return; }
      throw err;
    }
  }

  return (
    <div className="app">
      <nav className="sidebar" aria-label="Main">
        <div className="brand"><img src="/favicon.svg" alt="" width="28" height="28" />Lead Scraper</div>
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className="nav-item" aria-current={tab === id ? 'page' : undefined}
            onClick={() => setTab(id)}><Icon size={18} />{label}</button>
        ))}
        <button type="button" className="nav-item nav-lock" onClick={onLock}><Lock size={18} />Lock</button>
      </nav>

      <main className="main">
        {load === 'loading' && <p className="loading" role="status">Loading your leads. The server can take up to a minute to wake up.</p>}
        {load === 'error' && (
          <div className="card empty"><h3>Couldn't load your leads</h3><p>The server didn't respond.</p>
            <button type="button" className="btn btn-primary" onClick={() => { setLoad('loading'); loadAll(); }}>Try again</button></div>
        )}
        {load === 'ready' && tab === 'dashboard' && (
          <Dashboard leads={leads} stages={stages} onOpen={setOpenLead} onFindLeads={() => setTab('scraper')} />
        )}
        {load === 'ready' && tab === 'scraper' && (
          <Scraper leads={leads} stages={stages} run={run} stalled={stalled} busy={isRunning(run)}
            filters={filters} onFilters={setFilters} onStart={handleStart} onRetry={() => poll(run.runId)}
            onOpen={setOpenLead} onToggleQualified={(l) => patchLead(l, { qualified: !l.qualified })} />
        )}
        {load === 'ready' && tab === 'pipeline' && (
          <Pipeline leads={leads} stages={stages} onOpen={setOpenLead}
            onMove={(l, s) => patchLead(l, { stage_id: s.id }, `Moved ${l.name} to ${s.name}`)} />
        )}
      </main>

      {openLead && (
        <LeadPanel key={openLead.id} lead={openLead} stages={stages} onClose={() => setOpenLead(null)}
          onSaved={(updated) => { replaceLead(updated); setOpenLead(null); notify('Saved'); }} />
      )}
      {toast && <Toast message={toast} />}
    </div>
  );
}

export default function App() {
  const [unlocked, setUnlocked] = useState(!!getStoredAccessCode());
  const lock = useCallback(() => { clearStoredAccessCode(); setUnlocked(false); }, []);
  return unlocked ? <Workspace onLock={lock} /> : <UnlockScreen onUnlock={() => setUnlocked(true)} />;
}
