'use client';

import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useLang } from '@/i18n/client';
import { ACCEPTANCE, ROLE_LABEL, ROLES, SUS_ITEMS, TASKS, type Role } from '@/content/uat';

const T = {
  en: {
    consentTitle: 'Before you start',
    consent:
      'This form is part of a university final year project evaluating SnapPick. It takes about 10 minutes. Your answers are anonymous: you are given a participant number automatically, so do not write your name. You can stop at any time.',
    consentBox: 'I agree to take part and for my anonymous answers to be used in the project report.',
    aboutTitle: 'About you',
    role: 'I am taking part as a',
    gender: 'Gender',
    genders: { male: 'Male', female: 'Female', prefer_not_to_say: 'Prefer not to say' },
    age: 'Age group',
    ages: { under_18: 'Under 18', '18_24': '18 to 24', '25_34': '25 to 34', '35_44': '35 to 44', '45_54': '45 to 54', '55_plus': '55 or older' },
    device: 'Device model',
    deviceHint: 'Phone, tablet or laptop, for example Redmi Note 10, iPhone 14 or MacBook Air. Opened from the app, it is filled in for you.',
    android: 'How often do you use Android apps?',
    androids: { daily: 'Every day', weekly: 'Every week', rarely: 'Rarely' },
    tasksTitle: 'Tasks',
    tasksHint: 'For each task: did you finish it, and how easy was it?',
    done: { yes: 'Finished', help: 'With help', no: 'Not finished' },
    ease: 'Ease',
    finishedQ: 'Did you finish it?',
    easeQ: 'How easy was it?',
    easeEnds: ['Very hard', 'Very easy'],
    acceptTitle: 'What do you think?',
    agreeEnds: ['Strongly disagree', 'Strongly agree'],
    part: 'Part',
    uatTitle: 'User acceptance (UAT)',
    uatHint: 'The tasks you tried and what you think of SnapPick.',
    susTitle: 'System usability (SUS)',
    susIntro: 'Ten standard statements about how easy it is to use. Answer with your first impression.',
    susApp: 'The SnapPick app',
    susDash: 'The SnapPick dashboard (website)',
    susAppMeans: 'In these ten statements, “the system” means the SnapPick app.',
    susDashMeans: 'In these ten statements, “the system” means the SnapPick dashboard (website).',
    alsoDash: 'I also used the dashboard',
    alsoApp: 'I also used the app',
    commentsTitle: 'Your comments',
    liked: 'What did you like?',
    improve: 'What should be improved?',
    submit: 'Send my answers',
    sending: 'Sending…',
    missing: 'Please answer every question marked above, and tick the consent box.',
    failed: 'Your answers could not be sent. Please try again.',
    tooMany: 'Too many attempts from this device. Please wait a few minutes and try again.',
    thanksTitle: 'Thank you!',
    thanks: 'Your answers have been recorded. You can close this page.',
  },
  ms: {
    consentTitle: 'Sebelum anda mula',
    consent:
      'Borang ini sebahagian daripada projek tahun akhir universiti yang menilai SnapPick. Ia mengambil masa kira-kira 10 minit. Jawapan anda tanpa nama: anda diberi nombor peserta secara automatik, jadi jangan tulis nama anda. Anda boleh berhenti pada bila-bila masa.',
    consentBox: 'Saya bersetuju untuk mengambil bahagian dan jawapan tanpa nama saya digunakan dalam laporan projek.',
    aboutTitle: 'Tentang anda',
    role: 'Saya mengambil bahagian sebagai',
    gender: 'Jantina',
    genders: { male: 'Lelaki', female: 'Perempuan', prefer_not_to_say: 'Tidak mahu dinyatakan' },
    age: 'Kumpulan umur',
    ages: { under_18: 'Bawah 18', '18_24': '18 hingga 24', '25_34': '25 hingga 34', '35_44': '35 hingga 44', '45_54': '45 hingga 54', '55_plus': '55 ke atas' },
    device: 'Model peranti',
    deviceHint: 'Telefon, tablet atau komputer riba, contohnya Redmi Note 10, iPhone 14 atau MacBook Air. Apabila dibuka daripada aplikasi, ia diisi untuk anda.',
    android: 'Berapa kerap anda menggunakan aplikasi Android?',
    androids: { daily: 'Setiap hari', weekly: 'Setiap minggu', rarely: 'Jarang' },
    tasksTitle: 'Tugasan',
    tasksHint: 'Bagi setiap tugasan: adakah anda menyelesaikannya, dan betapa mudahnya?',
    done: { yes: 'Selesai', help: 'Dengan bantuan', no: 'Tidak selesai' },
    ease: 'Kemudahan',
    finishedQ: 'Adakah anda menyelesaikannya?',
    easeQ: 'Betapa mudahnya?',
    easeEnds: ['Sangat sukar', 'Sangat mudah'],
    acceptTitle: 'Apa pendapat anda?',
    agreeEnds: ['Sangat tidak setuju', 'Sangat setuju'],
    part: 'Bahagian',
    uatTitle: 'Penerimaan pengguna (UAT)',
    uatHint: 'Tugasan yang anda cuba dan pendapat anda tentang SnapPick.',
    susTitle: 'Kebolehgunaan sistem (SUS)',
    susIntro: 'Sepuluh pernyataan piawai tentang betapa mudahnya ia digunakan. Jawab mengikut tanggapan pertama anda.',
    susApp: 'Aplikasi SnapPick',
    susDash: 'Papan pemuka SnapPick (laman web)',
    susAppMeans: 'Dalam sepuluh pernyataan ini, “sistem” bermaksud aplikasi SnapPick.',
    susDashMeans: 'Dalam sepuluh pernyataan ini, “sistem” bermaksud papan pemuka SnapPick (laman web).',
    alsoDash: 'Saya juga menggunakan papan pemuka',
    alsoApp: 'Saya juga menggunakan aplikasi',
    commentsTitle: 'Komen anda',
    liked: 'Apa yang anda suka?',
    improve: 'Apa yang perlu diperbaiki?',
    submit: 'Hantar jawapan saya',
    sending: 'Menghantar…',
    missing: 'Sila jawab setiap soalan di atas, dan tandakan kotak persetujuan.',
    failed: 'Jawapan anda tidak dapat dihantar. Sila cuba lagi.',
    tooMany: 'Terlalu banyak percubaan dari peranti ini. Sila tunggu beberapa minit dan cuba lagi.',
    thanksTitle: 'Terima kasih!',
    thanks: 'Jawapan anda telah direkodkan. Anda boleh menutup halaman ini.',
  },
};

