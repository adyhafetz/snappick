import fs from 'node:fs';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { resolveTrainingClass } from '@/lib/training-labels';
import { CLASSES } from '../classes';
import { PATHS, writeAtomic } from './data';
import type { OwnPhoto, PhotoItem, UserEdit } from '../own-photos';
import { addAppPhoto, appRefs, dropWithdrawn } from './pool';

export const YOLO_CLASSES: readonly string[] = CLASSES;

export interface CommunitySample {
  scan_id: string;
  image_storage_path: string | null;
  dimensions: { width: number | null; height: number | null };
  created_at: string;
  annotations: { class_name: string; class_index: number; yolo_line: string; bbox: number[]; detection_id: string }[];
  /** Label changes by the person that no admin has checked yet (only when asked for with includePending). */
  pending: UserEdit[];
  /** Items the person removed (only with includePending), so the admin can put them back. */
  removed: { class_name: string; class_index: number; bbox: number[]; detection_id: string }[];
}

const PAGE = 1000;
const CHUNK = 100;

/** Reads every row of a query, a page at a time: Supabase returns at most 1000 rows per request and does not say when it cut the list short. */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) return rows;
  }
}

/** Reads the rows whose scan_id is in the list, a few ids per request (a long list in the URL fails) and page by page. */
async function rowsForScans<T>(ids: string[], page: (chunk: string[], from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let i = 0; i < ids.length; i += CHUNK) rows.push(...(await allRows((from, to) => page(ids.slice(i, i + CHUNK), from, to))));
  return rows;
}

/**
 * The photos people chose to share for training (storage consent and training opt-in) with their boxes. A scan whose label
 * edit an admin has not checked yet is left out; checked edits change or remove the box. Shared by the JSON export and the
 * sync that fills the pool's inbox.
 */
export async function communitySamples(supabase: SupabaseClient, opts: { includePending?: boolean } = {}): Promise<CommunitySample[]> {
  const scans = await allRows((from, to) => supabase
    .from('scans')
    .select('id, image_path, image_width, image_height, created_at')
    .eq('image_storage_consent', true)
    .eq('training_opt_in', true)
    .not('image_path', 'is', null)
    .order('id')
    .range(from, to));
  if (!scans.length) return [];
  const scanIds = scans.map((s) => s.id as string);
  const detections = await rowsForScans(scanIds, (chunk, from, to) => supabase
    .from('detections')
    .select('id, scan_id, model_label, app_class, box_x1, box_y1, box_x2, box_y2')
    .in('scan_id', chunk)
    .order('id')
    .range(from, to));
  const feedback = await rowsForScans(scanIds, (chunk, from, to) => supabase
    .from('label_feedback')
    .select('id, scan_id, detection_id, original_model_label, corrected_app_class, feedback_type, collector_verified_at')
    .in('scan_id', chunk)
    .order('id')
    .range(from, to));

  const feedbackByScan = new Map<string, typeof feedback>();
  feedback.forEach((fb) => {
    const list = feedbackByScan.get(fb.scan_id) || [];
    list.push(fb);
    feedbackByScan.set(fb.scan_id, list);
  });

  const samples: CommunitySample[] = [];
  for (const scan of scans) {
    const scanFeedback = feedbackByScan.get(scan.id) || [];
    // A resident changed or removed a label and no admin has checked it yet: not ready.
    const pendingRows = scanFeedback.filter((fb) => (fb.feedback_type === 'change_label' || fb.feedback_type === 'remove') && !fb.collector_verified_at);
    if (pendingRows.length && !opts.includePending) continue;
    const annotations: CommunitySample['annotations'] = [];
    const removed: CommunitySample['removed'] = [];
    for (const det of detections.filter((d) => d.scan_id === scan.id)) {
      if (det.box_x1 == null || det.box_y1 == null || det.box_x2 == null || det.box_y2 == null) continue;
      const x1 = Number(det.box_x1), y1 = Number(det.box_y1), x2 = Number(det.box_x2), y2 = Number(det.box_y2);
      const cx = Number(((x1 + x2) / 2).toFixed(6)), cy = Number(((y1 + y2) / 2).toFixed(6));
      const w = Number((x2 - x1).toFixed(6)), h = Number((y2 - y1).toFixed(6));
      const resolved = resolveTrainingClass(det, scanFeedback);
      if (resolved.skip) {
        const original = YOLO_CLASSES.indexOf(String(det.app_class || det.model_label).toLowerCase());
        if (opts.includePending && original >= 0 && pendingRows.some((fb) => fb.feedback_type === 'remove' && fb.detection_id === det.id)) {
          removed.push({ class_name: YOLO_CLASSES[original], class_index: original, bbox: [cx, cy, w, h], detection_id: det.id });
        }
        continue;
      }
      const classIdx = YOLO_CLASSES.indexOf(resolved.className.toLowerCase());
      if (classIdx < 0) continue;
      annotations.push({ class_name: resolved.className, class_index: classIdx, yolo_line: `${classIdx} ${cx} ${cy} ${w} ${h}`, bbox: [cx, cy, w, h], detection_id: det.id });
    }
    samples.push({ scan_id: scan.id, image_storage_path: scan.image_path, dimensions: { width: scan.image_width, height: scan.image_height }, created_at: scan.created_at, annotations, removed, pending: pendingRows.map((fb) => ({ id: fb.id, type: fb.feedback_type as UserEdit['type'], det: fb.detection_id ?? null, from: fb.original_model_label ?? null, to: fb.corrected_app_class ?? null })) });
  }
  return samples;
}

