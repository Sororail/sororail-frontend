import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StreamClient } from '../src/clients/stream.js';
import { EscrowClient } from '../src/clients/escrow.js';
import { VestingClient } from '../src/clients/vesting.js';
import { RecurringClient } from '../src/clients/recurring.js';
import { BatchPayoutClient } from '../src/clients/batchPayout.js';
import { clientOptions, contractInvocation, mockRpc, PAYEE, PAYER, TOKEN } from './helpers/rpc.js';

describe('Contract encoding - method signature validation', () => {
  beforeEach(() => {
    mockRpc();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function checkCall(
    call: Parameters<typeof contractInvocation>[0],
    method: string,
    arity: number
  ) {
    const invocation = contractInvocation(call);
    expect(invocation.functionName.toString()).toBe(method);
    expect(invocation.args).toHaveLength(arity);
  }

  it('StreamClient.create has correct arity', async () => {
    const call = await new StreamClient(clientOptions).create({
      sender: PAYER,
      recipient: PAYEE,
      token: TOKEN,
      ratePerSecond: 100n,
      start: 1000n,
      stop: 2000n,
      cancellable: true,
    });
    checkCall(call, 'create', 7);
  });

  it('StreamClient.topUp requires an amount', async () => {
    checkCall(await new StreamClient(clientOptions).topUp(1000n), 'top_up', 1);
  });

  it('EscrowClient.init has correct arity', async () => {
    const call = await new EscrowClient(clientOptions).init({
      depositor: PAYER,
      beneficiary: PAYEE,
      arbiter: null,
      token: TOKEN,
      amount: 1000n,
      deadline: 2000n,
    });
    checkCall(call, 'init', 9);
  });

  it('VestingClient.create has correct arity', async () => {
    const call = await new VestingClient(clientOptions).create({
      grantor: PAYER,
      beneficiary: PAYEE,
      token: TOKEN,
      total: 1000n,
      start: 1000n,
      cliff: 500n,
      duration: 1000n,
      revocable: false,
    });
    checkCall(call, 'create', 8);
  });

  it('RecurringClient.authorize has correct arity', async () => {
    const call = await new RecurringClient(clientOptions).authorize({
      payer: PAYER,
      payee: PAYEE,
      token: TOKEN,
      amountPerPeriod: 1000n,
      periodSeconds: 100n,
    });
    checkCall(call, 'authorize', 7);
  });

  it('BatchPayoutClient.execute has correct arity', async () => {
    const call = await new BatchPayoutClient(clientOptions).execute({
      funder: PAYER,
      token: TOKEN,
      recipients: [{ to: PAYEE, amount: 100n }],
    });
    checkCall(call, 'execute', 5);
  });

  it('rejects missing stream arguments', async () => {
    const client = new StreamClient(clientOptions);
    await expect(async () => {
      // @ts-expect-error Deliberately omit the required rate and schedule.
      await client.create({ sender: PAYER, recipient: PAYEE, token: TOKEN });
    }).rejects.toThrow();
  });
});
