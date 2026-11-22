import { spawn } from 'node:child_process';
import { dropInfo } from '@/lib/lab/server/pool';
import { respond } from '@/lib/lab/server/respond';

export const dynamic = 'force-dynamic';

/** Opens the drop folder for new photos in the file manager of the computer running the admin app (only that folder, nothing else). */
export async function POST() {
  return respond(() => {
    const { folder } = dropInfo();
    const [cmd, args] = process.platform === 'win32' ? ['explorer.exe', [folder]] : process.platform === 'darwin' ? ['open', [folder]] : ['xdg-open', [folder]];
    spawn(cmd, args, { detached: true, stdio: 'ignore' }).on('error', () => undefined).unref();
    return { folder };
  }, 400);
}
