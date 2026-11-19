import { queueSummaries } from '@/lib/server/overview';
import { respond } from '@/lib/server/respond';

export const dynamic = 'force-dynamic';

export async function GET() {
  return respond(() => ({ lists: queueSummaries() }));
}
