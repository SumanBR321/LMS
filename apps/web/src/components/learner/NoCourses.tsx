import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Feedback';

export function NoCourses() {
  return (
    <EmptyState
      icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
      title="You have no courses yet"
      description="Courses you buy or join for free will appear here."
      action={
        <Link href="/courses">
          <Button variant="primary" size="md">
            Explore courses
          </Button>
        </Link>
      }
    />
  );
}
