import { useState, useEffect, useMemo } from 'react';
import { Users, Phone, Calendar, DollarSign } from 'lucide-react';
import {
  BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid, PieChart, Pie,
} from 'recharts';
import { getStages, getProspects } from '../api';

// ---------- Date helpers ----------
const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(dateStr) {
  if (!dateStr) return null;
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / DAY_MS);
}

function isStale(p) {
  // Stale = last_contacted_at more than 7 days ago, or empty
  if (!p.last_contacted_at) return true;
  return daysAgo(p.last_contacted_at) > 7;
}

function isDueToday(p) {
  // Due = next_follow_up is today or in the past
  if (!p.next_follow_up) return false;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return new Date(p.next_follow_up).getTime() <= today.getTime() + DAY_MS - 1;
}

function shortDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function timeAgo(dateStr) {
  const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const d = Math.floor(hrs / 24);
  return `${d}d ago`;
}

// ---------- Stat Card ----------
function StatCard({ label, value, hint, tone, icon: Icon, onClick }) {
  return (
    <div
      className={`stat-card ${tone ? `stat-${tone}` : ''} ${onClick ? 'clickable' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
    >
      <div className="stat-card-top">
        <div className="stat-value">{value}</div>
        {Icon && <Icon size={20} className="stat-icon" />}
      </div>
      <div className="stat-label">{label}</div>
      {hint && <div className="stat-hint">{hint}</div>}
    </div>
  );
}

// ---------- Bar chart: leads per stage (sorted by stage order) ----------
function StageBarChart({ stages, prospects }) {
  const data = [...stages]
    .sort((a, b) => a.order - b.order)
    .map((s) => ({
      name: s.name,
      color: s.color,
      count: prospects.filter((p) => (p.stage_id || stages[0]?.id) === s.id
        || (p.stage_id === 'new' && s.id === stages[0]?.id)).length,
    }));

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
        <XAxis
          dataKey="name"
          tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
          axisLine={{ stroke: 'var(--border)' }}
          tickLine={false}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
          axisLine={{ stroke: 'var(--border)' }}
          tickLine={false}
        />
        <Tooltip
          cursor={{ fill: 'rgba(255,255,255,0.04)' }}
          contentStyle={{
            background: 'var(--surface-raised)',
            border: '1px solid var(--border-strong)',
            borderRadius: 8,
            color: 'var(--text-primary)',
            fontSize: 13,
          }}
          formatter={(value) => [value, 'Leads']}
        />
        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
          {data.map((d) => <Cell key={d.name} fill={d.color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---------- Line chart: new leads over last 14 days (zero-filled) ----------
function LeadsLineChart({ prospects, days = 14 }) {
  const data = useMemo(() => {
    const buckets = [];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    for (let i = days - 1; i >= 0; i--) {
      const day = new Date(today.getTime() - i * DAY_MS);
      const next = new Date(day.getTime() + DAY_MS);
      const count = prospects.filter((p) => {
        const t = new Date(p.createdAt).getTime();
        return t >= day.getTime() && t < next.getTime();
      }).length;
      buckets.push({
        label: day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        count, // zero-filled: days with no leads are 0, not gaps
      });
    }
    return buckets;
  }, [prospects, days]);

  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -24, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis
          dataKey="label"
          interval="preserveStartEnd"
          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
          axisLine={{ stroke: 'var(--border)' }}
          tickLine={false}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
          axisLine={{ stroke: 'var(--border)' }}
          tickLine={false}
        />
        <Tooltip
          contentStyle={{
            background: 'var(--surface-raised)',
            border: '1px solid var(--border-strong)',
            borderRadius: 8,
            color: 'var(--text-primary)',
            fontSize: 13,
          }}
          formatter={(value) => [value, 'New leads']}
        />
        <Line
          type="monotone"
          dataKey="count"
          stroke="var(--accent)"
          strokeWidth={2}
          dot={{ r: 3, fill: 'var(--accent)' }}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ---------- Donut chart: prospects by priority ----------
const PRIORITY_COLORS = {
  high: 'var(--danger)',
  medium: 'var(--accent)',
  low: 'var(--text-muted)',
};

function PriorityDonut({ prospects }) {
  const data = ['high', 'medium', 'low'].map((p) => ({
    name: p.charAt(0).toUpperCase() + p.slice(1),
    value: prospects.filter((x) => (x.priority || 'medium') === p).length,
    color: PRIORITY_COLORS[p],
  })).filter((d) => d.value > 0);

  return (
    <div className="donut-wrap">
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Tooltip
            contentStyle={{
              background: 'var(--surface-raised)',
              border: '1px solid var(--border-strong)',
              borderRadius: 8,
              color: 'var(--text-primary)',
              fontSize: 13,
            }}
            formatter={(value, name) => [value, name]}
          />
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={58}
            outerRadius={85}
            paddingAngle={2}
            strokeWidth={0}
          >
            {data.map((d) => <Cell key={d.name} fill={d.color} />)}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="donut-center">
        <div className="donut-total">{prospects.length}</div>
        <div className="donut-total-label">leads</div>
      </div>

      {/* Recent activity */}
      <div className="panel activity-card">
        <div className="action-list-header">
          <h3>Recent activity</h3>
          <span className="action-list-sub">last 5 updates</span>
        </div>
        {(() => {
          const recent = prospects
            .filter((p) => p.updatedAt)
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
            .slice(0, 5);
          if (recent.length === 0) {
            return <div className="action-list-empty">No activity yet. Updates will show here once you start working leads.</div>;
          }
          const stageName = (id) => stages.find((s) => s.id === id)?.name || '—';
          return (
            <ul className="activity-items">
              {recent.map((p) => (
                <li key={p.id} className="activity-item">
                  <span className="activity-name">{p.name}</span>
                  <span className="activity-sep">—</span>
                  <span className="activity-time">updated {timeAgo(p.updatedAt)}</span>
                  <span className="activity-sep">—</span>
                  <span className="activity-stage">stage: {stageName(p.stage_id)}</span>
                </li>
              ))}
            </ul>
          );
        })()}
      </div>
    </div>
  );
}

// ---------- Action list ----------
function ActionList({ title, subtitle, prospects, emptyText, metaFn, subFn, onRowClick }) {
  const defaultSub = (p) => `${p.city}${p.phone ? ` · ${p.phone}` : ''}`;
  const sub = subFn || defaultSub;
  return (
    <div className="panel action-list">
      <div className="action-list-header">
        <h3>{title}</h3>
        <span className="action-list-sub">{subtitle}</span>
      </div>
      {prospects.length === 0 ? (
        <div className="action-list-empty">{emptyText}</div>
      ) : (
        <ul className="action-items">
          {prospects.map((p) => (
            <li
              key={p.id}
              className={`action-item ${onRowClick ? 'clickable' : ''}`}
              onClick={onRowClick ? () => onRowClick(p) : undefined}
            >
              <div className="action-item-main">
                <span className="action-item-name">{p.name}</span>
                <span className="action-item-meta">{sub(p)}</span>
              </div>
              <span className="action-item-date">{metaFn(p)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- Dashboard Page ----------
export default function Dashboard({ onGoToScraper, onGoToPipeline }) {
  const [stages, setStages] = useState([]);
  const [prospects, setProspects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState('30'); // '7' | '30' | 'all'
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [s, p] = await Promise.all([getStages(), getProspects()]);
        setStages(s);
        setProspects(p);
      } catch (e) { setError(e.message); }
      setLoading(false);
    })();
  }, []);

  const contactedStage = stages.find((s) => s.name === 'Contacted');

  const chartProspects = useMemo(() => {
    if (range === 'all') return prospects;
    const cutoff = Date.now() - Number(range) * DAY_MS;
    return prospects.filter((p) => new Date(p.createdAt).getTime() >= cutoff);
  }, [prospects, range]);

  const lineDays = useMemo(() => {
    if (range === '7') return 7;
    if (range === '30') return 30;
    // all time: span from oldest lead, min 14, cap 90
    if (!prospects.length) return 14;
    const oldest = Math.min(...prospects.map((p) => new Date(p.createdAt).getTime()));
    const span = Math.ceil((Date.now() - oldest) / DAY_MS) + 1;
    return Math.min(90, Math.max(14, span));
  }, [range, prospects]);

  const stats = useMemo(() => {
    const inContacted = contactedStage
      ? prospects.filter((p) => p.stage_id === contactedStage.id)
      : [];
    const deadIds = stages
      .filter((s) => s.name === 'Closed' || s.name === 'Dead')
      .map((s) => s.id);
    const staleAll = prospects
      .filter((p) => !deadIds.includes(p.stage_id) && isStale(p));
    const openValue = prospects
      .filter((p) => !deadIds.includes(p.stage_id))
      .reduce((sum, p) => sum + (Number(p.estimated_value) || 0), 0);
    const staleLeads = staleAll
      .sort((a, b) => {
        // never-contacted first (oldest), then oldest contact date
        const ta = a.last_contacted_at ? new Date(a.last_contacted_at).getTime() : -Infinity;
        const tb = b.last_contacted_at ? new Date(b.last_contacted_at).getTime() : -Infinity;
        return ta - tb;
      })
      .slice(0, 10);
    const addedThisWeek = prospects.filter((p) => daysAgo(p.createdAt) <= 7);
    const qualified = prospects.filter((p) => p.qualified);
    const qualifiedRate = prospects.length
      ? Math.round((qualified.length / prospects.length) * 100)
      : 0;
    const dueToday = prospects
      .filter(isDueToday)
      .sort((a, b) => new Date(a.next_follow_up) - new Date(b.next_follow_up));
    return { inContacted, staleLeads, staleTotal: staleAll.length, openValue, addedThisWeek, qualifiedRate, dueToday };
  }, [prospects, contactedStage]);

  if (loading) return <div className="pipeline-loading">Loading dashboard…</div>;
  if (error) return <div className="pipeline-error">Error: {error}</div>;

  // Empty state
  if (prospects.length === 0) {
    return (
      <div className="dash-empty">
        <div className="dash-empty-icon">📊</div>
        <h2>Your dashboard will appear here.</h2>
        <p>Scrape some leads to get started.</p>
        <button className="btn-primary" onClick={onGoToScraper}>Go to Lead Scraper →</button>
      </div>
    );
  }

  return (
    <div className="dash-shell">
      <div className="dash-greeting">
        <div className="greeting-line">
          {(() => {
            const h = new Date().getHours();
            return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
          })()}
        </div>
        <div className="greeting-summary">
          {stats.dueToday.length} follow-up{stats.dueToday.length === 1 ? '' : 's'} due
          {' · '}{stats.staleTotal} lead{stats.staleTotal === 1 ? '' : 's'} going stale
          {' · '}${Math.round(stats.openValue).toLocaleString('en-US')} in open pipeline
        </div>
      </div>

      <div className="pipeline-page-header">
        <h1>Command Center</h1>
        <p className="app-subtitle">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Row 1: stat cards */}
      <div className="stat-grid">
        <StatCard
          label="Total leads"
          value={prospects.length}
          hint="All prospects in the system"
          icon={Users}
          onClick={onGoToPipeline}
        />
        <StatCard
          label="Contacted"
          value={prospects.filter((p) => p.last_contacted_at).length}
          hint="Leads with a contact date set"
          icon={Phone}
          onClick={onGoToPipeline}
        />
        <StatCard
          label="Booked"
          value={(() => {
            const booked = stages.find((s) => s.name === 'Booked');
            return booked ? prospects.filter((p) => p.stage_id === booked.id).length : 0;
          })()}
          hint="Calls booked — the one that matters"
          icon={Calendar}
          tone="success"
          onClick={onGoToPipeline}
        />
        <StatCard
          label="Pipeline value"
          value={`$${Math.round(stats.openValue).toLocaleString('en-US')}`}
          hint="Est. monthly value, open leads"
          icon={DollarSign}
          onClick={onGoToPipeline}
        />
      </div>

      {/* Row 2: charts */}
      <div className="chart-row-header">
        <div className="range-toggle">
          {[['7', '7 days'], ['30', '30 days'], ['all', 'All time']].map(([val, label]) => (
            <button
              key={val}
              className={`range-btn ${range === val ? 'active' : ''}`}
              onClick={() => setRange(val)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="chart-grid">
        <div className="panel chart-panel">
          <h3 className="chart-title">Leads per stage</h3>
          <StageBarChart stages={stages} prospects={chartProspects} />
        </div>
        <div className="panel chart-panel">
          <h3 className="chart-title">
            New leads — {range === 'all' ? `last ${lineDays} days` : `last ${range} days`}
          </h3>
          <LeadsLineChart prospects={chartProspects} days={lineDays} />
        </div>
        <div className="panel chart-panel chart-panel-sm">
          <h3 className="chart-title">By priority</h3>
          <PriorityDonut prospects={prospects} />
        </div>
      </div>

      {/* Row 3: action lists */}
      <div className="action-grid">
        <ActionList
          title="Call today"
          subtitle="Follow-up due today or overdue"
          prospects={stats.dueToday}
          emptyText="Nothing due. Go scrape more leads."
          subFn={(p) => [p.phone, p.next_step].filter(Boolean).join(' · ') || '—'}
          metaFn={(p) => `Due ${shortDate(p.next_follow_up)}`}
          onRowClick={onGoToPipeline}
        />
        <ActionList
          title="Going stale"
          subtitle="No contact in 7+ days · open stages only"
          prospects={stats.staleLeads}
          emptyText="No stale leads. Keep it that way."
          subFn={(p) => p.city || '—'}
          metaFn={(p) => (
            <span className="stale-badge">
              {p.last_contacted_at ? `${daysAgo(p.last_contacted_at)}d` : 'never'}
            </span>
          )}
          onRowClick={onGoToPipeline}
        />
      </div>

      {/* Recent activity */}
      <div className="panel activity-card">
        <div className="action-list-header">
          <h3>Recent activity</h3>
          <span className="action-list-sub">last 5 updates</span>
        </div>
        {(() => {
          const recent = prospects
            .filter((p) => p.updatedAt)
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
            .slice(0, 5);
          if (recent.length === 0) {
            return <div className="action-list-empty">No activity yet. Updates will show here once you start working leads.</div>;
          }
          const stageName = (id) => stages.find((s) => s.id === id)?.name || '—';
          return (
            <ul className="activity-items">
              {recent.map((p) => (
                <li key={p.id} className="activity-item">
                  <span className="activity-name">{p.name}</span>
                  <span className="activity-sep">—</span>
                  <span className="activity-time">updated {timeAgo(p.updatedAt)}</span>
                  <span className="activity-sep">—</span>
                  <span className="activity-stage">stage: {stageName(p.stage_id)}</span>
                </li>
              ))}
            </ul>
          );
        })()}
      </div>
    </div>
  );
}
