// Encryption at rest for on-device data: AES-GCM 256 with a non-extractable key kept in IndexedDB.
// The key never leaves the browser; the localStorage blob is ciphertext.
const DB = 'uyir-keys', STORE = 'k', KEY_ID = 'state-key'

function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error)
  })
}
async function getKey(): Promise<CryptoKey> {
  const db = await idb()
  const existing: CryptoKey | undefined = await new Promise((res, rej) => { const q = db.transaction(STORE).objectStore(STORE).get(KEY_ID); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error) })
  if (existing) return existing
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  await new Promise((res, rej) => { const q = db.transaction(STORE, 'readwrite').objectStore(STORE).put(key, KEY_ID); q.onsuccess = () => res(null); q.onerror = () => rej(q.error) })
  return key
}
const b64 = (b: ArrayBuffer | Uint8Array) => { const u = b instanceof Uint8Array ? b : new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s) }
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export let encryptionActive = false
let keyP: Promise<CryptoKey> | null = null
export async function initCrypto() {
  try { if (!crypto?.subtle || !indexedDB) throw 0; keyP = getKey(); await keyP; encryptionActive = true } catch { encryptionActive = false; keyP = null }
  return encryptionActive
}
export async function encryptStr(plain: string): Promise<string> {
  if (!keyP) return 'plain:' + plain
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyP, new TextEncoder().encode(plain))
  return 'enc:' + b64(iv) + ':' + b64(ct)
}
export async function decryptStr(blob: string): Promise<string | null> {
  if (blob.startsWith('plain:')) return blob.slice(6)
  if (!blob.startsWith('enc:') || !keyP) return null
  const [, iv, ct] = blob.split(':')
  try { const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await keyP, unb64(ct)); return new TextDecoder().decode(p) } catch { return null }
}
export async function hashPassword(pass: string, salt?: string) {
  const s = salt || b64(crypto.getRandomValues(new Uint8Array(16)))
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(s), iterations: 120000, hash: 'SHA-256' }, base, 256)
  return { hash: b64(bits), salt: s }
}
