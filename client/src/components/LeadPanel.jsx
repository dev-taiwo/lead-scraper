import { useEffect, useRef, useState } from 'react';
import { Globe, Mail, MapPin, Phone, Star, X } from 'lucide-react';
import { updateProspect } from '../api';
import { PRIORITIES, stageOf, toStoredDay, website } from '../lib/leads';

export default function LeadPanel({ lead, stages, onSaved, onClose }) {
  const ref = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({
    stage_id: stageOf(lead, stages)?.id || '',
    priority: lead.priority || 'medium',
    estimated_value: lead.estimated_value ?? 0,
    last_contacted_at: lead.last_contacted_at?.slice(0, 10) || '',
    next_follow_up: lead.next_follow_up?.slice(0, 10) || '',
    next_step: lead.next_step || '',
    notes: lead.notes || '',
  });
  const site = website(lead);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const bind = (key) => ({
    id: `lead-${key}`,
    value: form[key],
    onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })),
  });

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      onSaved(await updateProspect(lead.id, {
        ...form,
        estimated_value: Number(form.estimated_value) || 0,
        last_contacted_at: toStoredDay(form.last_contacted_at),
        next_follow_up: toStoredDay(form.next_follow_up),
      }));
    } catch (err) {
      setError(`Couldn't save: ${err.message}`);
      setSaving(false);
    }
  }

  return (
    <dialog ref={ref} className="lead-panel" aria-labelledby="lead-title"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}>
      <form onSubmit={save}>
        <header>
          <div>
            <h2 id="lead-title">{lead.name}</h2>
            <p>{lead.niche} in {lead.city}</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </header>

        <div className="lead-body">
          <ul className="contact-list">
            <li><Phone size={16} />{lead.phone ? <a href={`tel:${lead.phone}`}>{lead.phone}</a> : 'No phone listed'}</li>
            <li><Globe size={16} />{site ? <a href={site.href} target="_blank" rel="noopener noreferrer">{site.host}</a> : 'No website listed'}</li>
            {lead.email && <li><Mail size={16} /><a href={`mailto:${lead.email}`}>{lead.email}</a></li>}
            {lead.address && <li><MapPin size={16} />{lead.address}</li>}
            {lead.rating != null && <li><Star size={16} />{lead.rating.toFixed(1)} from {lead.reviewsCount || 0} reviews</li>}
          </ul>

          <div className="fields">
            <div className="field"><label htmlFor="lead-stage_id">Stage</label>
              <select {...bind('stage_id')}>{stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <div className="field"><label htmlFor="lead-priority">Priority</label>
              <select {...bind('priority')}>{Object.entries(PRIORITIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <div className="field"><label htmlFor="lead-last_contacted_at">Last contacted</label>
              <input type="date" {...bind('last_contacted_at')} /></div>
            <div className="field"><label htmlFor="lead-next_follow_up">Next follow-up</label>
              <input type="date" {...bind('next_follow_up')} /></div>
            <div className="field wide"><label htmlFor="lead-estimated_value">Estimated monthly value ($)</label>
              <input type="number" min="0" step="any" {...bind('estimated_value')} /></div>
            <div className="field wide"><label htmlFor="lead-next_step">Next step</label>
              <input type="text" placeholder="e.g. Call back Tuesday" {...bind('next_step')} /></div>
            <div className="field wide"><label htmlFor="lead-notes">Notes</label>
              <textarea rows={5} {...bind('notes')} /></div>
          </div>
        </div>

        <footer>
          {error && <p className="error" role="alert">{error}</p>}
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </footer>
      </form>
    </dialog>
  );
}
