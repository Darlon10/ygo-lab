import { SearchPanel } from '../components/SearchPanel';
import { go } from '../router';

export function SearchPage() {
  return (
    <section>
      <h1>Cartas</h1>
      <SearchPanel onOpen={(c) => go(`carta/${c.id}`)} />
    </section>
  );
}
