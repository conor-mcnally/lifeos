#!/usr/bin/env node
// npm run update-key
// Makes the key that signs LifeOS's updates (see electron/signing.cjs), once.
//
// The private key is kept outside the project, readable only by you:
//   ~/.config/lifeos-release/update-key.pem   (or LIFEOS_UPDATE_KEY)
// BACK IT UP, e.g. in a password manager. Without it, installed copies will
// refuse every future update. Never put it on GitHub or share it.
// The public key goes in electron/update-keys.json, which ships with the app.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { PUBLIC_KEYS, SIGNED_LIST, publicKeyOf, releaseName, sign, verify } = require('../electron/signing.cjs');

const KEY_FILE = process.env.LIFEOS_UPDATE_KEY || path.join(os.homedir(), '.config', 'lifeos-release', 'update-key.pem');
const PUBLIC_FILE = path.join(__dirname, '..', 'electron', 'update-keys.json');

// The private key, or an error that says what to do
function readKey() {
  let key;
  try { key = crypto.createPrivateKey(fs.readFileSync(KEY_FILE)); } catch (err) {
    throw new Error(`Can't read the update key (${KEY_FILE}): ${err.code === 'ENOENT' ? 'it isn\'t there. Restore it from your backup' : err.message}.`);
  }
  if (!PUBLIC_KEYS.includes(publicKeyOf(key))) throw new Error('This update key isn\'t the one LifeOS trusts (electron/update-keys.json), so installed copies would refuse the update.');
  return key;
}

// Write lifeos-update.json for a release's files, next to them. Returns its path.
function signRelease(version, files, key = readKey()) {
  const list = files.map(file => {
    const bytes = fs.readFileSync(file);
    return { name: releaseName(path.basename(file)), size: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
  });
  const text = sign({ version, files: list }, key);
  if (!verify(text, version, [publicKeyOf(key)])) throw new Error('The signature didn\'t check out.');
  const out = path.join(path.dirname(files[0]), SIGNED_LIST);
  fs.writeFileSync(out, text);
  return out;
}

function create() {
  if (fs.existsSync(KEY_FILE)) { readKey(); console.log(`You already have the update key: ${KEY_FILE}`); return; }
  // A key LifeOS trusts exists but isn't here: a new one would be refused by installed copies
  if (PUBLIC_KEYS.length) throw new Error(`LifeOS already has an update key, but it isn't on this computer. Restore it from your backup to ${KEY_FILE}.`);
  const { privateKey } = crypto.generateKeyPairSync('ed25519');
  fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true, mode: 0o700 });
  fs.writeFileSync(KEY_FILE, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600, flag: 'wx' });
  fs.writeFileSync(PUBLIC_FILE, `${JSON.stringify([publicKeyOf(privateKey)], null, 2)}\n`);
  console.log(`Made the update key: ${KEY_FILE}\nBack it up now (e.g. in a password manager), and never share it.`);
}

module.exports = { readKey, signRelease };
if (require.main === module) {
  try { create(); } catch (err) { console.error(err.message); process.exit(1); }
}
