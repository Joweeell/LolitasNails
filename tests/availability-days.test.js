import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_OPEN_DAYS, isAvailableDate } from '../src/utils/availabilityDays.js';

test('all weekdays are initially available to preserve current booking behavior', () => {
  assert.deepEqual(DEFAULT_OPEN_DAYS, [1, 2, 3, 4, 5, 6, 0]);
  assert.equal(isAvailableDate('2026-12-14', DEFAULT_OPEN_DAYS), true);
  assert.equal(isAvailableDate('2026-12-20', DEFAULT_OPEN_DAYS), true);
});

test('checks selected weekdays and rejects invalid or missing dates', () => {
  assert.equal(isAvailableDate('2026-12-14', [1, 3, 5]), true);
  assert.equal(isAvailableDate('2026-12-15', [1, 3, 5]), false);
  assert.equal(isAvailableDate('invalid', [1, 3, 5]), false);
  assert.equal(isAvailableDate('2026-12-14', []), false);
});
