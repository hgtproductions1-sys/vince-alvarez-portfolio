'use client';

import { useEffect, useState } from 'react';

const formatTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit' });

export function ManilaClock() {
  const [time, setTime] = useState('--:--');

  useEffect(() => {
    const tick = () => setTime(formatTime.format(new Date()));
    tick();
    const interval = window.setInterval(tick, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  return <time dateTime={time === '--:--' ? undefined : `${time}+08:00`}>{time} PHT</time>;
}
