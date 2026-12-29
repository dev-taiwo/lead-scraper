import { useState } from 'react';
import { ArrowDown, ArrowUp, Star } from 'lucide-react';
import { stageOf, website } from '../lib/leads';

const SORTS = {
  name: (l) => l.name.toLowerCase(),
  rating: (l) => l.rating,
  reviews: (l) => l.reviewsCount,
};

export default function ProspectsTable({ leads, stages, onOpen, onToggleQualified }) {
  const [sort, setSort] = useState({ key: null, dir: 1 });

  const rows = sort.key
    ? [...leads].sort((a, b) => {
        const [x, y] = [SORTS[sort.key](a), SORTS[sort.key](b)];
        if (x == null || y == null) return (x == null) - (y == null);
        return (x > y ? 1 : x < y ? -1 : 0) * sort.dir;
      })
    : leads;

  const header = (key, label, className) => (
    <th className={className} aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
      <button type="button" className="sort"
        onClick={() => setSort((s) => ({ key, dir: s.key === key ? -s.dir : 1 }))}>
        {label}
        {sort.key === key && (sort.dir === 1 ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}
      </button>
    </th>
  );

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {header('name', 'Business')}
            <th>Phone</th>
            <th>Website</th>
            {header('rating', 'Rating', 'col-md')}
            {header('reviews', 'Reviews', 'col-md')}
            <th className="col-md">Stage</th>
            <th>Qualified</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l) => {
            const site = website(l);
            const stage = stageOf(l, stages);
            return (
              <tr key={l.id}>
                <td className="cell-name">
                  <button type="button" className="link-name" onClick={() => onOpen(l)}>{l.name}</button>
                  <span>{l.address || l.city}</span>
                </td>
                <td className="nowrap">{l.phone ? <a href={`tel:${l.phone}`}>{l.phone}</a> : <span className="muted">None</span>}</td>
                <td className="cell-site">{site
                  ? <a href={site.href} target="_blank" rel="noopener noreferrer">{site.host}</a>
                  : <span className="tag tag-warn">No website</span>}</td>
                <td className="col-md nowrap">{l.rating != null
                  ? <span className="rating"><Star size={14} />{l.rating.toFixed(1)}</span>
                  : <span className="muted">None</span>}</td>
                <td className="col-md">{l.reviewsCount ?? 0}</td>
                <td className="col-md nowrap">{stage && <span className="stage"><i style={{ background: stage.color }} />{stage.name}</span>}</td>
                <td className="cell-check"><input type="checkbox" checked={!!l.qualified}
                  onChange={() => onToggleQualified(l)} aria-label={`Mark ${l.name} as qualified`} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
