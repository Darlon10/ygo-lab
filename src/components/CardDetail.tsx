import type { ReactNode } from 'react';
import type { Card } from '../db';
import { CardImage } from './CardImage';
import { cardTypeLabel } from '../cardStore';
import { banLabel } from '../util/deckRules';

export function CardDetail({ card, children }: { card: Card; children?: ReactNode }) {
  const rows: Array<[string, string | number | undefined]> = [
    ['Tipo', cardTypeLabel(card)],
    ['Atributo', card.attribute],
    ['Raça', card.race],
    [/xyz/i.test(card.frameType) ? 'Rank' : 'Nível', card.level],
    ['Link', card.linkval],
    ['Escala', card.scale],
    ['ATK', card.atk],
    ['DEF', card.def],
    ['Arquétipo', card.archetype],
    ['Código', card.id]
  ];
  return (
    <div className="card-detail">
      <CardImage id={card.id} size="large" />
      <div className="card-detail-info">
        <h2>{card.name}</h2>
        <p>
          Banlist TCG: <span className={`ban ban-${card.ban ?? 'ok'}`}>{banLabel(card.ban)}</span>
        </p>
        <dl className="stats">
          {rows.filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => (
            <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
        <p className="card-text">{card.desc}</p>
        {card.imageIds.length > 1 && <p className="muted small">Artes alternativas: {card.imageIds.filter((i) => i !== card.id).join(', ')}</p>}
        {children}
      </div>
    </div>
  );
}