/** Boxes (class, centre x, centre y, width, height, all 0 to 1 of the photo) cut to the centre square, like the phone sees it. A box less than half inside, or tiny, is dropped. */
export function centreSquareBoxes(width: number, height: number, boxes: { cls: number; cx: number; cy: number; w: number; h: number; id?: string }[], modelSize = 384) {
  const side = Math.min(width, height);
  const left = (width - side) / 2, top = (height - side) / 2;
  const out: { cls: number; cx: number; cy: number; w: number; h: number; id?: string }[] = [];
  for (const b of boxes) {
    const bw = b.w * width, bh = b.h * height;
    const x1 = Math.max(b.cx * width - bw / 2, left), y1 = Math.max(b.cy * height - bh / 2, top);
    const x2 = Math.min(b.cx * width + bw / 2, left + side), y2 = Math.min(b.cy * height + bh / 2, top + side);
    if (x2 - x1 < 4 || y2 - y1 < 4 || (x2 - x1) * (y2 - y1) < 0.5 * bw * bh || (Math.max(x2 - x1, y2 - y1) / side) * modelSize < 12) continue;
    out.push({ cls: b.cls, cx: ((x1 + x2) / 2 - left) / side, cy: ((y1 + y2) / 2 - top) / side, w: (x2 - x1) / side, h: (y2 - y1) / side, id: b.id });
  }
  return { side, left, top, boxes: out };
}

export interface CommunitySync { added: number; alreadyThere: number; skipped: number; removed: number; syncedAt: string }

const statusFile = () => path.join(PATHS.mine, '_sync.json');

export function communityStatus(): CommunitySync | null {
  try {
    return JSON.parse(fs.readFileSync(statusFile(), 'utf8')) as CommunitySync;
  } catch {
    return null;
  }
}

/** How many shared photos could be brought in now (ready, with at least one item, and not in the pool yet). */
export async function pendingShared(supabase: SupabaseClient): Promise<number> {
  const known = appRefs();
  return (await communitySamples(supabase, { includePending: true })).filter((s) => !known.has(s.scan_id) && s.image_storage_path && (s.annotations.length || s.removed.length)).length;
}

/** The scans whose owners still share them for training (both consents on), whether or not a label edit waits for review. */
async function sharedScanIds(supabase: SupabaseClient): Promise<Set<string>> {
  const rows = await allRows((from, to) => supabase.from('scans').select('id').eq('image_storage_consent', true).eq('training_opt_in', true).not('image_path', 'is', null).order('id').range(from, to));
  return new Set(rows.map((s) => s.id as string));
}

