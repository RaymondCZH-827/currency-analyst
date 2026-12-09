'use client';

import { useEffect, useState } from 'react';

export default function MytClock() {
  const [now, setNow] = useState<string>('--:--:--');

  useEffect(() => {
    const tick = () =>
      setNow(
        new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Kuala_Lumpur',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }).format(new Date()),
      );
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <span className="font-mono text-[12px] tabular-nums text-headermuted">
      {now} MYT (UTC+8)
    </span>
  );
}
