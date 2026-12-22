import type { CourseStatus } from '@jaskron/shared';
import { Badge } from '@/components/ui/Badge';

const styles = {
  draft: { variant: 'neutral', label: 'Draft' },
  published: { variant: 'success', label: 'Published' },
  archived: { variant: 'warning', label: 'Archived' },
} as const;

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  return <Badge variant={styles[status].variant}>{styles[status].label}</Badge>;
}
