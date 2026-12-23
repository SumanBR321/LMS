'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BookOpen, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import { FormAlert } from '@/components/auth/FormAlert';
import { AssignmentPanel } from '@/components/player/AssignmentPanel';
import { usePlayer } from '@/components/player/CoursePlayer';
import { QuizPanel } from '@/components/player/QuizPanel';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';
import { authErrorMessage } from '@/lib/auth-api';
import type { PlayerLesson } from '@/lib/learning-api';

const notReady: Record<PlayerLesson['type'], string> = {
  video: 'This video is not available yet.',
  document: 'This document is not available yet.',
  text: 'This lesson has no text yet.',
  quiz: 'This quiz is not available yet.',
  assignment: 'This assignment is not available yet.',
};

/** Sends /learn/<course> to the lesson the learner should continue with. */
export function ResumeCourse() {
  const router = useRouter();
  const { course, progress } = usePlayer();
  const lessonId = progress.resumeLesson?.id;

  React.useEffect(() => {
    if (lessonId) router.replace(`/learn/${course.slug}/lessons/${lessonId}`);
  }, [course.slug, lessonId, router]);

  if (lessonId) return null;
  return (
    <EmptyState
      icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
      title="No lessons yet"
      description="Lessons will appear here once they are added to this course."
    />
  );
}

export function LessonView({ lessonId }: { lessonId: string }) {
  const { course, progress, markComplete } = usePlayer();
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const lessons = course.modules.flatMap((m) =>
    m.lessons.map((l) => ({ ...l, moduleTitle: m.title })),
  );
  const index = lessons.findIndex((l) => l.id === lessonId);
  const lesson = lessons[index];
  if (!lesson) {
    return (
      <EmptyState
        icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
        title="Lesson not found"
        description="It may have been moved or removed from this course."
        action={
          <Link href={`/learn/${course.slug}`}>
            <Button variant="primary" size="md">
              Continue course
            </Button>
          </Link>
        }
      />
    );
  }
  const previous = lessons[index - 1];
  const next = lessons[index + 1];

  const handleComplete = async () => {
    setError(null);
    setSaving(true);
    try {
      await markComplete(lesson.id);
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {progress.progressPct === 100 && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] border border-[#BBF7D0] bg-[#ECFDF5] px-5 py-4 text-sm font-medium text-[#003D1B]"
        >
          <CheckCircle2 className="h-5 w-5 text-[#0A7C34]" aria-hidden="true" />
          <span>You have completed this course.</span>
        </div>
      )}

      {lesson.hasTask && lesson.type === 'quiz' && (
        <QuizPanel lessonId={lesson.id} onPassed={() => markComplete(lesson.id)} />
      )}
      {lesson.hasTask && lesson.type === 'assignment' && <AssignmentPanel lessonId={lesson.id} />}
      {!lesson.hasTask && !lesson.body && (
        <div className="flex aspect-video flex-col items-center justify-center rounded-[var(--radius-lg)] bg-[var(--navy-950)] px-6 text-center">
          <p className="text-lg font-semibold text-[var(--white)]">{lesson.title}</p>
          <p className="mt-2 text-sm text-[var(--slate-300)]">{notReady[lesson.type]}</p>
        </div>
      )}

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[var(--text-muted)]">{lesson.moduleTitle}</p>
            <h2 className="mt-1 text-xl font-semibold text-[var(--text-heading)]">
              {lesson.title}
            </h2>
          </div>
          {lesson.completed ? (
            <span className="inline-flex h-10 items-center gap-2 text-sm font-semibold text-[#0A7C34]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Completed
            </span>
          ) : lesson.hasTask ? (
            <span className="text-sm text-[var(--text-secondary)]">
              Pass the {lesson.type} to complete this lesson
            </span>
          ) : (
            <Button variant="primary" size="md" loading={saving} onClick={() => void handleComplete()}>
              Mark complete
            </Button>
          )}
        </div>
        {error && <FormAlert message={error} className="mt-4" />}

        {lesson.body && (
          <p className="mt-5 max-w-[70ch] whitespace-pre-line text-base leading-7 text-[var(--text-body)]">
            {lesson.body}
          </p>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
          {previous ? (
            <Link href={`/learn/${course.slug}/lessons/${previous.id}`}>
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<ChevronLeft className="h-4 w-4" aria-hidden="true" />}
              >
                Previous lesson
              </Button>
            </Link>
          ) : (
            <span />
          )}
          <Link href={next ? `/learn/${course.slug}/lessons/${next.id}` : '/my-courses'}>
            <Button variant="secondary" size="sm">
              <span className="inline-flex items-center gap-1">
                {next ? 'Next lesson' : 'Back to My Courses'}
                {next && <ChevronRight className="h-4 w-4" aria-hidden="true" />}
              </span>
            </Button>
          </Link>
        </div>
      </Card>
    </>
  );
}
