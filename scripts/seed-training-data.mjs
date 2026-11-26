#!/usr/bin/env node
// Seeds consented scans with REAL photos, boxes and user corrections, for the admin Photos and Review steps.
//
// It does what the phone does after a scan, signed in as the two test accounts, through the app's own functions:
//   upsert_scan -> upsert_detections -> label_feedback -> upsert_feedback_sample -> upload the photo -> set_scan_image_path.
// The photos come from the public datasets already on this computer (ml/data/public/...: Bower MIT, Roboflow CC BY 4.0,
// MRS Apache-2.0), downscaled like the app does (800 px, quality 65). Their boxes become the detections; to make the
// review queue meaningful about one box in five is given a wrong "model" label, and most of those are corrected by the
// user (change_label), a few boxes are removed and a few are user-added. Nothing here is a real user's photo.
//
//   node scripts/seed-training-data.mjs            (after scripts/seed/accounts.sql, which creates the test accounts)
//   node scripts/seed-training-data.mjs --count 28
//
// Needs apps/mobile/.env (public URL and anon key) and TEST_USER_PASSWORD, the password accounts.sql sets (see
// scripts/lib/test-password.mjs). scripts/seed/training_status.sql then marks the samples as uploaded. Re-running adds new scans each time; scripts/clean_all_data.sql removes them.
import { testPassword } from './lib/test-password.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const require = createRequire(import.meta.url);
const sharp = require(path.join(root, 'apps/admin/node_modules/sharp'));
const { createClient } = require(path.join(here, 'node_modules/@supabase/supabase-js'));

function readEnv(file) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}
const mobileEnv = readEnv(path.join(root, 'apps/mobile/.env'));
const URL_ = process.env.SUPABASE_URL ?? mobileEnv.EXPO_PUBLIC_SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY ?? mobileEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!URL_ || !ANON) throw new Error('Set SUPABASE_URL and SUPABASE_ANON_KEY, or fill apps/mobile/.env.');
const PASSWORD = testPassword();
const countArg = process.argv.indexOf('--count');
const TOTAL = countArg > 0 ? Number(process.argv[countArg + 1]) : 28;

// Deterministic randomness: the same photos and the same mix every run.
let seed = 20261119;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (a, b) => a + (b - a) * rnd();
const pickOne = (arr) => arr[Math.floor(rnd() * arr.length)];
const shuffle = (a) => { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };

// ---- Photos and their true labels -----------------------------------------------------------------------------
const registry = JSON.parse(fs.readFileSync(path.join(root, 'ml/datasets.json'), 'utf8')).datasets;
const classIds = Object.fromEntries(registry.filter((d) => d.labels === 'yolo').map((d) => [d.id, d.classIds]));

function loadPhotos(dataset, flat = true) {
  const dir = path.join(root, 'ml/data/public', dataset);
  const imgDir = path.join(dir, 'images');
  if (!fs.existsSync(imgDir)) return [];
  const out = [];
  for (const f of fs.readdirSync(imgDir).sort()) {
    if (!/\.(jpe?g|png)$/i.test(f)) continue;
    const lbl = path.join(dir, 'labels', f.replace(/\.[^.]+$/, '.txt'));
    if (!fs.existsSync(lbl)) continue;
    const boxes = [];
    let skip = false;
    for (const line of fs.readFileSync(lbl, 'utf8').split(/\r?\n/)) {
      const v = line.trim().split(/\s+/);
      if (v.length < 5) continue;
      const label = classIds[dataset][Number(v[0])];
      if (!label) { skip = true; break; }
      const [cx, cy, w, h] = v.slice(1, 5).map(Number);
      boxes.push({ label, x1: Math.max(0, cx - w / 2), y1: Math.max(0, cy - h / 2), x2: Math.min(1, cx + w / 2), y2: Math.min(1, cy + h / 2) });
    }
    if (!skip && boxes.length) out.push({ dataset, file: path.join(imgDir, f), boxes });
  }
  return out;
}
const pools = {
  piles: loadPhotos('household-waste').filter((p) => p.boxes.length >= 4),
  mrs: loadPhotos('mrs-waste'),
  food: loadPhotos('real-world-waste').filter((p) => p.boxes.some((b) => b.label === 'food_waste')),
  bower: loadPhotos('bower-waste'),
};
// Mix: crowded piles, MRS (general waste and food), single food items, close-up packaging.
const plan = [['piles', 0.22], ['mrs', 0.34], ['food', 0.18], ['bower', 0.26]];
const chosen = [];
for (const [name, share] of plan) chosen.push(...shuffle(pools[name]).slice(0, Math.max(1, Math.round(TOTAL * share))));
if (!chosen.length) throw new Error('No source photos found under ml/data/public. Download the datasets first (docs/ml/EXPORT_AND_DEPLOYMENT.md).');

// ---- What the "model" gets wrong ------------------------------------------------------------------------------
const CONFUSE = { plastic: 'glass', glass: 'plastic', paper: 'general_waste', general_waste: 'paper', food_waste: 'general_waste', metal: 'plastic' };
const RECYCLABLE = new Set(['plastic', 'glass', 'metal', 'paper']);
const eligibility = (label, condition) => (RECYCLABLE.has(label) && condition === 'clean_dry' ? 'eligible' : 'not_eligible');

