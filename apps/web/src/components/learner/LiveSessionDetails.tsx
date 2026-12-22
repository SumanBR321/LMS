import { Radio } from 'lucide-react';
import { formatIstDateTime } from '@jaskron/shared';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { LiveSession } from '@/lib/learning-api';

const istPart = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...options }).format(new Date(iso));

export function LiveSessionDetails({ session }: { session: LiveSession }) {
  return (
    <div className="flex items-start gap-3.5">
      <div
        aria-hidden="true"
        className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-[var(--radius-md)] bg-[var(--slate-100)] text-[var(--navy-900)]"
      >
        <span className="text-base leading-none font-semibold tabular-nums">
          {istPart(session.startsAt, { day: '2-digit' })}
        </span>
        <span className="mt-0.5 text-[10px] font-semibold uppercase">
          {istPart(session.startsAt, { month: 'short' })}
        </span>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-[var(--text-heading)]">{session.title}</p>
          {session.isLive && (
            <Badge variant="brand" icon={<Radio className="h-3 w-3" aria-hidden="true" />}>
              Live now
            </Badge>
          )}
        </div>
        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
          {[session.courseTitle, session.instructorName].filter(Boolean).join(' · ')}
        </p>
        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
          {formatIstDateTime(session.startsAt)} IST · {session.durationMin} min
        </p>
      </div>
    </div>
  );
}

/** Only opens secure web addresses, whatever was typed in as the meeting link. */
export function JoinSessionLink({ session, className }: { session: LiveSession; className?: string }) {
  if (!session.joinUrl.startsWith('https://')) return null;
  return (
    <a href={session.joinUrl} target="_blank" rel="noopener noreferrer" className={className}>
      <Button variant={session.isLive ? 'primary' : 'secondary'} size="md" className="w-full">
        {session.isLive ? 'Join session' : 'Meeting link'}
      </Button>
    </a>
  );
}
