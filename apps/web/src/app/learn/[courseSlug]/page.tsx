import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { CoursePlayerClient } from '@/components/player/CoursePlayerClient';
import { COURSE_PLAYER_LESSONS, ENROLLED_COURSES } from '@/lib/mock-learner';

async function CoursePlayerShellLoader({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = await params;
  const course = ENROLLED_COURSES.find((c) => c.slug === courseSlug);
  if (!course) notFound();

  const lessons =
    COURSE_PLAYER_LESSONS[courseSlug] ??
    COURSE_PLAYER_LESSONS['cybersecurity-ethical-hacking'];

  return (
    <CoursePlayerClient
      course={course}
      lessons={lessons}
      activeLessonId={course.lastLessonId}
    />
  );
}

export default function LearnCoursePage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-canvas)] p-8" />}>
      <CoursePlayerShellLoader params={params} />
    </Suspense>
  );
}