function Scale({ value, onChange, ends, name }: { value: number | undefined; onChange: (v: number) => void; ends: string[]; name: string }) {
  return (
    <div>
      <div role="radiogroup" aria-label={name} className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n}`}
            onClick={() => onChange(n)}
            className={`h-10 w-10 rounded-xl text-sm font-bold ring-1 transition ${value === n ? 'bg-primary text-white ring-primary' : 'bg-white text-ink/70 ring-border hover:ring-primary'}`}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="mt-1 flex w-[13.5rem] justify-between text-[11px] text-ink/50">
        <span>{ends[0]}</span>
        <span>{ends[1]}</span>
      </div>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-card p-6 ring-1 ring-border sm:p-8">
      <h2 className="text-xl font-bold">{title}</h2>
      {hint && <p className="mt-1 text-sm text-ink/60">{hint}</p>}
      <div className="mt-6 space-y-6">{children}</div>
    </section>
  );
}

/** The heading that separates the two parts of the one form. */
function Part({ n, label, title, hint }: { n: number; label: string; title: string; hint: string }) {
  return (
    <div className="rounded-3xl bg-primary px-6 py-5 text-white sm:px-8">
      <p className="text-xs font-bold uppercase tracking-wider text-white/80">{label} {n} / 2</p>
      <h2 className="mt-1 text-2xl font-bold">{title}</h2>
      <p className="mt-1 text-sm text-white/85">{hint}</p>
    </div>
  );
}

function Sus({ title, hint, answers, onChange }: { title: string; hint: string; answers: number[]; onChange: (i: number, v: number) => void }) {
  const lang = useLang();
  const t = T[lang];
  return (
    <Section title={`SUS: ${title}`} hint={hint}>
      {SUS_ITEMS.map((item, i) => (
        <div key={i} className="flex flex-col gap-3 border-b border-border pb-5 last:border-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
          <p className="max-w-md">
            <span className="mr-2 font-bold text-primary">{i + 1}.</span>
            {item[lang]}
          </p>
          <Scale name={`${title} ${i + 1}`} value={answers[i] || undefined} onChange={(v) => onChange(i, v)} ends={t.agreeEnds} />
        </div>
      ))}
    </Section>
  );
}

export function FeedbackForm({ source, device = '' }: { source: 'web' | 'app'; device?: string }) {
  const lang = useLang();
  const t = T[lang];
  const [consent, setConsent] = useState(false);
  const [role, setRole] = useState<Role | ''>('');
  const [gender, setGender] = useState('');
  const [age, setAge] = useState('');
  const [model, setModel] = useState(device);
  const [android, setAndroid] = useState('');
  const [tasks, setTasks] = useState<Record<string, { done?: string; ease?: number }>>({});
  const [accept, setAccept] = useState<Record<string, number>>({});
  const [susApp, setSusApp] = useState<number[]>(Array(10).fill(0));
  const [susDash, setSusDash] = useState<number[]>(Array(10).fill(0));
  const [alsoOther, setAlsoOther] = useState(false);
  const [liked, setLiked] = useState('');
  const [improve, setImprove] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  const myTasks = useMemo(() => (role ? TASKS.filter((x) => x.roles.includes(role)) : []), [role]);
  const myAccept = useMemo(() => (role ? ACCEPTANCE.filter((x) => x.roles.includes(role)) : []), [role]);
  const usesApp = role === 'resident' || role === 'collector' || (role === 'dashboard_viewer' && alsoOther);
  const usesDash = role === 'dashboard_viewer' || (role !== '' && alsoOther);

  const complete =
    consent &&
    role !== '' &&
    myTasks.every((x) => tasks[x.id]?.done && tasks[x.id]?.ease) &&
    myAccept.every((x) => accept[x.id]) &&
    (!usesApp || susApp.every((v) => v > 0)) &&
    (!usesDash || susDash.every((v) => v > 0));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!complete) return setError(t.missing);
    setError(null);
    setState('sending');
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consent: true,
          role,
          gender,
          age_group: age,
          device_model: model.trim(),
          android_use: android,
          language: lang,
          source,
          tasks: myTasks.map((x) => ({ id: x.id, done: tasks[x.id].done, ease: tasks[x.id].ease })),
          acceptance: Object.fromEntries(myAccept.map((x) => [x.id, accept[x.id]])),
          sus_app: usesApp ? susApp : null,
          sus_dashboard: usesDash ? susDash : null,
          liked,
          improve,
        }),
      });
      if (!res.ok) {
        const b = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(b.error === 'too_many' ? t.tooMany : t.failed);
      }
      setState('done');
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.failed);
      setState('idle');
    }
  }

  if (state === 'done') {
    return (
      <div className="rounded-3xl bg-card p-10 text-center ring-1 ring-border">
        <CheckCircle2 size={56} className="mx-auto text-primary" />
        <h2 className="mt-4 text-3xl font-bold">{t.thanksTitle}</h2>
        <p className="mt-2 text-ink/75">{t.thanks}</p>
      </div>
    );
  }

  const select = 'mt-2 w-full rounded-2xl border border-border bg-white px-4 py-3';
  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <Section title={t.consentTitle}>
        <p className="text-ink/75">{t.consent}</p>
        <label className="flex items-start gap-3 rounded-2xl bg-secondary/60 p-4">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-5 w-5 accent-[#19806d]" />
          <span className="font-medium">{t.consentBox}</span>
        </label>
      </Section>

      <Section title={t.aboutTitle}>
        <fieldset>
          <legend className="font-medium">{t.role}</legend>
          <div className="mt-2 grid gap-2">
            {ROLES.map((r) => (
              <label key={r} className={`flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 ring-1 ${role === r ? 'bg-secondary ring-primary' : 'bg-white ring-border'}`}>
                <input type="radio" name="role" checked={role === r} onChange={() => { setRole(r); setAlsoOther(false); }} className="accent-[#19806d]" />
                {ROLE_LABEL[r][lang]}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block">
          <span className="font-medium">{t.device}</span>
          <input value={model} onChange={(e) => setModel(e.target.value)} maxLength={60} className={select} />
          <span className="mt-1 block text-xs text-ink/60">{t.deviceHint}</span>
        </label>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="flex flex-col justify-between">
            <span className="font-medium">{t.gender}</span>
            <select value={gender} onChange={(e) => setGender(e.target.value)} className={select}>
              <option value="">–</option>
              {Object.entries(t.genders).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="flex flex-col justify-between">
            <span className="font-medium">{t.age}</span>
            <select value={age} onChange={(e) => setAge(e.target.value)} className={select}>
              <option value="">–</option>
              {Object.entries(t.ages).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="flex flex-col justify-between">
            <span className="font-medium">{t.android}</span>
            <select value={android} onChange={(e) => setAndroid(e.target.value)} className={select}>
              <option value="">–</option>
              {Object.entries(t.androids).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
      </Section>

      {role && (
        <>
          <Part n={1} label={t.part} title={t.uatTitle} hint={t.uatHint} />
          <Section title={t.tasksTitle} hint={t.tasksHint}>
            {myTasks.map((x) => (
              <div key={x.id} className="space-y-3 border-b border-border pb-6 last:border-0 last:pb-0">
                <p className="font-medium">{x.text[lang]}</p>
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
                  <div>
                    <p className="mb-1.5 text-xs text-ink/60">{t.finishedQ}</p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['yes', 'help', 'no'] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          aria-pressed={tasks[x.id]?.done === d}
                          onClick={() => setTasks((s) => ({ ...s, [x.id]: { ...s[x.id], done: d } }))}
                          className={`flex min-h-10 items-center justify-center rounded-xl px-2 py-2 text-center text-sm leading-tight ring-1 transition ${tasks[x.id]?.done === d ? 'bg-primary text-white ring-primary' : 'bg-white text-ink/70 ring-border hover:ring-primary'}`}
                        >
                          {t.done[d]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1.5 text-xs text-ink/60">{t.easeQ}</p>
                    <Scale name={`${t.ease}: ${x.text[lang]}`} value={tasks[x.id]?.ease} onChange={(v) => setTasks((s) => ({ ...s, [x.id]: { ...s[x.id], ease: v } }))} ends={t.easeEnds} />
                  </div>
                </div>
              </div>
            ))}
          </Section>

          <Section title={t.acceptTitle}>
            {myAccept.map((x) => (
              <div key={x.id} className="flex flex-col gap-3 border-b border-border pb-5 last:border-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
                <p className="max-w-md">{x.text[lang]}</p>
                <Scale name={x.text[lang]} value={accept[x.id]} onChange={(v) => setAccept((s) => ({ ...s, [x.id]: v }))} ends={t.agreeEnds} />
              </div>
            ))}
          </Section>

          <Section title={t.commentsTitle}>
            <label className="block">
              <span className="font-medium">{t.liked}</span>
              <textarea value={liked} onChange={(e) => setLiked(e.target.value)} maxLength={1000} rows={3} className={select} />
            </label>
            <label className="block">
              <span className="font-medium">{t.improve}</span>
              <textarea value={improve} onChange={(e) => setImprove(e.target.value)} maxLength={1000} rows={3} className={select} />
            </label>
          </Section>

          <Part n={2} label={t.part} title={t.susTitle} hint={t.susIntro} />
          <label className="flex items-center gap-3 rounded-2xl bg-secondary/60 px-5 py-4">
            <input type="checkbox" checked={alsoOther} onChange={(e) => setAlsoOther(e.target.checked)} className="h-5 w-5 accent-[#19806d]" />
            <span className="font-medium">{role === 'dashboard_viewer' ? t.alsoApp : t.alsoDash}</span>
          </label>

          {usesApp && <Sus title={t.susApp} hint={t.susAppMeans} answers={susApp} onChange={(i, v) => setSusApp((a) => a.map((x, j) => (j === i ? v : x)))} />}
          {usesDash && <Sus title={t.susDash} hint={t.susDashMeans} answers={susDash} onChange={(i, v) => setSusDash((a) => a.map((x, j) => (j === i ? v : x)))} />}
        </>
      )}

      {error && <p role="alert" className="rounded-2xl bg-[#fdecea] px-5 py-3 text-sm text-[#b42318]">{error}</p>}
      <button type="submit" disabled={state === 'sending'} className="press w-full rounded-full bg-primary px-7 py-4 text-lg font-medium text-white hover:bg-primary-dark disabled:opacity-60">
        {state === 'sending' ? t.sending : t.submit}
      </button>
    </form>
  );
}
