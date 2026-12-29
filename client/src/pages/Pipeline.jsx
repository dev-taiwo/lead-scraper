import { useState } from 'react';
import {
  DndContext, DragOverlay, MouseSensor, TouchSensor, closestCenter, pointerWithin,
  useDraggable, useDroppable, useSensor, useSensors,
} from '@dnd-kit/core';
import { CalendarClock, Phone } from 'lucide-react';
import { PRIORITIES, isDue, money, shortDay, stageOf, sumValue } from '../lib/leads';

function CardContent({ lead, onOpen }) {
  const priority = lead.priority || 'medium';
  return (
    <>
      <button type="button" className="link-name" onClick={onOpen}>{lead.name}</button>
      <span className="lead-sub">{lead.niche}, {lead.city}</span>
      {lead.phone && <span className="lead-line"><Phone size={14} />{lead.phone}</span>}
      {lead.next_follow_up && (
        <span className={`lead-line ${isDue(lead) ? 'due' : ''}`}>
          <CalendarClock size={14} />{shortDay(lead.next_follow_up)}{lead.next_step && `: ${lead.next_step}`}
        </span>
      )}
      <span className="lead-foot">
        <span className={`tag tag-${priority}`}>{PRIORITIES[priority]}</span>
        {lead.estimated_value > 0 && <span>{money(lead.estimated_value)}/mo</span>}
      </span>
    </>
  );
}

function LeadCard({ lead, onOpen }) {
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: lead.id });
  return (
    <article ref={setNodeRef} {...listeners} className={`lead-card ${isDragging ? 'dragging' : ''}`}
      onClick={() => onOpen(lead)}>
      <CardContent lead={lead} />
    </article>
  );
}

function Column({ stage, leads, onOpen }) {
  // The whole column is the drop target, so empty stages accept leads too.
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  const value = sumValue(leads);
  return (
    <section ref={setNodeRef} className={`column ${isOver ? 'over' : ''}`} aria-label={stage.name}>
      <header>
        <i style={{ background: stage.color }} />
        <h2>{stage.name}</h2>
        <span className="count">{leads.length}</span>
        {value > 0 && <span className="column-value">{money(value)}</span>}
      </header>
      <div className="column-body">
        {leads.length === 0 && <p className="drop-hint">Drop leads here</p>}
        {leads.map((l) => <LeadCard key={l.id} lead={l} onOpen={onOpen} />)}
      </div>
    </section>
  );
}

const underPointer = (args) => {
  const hits = pointerWithin(args);
  return hits.length ? hits : closestCenter(args);
};

export default function Pipeline({ leads, stages, onMove, onOpen }) {
  const [activeId, setActiveId] = useState(null);
  const active = leads.find((l) => l.id === activeId);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  );

  function handleDragEnd({ active: dragged, over }) {
    setActiveId(null);
    const lead = leads.find((l) => l.id === dragged.id);
    const stage = stages.find((s) => s.id === over?.id);
    if (lead && stage && stageOf(lead, stages).id !== stage.id) onMove(lead, stage);
  }

  return (
    <>
      <h1>Pipeline</h1>
      <DndContext sensors={sensors} collisionDetection={underPointer}
        onDragStart={({ active: a }) => setActiveId(a.id)}
        onDragEnd={handleDragEnd} onDragCancel={() => setActiveId(null)}>
        <div className="board">
          {stages.map((s) => (
            <Column key={s.id} stage={s} onOpen={onOpen}
              leads={leads.filter((l) => stageOf(l, stages).id === s.id)} />
          ))}
        </div>
        <DragOverlay>
          {active && <article className="lead-card lifted"><CardContent lead={active} /></article>}
        </DragOverlay>
      </DndContext>
    </>
  );
}
