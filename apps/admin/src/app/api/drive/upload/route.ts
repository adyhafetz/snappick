import { uploadPhoto } from '@/lib/drive/server';
import { respond } from '@/lib/lab/server/respond';

export const dynamic = 'force-dynamic';

/** One photo per request (form fields "photo" and "takenAt"): saved to Drive and added to the photo pool. */
export async function POST(request: Request) {
  return respond(async () => {
    const form = await request.formData();
    const photo = form.get('photo');
    if (!(photo instanceof File)) throw new Error('Choose a photo.');
    const takenAt = Number(form.get('takenAt'));
    await uploadPhoto(photo.name, photo.type, Buffer.from(await photo.arrayBuffer()), Number.isFinite(takenAt) && takenAt > 0 ? takenAt : null);
    return { added: 1 };
  }, 400);
}
