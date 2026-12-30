// 관리자 자료 잠금: 사이트에는 비밀번호로 암호화한 파일만 올리고, 맞는 비밀번호를 넣은 브라우저에서만 푼다.
// 잠근 파일은 누구나 내려받을 수 있으므로 안전은 비밀번호의 길이와 어려움에 달려 있다(PBKDF2-SHA256 → AES-256-GCM).
export const LOCK_FILE = 'guide.lock.json';
export interface LockedGuide { v: 1; iterations: number; salt: string; iv: string; data: string }
const ITERATIONS = 1_000_000;
const INFO = new TextEncoder().encode('plk-golfmap guide v1');
export class WrongPasswordError extends Error { constructor() { super('비밀번호가 맞지 않습니다.'); } }

const toText = (bytes: Uint8Array) => { let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte); return btoa(binary); };
const toBytes = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

// 비밀번호 칸은 한글 입력을 막는 기기가 많다. 한글은 두벌식 자판의 영문 키로 바꿔, 한/영 상태와 상관없이 같은 비밀번호로 본다("가나" = "rksk").
const FIRST = 'r R s e E f a q Q t T d w W c z x v g'.split(' ');
const MIDDLE = 'k o i O j p u P h hk ho hl y n nj np nl b m ml l'.split(' ');
const LAST = ' r R rt s sw sg e f fr fa fq ft fx fv fg a q qt t T d w c z x v g'.split(' ');
const SINGLE = 'r R rt s sw sg e E f fr fa fq ft fx fv fg a q Q qt t T d w W c z x v g'.split(' ');
export function toKeys(password: string): string {
  return [...password.normalize('NFC')].map((char) => {
    const code = char.codePointAt(0)!;
    if (code >= 0xac00 && code <= 0xd7a3) { const index = code - 0xac00; return FIRST[Math.floor(index / 588)] + MIDDLE[Math.floor((index % 588) / 28)] + LAST[index % 28]; }
    if (code >= 0x3131 && code <= 0x314e) return SINGLE[code - 0x3131];
    if (code >= 0x314f && code <= 0x3163) return MIDDLE[code - 0x314f];
    return char;
  }).join('');
}

export async function deriveKey(password: string, salt: string, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(toKeys(password)), 'PBKDF2', false, ['deriveKey']);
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
export const passwordProblem = (password: string) => [...password].length < 4 ? '4자 이상으로 정해 주세요.' : '';
