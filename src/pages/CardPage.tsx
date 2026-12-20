import { getCard } from '../cardStore';
import { CardDetail } from '../components/CardDetail';

export function CardPage({ id }: { id: number }) {
  const card = getCard(id);
  return (
    <section>
      <button className="btn ghost" onClick={() => history.back()}>← Voltar</button>
      {card ? <CardDetail card={card} /> : <p>Carta {id} não encontrada no banco local.</p>}
    </section>
  );
}
