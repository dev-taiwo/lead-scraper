// Follow-up and contact dates are calendar days, stored as midnight UTC.
// Read only the date part, otherwise US time zones show them a day early.
export function parseDay(value) {
  if (!value) return null;
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const toStoredDay = (day) => (day ? `${day}T00:00:00.000Z` : null);

export function startOfToday() {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return t;
}

export const daysSince = (date) => Math.round((startOfToday() - date) / 86400000);

export function shortDay(value) {
  const day = parseDay(value);
  return day ? day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
}

export function isDue(lead) {
  const day = parseDay(lead.next_follow_up);
  return !!day && day <= startOfToday();
}

// Days since the last contact, or since the lead was added if never contacted.
export function idleDays(lead) {
  if (lead.last_contacted_at) return daysSince(parseDay(lead.last_contacted_at));
  const added = new Date(lead.createdAt);
  added.setHours(0, 0, 0, 0);
  return daysSince(added);
}

// Leads whose stage is missing or was deleted belong to the first stage.
export const stageOf = (lead, stages) =>
  stages.find((s) => s.id === lead.stage_id) || stages[0];

export const isOpen = (lead, stages) =>
  !['Closed', 'Dead'].includes(stageOf(lead, stages)?.name);

export const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;

export const sumValue = (leads) =>
  leads.reduce((sum, l) => sum + (Number(l.estimated_value) || 0), 0);

export function website(lead) {
  try {
    const url = new URL(lead.website);
    if (!/^https?:$/.test(url.protocol)) return null;
    return { href: url.href, host: url.hostname.replace(/^www\./, '') };
  } catch {
    return null;
  }
}

export const PRIORITIES = { high: 'High', medium: 'Medium', low: 'Low' };

export function downloadCsv(leads, stages) {
  const columns = [
    ['Name', (l) => l.name], ['Phone', (l) => l.phone], ['Email', (l) => l.email],
    ['Website', (l) => l.website], ['Address', (l) => l.address], ['Rating', (l) => l.rating],
    ['Reviews Count', (l) => l.reviewsCount], ['Niche', (l) => l.niche], ['City', (l) => l.city],
    ['Stage', (l) => stageOf(l, stages)?.name], ['Priority', (l) => l.priority || 'medium'],
    ['Est. Monthly Value', (l) => l.estimated_value],
    ['Last Contacted', (l) => l.last_contacted_at?.slice(0, 10)], ['Next Step', (l) => l.next_step],
    ['Next Follow-up', (l) => l.next_follow_up?.slice(0, 10)], ['Notes', (l) => l.notes],
    ['Qualified', (l) => (l.qualified ? 'Yes' : 'No')],
  ];
  const cell = (v) => {
    const s = String(v ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [
    columns.map(([name]) => name).join(','),
    ...leads.map((l) => columns.map(([, get]) => cell(get(l))).join(',')),
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'leads.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export const NO_FILTERS = { q: '', niche: '', city: '', noSite: false };
