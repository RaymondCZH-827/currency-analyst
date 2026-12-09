'use client';

import { useEffect, useState } from 'react';

/** Countdown to the next daily rate publication (~13:00 MYT). */
export default function NextPublication() {
  const [label, setLabel] = useState('—');

  useEffect(() => {
    const tick = () => {
      const MYT = 8 * 3600e3;
      const nowMyt = Date.now() + MYT;
      const d = new Date(nowMyt);
      d.setUTCHours(13, 0, 0, 0);
      if (d.getTime() <= nowMyt) d.setUTCDate(d.getUTCDate() + 1);
      const diff = d.getTime() - nowMyt;
      const h = Math.floor(diff / 3600e3);
      const m = Math.floor((diff % 3600e3) / 60e3);
      const s = Math.floor((diff % 60e3) / 1e3);
      const p = (x: number) => String(x).padStart(2, '0');
      setLabel(`${h}h ${p(m)}m ${p(s)}s`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return <span className="font-mono tabular-nums">{label}</span>;
}
