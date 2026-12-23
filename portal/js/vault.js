/* Smart Up portal — browser-side crypto for the demo.
   - Passwords: PBKDF2-SHA-256 with a per-user salt (WebCrypto), compared in constant time.
   - A per-browser HMAC key, created as non-extractable and kept in IndexedDB, signs the
     session and each account record, so editing localStorage by hand can't change who you are
     or what role you have. Code running on this page can still use the key, so this stops
     casual tampering only; the real fix is the server described in README → Security notes. */
const DBN = "smartup-vault", STORE = "keys";
const te = new TextEncoder();
export const ITER = 100000;
let keyP = null, fresh = false;

function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DBN, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
/** Keep the key already stored, or store ours, in one transaction so two tabs never end up with different keys. */
function keep(db, k) {
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, "readwrite"), st = tx.objectStore(STORE);
    let out = k;
    const g = st.get("hmac");
    g.onsuccess = () => { if (g.result) out = g.result; else { st.put(k, "hmac"); fresh = true; } };
    tx.oncomplete = () => res(out);
    tx.onerror = () => rej(tx.error);
  });
}
function hmacKey() {
  if (keyP) return keyP;
  keyP = (async () => {
    const k = await crypto.subtle.generateKey({ name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
    try { return await keep(await open(), k); }
    catch { fresh = true; return k; } // no IndexedDB (some private windows): the key lasts for this page only
  })();
  return keyP;
}
/** True when this browser had no key yet (first run of this version, or site data partly cleared). */
export async function keyIsNew() { await hmacKey(); return fresh; }

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = s => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const hex = buf => Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");

export async function sign(text) { return b64(await crypto.subtle.sign("HMAC", await hmacKey(), te.encode(text))); }
/** WebCrypto's verify compares in constant time. */
export async function verify(text, sig) {
  if (typeof sig !== "string" || !sig) return false;
  try { return await crypto.subtle.verify("HMAC", await hmacKey(), unb64(sig), te.encode(text)); } catch { return false; }
}

/** Constant-time string comparison (for password hashes). */
export function same(a, b) {
  a = String(a); b = String(b);
  let r = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) | 0) ^ (b.charCodeAt(i) | 0);
  return r === 0;
}

export async function hashPassword(password, salt, iter = ITER) {
  const base = await crypto.subtle.importKey("raw", te.encode(String(password)), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: te.encode(String(salt)), iterations: iter }, base, 256);
  return `pbkdf2$${iter}$${hex(bits)}`;
}
async function sha256hex(text) { return hex(await crypto.subtle.digest("SHA-256", te.encode(text))); }
/** Checks a password against a stored record; understands the old single SHA-256 hashes so saved demo data still signs in. */
export async function checkPassword(password, rec) {
  const h = String(rec?.h || ""), salt = String(rec?.salt || "");
  if (h.startsWith("pbkdf2$")) {
    const it = Math.min(Math.max(parseInt(h.split("$")[1], 10) || ITER, 10000), 1000000); // a tampered count can't hang the page
    return same(await hashPassword(password, salt, it), h);
  }
  if (!h) { await hashPassword(password, "x"); return false; } // unknown user: same work, so timing doesn't reveal usernames
  return same(await sha256hex(salt + password), h);
}
export const isLegacy = rec => !String(rec?.h || "").startsWith("pbkdf2$");

/* account records and sessions */
const userText = u => ["u1", u.u, u.role, u.ref, u.salt, u.h].join("\n");
export async function tagUser(u) { u.t = await sign(userText(u)); return u; }
export const userOk = u => !!u && verify(userText(u), u.t);
const sessText = s => JSON.stringify(["s1", s.u, s.role, s.ref, s.sid, s.exp, s.at, s.actor ? [s.actor.u, s.actor.ref] : null]);
export async function signSession(s) { s.sig = await sign(sessText(s)); return s; }
export const sessionOk = s => !!s && verify(sessText(s), s.sig);
