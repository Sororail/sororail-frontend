import { describe, expect, it } from 'vitest';

import { batchRead, batchReadSafe } from '../src/utils/batch.js';

const read = (value: number) => async () => value;
const fail = async () => {
  throw new Error('boom');
};

describe('batchRead', () => {
  it('keeps input order and rejects when any item rejects', async () => {
    await expect(batchRead([read(10), fail, read(30)])).rejects.toThrow('boom');
    await expect(batchRead([read(10), read(20), read(30)])).resolves.toEqual([10, 20, 30]);
  });
});

describe('batchReadSafe', () => {
  it('reports failed reads per item while still returning successful values', async () => {
    await expect(batchReadSafe([read(10), fail, read(30)])).resolves.toEqual([
      { status: 'fulfilled', value: 10 },
      { status: 'rejected', reason: expect.any(Error) },
      { status: 'fulfilled', value: 30 },
    ]);
  });
});