function buildScan(photo) {
  const detections = [];
  const corrections = [];
  for (const b of photo.boxes) {
    const id = crypto.randomUUID();
    const wrong = rnd() < 0.2;
    const modelLabel = wrong ? CONFUSE[b.label] : b.label;
    const corrected = wrong && rnd() < 0.7;
    const appClass = corrected || !wrong ? b.label : modelLabel;
    const score = wrong ? between(0.4, 0.74) : between(0.5, 0.97);
    const condition = rnd() < 0.85 ? 'clean_dry' : 'contaminated_wet';
    detections.push({
      id, model_label: modelLabel, app_class: appClass, score: +score.toFixed(3),
      second_best_label: wrong ? b.label : pickOne(Object.keys(CONFUSE).filter((k) => k !== b.label)), second_best_score: +between(0.1, 0.35).toFixed(3),
      box_x1: +b.x1.toFixed(4), box_y1: +b.y1.toFixed(4), box_x2: +b.x2.toFixed(4), box_y2: +b.y2.toFixed(4),
      source: 'detector', condition, eligibility: eligibility(appClass, condition), quantity: 1,
    });
    if (corrected) corrections.push({ detection_id: id, original_model_label: modelLabel, corrected_app_class: b.label, feedback_type: 'change_label' });
    else if (!wrong && score < 0.8) corrections.push({ detection_id: id, original_model_label: modelLabel, corrected_app_class: null, feedback_type: 'confirm' });
  }
  // A false alarm the person removes (about one scan in six), and an item the model missed that they add by hand (one in eight).
  if (rnd() < 0.17) {
    const id = crypto.randomUUID();
    const x = between(0.05, 0.6), y = between(0.05, 0.6), s = between(0.12, 0.3);
    const label = pickOne(Object.keys(CONFUSE));
    detections.push({ id, model_label: label, app_class: label, score: +between(0.41, 0.6).toFixed(3), second_best_label: null, second_best_score: null,
      box_x1: +x.toFixed(4), box_y1: +y.toFixed(4), box_x2: +(x + s).toFixed(4), box_y2: +(y + s).toFixed(4), source: 'detector', condition: 'clean_dry', eligibility: eligibility(label, 'clean_dry'), quantity: 1 });
    corrections.push({ detection_id: id, original_model_label: label, corrected_app_class: null, feedback_type: 'remove' });
  }
  if (rnd() < 0.125) {
    const label = pickOne(photo.boxes).label;
    detections.push({ id: crypto.randomUUID(), model_label: label, app_class: label, score: 1, second_best_label: null, second_best_score: null,
      box_x1: null, box_y1: null, box_x2: null, box_y2: null, source: 'user_added', condition: 'clean_dry', eligibility: eligibility(label, 'clean_dry'), quantity: 1 });
  }
  return { detections, corrections };
}

// ---- Sign in as the test accounts and do what the phone does ---------------------------------------------------
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
async function login(email) {
  const c = createClient(URL_, ANON, opts);
  const { data, error } = await c.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw new Error(`Cannot sign in as ${email}: ${error.message}. Run scripts/seed/accounts.sql first.`);
  return { c, id: data.user.id, email };
}
const users = [await login('test_a@gmail.com'), await login('test_b@gmail.com')];
const { data: rule } = await users[0].c.from('pbt_rule_sets').select('id, version').eq('is_active', true).limit(1).maybeSingle();

const summary = { scans: 0, detections: 0, corrections: 0, uploaded: 0, perLabel: {} };
let n = 0;
for (const photo of shuffle(chosen)) {
  const who = users[n++ % 3 === 2 ? 1 : 0];
  const scanId = crypto.randomUUID();
  const img = sharp(photo.file).rotate();
  const meta = await img.metadata();
  const bytes = await img.resize({ width: 800, height: 800, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 65, mozjpeg: true }).toBuffer();
  const out = await sharp(bytes).metadata();
  const { detections, corrections } = buildScan(photo);

  const must = (label, r) => { if (r.error) throw new Error(`${label}: ${r.error.message}`); return r; };
  must('upsert_scan', await who.c.rpc('upsert_scan', {
    p_scan_id: scanId, p_model_version: 'v0', p_rule_set_id: rule?.id ?? null, p_rule_set_version: rule?.version ?? null,
    p_image_storage_consent: true, p_training_opt_in: true, p_image_width: out.width, p_image_height: out.height,
    p_preprocess_ms: Math.round(between(28, 60)), p_inference_ms: Math.round(between(110, 190)), p_retention_days: 90,
  }));
  must('upsert_detections', await who.c.rpc('upsert_detections', { p_scan_id: scanId, p_detections: detections }));
  if (corrections.length) {
    must('label_feedback', await who.c.from('label_feedback').insert(corrections.map((c) => ({ ...c, scan_id: scanId, user_id: who.id }))));
  }
  const corrected = corrections.some((c) => c.feedback_type !== 'confirm');
  must('upsert_feedback_sample', await who.c.rpc('upsert_feedback_sample', { p_scan_id: scanId, p_label_tier: corrected ? 'C' : 'D', p_training_opt_in: true }));
  const filePath = `${who.id}/${scanId}.jpg`;
  must('upload', await who.c.storage.from('scans').upload(filePath, bytes, { contentType: 'image/jpeg', upsert: true }));
  must('set_scan_image_path', await who.c.rpc('set_scan_image_path', { p_scan_id: scanId, p_image_path: filePath }));

  summary.scans++; summary.detections += detections.length; summary.corrections += corrections.filter((c) => c.feedback_type !== 'confirm').length; summary.uploaded++;
  for (const d of detections) summary.perLabel[d.app_class] = (summary.perLabel[d.app_class] ?? 0) + 1;
  void meta;
}
console.log(JSON.stringify(summary, null, 1));
