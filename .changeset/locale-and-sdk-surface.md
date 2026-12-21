---
"@sororail/sdk": patch
---

Reject unsupported locales in `parseAmountInput` instead of silently using the host locale.
Recognize contextual contract errors such as `failed with #42`. Decode StreamNotMultipleOfRate (45) and RecurringExpired (87) from the current contracts. Refresh the declaration
snapshot to match the published entry point and the existing typed batch read helpers.
