import { useEffect, useState } from 'react';

import { AppText, type AppTextProps } from '@/components/ui';
import { formatDuration } from '@/utils/dates';

import { activeSeconds } from '../metrics';

type Props = Omit<AppTextProps, 'children'> & {
  startedAt: string;
  pausedAt: string | null;
  pausedSeconds: number;
};

/** Live session clock (excludes paused time). Re-renders only itself every second. */
export function ElapsedTime({ startedAt, pausedAt, pausedSeconds, ...textProps }: Props) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (pausedAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [pausedAt]);

  return (
    <AppText {...textProps} style={[{ fontVariant: ['tabular-nums'] }, textProps.style]}>
      {formatDuration(activeSeconds({ startedAt, pausedAt, pausedSeconds }, now))}
    </AppText>
  );
}
