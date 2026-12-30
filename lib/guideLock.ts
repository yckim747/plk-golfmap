// 관리자 자료 잠금: 사이트에는 비밀번호로 암호화한 파일만 올리고, 맞는 비밀번호를 넣은 브라우저에서만 푼다.
// 잠근 파일은 누구나 내려받을 수 있으므로 안전은 비밀번호의 길이와 어려움에 달려 있다(PBKDF2-SHA256 → AES-256-GCM).
export const LOCK_FILE = 'guide.lock.json';
export interface LockedGuide { v: 1; iterations: number; salt: string; iv: string; data: string }
const ITERATIONS = 1_000_000;
const INFO = new TextEncoder().encode('plk-golfmap guide v1');
export class WrongPasswordError extends Error { constructor() { super('비밀번호가 맞지 않습니다.'); } }

const toText = (bytes: Uint8Array) => { let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte); return btoa(binary); };
const toBytes = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

export async function deriveKey(password: string, salt: string, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: toBytes(salt), iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function unlock(locked: LockedGuide, key: CryptoKey): Promise<string> {
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: toBytes(locked.iv), additionalData: INFO }, key, toBytes(locked.data))); }
  catch { throw new WrongPasswordError(); }
}

// 같은 비밀번호로 매달 다시 잠글 때는 salt를 이어 써서, "이 기기에서 기억하기"를 켠 기기가 계속 열리게 한다.
export async function lock(text: string, password: string, previous?: LockedGuide, iterations = ITERATIONS): Promise<LockedGuide> {
  let salt = toText(crypto.getRandomValues(new Uint8Array(16)));
  let key: CryptoKey | null = null;
  if (previous && previous.iterations === iterations) {
    const old = await deriveKey(password, previous.salt, iterations);
    if (await unlock(previous, old).then(() => true, () => false)) { salt = previous.salt; key = old; }
  }
  key ??= await deriveKey(password, salt, iterations);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: INFO }, key, new TextEncoder().encode(text));
  return { v: 1, iterations, salt, iv: toText(iv), data: toText(new Uint8Array(data)) };
}

// 잠글 때 쓰는 비밀번호 기준. 문제가 없으면 빈 문자열.
export function passwordProblem(password: string): string {
  if (password.length < 14) return '14자 이상으로 정해 주세요. 서로 관계없는 낱말 네다섯 개를 이어 쓰면 외우기 쉽습니다.';
  if (new Set(password).size < 8) return '같은 글자가 너무 많습니다. 서로 다른 글자를 8개 이상 써 주세요.';
  if (/plk|golf|골프|password|1234|qwer/i.test(password)) return 'PLK, golf, 골프, 1234처럼 짐작하기 쉬운 말은 뺀 비밀번호로 정해 주세요.';
  return '';
}
