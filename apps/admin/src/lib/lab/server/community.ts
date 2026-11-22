import fs from 'node:fs';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { resolveTrainingClass } from '@/lib/training-labels';
import { CLASSES } from '../classes';
import { datasetDir, writeAtomic } from './data';
import { COMMUNITY_ID } from './local-photos';

export const YOLO_CLASSES: readonly string[] = CLASSES;

export interface CommunitySample {
  scan_id: string;
  image_storage_path: string | null;
  dimensions: { width: number | null; height: number | null };
  created_at: string;
  annotations: { class_name: string; class_index: number; yolo_line: string; bbox: number[] }[];
}

/**
 * The photos people chose to share for training (storage consent and training opt-in) with their boxes. A scan whose label
 * edit an admin has not checked yet is left out; checked edits change or remove the box. Shared by the JSON export and the
 * sync that fills the "Photos from the app" dataset.
 */
export async function communitySamples(supabase: SupabaseClient): Promise<CommunitySample[]> {
  const { data: scans, error: scansErr } = await supabase
    .from('scans')
    .select('id, image_path, image_width, image_height, created_at')
    .eq('image_storage_consent', true)
    .eq('training_opt_in', true)
    .not('image_path', 'is', null);
  if (scansErr) throw scansErr;
  if (!scans?.length) return [];
  const scanIds = scans.map((s) => s.id);
  const { data: detections, error: detErr } = await supabase
    .from('detections')
    .select('id, scan_id, model_label, app_class, box_x1, box_y1, box_x2, box_y2')
    .in('scan_id', scanIds);
  if (detErr) throw detErr;
  const { data: feedback, error: fbErr } = await supabase
    .from('label_feedback')
    .select('id, scan_id, detection_id, original_model_label, corrected_app_class, feedback_type, collector_verified_at')
    .in('scan_id', scanIds);
  if (fbErr) throw fbErr;

  const feedbackByScan = new Map<string, NonNullable<typeof feedback>>();
  (feedback || []).forEach((fb) => {
    const list = feedbackByScan.get(fb.scan_id) || [];
    list.push(fb);
    feedbackByScan.set(fb.scan_id, list);
  });

  const samples: CommunitySample[] = [];
  for (const scan of scans) {
    const scanFeedback = feedbackByScan.get(scan.id) || [];
    // A resident changed or removed a label and no admin has checked it yet: not ready.
    if (scanFeedback.some((fb) => (fb.feedback_type === 'change_label' || fb.feedback_type === 'remove') && !fb.collector_verified_at)) continue;
    const annotations: CommunitySample['annotations'] = [];
    for (const det of (detections || []).filter((d) => d.scan_id === scan.id)) {
      const resolved = resolveTrainingClass(det, scanFeedback);
      if (resolved.skip) continue;
      const classIdx = YOLO_CLASSES.indexOf(resolved.className.toLowerCase());
      if (classIdx < 0 || det.box_x1 == null || det.box_y1 == null || det.box_x2 == null || det.box_y2 == null) continue;
      const x1 = Number(det.box_x1), y1 = Number(det.box_y1), x2 = Number(det.box_x2), y2 = Number(det.box_y2);
      const cx = Number(((x1 + x2) / 2).toFixed(6)), cy = Number(((y1 + y2) / 2).toFixed(6));
      const w = Number((x2 - x1).toFixed(6)), h = Number((y2 - y1).toFixed(6));
      annotations.push({ class_name: resolved.className, class_index: classIdx, yolo_line: `${classIdx} ${cx} ${cy} ${w} ${h}`, bbox: [cx, cy, w, h] });
    }
    samples.push({ scan_id: scan.id, image_storage_path: scan.image_path, dimensions: { width: scan.image_width, height: scan.image_height }, created_at: scan.created_at, annotations });
  }
  return samples;
}

