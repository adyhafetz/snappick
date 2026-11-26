import { describe, expect, it } from 'vitest';
import { numbersIn, onlyUsesNumbersFrom } from './ai-check';

const facts = JSON.stringify({ period: 'Last 30 days', requested: 1240, completed: 900, share: '72%', medianHours: 5.5 });

describe('numbers in AI text', () => {
  it('reads numbers with separators and percentages', () => {
    expect(numbersIn('1,240 requests, 72% in 5.50 hours')).toEqual(['1240', '72', '5.5']);
  });

  it('accepts numbers taken from the facts and rejects invented ones', () => {
    expect(onlyUsesNumbersFrom('Of 1,240 requests, 900 were completed (72%) over 30 days.', facts)).toBe(true);
    expect(onlyUsesNumbersFrom('Recruit 15 more collectors.', facts)).toBe(false);
    expect(onlyUsesNumbersFrom('Completion reached 73%.', facts)).toBe(false);
    expect(onlyUsesNumbersFrom('Recruit more collectors.', facts)).toBe(true);
  });
});
