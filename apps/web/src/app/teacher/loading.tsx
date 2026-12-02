import { PageSkeleton } from '@/components/ui';

// Shown instantly while the next page loads, so every click gets immediate feedback.
export default function Loading() {
  return <PageSkeleton />;
}
