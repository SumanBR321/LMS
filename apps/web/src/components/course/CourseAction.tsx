'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormAlert } from '@/components/auth/FormAlert';
import { ResendVerification } from '@/components/auth/ResendVerification';
import { useSession } from '@/components/auth/SessionProvider';
import { Button } from '@/components/ui/Button';
import { ApiError } from '@/lib/api-client';
import { authErrorMessage } from '@/lib/auth-api';
import { fetchMyCourses, joinFreeCourse } from '@/lib/learning-api';

/** Buy, join for free, or continue: whichever fits this visitor. The API decides what is allowed. */
export function CourseAction({ course }: { course: { id: string; slug: string; pricePaise: number } }) {
  const router = useRouter();
  const { user } = useSession();
  const userId = user?.id;
  const [enrolled, setEnrolled] = React.useState(false);
  const [joining, setJoining] = React.useState(false);
  const [error, setError] = React.useState<unknown>(null);

  React.useEffect(() => {
    if (!userId) return;
    let active = true;
    fetchMyCourses().then(
      (list) => active && setEnrolled(list.some((e) => e.canLearn && e.course.id === course.id)),
      // Without this answer the visitor still gets the normal button, and the API still checks.
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [userId, course.id]);

  if (enrolled) {
    return (
      <Link href={`/learn/${course.slug}`} className="block">
        <Button variant="primary" size="lg" className="w-full">
          Continue learning
        </Button>
      </Link>
    );
  }

  if (course.pricePaise > 0) {
    return (
      <Link href={`/checkout/course/${course.slug}`} className="block">
        <Button variant="primary" size="lg" className="w-full">
          Buy now
        </Button>
      </Link>
    );
  }

  const handleJoin = async () => {
    setError(null);
    setJoining(true);
    try {
      await joinFreeCourse(course.id);
      router.push(`/learn/${course.slug}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/courses/${course.slug}`)}`);
        return;
      }
      setError(err);
      setJoining(false);
    }
  };

  return (
    <div className="space-y-3">
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        loading={joining}
        onClick={() => void handleJoin()}
      >
        Enroll for free
      </Button>
      {error !== null && <FormAlert message={authErrorMessage(error)} className="" />}
      {error instanceof ApiError && error.code === 'EMAIL_NOT_VERIFIED' && user && (
        <ResendVerification email={user.email} />
      )}
    </div>
  );
}
