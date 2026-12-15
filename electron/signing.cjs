// ============================================================
//  The update key: proof that a release really came from the maintainer.
//
//  Every release has a small file, lifeos-update.json, listing its version
//  and each file's size and SHA-256, signed with a private key that only
//  exists on the maintainer's computer (scripts/update-key.js). The matching
//  public key, below, can check a signature but not make one. So even
//  someone who got into the GitHub account couldn't push out a fake update.
//
//  PUBLIC_KEYS can hold more than one, to move to a new key: release a
//  version that knows both, then start signing with the new one.
// ============================================================
const crypto = require('crypto');

const SIGNED_LIST = 'lifeos-update.json';
const PUBLIC_KEYS = require('./update-keys.json');

const publicKey = (base64) => crypto.createPublicKey({ key: Buffer.from(base64, 'base64'), format: 'der', type: 'spki' });
const publicKeyOf = (privateKey) => crypto.createPublicKey(privateKey).export({ format: 'der', type: 'spki' }).toString('base64');

// GitHub turns spaces in file names into dots
const releaseName = (name) => name.replace(/ /g, '.');

// { version, files: [{ name, size, sha256 }] } → the text of lifeos-update.json
function sign(list, privateKey) {
  const signed = JSON.stringify({ app: 'lifeos', ...list });
  return JSON.stringify({ signed, signature: crypto.sign(null, Buffer.from(signed), privateKey).toString('base64') }, null, 2);
}

// The list in lifeos-update.json, or null unless it's signed with our key
// and is for this version (so an old release's list can't be reused)
function verify(text, version, keys = PUBLIC_KEYS) {
  try {
    const { signed, signature } = JSON.parse(text);
    const bytes = Buffer.from(signed);
    if (!keys.some(k => crypto.verify(null, bytes, publicKey(k), Buffer.from(signature, 'base64')))) return null;
    const list = JSON.parse(signed);
    return list.app === 'lifeos' && list.version === version && Array.isArray(list.files) ? list : null;
  } catch {
    return null;
  }
}

module.exports = { SIGNED_LIST, PUBLIC_KEYS, publicKeyOf, releaseName, sign, verify };
