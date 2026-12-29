import { useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { idleDays, isDue, isOpen, money, parseDay, shortDay, stageOf, sumValue } from '../lib/leads';

const tick = { fill: '#949eac', fontSize: 12 };
const axis = { tick, tickLine: false, axisLine: false };
const tooltip = {
  cursor: { fill: 'rgb(255 255 255 / .04)' },
  contentStyle: { background: '#141820', border: '1px solid rgb(16 185 129 / .35)', borderRadius: 8, fontSize: 13 },
  labelStyle: { color: '#f0f2f5' },
  itemStyle: { color: '#34d399' },
};

function LeadList({ title, leads, total, empty, detail, badge, onOpen }) {
  return (
    <section className="card">
      <h2>{title}{total > 0 && <span className="count">{total}</span>}</h2>
      {leads.length === 0 ? <p className="muted">{empty}</p> : (
        <ul className="lead-list">
          {leads.map((l) => (
            <li key={l.id}>
              <div><button type="button" className="link-name" onClick={() => onOpen(l)}>{l.name}</button>
                <span>{detail(l)}</span></div>
              <span className="lead-when">{badge(l)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function newLeadsByDay(leads, days) {
  return Array.from({ length: days }, (_, i) => {
    const day = new Date();
    day.setDate(day.getDate() - (days - 1 - i));
    return {
      label: day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      count: leads.filter((l) => new Date(l.createdAt).toDateString() === day.toDateString()).length,
    };
  });
}

export default function Dashboard({ leads, stages, onOpen, onFindLeads }) {
  const [days, setDays] = useState(30);

  if (leads.length === 0) {
    return (
      <>
        <h1>Dashboard</h1>
        <div className="card empty">
          <h3>No leads yet</h3>
          <p>Find some businesses and your follow-ups and pipeline will show up here.</p>
          <button type="button" className="btn btn-primary" onClick={onFindLeads}>Find leads</button>
        </div>
      </>
    );
  }

  const open = leads.filter((l) => isOpen(l, stages));
  const due = open.filter(isDue).sort((a, b) => parseDay(a.next_follow_up) - parseDay(b.next_follow_up));
  const idle = open.filter((l) => idleDays(l) > 7 && !isDue(l)).sort((a, b) => idleDays(b) - idleDays(a));
  const byStage = stages.map((s) => ({
    name: s.name, color: s.color, count: leads.filter((l) => stageOf(l, stages).id === s.id).length,
  }));
  const booked = byStage.find((s) => s.name === 'Booked')?.count ?? 0;

  return (
    <>
      <h1>Dashboard</h1>
      <dl className="stats card">
        <div><dt>Total leads</dt><dd>{leads.length}</dd></div>
        <div><dt>Contacted</dt><dd>{leads.filter((l) => l.last_contacted_at).length}</dd></div>
        <div><dt>Booked</dt><dd>{booked}</dd></div>
        <div><dt>Open pipeline, monthly</dt><dd>{money(sumValue(open))}</dd></div>
      </dl>

      <div className="grid-2">
        <LeadList title="Call today" leads={due} total={due.length} onOpen={onOpen}
          empty="No follow-ups due. Open a lead to set one."
          detail={(l) => [l.phone, l.next_step].filter(Boolean).join(', ')}
          badge={(l) => <span className="tag tag-warn">Due {shortDay(l.next_follow_up)}</span>} />
        <LeadList title="No contact in over a week" leads={idle.slice(0, 8)} total={idle.length} onOpen={onOpen}
          empty="You're on top of every open lead."
          detail={(l) => [l.phone, l.city].filter(Boolean).join(', ')}
          badge={(l) => (l.last_contacted_at ? `${idleDays(l)} days ago` : 'Never contacted')} />
      </div>

      <div className="grid-2">
        <section className="card">
          <h2>Leads by stage</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byStage} layout="vertical" margin={{ left: 0, right: 16 }}>
              <XAxis type="number" hide allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={84} {...axis} />
              <Tooltip {...tooltip} formatter={(v) => [v, 'Leads']} />
              <Bar dataKey="count" radius={4} barSize={20} label={{ position: 'right', ...tick }}>
                {byStage.map((s) => <Cell key={s.name} fill={s.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>
        <section className="card">
          <div className="card-head">
            <h2>New leads</h2>
            <select aria-label="Time range" value={days} onChange={(e) => setDays(Number(e.target.value))}>
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={newLeadsByDay(leads, days)} margin={{ left: -28, right: 4, top: 8 }}>
              <CartesianGrid stroke="rgb(255 255 255 / .07)" vertical={false} />
              <XAxis dataKey="label" minTickGap={28} {...axis} />
              <YAxis allowDecimals={false} {...axis} />
              <Tooltip {...tooltip} formatter={(v) => [v, 'New leads']} />
              <Bar dataKey="count" fill="#10b981" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>
      </div>
    </>
  );
}
