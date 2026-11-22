import { queueSummaries } from '@/lib/lab/server/overview';
import { respond } from '@/lib/lab/server/respond';

export const dynamic = 'force-dynamic';

export async function GET() {
  return respond(() => ({ lists: queueSummaries() }));
}
