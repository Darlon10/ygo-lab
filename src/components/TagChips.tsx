import type { Tag } from '../db';

export const TAGS: Array<{ id: Tag; label: string }> = [
  { id: 'starter', label: 'Starter' },
  { id: 'extender', label: 'Extender' },
  { id: 'handtrap', label: 'Hand trap' },
  { id: 'brick', label: 'Brick' }
];

export function TagBadges({ tags }: { tags: Tag[] }) {
  if (!tags.length) return null;
  return (
    <span className="tag-badges">
      {tags.map((t) => (
        <span key={t} className={`tag tag-${t}`}>{TAGS.find((x) => x.id === t)?.label}</span>
      ))}
    </span>
  );
}

export function TagEditor({ tags, onChange }: { tags: Tag[]; onChange: (t: Tag[]) => void }) {
  return (
    <div className="tag-editor">
      {TAGS.map((t) => {
        const on = tags.includes(t.id);
        return (
          <button key={t.id} className={`chip tag-${t.id} ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => onChange(on ? tags.filter((x) => x !== t.id) : [...tags, t.id])}>
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
