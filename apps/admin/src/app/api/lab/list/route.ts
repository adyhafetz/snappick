import { queue } from '@/lib/lab/server/overview';
import { respond } from '@/lib/lab/server/respond';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('id') ?? '';
  return respond(() => queue(id), 400);
}
