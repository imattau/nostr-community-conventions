# NCC-15 Example: Applying the FIPS Locator Family and Capability

This is a non-published example, not a reference implementation package. NCC-15 (see [`../README.md`](../README.md)) adds only a `family` value to NCC-05 and a capability identifier to NCC-07 — it defines no new event kind and no new publishing or resolution logic of its own. So rather than a standalone `ncc-15-js` package, this directory shows how to apply NCC-15 by composing the two existing libraries, [`ncc-05-js`](../../ncc-05/ncc-05-js/) and [`ncc-07-js`](../../ncc-07/ncc-07-js/).

## Files

- [`publish.ts`](publish.ts) — publishes an NCC-05 locator record containing a `fips`-family endpoint, and an NCC-07 capability manifest asserting `fips:mesh` (NCC-15 §§3–4).
- [`resolve.ts`](resolve.ts) — resolves both back, and applies the NCC-15 §3.2 client verification step.

## Running

```sh
npm install
npm run publish-example
npm run resolve-example -- <service-pubkey-hex>
```

## What this does and does not demonstrate

It demonstrates:

- That a `fips`-family endpoint is carried inside an ordinary, encrypted NCC-05 locator record — no wire format changes.
- That `fips:mesh` is an ordinary NCC-07 `cap` string outside the `nip:`/`ncc:`/`pubkey:` namespaces NCC-07 itself defines, and is passed through unchanged by `ncc-07-js` because NCC-07 §7 treats unrecognised namespaces as legal opaque strings, not errors.
- The *shape* of the NCC-15 §3.2 verification step: resolve the capability, resolve the endpoint, then check the endpoint's address against one computed from the pubkey.

It deliberately does **not** demonstrate a working address-derivation function. `resolve.ts`'s `deriveExpectedFipsAddress` is a stub that always returns `null` ("cannot verify yet"). As explained in NCC-15 §6 ("Address derivation precision"), the upstream FIPS project's own design documentation is internally inconsistent about this derivation, so this example does not invent or guess at a formula — it shows the verification step's structure and its "treat as unverified" fallback (§3.2), and leaves the actual derivation to whatever the upstream FIPS project currently specifies at the time an implementer builds this for real.

It also does not demonstrate joining the FIPS mesh overlay itself, performing the FIPS Noise handshake, or anything else NCC-15 §2 explicitly excludes — those remain the FIPS project's own concern.
