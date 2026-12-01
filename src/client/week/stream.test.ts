import { describe, expect, it } from 'vitest';

import { batchRange, lastStreamWeek, nextBatch, weeksNewestFirst } from './stream.ts';

// Saturdays, the default start of the week.
const current = '2026-11-28';

describe('weeksNewestFirst', () => {
  it('lists the week starts from the newest to the oldest', () => {
    expect(weeksNewestFirst('2026-11-14', current)).toEqual([
      '2026-11-28',
      '2026-11-21',
      '2026-11-14',
    ]);
    expect(weeksNewestFirst(current, current)).toEqual([current]);
  });
});

describe('batchRange', () => {
  it('covers ten weeks up to the end of the newest week', () => {
    expect(batchRange('2026-11-21')).toEqual({ from: '2026-09-19', to: '2026-11-27' });
  });
});

describe('nextBatch', () => {
  it('goes on while the oldest entry is before the batch', () => {
    expect(nextBatch('2026-11-21', '2026-01-05')).toBe('2026-09-12');
    expect(nextBatch('2026-11-21', '2026-09-18')).toBe('2026-09-12');
  });

  it('stops at the batch with the oldest entry, or when there are no entries', () => {
    expect(nextBatch('2026-11-21', '2026-09-19')).toBeUndefined();
    expect(nextBatch('2026-11-21', '2026-09-25')).toBeUndefined();
    expect(nextBatch('2026-11-21', '2026-12-01')).toBeUndefined();
    expect(nextBatch('2026-11-21', null)).toBeUndefined();
  });
});

describe('lastStreamWeek', () => {
  it('shows next week at least', () => {
    expect(lastStreamWeek(current, null)).toBe('2026-12-05');
    expect(lastStreamWeek(current, '2026-11-01')).toBe('2026-12-05');
  });

  it('shows the week of the newest entry, up to a year ahead', () => {
    expect(lastStreamWeek(current, '2026-12-24')).toBe('2026-12-19');
    expect(lastStreamWeek(current, '2099-01-01')).toBe('2027-11-27');
  });
});
