# NCC-15: FIPS Mesh Locator Family and Capability

**Status:** Published
**Category:** Discovery / Resolution / Capabilities
**Author(s):** lostcause
**Supersedes:** None

**Related NCCs (Informative)**

- NCC-02: Pubkey-owned service identity and trust. Unaffected; this convention adds a locator family and a capability identifier, not a new identity or trust mechanism.
- NCC-05: Identity-bound service locator resolution. This convention defines `fips` as an additional `family` value for NCC-05 endpoint objects. It does not modify NCC-05 itself.
- NCC-07: Service capability manifest. This convention defines `fips:` as a capability namespace under NCC-07's existing extensible identifier scheme. It does not modify NCC-07 itself.
- NCC-00: Publication and revision conventions.

---

## Abstract

[FIPS](https://github.com/mmalmi/fips) ("Free Internetworking Peering System") is a separate, third-party, self-organizing mesh network project that derives each node's IPv6 address deterministically from a secp256k1 public key — the same key type used as Nostr identity. This creates a natural, narrow integration point with the existing NCC-02 / NCC-05 / NCC-07 service-discovery stack.

NCC-15 does not define, modify, or depend on the FIPS mesh protocol itself. It defines only:

1. `fips` as an additional `family` value for NCC-05 (NCC-05 §5.4) locator endpoint objects, so a FIPS-derived address can be carried inside an existing, encrypted NCC-05 locator record.
2. `fips:` as a capability identifier namespace for NCC-07 (NCC-07 §7), so a service can declare that it is reachable over the FIPS mesh.

Everything about how the FIPS mesh itself works — its handshake, its overlay-join mechanism, its own Nostr event kind — remains entirely out of scope and is treated as an external dependency.

---

## 1. Motivation

NCC-05 already anticipates this kind of extension: it explicitly allows "alternative locator types such as tunnels, overlays, or onion services" alongside its primary `ip:port` use case, and its endpoint object already carries a `family` field (`onion`, `ipv6`, `ipv4`).

A FIPS mesh address is a plausible fourth family, with one property the existing three do not have: it is intended to be *derived from* the publishing pubkey (via a `fd00::/8` ULA address built from a SHA-256 digest of the public key), rather than merely associated with it, per the FIPS project's own design documentation.

That documentation is not yet precise enough to restate as a formula here: it gives the derivation only as a short diagram, which is internally inconsistent about the final byte count (describing both a 16-byte truncated hash and, elsewhere, a 15-byte identity-cache key against the same derivation), and does not state which public key encoding is hashed. NCC-15 therefore does not define the derivation itself — see §6 — and treats it as an external dependency on whatever the upstream FIPS project ultimately specifies.

The intended property, once that upstream ambiguity is resolved, is that the derivation is deterministic and one-way, so a client that already trusts a service's pubkey (via NCC-02) could compute the expected FIPS address itself and use it as an independent cross-check against any `fips`-family endpoint a locator record presents — additive to, not a replacement for, the `k` transport-key fingerprint model NCC-02 and NCC-05 already define. §3.2 defines this check structurally, deferring the actual derivation function to the upstream specification in effect at resolution time.

---

## 2. Scope

This convention defines:

- The `fips` value for the `family` field of an NCC-05 endpoint object.
- The `fips:` capability namespace for NCC-07 `cap` tags.
- The derivation check a client MAY apply to a `fips`-family endpoint.

This convention does **not** define:

- The FIPS mesh wire protocol, handshake, or transports.
- How a client joins the FIPS mesh overlay (this is FIPS's own concern; as of this writing, FIPS uses a separate kind `37195` parameterized-replaceable event, `d = "fips-overlay-v1"`, to advertise overlay join endpoints — unrelated to NCC-05 service locator records and not redefined here).
- Any service-advertisement format internal to the FIPS mesh itself. At the time of writing, the upstream FIPS project does not yet specify one; NCC-07 (via the `fips:` namespace defined below) is intended to fill exactly this gap at the Nostr-NCC layer.
- How, or whether, the FIPS static (Noise) key relates to the Nostr pubkey. This is undocumented upstream and explicitly out of scope — see §6.
- Whether Nostr relays ever carry FIPS mesh traffic as a fallback transport. The upstream project's own documents disagree with each other on this point, and NCC-15 takes no position on it — see §6.

---

## 3. The `fips` Locator Family (extends NCC-05 §5.4)

An NCC-05 endpoint object MAY use:

```json
{ "family": "fips", "url": "<transport>://[<fd00::/8-address>]:<port>", "priority": <int> }
```

### 3.1 Requirements

- `url` MUST resolve to an address in the `fd00::/8` range, formatted per standard IPv6 bracket notation.
- The `k` transport-key fingerprint field defined by NCC-05 §5.4 is OPTIONAL for `fips`-family endpoints and carries no special meaning beyond its existing NCC-05/NCC-02 definition; FIPS mesh link and end-to-end authentication are internal to the FIPS protocol and are not represented by `k`.
- Publishers SHOULD only include a `fips`-family endpoint for a locator record whose publishing pubkey matches the one the address was derived from (see §3.2). A publisher advertising a FIPS address derived from a different pubkey is publishing a record that will fail client-side verification and SHOULD NOT do so.

### 3.2 Client Verification (Normative)

A client that receives a `fips`-family endpoint and already holds the trusted publishing pubkey for the service (e.g. via NCC-02) SHOULD:

1. Compute the expected FIPS address from that pubkey, using the address-derivation function currently specified by the upstream FIPS project (see §6; NCC-15 does not restate this function, since the upstream specification is not yet precise enough to quote verbatim).
2. Compare it against the address in `url`.
3. Treat a mismatch the same way NCC-02 §"k requirements" treats a transport-key mismatch: fail closed unless explicitly overridden.

This check is possible only because the address is intended to be derived, not merely asserted — it is the main reason this family is useful beyond a generic IPv6 entry. Until the upstream derivation function is unambiguously specified (§6), implementers MUST treat step 1 as unresolved and MUST NOT guess at a formula; a client unable to perform step 1 reliably SHOULD treat a `fips`-family endpoint as unverified rather than fail closed on a self-computed mismatch that may simply reflect a wrong guess at the formula.

### 3.3 What This Family Does Not Provide

- It does not establish that the address is currently reachable, or that a FIPS node is running there. Resolution per NCC-05 §7 (freshness, cooldowns, endpoint ordering) still applies unchanged.
- It does not establish that the client is already joined to the FIPS mesh overlay. A client with no overlay connectivity cannot use a `fips`-family endpoint regardless of how it resolves.
- It does not substitute for, or interact with, FIPS's own kind `37195` overlay advertisement.

---

## 4. The `fips:` Capability Namespace (extends NCC-07 §7)

A service MAY declare FIPS mesh reachability using an NCC-07 `cap` tag:

```
["cap", "fips:mesh"]
```

meaning: the service claims it is reachable over the FIPS mesh, typically via a `fips`-family NCC-05 locator endpoint for the same identity.

Per NCC-07's existing rules, this is a declarative, self-asserted claim. It does not prove reachability, correct FIPS protocol implementation, or that any specific locator record is current; clients needing more than the claim resolve via NCC-05 as normal and apply §3.2 above.

Future, more specific identifiers (for example a sub-capability for a particular FIPS protocol version) MAY be defined under the same `fips:` namespace by a document that updates this one; this convention defines only the bare `fips:mesh` identifier.

---

## 5. Example

A runnable example composing [`ncc-05-js`](../ncc-05/ncc-05-js/) and [`ncc-07-js`](../ncc-07/ncc-07-js/) to publish and resolve the `fips` family and `fips:mesh` capability defined below is at [`example/`](example/).

```json
{
  "kind": 30058,
  "pubkey": "<service-pubkey-hex>",
  "tags": [["d", "addr"]],
  "content": "<encrypted: { v:1, ttl:600, updated_at:<unix>, endpoints: [ { \"family\": \"fips\", \"url\": \"tcp://[fd1a:2b3c:4d5e:6f70:8192:a3b4:c5d6:e7f8]:8443\", \"priority\": 50 } ] }>"
}
```

```json
{
  "kind": 30062,
  "pubkey": "<service-pubkey-hex>",
  "tags": [
    ["d", "capabilities"],
    ["cap", "ncc:02"],
    ["cap", "ncc:05"],
    ["cap", "fips:mesh"]
  ],
  "content": ""
}
```

A client holding the trusted pubkey for this service sees the `fips:mesh` capability, resolves the NCC-05 locator record, decrypts it, finds the `fips`-family endpoint, verifies the address against the pubkey per §3.2 (using the upstream FIPS derivation function, once unambiguous), and — provided it already has FIPS overlay connectivity — attempts the connection.

---

## 6. Explicitly Out of Scope

The upstream FIPS project is pre-stable (v0.2.0 at the time of writing; its own README states the protocol and APIs are not yet stable) and has three specific open ambiguities this convention deliberately does not resolve or depend on:

- **Address derivation precision.** The upstream design documentation describes the pubkey-to-address derivation only as a diagram, and that diagram is internally inconsistent about the final byte count, and does not state which public key encoding is hashed. NCC-15's §3.2 verification step is defined structurally (compute the address, compare it) but deliberately does not restate a derivation formula; implementers MUST source the current, authoritative derivation from the upstream FIPS project rather than from this document.
- **Noise static key binding.** FIPS's Noise IK/XK handshakes authenticate mesh links and end-to-end sessions, but the upstream documentation does not specify how (or whether) the Noise static key is bound to the Nostr pubkey the address was derived from. NCC-15's §3.2 check only ever verifies the *address*, derived one-way from the pubkey; it makes no claim about the Noise handshake's key material, and clients MUST NOT treat a passing §3.2 check as authentication of the FIPS session itself.
- **Relay fallback.** FIPS's own documentation is internally inconsistent about whether Nostr relays ever carry FIPS mesh datagrams as a fallback transport. NCC-15 takes no position on this and does not define relay-based FIPS fallback.

All three points should be revisited once upstream FIPS stabilizes and resolves them; this convention is scoped narrowly enough that doing so should not require changes to §§3–5.

---

## 7. Security and Privacy Considerations

- A `fips`-family endpoint, like any NCC-05 endpoint, is only as private as the encryption NCC-05 mandates for locator record content (NCC-05 §5.1). Once the upstream derivation function is unambiguous, it is expected to be one-way but public knowledge (anyone could compute it from a known pubkey); NCC-15 adds no new confidentiality property beyond what NCC-05 already provides for the record carrying it.
- Advertising `fips:mesh` via NCC-07 discloses that a service participates in the FIPS mesh, consistent with NCC-07 §15's general privacy guidance on capability disclosure.
- Once §3.2 can be performed reliably, a `fips`-family endpoint is expected to be harder to spoof under an unrelated pubkey than a plain `ipv4`/`ipv6` entry — but that check is address-level only and is not a substitute for FIPS's own session authentication (see §6).

---

## 8. Status

NCC-15 is published but narrowly scoped, and the `fips` family and `fips:mesh` capability it defines are the only parts of this document under NCC-15's own authority. It tracks a pre-stable upstream project (FIPS) and is expected to be revised, or to gain a sub-capability scheme, once FIPS's own protocol and event formats stabilize — the open ambiguities in §6 remain open regardless of this document's own publication status.

If FIPS mesh is not relevant to a deployment, NCC-02, NCC-05, and NCC-07 behave exactly as already specified; NCC-15 adds a family and a capability identifier, nothing more.
