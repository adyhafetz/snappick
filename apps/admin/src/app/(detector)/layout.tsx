import { AdminShell } from '@/components/AdminShell';
import { StepFrame } from '@/components/lab/StepFrame';
import { RunWatcher } from '@/components/lab/RunWatcher';

/** The detector section: data, review, recipe, train, compare and release, as one flow. */
export default function DetectorLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminShell>
      <RunWatcher />
      <StepFrame>{children}</StepFrame>
    </AdminShell>
  );
}
