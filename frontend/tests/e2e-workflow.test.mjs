import test from 'node:test';
import assert from 'node:assert/strict';

import { formatPrice } from '../src/lib/formatters.ts';

test('Formatting: price and financial formatting preserves BDT currency symbol', () => {
  const formattedEn = formatPrice(185000, 'en');
  assert.ok(formattedEn.includes('৳'), 'Formatted price in English must include ৳');
  assert.ok(formattedEn.includes('1,85,000'), 'Formatted price should have South Asian lakh comma separators');

  const formattedBn = formatPrice(185000, 'bn');
  assert.ok(formattedBn.includes('৳'), 'Formatted price in Bengali must include ৳');
  assert.ok(formattedBn.includes('১,৮৫,০০০'), 'Formatted price in Bengali should have Bengali digits with comma separators');
});
