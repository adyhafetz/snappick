import fs from 'node:fs';
import type { SupabaseClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { CLASSES } from '../classes';
import { isBox, type Box, type OwnPhoto } from '../own-photos';
import { applyAi, imageFile, readPool } from './pool';

/** The edge function that holds the OpenAI key (supabase/functions/ai-label). The admin app never sees the key. */
const FUNCTION = 'ai-label';
/** The model sees a small copy: enough to tell the material, and it keeps the request light. */
const SEND_SIDE = 640;
const AT_ONCE = 3;

export interface AiOutcome { stem: string; ok: boolean; error?: string }

/**
 * Photos the admin may ask AI about: their own, not rejected, with no AI answer yet. Photos shared by app users are never
 * sent to an outside service (they agreed to training, not to this).
 */
export const askable = (photos: OwnPhoto[]) => photos.filter((p) => p.source === 'own' && p.status !== 'rejected' && !p.ai);

async function ask(supabase: SupabaseClient, stem: string): Promise<void> {
  const photo = readPool().find((p) => p.stem === stem);
  if (!photo) throw new Error('No such photo.');
  if (photo.source !== 'own') throw new Error('SnapBot only looks at photos we added. Photos shared from the app are never sent.');
  const jpeg = await sharp(fs.readFileSync(imageFile(stem))).resize({ width: SEND_SIDE, height: SEND_SIDE, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
  const { data, error } = await supabase.functions.invoke(FUNCTION, { body: { image: jpeg.toString('base64') } });
  if (error) {
    // The function's own message (for example "AI is not configured") is in the response body.
    let detail = error.message;
    try { const body = await (error as unknown as { context?: Response }).context?.json(); detail = body?.error ?? body?.message ?? detail; } catch { /* keep the generic message */ }
    if (/not found|404|non-2xx/i.test(detail) && !/AI is not configured|Admins only|Sign in/i.test(detail)) detail = 'SnapBot is not set up yet: the ai-label function is not deployed to Supabase.';
    throw new Error(detail);
  }
  const cls = typeof data?.class === 'string' && (CLASSES as readonly string[]).includes(data.class) ? (data.class as (typeof CLASSES)[number]) : null;
  const box: Box | null = isBox(data?.box) ? data.box : null;
  const reason = typeof data?.reason === 'string' ? data.reason.slice(0, 160) : undefined;
  applyAi(stem, { cls, box, confidence: Number(data?.confidence) || 0, ...(reason ? { reason } : {}), at: Date.now() });
}

/** Asks AI about these photos, a few at a time. A failure on one photo does not stop the rest. */
export async function askAi(supabase: SupabaseClient, stems: string[]): Promise<AiOutcome[]> {
  const out: AiOutcome[] = [];
  for (let i = 0; i < stems.length; i += AT_ONCE) {
    const batch = stems.slice(i, i + AT_ONCE);
    out.push(...(await Promise.all(batch.map(async (stem) => {
      try {
        await ask(supabase, stem);
        return { stem, ok: true };
      } catch (e) {
        return { stem, ok: false, error: e instanceof Error ? e.message : String(e) };
      }
    }))));
    // A setup problem (not deployed, no key) would repeat for every photo: stop after the first batch.
    if (out.length && out.every((o) => !o.ok) && /not set up|not configured|Admins only|Sign in/i.test(out[0].error ?? '')) break;
  }
  return out;
}