/** Boxes (class, centre x, centre y, width, height, all 0 to 1 of the photo) cut to the centre square, like the phone sees it. A box less than half inside, or tiny, is dropped. */
export function centreSquareBoxes(width: number, height: number, boxes: { cls: number; cx: number; cy: number; w: number; h: number }[], modelSize = 384) {
  const side = Math.min(width, height);
  const left = (width - side) / 2, top = (height - side) / 2;
  const out: { cls: number; cx: number; cy: number; w: number; h: number }[] = [];
  for (const b of boxes) {
    const bw = b.w * width, bh = b.h * height;
    const x1 = Math.max(b.cx * width - bw / 2, left), y1 = Math.max(b.cy * height - bh / 2, top);
    const x2 = Math.min(b.cx * width + bw / 2, left + side), y2 = Math.min(b.cy * height + bh / 2, top + side);
    if (x2 - x1 < 4 || y2 - y1 < 4 || (x2 - x1) * (y2 - y1) < 0.5 * bw * bh || (Math.max(x2 - x1, y2 - y1) / side) * modelSize < 12) continue;
    out.push({ cls: b.cls, cx: ((x1 + x2) / 2 - left) / side, cy: ((y1 + y2) / 2 - top) / side, w: (x2 - x1) / side, h: (y2 - y1) / side });
  }
  return { side, left, top, boxes: out };
}

export interface CommunitySync { photos: number; boxes: number; skipped: number; byClass: Record<string, number>; syncedAt: string }

const root = () => path.join(datasetDir({ id: COMMUNITY_ID } as never));
const statusFile = () => path.join(root(), '_sync.json');

export function communityStatus(): CommunitySync | null {
  try {
    return JSON.parse(fs.readFileSync(statusFile(), 'utf8')) as CommunitySync;
  } catch {
    return null;
  }
}

/** Copies the shared photos that are ready to ml/data/community-photos, cut to the centre square like the phone sees them, each with its labels. The folder is rebuilt every time. */
export async function syncCommunity(supabase: SupabaseClient): Promise<CommunitySync> {
  const samples = await communitySamples(supabase);
  const staging = path.join(root(), '.staging');
  const images = path.join(staging, 'images'), labels = path.join(staging, 'labels');
  fs.rmSync(staging, { recursive: true, force: true });
  fs.mkdirSync(images, { recursive: true });
  fs.mkdirSync(labels, { recursive: true });
  let photos = 0, boxes = 0, skipped = 0;
  const byClass: Record<string, number> = {};
  for (const s of samples) {
    if (!s.image_storage_path || !s.annotations.length) { skipped += 1; continue; }
    const dl = await supabase.storage.from('scans').download(s.image_storage_path);
    if (dl.error || !dl.data) { skipped += 1; continue; }
    const input = Buffer.from(await dl.data.arrayBuffer());
    const meta = await sharp(input).rotate().metadata();
    if (!meta.width || !meta.height) { skipped += 1; continue; }
    const cut = centreSquareBoxes(meta.width, meta.height, s.annotations.map((a) => ({ cls: a.class_index, cx: a.bbox[0], cy: a.bbox[1], w: a.bbox[2], h: a.bbox[3] })));
    if (!cut.boxes.length) { skipped += 1; continue; }
    await sharp(input).rotate().extract({ left: Math.floor(cut.left), top: Math.floor(cut.top), width: Math.floor(cut.side), height: Math.floor(cut.side) }).jpeg({ quality: 88 }).toFile(path.join(images, `${s.scan_id}.jpg`));
    fs.writeFileSync(path.join(labels, `${s.scan_id}.txt`), cut.boxes.map((b) => `${b.cls} ${b.cx.toFixed(6)} ${b.cy.toFixed(6)} ${b.w.toFixed(6)} ${b.h.toFixed(6)}`).join('\n') + '\n');
    photos += 1;
    boxes += cut.boxes.length;
    for (const b of cut.boxes) byClass[CLASSES[b.cls]] = (byClass[CLASSES[b.cls]] ?? 0) + 1;
  }
  // Swap the new folders in only after everything was written.
  for (const sub of ['images', 'labels']) {
    fs.rmSync(path.join(root(), sub), { recursive: true, force: true });
    fs.renameSync(path.join(staging, sub), path.join(root(), sub));
  }
  fs.rmSync(staging, { recursive: true, force: true });
  const result: CommunitySync = { photos, boxes, skipped, byClass, syncedAt: new Date().toISOString() };
  writeAtomic(statusFile(), JSON.stringify(result, null, 1) + '\n');
  return result;
}
