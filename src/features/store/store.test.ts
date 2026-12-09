import { expect, test } from 'vitest';

import { offerState } from './store';

test('a purchased offer stays sold even when the wallet is empty', () => {
  expect(offerState({ purchased: true, price: 40 }, 0)).toBe('sold');
});

test('exact balance permits a purchase, one Protein short does not', () => {
  const offer = { purchased: false, price: 40 };
  expect(offerState(offer, 40)).toBe('buy');
  expect(offerState(offer, 39)).toBe('short');
});
