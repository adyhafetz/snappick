import { disconnect, importFromDrive, status } from '@/lib/drive/server';
import { respond } from '@/lib/lab/server/respond';

export const dynamic = 'force-dynamic';

/** Whether Google Drive is connected and how many new photos wait in snappick/images. */
export async function GET() {
  return respond(() => status());
}

/** JSON { action: 'import' } brings new Drive photos into the pool; { action: 'disconnect' } forgets the connection. */
export async function POST(request: Request) {
  return respond(async () => {
    const { action } = (await request.json()) as { action?: unknown };
    if (action === 'import') return importFromDrive();
    if (action === 'disconnect') {
      await disconnect();
      return status();
    }
    throw new Error('What should be done?');
  }, 400);
}
