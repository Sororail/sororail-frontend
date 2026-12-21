# @sororail/sdk

## 0.2.0

### Minor Changes

- 1f59eb0: `FreighterSigner` now checks the extension's live account and network instead
  of trusting what it saw at connect.
  
  - `currentAddress()` and `networkPassphrase()` read what is currently selected
    in Freighter. `assertNetwork(expected)` throws the new `NetworkMismatchError`
    when the extension is on a different network.
  - `signTransaction` refuses with a `SigningError` if the user switched accounts
    after connecting, and with `NetworkMismatchError` — naming the network to
    switch to — if Freighter is on a different network than the transaction.
  - `FreighterApi` accepts the optional `getNetwork` and `getNetworkDetails`
    extension methods.
  - The published package now includes `CHANGELOG.md`.
- 40e2b9b: Initial release: typed clients for all five SoroRail payment contracts.
  
  - `EscrowClient`, `StreamClient`, `VestingClient`, `RecurringClient` and
    `BatchPayoutClient`, matching the contracts deployed to Stellar testnet.
  - Separately accessible call stages — `prepare` → `simulate` → `signAndSend` —
    so a confirmation screen can show what a transaction will do before anyone
    signs it.
  - Injected signing: the SDK never holds a secret key. Ships `FreighterSigner`
    (accepting both the `getPublicKey` and `getAddress` extension API shapes) and
    `KeypairSigner` for tests and scripts.
  - Contract failures decode to a typed `ContractError` carrying the ABI integer,
    the variant name, the owning contract and a message written for a person.
  - Amounts are `bigint` throughout, with `toStroops` / `fromStroops` /
    `formatAmount`. `toStroops` takes a string and refuses to truncate excess
    precision rather than silently dropping it.
- 75a0ca1: Read-only client methods (`get`, `state`, `claimable` and the other simulated
  reads) now work without a `publicKey`. They simulate from the all-zero account
  instead of throwing a `ValidationError`, so an app can show a position before a
  wallet is connected. Calls that build a transaction to sign still require a
  `publicKey` and still reject without one.
