import { CLASSES, type WasteClass } from '@/lib/lab/classes';
import { datasets, resetCaches } from '@/lib/lab/server/data';
import { datasetStatus } from '@/lib/lab/server/overview';
import { respond } from '@/lib/lab/server/respond';

export const dynamic = 'force-dynamic';

/** Every dataset's status, and the totals for "Waiting for you" and "Ready to train". */
export async function GET(request: Request) {
  if (new URL(request.url).searchParams.has('refresh')) resetCaches();
  return respond(() => {
    const list = datasets().map(datasetStatus);
    const boxes = Object.fromEntries(CLASSES.map((c) => [c, list.reduce((n, d) => n + d.boxes[c], 0)])) as Record<WasteClass, number>;
    return {
      datasets: list,
      totals: {
        ready: list.reduce((n, d) => n + d.ready, 0),
        waitingPhotos: list.reduce((n, d) => n + d.waitingPhotos, 0),
        waitingBoxes: list.reduce((n, d) => n + d.waitingBoxes, 0),
        boxes,
      },
    };
  });
}
