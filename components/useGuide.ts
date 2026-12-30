'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { parseGuide, type Guide } from '@/lib/guide';
import { deriveKey, LOCK_FILE, unlock, WrongPasswordError, type LockedGuide } from '@/lib/guideLock';

// 관리자 보기: 주소 끝에 #admin을 붙이면 비밀번호 창이 열린다. 비밀번호가 맞으면 잠긴 자료를 이 브라우저에서만 푼다.
// 비밀번호와 풀린 자료는 저장하지 않는다. "기억하기"를 켜면 꺼내 볼 수 없는 형태의 열쇠만 이 기기에 남긴다.
export const ADMIN_HASH = '#admin';
const ON_KEY = 'plk-golfmap:guide-on';
const readOn = () => { try { return localStorage.getItem(ON_KEY) !== '0'; } catch { return true; } };
const writeOn = (on: boolean) => { try { localStorage.setItem(ON_KEY, on ? '1' : '0'); } catch { /* 저장소를 쓸 수 없음 */ } };

function keyStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open('plk-golfmap', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('keys');
      open.onerror = () => resolve(undefined);
      open.onsuccess = () => {
        const transaction = open.result.transaction('keys', mode);
        const request = run(transaction.objectStore('keys'));
        transaction.oncomplete = () => { open.result.close(); resolve(request.result); };
        transaction.onabort = () => { open.result.close(); resolve(undefined); };
      };
    } catch { resolve(undefined); }
  });
}
const forget = () => keyStore('readwrite', (store) => store.delete('guide'));

async function loadLocked(): Promise<LockedGuide> {
  let response: Response;
  try { response = await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/${LOCK_FILE}`, { cache: 'no-cache' }); }
  catch { throw new Error('관리자 자료를 불러오지 못했습니다. 네트워크를 확인해 주세요.'); }
  if (!response.ok) throw new Error(response.status === 404 ? '관리자 자료가 아직 올라가지 않았습니다.' : '관리자 자료를 불러오지 못했습니다. 잠시 후 다시 해 주세요.');
  return response.json() as Promise<LockedGuide>;
}

export function useGuide() {
  const [guide, setGuide] = useState<Guide | null>(null);
  const [on, setOn] = useState(false);
  const [asking, setAsking] = useState(false);
  const [notice, setNotice] = useState('');
  // 화면이 열리면 지도 쪽에서 주소를 정리하며 #admin을 지우므로, 그 전에 바로 읽어 둔다.
  const wanted = useRef(false);
  const ready = useRef(false);
  useEffect(() => {
    let cancelled = false;
    ready.current = false;
    if (location.hash === ADMIN_HASH) wanted.current = true;
    const ask = () => { if (wanted.current) { wanted.current = false; setAsking(true); } };
    const onHash = () => { if (location.hash !== ADMIN_HASH) return; wanted.current = true; history.replaceState(null, '', location.pathname + location.search); if (ready.current) ask(); };
    void (async () => {
      const key = await keyStore<CryptoKey | undefined>('readonly', (store) => store.get('guide'));
      if (key) {
        try { const result = parseGuide(await unlock(await loadLocked(), key)); if (!cancelled) { setGuide(result); setOn(readOn()); } }
        catch (error) {
          if (cancelled) return;
          if (error instanceof WrongPasswordError) { await forget(); setNotice('관리자 비밀번호가 바뀌었습니다. 다시 입력해 주세요.'); setAsking(true); }
          else setNotice((error as Error).message);
        }
      }
      if (!cancelled) { ready.current = true; ask(); }
    })();
    window.addEventListener('hashchange', onHash);
    return () => { cancelled = true; window.removeEventListener('hashchange', onHash); };
  }, []);
  const open = useCallback(async (password: string, remember: boolean) => {
    if (!globalThis.crypto?.subtle) throw new Error('보안 연결(https)에서만 열 수 있습니다.');
    const locked = await loadLocked();
    const key = await deriveKey(password, locked.salt, locked.iterations);
    const result = parseGuide(await unlock(locked, key));
    if (remember) await keyStore('readwrite', (store) => store.put(key, 'guide')); else await forget();
    setGuide(result); setOn(true); writeOn(true); setAsking(false);
  }, []);
  const lockAgain = useCallback(() => { setGuide(null); setOn(false); void forget(); setNotice('관리자 보기를 잠갔습니다.'); }, []);
  const toggle = useCallback(() => setOn((value) => { writeOn(!value); return !value; }), []);
  return { guide, on: on && !!guide, toggle, open, lock: lockAgain, asking: asking && !guide, cancel: useCallback(() => setAsking(false), []), notice };
}
