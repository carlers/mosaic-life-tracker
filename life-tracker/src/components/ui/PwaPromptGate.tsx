import { lazy, Suspense } from 'react';
import { usePwaLifecycle } from '../../hooks/usePwaLifecycle';

// main.tsx registers installation and service-worker listeners before React
// mounts. This optional prompt reader uses the current external-store snapshot
// when loaded, so a waiting update is not lost between registration and mount.
const PwaPrompt = lazy(() =>
  import('./PwaPrompt').then(({ PwaPrompt }) => ({ default: PwaPrompt }))
);

export default function PwaPromptGate() {
  const { installAvailable, updateAvailable } = usePwaLifecycle();
  if (!installAvailable && !updateAvailable) return null;
  return <Suspense fallback={null}><PwaPrompt /></Suspense>;
}