- 9ba802c: Bring the SDK in line with the current `sororail-contracts` entry points.
  
  - `BatchPayoutClient.preview` now sends the `onlyEoa` flag the contract requires (#572). It defaults to `false`, so existing calls keep working.
  - Adds `BatchPayoutClient.executeEqualSplit` and `previewEqual`, plus the `EqualSplitReceipt` type, which reports `amountEach` and `dust` (#573).
  - `Receipt` now decodes the `memo` field, `null` when none was supplied (#576). Code that builds a `Receipt` object by hand must add `memo`.
  - Adds `StreamClient.withdrawTo` and `StreamClient.topUpFrom`. Both reject non-positive amounts before any RPC call (#577).
- f89d3ae: `EscrowClient` gains `cancel()`, letting the depositor cancel an unfunded escrow (#563).
- 4661fa7: `EscrowClient` gains `extendDeadline(newDeadline)`. Because the contract's `extend_deadline` requires authorization from both the depositor and the beneficiary, `PreparedCall` gains `addAuthorization(signer)` to sign a second party's Soroban authorization entry before `signAndSend`, and `KeypairSigner` implements the new `AuthEntrySigner` interface it needs (#565). See `examples/escrow-extend-deadline.ts` for the full two-signer flow.
- d08f1bd: `EscrowClient` gains `resolveTimeout(caller?)`, exposing the contract's `resolve_timeout` entry point. `caller` defaults to the client's `publicKey`, and the method throws a clear `ValidationError` when neither is available (#564).
- 737cf03: - `RecurringClient.chargesMade()` and `totalCharged()` expose the on-chain counters (#570).
  - `BatchPayoutClient.executeWeighted()` splits a total by basis-point shares that must sum to 10,000 (#574).
  - `BatchPayoutClient.execute` and `executeEqual` now send `onlyEoa` (default `false`) and an optional 32-byte `memo`, matching the current contract (#571).
  - `BatchPayoutClient.executeManyTokens()` pays recipients across several tokens in one transaction, with the new `MultiTokenPayment` type (#575).
- 8aeca90: - Remove the private workspace root from the published dependencies (#590). A `prepack` check now fails on any `file:`, `link:`, `workspace:` or `portal:` dependency.
  - **Breaking:** `batchRead` and `batchReadSafe` take an array of thunks (`() => Promise<T>`) instead of `{ client, method, args }` objects (#591). Call the typed client method inside each thunk.
  - `toStroops` accepts commas only as thousands separators in groups of three, and rejects them elsewhere (#592).
  - `formatAmount` joins the fraction with the locale's decimal separator, so `de-DE` gives `1.234,5` (#593).
- 372e272: - `RecurringClient.authorize` takes an optional `validUntil` and sends it as the eighth contract argument (#567). Without it, subscription creation failed against the current contract.
  - `RecurringClient` gains `pause()`, `resume()` and `updateAmount(newAmount)` (#569). `updateAmount` rejects a non-positive amount before any RPC call.
  - `Authorization` now decodes `validUntil`, `maxAmount`, `pendingAmountPerPeriod`, `totalCharged` and `pausedAt` (#568). Consumers building `Authorization` values by hand need the new fields.
  - `EscrowClient` gains the reads `timeToDeadline()`, `isFundable()`, `arbiter()` and `parties()` (#566).
- d14ef84: - Add `StreamClient.previewCreate`, `StreamClient.hasEnded` and `StreamClient.transferRecipient` (#578, #579).
  - Add `VestingClient.claimAmount`, `VestingClient.transferBeneficiary`, and the reads `unvested`, `percentVestedBps`, `nextUnlockAt` and `schedule`, with a `Checkpoint` type (#580, #581).

### Patch Changes

- 11e8e03: Add comprehensive unit tests and edge case handling for `toStroops`, `fromStroops`, `formatAmount`, and `requirePositive` in `@sororail/sdk`.
- 2c0149c: Keep the original failure as `cause` on every wrapped RPC and simulation error (#370).
  
  - Simulation errors, rejected submissions and failed transactions now carry the
    full RPC response as `error.cause`, not just the extracted error string or
    result XDR. Incomplete simulations and unconfirmed (`NOT_FOUND`) transactions,
    which previously had no `cause`, carry their response too.
  - `decodeError(input, { cause })` decodes the code and message from `input` and
    attaches `cause` instead; `cause` still defaults to `input`.
  - `SororailError#toString()` is always the one-line `Name: message` and never
    includes `cause`. A non-string, non-Error input now gets a short message
    instead of `[object Object]`.
- 90907e5: Reject unsupported locales in `parseAmountInput` instead of silently using the host locale.
  Recognize contextual contract errors such as `failed with #42`. Decode StreamNotMultipleOfRate (45) and RecurringExpired (87) from the current contracts. Refresh the declaration
  snapshot to match the published entry point and the existing typed batch read helpers.
- c077aa2: No SDK change. Marks the release in which the reference application was built
  against this version of the client, which exercised the full public surface for
  the first time outside its own tests.
- b2c9410: Guard the public API in CI and refresh the generated declaration snapshot.
  
  - `test/public-api.test.ts` snapshots the runtime exports of `src/index.ts`, so
    removing or renaming one fails CI until the list is updated on purpose.
  - `api:check` now passes again: `api-surface.snapshot.d.ts` is regenerated for
    the `fromStroops` doc comment that had drifted from `src/`.
  - `typecheck:examples` compiles every file in `examples/` against the client API
    on each PR.
  - `bundle:check` (run by `tsup` after every build) fails when the shipped ESM
    bundle grows past its budget.
- 2f30162: `asVoid` now checks that an entry point declared to return `()` actually returned nothing (`undefined` or `null`) and throws a `ValidationError` otherwise, so a contract that does not match this SDK version fails loudly instead of having its return value silently discarded.
- 12216db: - Error codes now cover every variant in the contracts' shared error enum, including `IdenticalParties`, the newer escrow, vesting and recurring errors, and `BatchRecipientIsContract`. Before, these surfaced as an unknown error.
  - Building a transaction no longer advances a sequence number that is reused. Only the sequence number is cached, and each build starts from a fresh account, so a simulate-only read cannot change the sequence of a later transaction.
  - Read calls simulate from the read-only source even when a `publicKey` is set. An unfunded key can now read a position, and a read makes no account lookup.
- 1290e69: `EscrowClient.init` now sends all nine arguments the contract expects (#561). It takes optional `disputeTimeout`, `reference` and `arbiterFeeBps`, defaulting to none, none and 0, so existing callers keep working. It rejects an `arbiterFeeBps` above 1000, a non-positive `disputeTimeout`, a `disputeTimeout` without an `arbiter`, and a `reference` that is not 32 bytes, before any RPC call.
- 81c15e7: `EscrowClient`'s `parseEscrow` now decodes `disputeTimeout`, `reference`, `arbiterFeeBps`, `disputedAt`, `createdAt` and `fundedAt` on the `Escrow` type (#562). These fields were present on the contract but previously dropped by the SDK.
- 2089570: - Restrict `allowHttp: true` to loopback RPC hosts so remote plaintext endpoints require HTTPS.

<!--
  Generated by Changesets. `pnpm version-packages` turns the pending files in
  `.changeset/` into a release entry at the top of this file and bumps the
  version; `pnpm release` publishes it. Describe changes with
  `pnpm changeset` rather than editing this file by hand.
-->
