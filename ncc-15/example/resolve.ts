// Example: resolve a service's fips:mesh capability and fips-family NCC-05
// endpoint, and apply the structural verification step from NCC-15 §3.2.
//
// This composes the existing ncc-05-js and ncc-07-js libraries; NCC-15 adds
// no new resolution logic of its own beyond the family value and the
// verification step shown here (see ../README.md §§3-4).
//
// Run with: npm install && npm run resolve-example -- <service-pubkey-hex>

import { SimplePool } from 'nostr-tools';
import { NCC05Resolver } from 'ncc-05-js';
import { resolveCapabilityManifest, hasCapability } from 'ncc-07-js';

const relays = ['wss://relay.example'];

/**
 * NCC-15 §3.2, step 1: compute the address this service's FIPS node is
 * expected to use, from its pubkey.
 *
 * NCC-15 deliberately does NOT define this function (see ../README.md §6,
 * "Address derivation precision"): the upstream FIPS project's own design
 * documentation is internally inconsistent about the byte count involved
 * and does not state which public key encoding is hashed. Implementers
 * MUST source this from the FIPS project's current, authoritative
 * specification -- not invent or copy a formula from this example.
 */
function deriveExpectedFipsAddress(_servicePubkeyHex: string): string | null {
  // Placeholder: see the comment above. Returning null means "cannot verify
  // yet", which the caller below treats as unverified rather than a mismatch.
  return null;
}

async function main(servicePubkeyHex: string) {
  const pool = new SimplePool();

  // 1. Does the service even claim fips:mesh reachability? (NCC-15 §4)
  const manifest = await resolveCapabilityManifest(pool, relays, servicePubkeyHex);
  if (!hasCapability(manifest, 'fips:mesh')) {
    console.log('Service does not advertise fips:mesh.');
    pool.close(relays);
    return;
  }

  // 2. Resolve the NCC-05 locator record and find a fips-family endpoint.
  const resolver = new NCC05Resolver({ pool });
  const record = await resolver.resolve(servicePubkeyHex);
  const fipsEndpoint = record?.endpoints.find(e => e.family === 'fips');

  if (!fipsEndpoint) {
    console.log('fips:mesh was advertised, but no fips-family locator endpoint was found.');
    resolver.close();
    return;
  }

  // 3. Apply the NCC-15 §3.2 verification step.
  const expected = deriveExpectedFipsAddress(servicePubkeyHex);
  if (expected === null) {
    // NCC-15 §3.2: "a client unable to perform step 1 reliably SHOULD treat
    // a fips-family endpoint as unverified rather than fail closed."
    console.log(`fips endpoint present but UNVERIFIED (no derivation function available): ${fipsEndpoint.url}`);
  } else if (fipsEndpoint.url.includes(expected)) {
    console.log(`fips endpoint VERIFIED: ${fipsEndpoint.url}`);
  } else {
    // NCC-15 §3.2: fail closed on mismatch, same as an NCC-02 'k' mismatch.
    console.log(`fips endpoint MISMATCH -- refusing to use it: ${fipsEndpoint.url}`);
  }

  resolver.close();
}

main(process.argv[2] ?? '<service-pubkey-hex>');
