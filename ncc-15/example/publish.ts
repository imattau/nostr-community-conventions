// Example: publish a fips-family NCC-05 locator endpoint alongside a
// fips:mesh NCC-07 capability tag, for the same service identity.
//
// This composes the existing ncc-05-js and ncc-07-js libraries; NCC-15
// adds no new publishing logic of its own (see ../README.md §§3-4).
//
// Run with: npm install && npm run publish-example

import { SimplePool, generateSecretKey, getPublicKey } from 'nostr-tools';
import { NCC05Publisher, NCC05Payload } from 'ncc-05-js';
import { publishCapabilityManifest, nccCapability } from 'ncc-07-js';

const relays = ['wss://relay.example'];
const secretKey = generateSecretKey();
const pubkeyHex = getPublicKey(secretKey);

// This address is illustrative only. NCC-15 deliberately does not define
// how to derive it -- see ../README.md §3.2 and §6 ("Address derivation
// precision"). A real publisher computes this using the FIPS project's
// own, currently-specified derivation function, not a formula from here.
const fipsAddress = 'fd00:xxxx:xxxx:xxxx:xxxx:xxxx:xxxx:xxxx';

async function main() {
  // 1. NCC-05 locator record carrying the fips-family endpoint (NCC-15 §3).
  const publisher = new NCC05Publisher();
  const payload: NCC05Payload = {
    v: 1,
    ttl: 600,
    updated_at: Math.floor(Date.now() / 1000),
    endpoints: [
      { type: 'tcp', url: `tcp://[${fipsAddress}]:8443`, priority: 50, family: 'fips' }
    ]
  };
  await publisher.publish(relays, secretKey, payload, { identifier: 'addr', public: false });
  publisher.close(relays);

  // 2. NCC-07 capability manifest declaring fips:mesh reachability (NCC-15 §4).
  //
  // ncc-07-js's builder helpers (nipCapability/nccCapability/pubkeyCapability)
  // cover the three namespaces NCC-07 §7 itself defines. 'fips:mesh' is a new
  // namespace defined by NCC-15, not one of those three, so it is passed as a
  // plain identifier string -- NCC-07 §7 identifiers outside its three defined
  // namespaces remain legal opaque strings, and ncc-07-js's isWellFormedCapability
  // check accepts it as such.
  const pool = new SimplePool();
  await publishCapabilityManifest(pool, relays, {
    secretKey,
    capabilities: [
      nccCapability(2),
      nccCapability(5),
      nccCapability(7),
      'fips:mesh'
    ]
  });
  pool.close(relays);

  console.log(`Published NCC-05 locator and NCC-07 manifest for ${pubkeyHex}`);
}

main();
