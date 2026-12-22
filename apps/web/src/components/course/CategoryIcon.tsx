import { BarChart3, BookOpen, Brain, Code2, Lock, type LucideIcon } from 'lucide-react';

const icons: Record<string, LucideIcon> = {
  cybersecurity: Lock,
  'ai-ml': Brain,
  'data-analyst': BarChart3,
  'full-stack': Code2,
};

/** Categories come from the database, so any without its own icon gets a book. */
export function CategoryIcon({ slug, className }: { slug?: string; className: string }) {
  const Icon = icons[slug ?? ''] ?? BookOpen;
  return <Icon className={className} aria-hidden="true" />;
}
