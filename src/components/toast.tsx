import { useEffect, useState } from 'react';

type Msg = { id: number; text: string };
let push: ((t: string) => void) | null = null;

export function toast(text: string) {
  push?.(text);
}

export function ToastHost() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  useEffect(() => {
    push = (text) => {
      const id = Date.now() + Math.random();
      setMsgs((m) => [...m, { id, text }]);
      setTimeout(() => setMsgs((m) => m.filter((x) => x.id !== id)), 3200);
    };
    return () => {
      push = null;
    };
  }, []);
  return (
    <div className="toasts" aria-live="polite">
      {msgs.map((m) => (
        <div key={m.id} className="toast">{m.text}</div>
      ))}
    </div>
  );
}