/**
 * Brings new shared photos into the pool's inbox, cut to the centre square like the phone sees them, each with the items the
 * app found (and the user's checked edits). Photos already in the pool are left alone (they may be reviewed), and photos
 * whose owner stopped sharing are removed.
 */
export async function syncCommunity(supabase: SupabaseClient): Promise<CommunitySync> {
  const removed = dropWithdrawn(await sharedScanIds(supabase));
  const known = appRefs();
  const samples = await communitySamples(supabase, { includePending: true });
  let added = 0, alreadyThere = 0, skipped = 0;
  for (const s of samples) {
    if (known.has(s.scan_id)) { alreadyThere += 1; continue; }
    if (!s.image_storage_path || !(s.annotations.length || s.removed.length)) { skipped += 1; continue; }
    const dl = await supabase.storage.from('scans').download(s.image_storage_path);
    if (dl.error || !dl.data) { skipped += 1; continue; }
    const input = Buffer.from(await dl.data.arrayBuffer());
    const meta = await sharp(input).rotate().metadata();
    if (!meta.width || !meta.height) { skipped += 1; continue; }
    const cut = centreSquareBoxes(meta.width, meta.height, s.annotations.map((a) => ({ cls: a.class_index, cx: a.bbox[0], cy: a.bbox[1], w: a.bbox[2], h: a.bbox[3], id: a.detection_id })));
    const cutRemoved = centreSquareBoxes(meta.width, meta.height, s.removed.map((a) => ({ cls: a.class_index, cx: a.bbox[0], cy: a.bbox[1], w: a.bbox[2], h: a.bbox[3], id: a.detection_id })));
    if (!cut.boxes.length && !cutRemoved.boxes.length) { skipped += 1; continue; }
    const jpeg = await sharp(input).rotate().extract({ left: Math.floor(cut.left), top: Math.floor(cut.top), width: Math.floor(cut.side), height: Math.floor(cut.side) }).jpeg({ quality: 88 }).toBuffer();
    const asItem = (b: { cls: number; cx: number; cy: number; w: number; h: number; id?: string }): PhotoItem => ({
      cls: CLASSES[b.cls],
      box: [b.cx - b.w / 2, b.cy - b.h / 2, b.cx + b.w / 2, b.cy + b.h / 2].map((v) => Math.min(1, Math.max(0, v))) as [number, number, number, number],
      ...(b.id ? { det: b.id } : {}),
    });
    addAppPhoto(jpeg, cut.boxes.map(asItem), s.scan_id, Date.parse(s.created_at) || null, s.pending, cutRemoved.boxes.map(asItem));
    added += 1;
  }
  const result: CommunitySync = { added, alreadyThere, skipped, removed, syncedAt: new Date().toISOString() };
  writeAtomic(statusFile(), JSON.stringify(result, null, 1) + '\n');
  return result;
}

/**
 * Confirms (photo approved) or discards (photo rejected) the label changes people made on a photo from the app, so the same
 * decision the admin used to make on a separate page is now part of approving or rejecting the photo.
 * - Approved: a changed label takes the class the admin ended up with; a removal stays a removal unless the admin put the item back.
 * - Rejected: every edit is discarded.
 */
export async function resolveEdits(supabase: SupabaseClient, photo: OwnPhoto, approved: boolean): Promise<void> {
  const now = new Date().toISOString();
  for (const e of photo.edits ?? []) {
    let patch: Record<string, unknown>;
    if (!approved) {
      patch = { collector_verified_at: now, feedback_type: 'discarded' };
    } else {
      const item = photo.items.find((i) => (e.det && i.det === e.det) || (!e.det && e.to && i.cls === e.to));
      if (e.type === 'remove') patch = item ? { corrected_app_class: item.cls, feedback_type: 'change_label', collector_verified_at: now } : { collector_verified_at: now };
      else patch = item ? { corrected_app_class: item.cls, feedback_type: 'change_label', collector_verified_at: now } : { feedback_type: 'remove', collector_verified_at: now };
    }
    const { error } = await supabase.from('label_feedback').update(patch).eq('id', e.id);
    if (error) throw new Error(error.message);
  }
}
