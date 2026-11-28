/**
 * The admin Evaluation section (FYP objective c): the form's question ids, the System Usability Scale score, the UAT
 * summaries and CSV export. Pure functions only, so they are unit tested.
 *
 * The ids and English texts mirror the website form (apps/web/src/content/uat.ts). Change both together, and never
 * reuse an id for a different question: stored answers refer to them.
 */

export const ROLES = ['resident', 'collector', 'dashboard_viewer'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = { resident: 'Resident', collector: 'Collector', dashboard_viewer: 'Dashboard viewer' };

export const TASKS: { id: string; text: string }[] = [
  { id: 'R1', text: 'Scan an item and read the result' },
  { id: 'R2', text: 'Follow the preparation guide' },
  { id: 'R3', text: 'Request a pickup' },
  { id: 'R4', text: 'Confirm and rate a pickup' },
  { id: 'R5', text: 'Change a setting in Profile (language or Photo Backup)' },
  { id: 'C1', text: 'Find an open pickup on the map' },
  { id: 'C2', text: 'Claim and start a pickup' },
  { id: 'C3', text: 'Complete it with a proof photo' },
  { id: 'D1', text: 'Find the figures for one district' },
  { id: 'D2', text: 'Change the time period' },
  { id: 'D3', text: 'Open a card’s “?” explanation' },
  { id: 'D4', text: 'Preview the report' },
];

export const ACCEPTANCE: { id: string; text: string }[] = [
  { id: 'A1', text: 'The app helps me know which items can be recycled.' },
  { id: 'A2', text: 'Requesting a pickup is straightforward.' },
  { id: 'A3', text: 'I trust that my address stays private.' },
  { id: 'A4', text: 'The map makes it practical to find and complete pickups.' },
  { id: 'A5', text: 'The dashboard shows Perak’s recycling activity clearly.' },
  { id: 'A6', text: 'I would use SnapPick again.' },
  { id: 'A7', text: 'I would recommend SnapPick to others.' },
];

export const GENDER_LABEL: Record<string, string> = { male: 'Male', female: 'Female', prefer_not_to_say: 'Prefer not to say' };

export interface UatResponse {
  id: string;
  created_at: string;
  participant_code: string;
  role: Role;
  gender: string | null;
  device_model: string | null;
  age_group: string | null;
  android_use: string | null;
  language: string;
  source: string;
  tasks: { id: string; done: 'yes' | 'help' | 'no'; ease: number | null }[];
  acceptance: Record<string, number>;
  sus_app: number[] | null;
  sus_dashboard: number[] | null;
  liked: string | null;
  improve: string | null;
}

export type TestStatus = 'not_run' | 'pass' | 'fail' | 'blocked';
export const STATUS_LABEL: Record<TestStatus, string> = { not_run: 'Not run', pass: 'Pass', fail: 'Fail', blocked: 'Blocked' };

export interface TestCase {
  id: string;
  module: string;
  title: string;
  steps: string;
  input: string;
  expected: string;
  actual: string;
  status: TestStatus;
  tested_on: string | null;
  tester: string | null;
  sort: number;
}

/** SUS score from ten answers of 1 to 5: odd items (answer - 1), even items (5 - answer), sum times 2.5. */
export function susScore(answers: number[] | null): number | null {
  if (!answers || answers.length !== 10 || answers.some((a) => !Number.isInteger(a) || a < 1 || a > 5)) return null;
  return answers.reduce((sum, a, i) => sum + (i % 2 === 0 ? a - 1 : 5 - a), 0) * 2.5;
}

export interface Spread {
  n: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  /** Sample standard deviation; null with fewer than two values. */
  sd: number | null;
}

export function spread(values: number[]): Spread | null {
  const n = values.length;
  if (n === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mean = s.reduce((a, b) => a + b, 0) / n;
  const median = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  const sd = n > 1 ? Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : null;
  return { n, mean, median, min: s[0], max: s[n - 1], sd };
}

/** The usual reading of a mean SUS score: 68 is the commonly cited average (Sauro). */
export function susReading(mean: number): string {
  if (mean >= 80.3) return 'Excellent (top range)';
  if (mean >= 68) return 'Above the average of 68';
  if (mean >= 51) return 'Below the average of 68';
  return 'Poor';
}

export function susSpread(rows: UatResponse[], which: 'sus_app' | 'sus_dashboard'): Spread | null {
  return spread(rows.map((r) => susScore(r[which])).filter((v): v is number => v !== null));
}

/** Per task: how many finished it alone, with help or not at all, and the mean ease (1 to 5). */
export function taskSummary(rows: UatResponse[]) {
  return TASKS.map((t) => {
    const answers = rows.flatMap((r) => r.tasks.filter((a) => a.id === t.id));
    const ease = spread(answers.map((a) => a.ease).filter((v): v is number => typeof v === 'number'));
    return {
      ...t,
      n: answers.length,
      yes: answers.filter((a) => a.done === 'yes').length,
      help: answers.filter((a) => a.done === 'help').length,
      no: answers.filter((a) => a.done === 'no').length,
      ease: ease?.mean ?? null,
    };
  }).filter((t) => t.n > 0);
}

/** Per statement: the mean (1 to 5) and the share who agreed (4 or 5). */
export function acceptanceSummary(rows: UatResponse[]) {
  return ACCEPTANCE.map((a) => {
    const values = rows.map((r) => r.acceptance[a.id]).filter((v): v is number => typeof v === 'number');
    return { ...a, n: values.length, mean: spread(values)?.mean ?? null, agree: values.length ? values.filter((v) => v >= 4).length / values.length : null };
  }).filter((a) => a.n > 0);
}

/** How many answered each gender choice; "Not answered" counts those who left it empty. */
export function genderCounts(rows: UatResponse[]): [string, number][] {
  return [
    ...Object.entries(GENDER_LABEL).map(([k, label]): [string, number] => [label, rows.filter((r) => r.gender === k).length]),
    ['Not answered', rows.filter((r) => !r.gender).length],
  ];
}

/** One CSV cell. Text a spreadsheet would run as a formula (=, +, -, @) is prefixed with an apostrophe. */
function cell(v: unknown): string {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(head: string[], rows: unknown[][]): string {
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** One row per participant, with every task, statement and SUS answer in its own column. */
export function uatCsv(rows: UatResponse[]): string {
  const sus = (p: string) => Array.from({ length: 10 }, (_, i) => `${p}_q${i + 1}`);
  const head = [
    'participant', 'submitted', 'role', 'gender', 'device_model', 'age_group', 'android_use', 'language', 'source',
    ...TASKS.flatMap((t) => [`${t.id}_done`, `${t.id}_ease`]),
    ...ACCEPTANCE.map((a) => a.id),
    ...sus('sus_app'), 'sus_app_score',
    ...sus('sus_dashboard'), 'sus_dashboard_score',
    'liked', 'improve',
  ];
  const ten = (a: number[] | null) => Array.from({ length: 10 }, (_, i) => a?.[i] ?? null);
  return toCsv(head, rows.map((r) => [
    r.participant_code, r.created_at, r.role, r.gender, r.device_model, r.age_group, r.android_use, r.language, r.source,
    ...TASKS.flatMap((t) => {
      const a = r.tasks.find((x) => x.id === t.id);
      return [a?.done ?? null, a?.ease ?? null];
    }),
    ...ACCEPTANCE.map((a) => r.acceptance[a.id] ?? null),
    ...ten(r.sus_app), susScore(r.sus_app),
    ...ten(r.sus_dashboard), susScore(r.sus_dashboard),
    r.liked, r.improve,
  ]));
}

export function testCasesCsv(rows: TestCase[]): string {
  return toCsv(
    ['id', 'module', 'title', 'steps', 'input', 'expected', 'actual', 'status', 'tested_on', 'tester'],
    rows.map((r) => [r.id, r.module, r.title, r.steps, r.input, r.expected, r.actual, STATUS_LABEL[r.status], r.tested_on, r.tester]),
  );
}

/** Pass rate counts only the cases that were run to a pass or a fail. */
export function testSummary(rows: TestCase[]) {
  const count = (s: TestStatus) => rows.filter((r) => r.status === s).length;
  const pass = count('pass'), fail = count('fail');
  return { total: rows.length, pass, fail, blocked: count('blocked'), notRun: count('not_run'), passRate: pass + fail ? pass / (pass + fail) : null };
}

/** The extra detection metrics a results file may carry (key `detection_metrics`), computed on the common test photos. */
export interface DetectionMetrics {
  precision: number;
  recall: number;
  f1: number;
  /** The confidence threshold that gave the best F1. */
  best_conf?: number;
  per_class?: Record<string, { precision: number; recall: number; f1?: number }>;
  /** Counts with a background row and column. Rows are the predicted class (the Ultralytics layout) unless `rows` says otherwise. */
  confusion_matrix?: { labels: string[]; matrix: number[][]; rows?: 'predicted' | 'actual' };
}
