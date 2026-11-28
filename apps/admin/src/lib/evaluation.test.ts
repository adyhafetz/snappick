import { describe, expect, it } from 'vitest';
import { acceptanceSummary, genderCounts, spread, susCsv, susItemSummary, susScore, taskSummary, testSummary, toCsv, uatCsv, type TestCase, type UatResponse } from './evaluation';

const response = (over: Partial<UatResponse> = {}): UatResponse => ({
  id: '1', created_at: '2026-11-28T00:00:00Z', participant_code: 'P01', role: 'resident', gender: null, device_model: null, age_group: null, android_use: null,
  language: 'en', source: 'web', tasks: [{ id: 'R1', done: 'yes', ease: 5 }], acceptance: { A1: 4 },
  sus_app: [5, 1, 5, 1, 5, 1, 5, 1, 5, 1], sus_dashboard: null, liked: null, improve: null, ...over,
});

describe('susScore', () => {
  it('scores the best, worst and neutral answers', () => {
    expect(susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toBe(100);
    expect(susScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5])).toBe(0);
    expect(susScore(Array(10).fill(3))).toBe(50);
  });
  it('rejects incomplete or out-of-range answers', () => {
    expect(susScore(null)).toBeNull();
    expect(susScore([5, 5])).toBeNull();
    expect(susScore(Array(10).fill(6))).toBeNull();
  });
});

describe('spread', () => {
  it('gives mean, median and sample standard deviation', () => {
    expect(spread([70, 80, 90, 100])).toMatchObject({ n: 4, mean: 85, median: 85, min: 70, max: 100 });
    expect(spread([70, 80, 90])!.sd).toBeCloseTo(10);
    expect(spread([70])!.sd).toBeNull();
    expect(spread([])).toBeNull();
  });
});

describe('summaries', () => {
  const rows = [response(), response({ id: '2', tasks: [{ id: 'R1', done: 'no', ease: 1 }], acceptance: { A1: 2 } })];
  it('counts tasks and agreement', () => {
    expect(taskSummary(rows)).toEqual([expect.objectContaining({ id: 'R1', n: 2, yes: 1, no: 1, help: 0, ease: 3 })]);
    expect(acceptanceSummary(rows)).toEqual([expect.objectContaining({ id: 'A1', n: 2, mean: 3, agree: 0.5 })]);
  });
  it('counts gender answers, including none', () => {
    expect(genderCounts([response({ gender: 'female' }), response()])).toEqual([['Male', 0], ['Female', 1], ['Prefer not to say', 0], ['Not answered', 1]]);
  });
  it('counts the pass rate from run cases only', () => {
    const c = (status: TestCase['status']) => ({ status }) as TestCase;
    expect(testSummary([c('pass'), c('pass'), c('fail'), c('not_run'), c('blocked')])).toMatchObject({ total: 5, notRun: 1, blocked: 1, passRate: 2 / 3 });
    expect(testSummary([c('not_run')]).passRate).toBeNull();
  });
});

describe('CSV', () => {
  it('quotes commas and quotes, and defuses formulas', () => {
    expect(toCsv(['a'], [['x,"y"']])).toBe('a\r\n"x,""y"""\r\n');
    expect(toCsv(['a'], [['=1+1']])).toBe("a\r\n'=1+1\r\n");
    expect(toCsv(['a'], [[-3]])).toBe('a\r\n-3\r\n');
  });
  it('writes one row per participant with matching columns', () => {
    for (const csv of [uatCsv([response()]), susCsv([response()])]) {
      const [head, row] = csv.trim().split(/\r?\n/);
      expect(row.split(',')).toHaveLength(head.split(',').length);
    }
  });
  it('keeps acceptance answers and SUS answers in separate files', () => {
    expect(uatCsv([response()])).toContain('R1_done');
    expect(uatCsv([response()])).not.toContain('sus_');
    const [head, row] = susCsv([response()]).trim().split(/\r?\n/);
    expect(row.split(',')[head.split(',').indexOf('sus_app_score')]).toBe('100');
    expect(head).not.toContain('R1_done');
  });
  it('averages each SUS statement over complete answers only', () => {
    const items = susItemSummary([response(), response({ id: '2', sus_app: Array(10).fill(3) })]);
    expect(items[0]).toMatchObject({ no: 1, app: 4, dashboard: null });
    expect(items[1].app).toBe(2);
  });
  it('writes the codes in English whatever language was used, and leaves comments as typed', () => {
    const [head, row] = uatCsv([response({ language: 'ms', gender: 'female', age_group: '18_24', android_use: 'daily', source: 'app', liked: 'Sangat mudah' })]).trim().split(/\r?\n/);
    const cell = (name: string) => row.split(',')[head.split(',').indexOf(name)];
    expect(cell('role')).toBe('Resident');
    expect(cell('gender')).toBe('Female');
    expect(cell('age_group')).toBe('18 to 24');
    expect(cell('android_use')).toBe('Every day');
    expect(cell('response_language')).toBe('Bahasa Melayu');
    expect(cell('source')).toBe('Mobile app');
    expect(cell('R1_done')).toBe('Finished');
    expect(cell('liked')).toBe('Sangat mudah');
  });
});
