import { Suspense } from 'react';
import { CoursePlayer, PlayerLoading } from '@/components/player/CoursePlayer';

interface LayoutProps {
  params: Promise<{ courseSlug: string }>;
  children: React.ReactNode;
}

async function PlayerLoader({ params, children }: LayoutProps) {
  const { courseSlug } = await params;
  return <CoursePlayer slug={courseSlug}>{children}</CoursePlayer>;
}

export default function LearnLayout(props: LayoutProps) {
  return (
    <Suspense fallback={<PlayerLoading />}>
      <PlayerLoader {...props} />
    </Suspense>
  );
}
