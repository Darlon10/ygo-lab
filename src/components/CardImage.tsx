import { useEffect, useRef, useState } from 'react';
import { getCachedImage, loadImage } from '../images';
import { getCard } from '../cardStore';

interface Props {
  id: number;
  size?: 'small' | 'large';
  className?: string;
  onClick?: () => void;
  badge?: string | number;
}

/** Imagem da carta: só baixa quando aparece na tela, e só uma vez. */
export function CardImage({ id, size = 'small', className = '', onClick, badge }: Props) {
  const [src, setSrc] = useState<string | undefined>(() => getCachedImage(id, size));
  const ref = useRef<HTMLDivElement>(null);
  const card = getCard(id);

  useEffect(() => {
    setSrc(getCachedImage(id, size));
    if (getCachedImage(id, size)) return;
    const el = ref.current;
    if (!el) return;
    let alive = true;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          obs.disconnect();
          loadImage(id, size).then((u) => alive && setSrc(u)).catch(() => {});
        }
      },
      { rootMargin: '200px' }
    );
    obs.observe(el);
    return () => {
      alive = false;
      obs.disconnect();
    };
  }, [id, size]);

  return (
    <div ref={ref} className={`card-img ${size} ${className}`} onClick={onClick} title={card?.name}>
      {src ? <img src={src} alt={card?.name ?? String(id)} loading="lazy" onError={() => setSrc(undefined)} /> : <span className="card-img-ph">{card?.name ?? id}</span>}
      {badge != null && <span className="card-badge">{badge}</span>}
    </div>
  );
}
