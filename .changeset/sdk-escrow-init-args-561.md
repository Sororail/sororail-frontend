---
"@sororail/sdk": patch
---

`EscrowClient.init` now sends all nine arguments the contract expects (#561). It takes optional `disputeTimeout`, `reference` and `arbiterFeeBps`, defaulting to none, none and 0, so existing callers keep working. It rejects an `arbiterFeeBps` above 1000, a non-positive `disputeTimeout`, a `disputeTimeout` without an `arbiter`, and a `reference` that is not 32 bytes, before any RPC call.
