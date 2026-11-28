import { NextResponse } from 'next/server';
import { client } from '@/lib/data';
import { createLimiter } from '@/lib/rate-limit';
import { ACCEPTANCE, ROLES, TASKS, type Role } from '@/content/uat';

export const dynamic = 'force-dynamic';

// A participant fills the form once, but a whole test session may share one Wi-Fi address.
const limited = createLimiter(40, 10 * 60_000);

const likert = (v: unknown) => (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5 ? (v as number) : null);
const sus = (v: unknown) => (Array.isArray(v) && v.length === 10 && v.every((x) => likert(x) !== null) ? (v as number[]) : null);
const oneOf = <T extends string>(v: unknown, ok: readonly T[]) => (ok.includes(v as T) ? (v as T) : null);
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

/** Checks a UAT + SUS submission and stores it through submit_uat_response (no personal data). */
export async function POST(req: Request) {
  if (limited(req)) return NextResponse.json({ error: 'too_many' }, { status: 429 });
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }
  const role = oneOf(b.role, ROLES) as Role | null;
  const code = text(b.participant_code, 20);
  if (b.consent !== true || !role || !/^[A-Za-z0-9-]{1,20}$/.test(code)) return NextResponse.json({ error: 'invalid' }, { status: 400 });

  const taskIds = new Set(TASKS.filter((t) => t.roles.includes(role)).map((t) => t.id));
  const tasks = (Array.isArray(b.tasks) ? b.tasks : [])
    .filter((t): t is { id: string; done: string; ease: number } => typeof t === 'object' && t !== null && taskIds.has((t as { id: string }).id))
    .map((t) => ({ id: t.id, done: oneOf(t.done, ['yes', 'help', 'no'] as const) ?? 'no', ease: likert(t.ease) }));
  const acceptIds = new Set(ACCEPTANCE.filter((a) => a.roles.includes(role)).map((a) => a.id));
  const acceptance = Object.fromEntries(
    Object.entries(typeof b.acceptance === 'object' && b.acceptance ? b.acceptance : {})
      .filter(([k, v]) => acceptIds.has(k) && likert(v) !== null),
  );
  const susApp = sus(b.sus_app);
  const susDashboard = sus(b.sus_dashboard);
  if (!susApp && !susDashboard) return NextResponse.json({ error: 'invalid' }, { status: 400 });

  const { error } = await client().rpc('submit_uat_response', {
    p: {
      participant_code: code,
      role,
      gender: oneOf(b.gender, ['male', 'female', 'prefer_not_to_say'] as const) ?? '',
      age_group: oneOf(b.age_group, ['under_18', '18_24', '25_34', '35_44', '45_54', '55_plus'] as const) ?? '',
      device_model: text(b.device_model, 60),
      android_use: oneOf(b.android_use, ['daily', 'weekly', 'rarely'] as const) ?? '',
      language: oneOf(b.language, ['en', 'ms'] as const) ?? 'en',
      source: oneOf(b.source, ['web', 'app'] as const) ?? 'web',
      consent: true,
      tasks,
      acceptance,
      sus_app: susApp,
      sus_dashboard: susDashboard,
      liked: text(b.liked, 1000),
      improve: text(b.improve, 1000),
    },
  });
  if (error) {
    console.error('feedback: could not store a response', error.message);
    return NextResponse.json({ error: error.message.includes('too_many') ? 'too_many' : 'failed' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
