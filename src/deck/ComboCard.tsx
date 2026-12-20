import type { Combo } from '../db';
import { CardImage } from '../components/CardImage';
import { Markdown } from '../components/Markdown';

export function ComboCard({ combo, onEdit, onDelete, extra, defaultOpen = false }: { combo: Combo; onEdit?: () => void; onDelete?: () => void; extra?: string; defaultOpen?: boolean }) {
  return (
    <details className="combo" open={defaultOpen}>
      <summary>
        <div className="combo-keys">{combo.keys.map((k, i) => <CardImage key={i} id={k} />)}</div>
        <div className="combo-title">
          <strong>{combo.name}</strong>
          <span className="muted small">{combo.keys.length} carta(s){combo.source === 'claude' ? ' · do Claude' : combo.source === 'auto' ? ' · sugestão' : ''}{extra ? ` · ${extra}` : ''}</span>
        </div>
      </summary>
      <div className="combo-body">
        {combo.steps ? <Markdown text={combo.steps} /> : <p className="muted">Sem passos cadastrados.</p>}
        {combo.finalField && (<><h4>Campo final</h4><Markdown text={combo.finalField} /></>)}
        {combo.notes && (<><h4>Observações</h4><Markdown text={combo.notes} /></>)}
        {(onEdit || onDelete) && (
          <div className="row">
            {onEdit && <button className="btn small" onClick={onEdit}>Editar</button>}
            {onDelete && <button className="btn small danger" onClick={onDelete}>Excluir</button>}
          </div>
        )}
      </div>
    </details>
  );
}
