import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { CoursePlayerClient } from '@/components/player/CoursePlayerClient';
import { COURSE_PLAYER_LESSONS, ENROLLED_COURSES } from '@/lib/mock-learner';

async function LessonPlayerLoader({
  params,
}: {
  params: Promise<{ courseSlug: string; lessonId: string }>;
}) {
  const { courseSlug, lessonId } = await params;
  const course = ENROLLED_COURSES.find((c) => c.slug === courseSlug);
  if (!course) notFound();

  const lessons =
    COURSE_PLAYER_LESSONS[courseSlug] ??
    COURSE_PLAYER_LESSONS['cybersecurity-ethical-hacking'];

  return <CoursePlayerClient course={course} lessons={lessons} activeLessonId={lessonId} />;
}

export default function LearnLessonPage({
  params,
}: {
  params: Promise<{ courseSlug: string; lessonId: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-canvas)] p-8" />}>
      <LessonPlayerLoader params={params} />
    </Suspense>
  );
}
