/**
 * Kaggle from the lab's server (never the browser). Credentials come from apps/admin/.env.local, ignored by
 * Git. Push and status use the same calls as the admin's Retrain button; the output listing uses the endpoint of
 * Kaggle's official client (kagglesdk: KernelsApiService/ListKernelSessionOutput).
 */
export function kaggleConfig() {
  const username = process.env.KAGGLE_USERNAME;
  const key = process.env.KAGGLE_KEY;
  if (!username || !key) return null;
  const slug = process.env.KAGGLE_BASELINE_SLUG || `${username}/snappick-baseline`;
  const [owner, kernel] = slug.includes('/') ? slug.split('/') : [username, slug];
  // Kaggle derives the notebook's name from its title, so the title must turn into the slug's name.
  const title = kernel.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const auth = key.startsWith('KGAT_') ? `Bearer ${key}` : `Basic ${Buffer.from(`${username}:${key}`).toString('base64')}`;
  return { owner, kernel, slug: `${owner}/${kernel}`, title, auth, url: `https://www.kaggle.com/code/${owner}/${kernel}` };
}
type Config = NonNullable<ReturnType<typeof kaggleConfig>>;

/** Pushes and runs a new version on a Kaggle GPU (Kaggle picks "GPU T4 x2"; asking for a P100 through
 * `machineShape` was ignored on both push endpoints, so the lab does not offer it). */
export async function pushNotebook(cfg: Config, notebookText: string, kaggleDatasets: string[]): Promise<void> {
  const res = await fetch('https://www.kaggle.com/api/v1/kernels/push', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: cfg.auth },
    body: JSON.stringify({
      slug: cfg.slug,
      newTitle: cfg.title,
      text: notebookText,
      language: 'python',
      kernelType: 'notebook',
      isPrivate: true,
      enableGpu: true,
      enableInternet: true,
      datasetDataSources: kaggleDatasets,
    }),
  });
  const body = await res.text();
  let parsed: { error?: string; invalidDatasetSources?: string[] } = {};
  try {
    parsed = JSON.parse(body);
  } catch {
    // not JSON
  }
  const badSources = parsed.invalidDatasetSources?.length ? `Kaggle could not find these datasets: ${parsed.invalidDatasetSources.join(', ')}` : null;
  const error = !res.ok ? body || `HTTP ${res.status}` : parsed.error || badSources;
  if (error) throw new Error(`Kaggle did not start the run: ${error}`);
}

/** 'waiting' is not a Kaggle state: a run of a comparison group that has not been sent to Kaggle yet. */
export type RunState = 'waiting' | 'queued' | 'running' | 'complete' | 'failed' | 'unknown';

export function normaliseStatus(raw: unknown): RunState {
  const s = String(raw ?? '').toLowerCase();
  if (!s) return 'unknown';
  if (s.includes('queue')) return 'queued';
  if (s.includes('run')) return 'running';
  if (s.includes('complete')) return 'complete';
  if (s.includes('error') || s.includes('cancel') || s.includes('fail')) return 'failed';
  return 'unknown';
}

/** The latest run's state. Right after a push Kaggle can still report the previous run's end ("complete" or
 * "failed"), so for the first few minutes such an end counts as queued when the notebook's last run is older than
 * the push. Kaggle's list does not always update its run time for a new version, so "queued" and "running" are
 * always trusted, and after that window every state is. */
const STALE_WINDOW_MS = 10 * 60 * 1000;

export async function runStatus(cfg: Config, since: number): Promise<{ state: RunState; detail: string | null }> {
  const headers = { Authorization: cfg.auth, Accept: 'application/json' };
  const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
  const [statusRes, listRes] = await Promise.all([
    fetch(`https://www.kaggle.com/api/v1/kernels/status?${q({ userName: cfg.owner, kernelSlug: cfg.kernel })}`, { headers, cache: 'no-store' }),
    fetch(`https://www.kaggle.com/api/v1/kernels/list?${q({ user: cfg.owner, pageSize: '30', sortBy: 'dateRun' })}`, { headers, cache: 'no-store' }),
  ]);
  if (statusRes.status === 404) return { state: 'queued', detail: null };
  if (!statusRes.ok) return { state: 'unknown', detail: `Kaggle status: HTTP ${statusRes.status}` };
  const body = (await statusRes.json()) as { status?: string; failureMessage?: string };
  let state = normaliseStatus(body.status);
  let detail = body.failureMessage || (String(body.status ?? '').toLowerCase().includes('cancel') ? 'Cancelled' : null);
  const ended = state === 'complete' || state === 'failed';
  if (listRes.ok && ended && Date.now() - since < STALE_WINDOW_MS) {
    const list = (await listRes.json()) as Array<{ ref?: string; lastRunTime?: string }>;
    const mine = list.find((k) => k.ref === cfg.slug);
    const lastRun = mine?.lastRunTime ? Date.parse(mine.lastRunTime) : 0;
    if (!lastRun || lastRun < since - 2 * 60 * 1000) {
      state = 'queued';
      detail = null;
    }
  }
  return { state, detail };
}

/** The latest run's output files (name and a download link). */
export async function listOutput(cfg: Config): Promise<{ fileName: string; url: string }[]> {
  const files: { fileName: string; url: string }[] = [];
  let pageToken: string | undefined;
  do {
    const res = await fetch('https://api.kaggle.com/v1/kernels.KernelsApiService/ListKernelSessionOutput', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: cfg.auth },
      body: JSON.stringify({ userName: cfg.owner, kernelSlug: cfg.kernel, pageSize: 100, ...(pageToken ? { pageToken } : {}) }),
    });
    if (!res.ok) throw new Error(`Kaggle output list: HTTP ${res.status} ${await res.text()}`);
    const body = (await res.json()) as { files?: { fileName?: string; url?: string }[]; nextPageToken?: string };
    for (const f of body.files ?? []) if (f.fileName && f.url) files.push({ fileName: f.fileName, url: f.url });
    pageToken = body.nextPageToken || undefined;
  } while (pageToken);
  return files;
}

export async function downloadOutput(url: string): Promise<Buffer> {
  const res = await fetch(url, { signal: AbortSignal.timeout(600_000) });
  if (!res.ok) throw new Error(`Download of a run file failed: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}
