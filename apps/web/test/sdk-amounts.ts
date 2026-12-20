/**
 * `fromStroops` for tests that replace `@sororail/sdk` with a small mock. `src/lib/format.ts` imports it from the
 * SDK, so a mock that leaves it out makes every amount render throw. Same algorithm as
 * `packages/sdk/src/utils/amounts.ts`, without the SDK's entrypoint (and `@stellar/stellar-sdk`) behind it.
 */
export function fromStroops(amount: bigint, decimals = 7): string {
  if (decimals === 0) return amount.toString();
  const negative = amount < 0n;
  const digits = (negative ? -amount : amount).toString().padStart(decimals + 1, '0');
  const whole = digits.slice(0, -decimals);
  const fraction = digits.slice(-decimals).replace(/0+$/, '');
  const body = fraction.length > 0 ? `${whole}.${fraction}` : whole;
  return negative ? `-${body}` : body;
}
