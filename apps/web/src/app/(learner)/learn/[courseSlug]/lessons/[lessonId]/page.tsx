import { Suspense } from 'react';
import { LessonView } from '@/components/player/LessonView';

interface PageProps {
  params: Promise<{ lessonId: string }>;
}

async function LessonLoader({ params }: PageProps) {
  const { lessonId } = await params;
  // The key clears any leftover error when moving to another lesson.
  return <LessonView key={lessonId} lessonId={lessonId} />;
}

export default function LearnLessonPage({ params }: PageProps) {
  return (
    <Suspense>
      <LessonLoader params={params} />
    </Suspense>
  );
}
