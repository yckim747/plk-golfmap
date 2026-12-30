'use client';
import { useCallback, useEffect, useState } from 'react';
import { fetchGuide, GuideAccessError, parseGuide, type Guide } from '@/lib/guide';

// 관리자 보기: 관리 화면(/admin)에서 이 기기에 연결해 둔 경우에만 비공개 저장소에서 자료를 읽는다.
// 자료는 기기에 저장하지 않고 열 때마다 새로 받는다. 기기에는 저장소 이름, 읽기 토큰, 켜짐 여부만 남는다.
const REPO_KEY = 'plk-golfmap:guide-repo';
const TOKEN_KEY = 'plk-golfmap:guide-token';
const ON_KEY = 'plk-golfmap:guide-on';
const read = (key: string) => { try { return localStorage.getItem(key) ?? ''; } catch { return ''; } };
const write = (key: string, value: string) => { try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch { /* 저장소를 쓸 수 없음 */ } };

export const savedGuideAccess = () => ({ repo: read(REPO_KEY), token: read(TOKEN_KEY) });
export const saveGuideAccess = (repo: string, token: string) => { write(REPO_KEY, repo); write(TOKEN_KEY, token); write(ON_KEY, '1'); };
export const clearGuideAccess = () => { write(TOKEN_KEY, ''); write(ON_KEY, ''); };

async function loadLocal(): Promise<Guide | null> {
  if (process.env.NODE_ENV !== 'development') return null;
  try { const response = await fetch('/guide-local.json/', { cache: 'no-store' }); return response.ok ? parseGuide(await response.text()) : null; } catch { return null; }
}

export function useGuide() {
  const [guide, setGuide] = useState<Guide | null>(null);
  const [error, setError] = useState('');
  const [on, setOn] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setOn(read(ON_KEY) === '1');
    const access = savedGuideAccess();
    (access.token ? fetchGuide(access) : loadLocal()).then((result) => { if (!cancelled) setGuide(result); })
      .catch((reason: Error) => { if (!cancelled) setError(reason instanceof GuideAccessError && reason.denied ? `관리자 보기: ${reason.message}` : '관리자 자료를 불러오지 못했어요. 잠시 후 다시 열어 주세요.'); });
    return () => { cancelled = true; };
  }, []);
  const toggle = useCallback(() => setOn((value) => { write(ON_KEY, value ? '' : '1'); return !value; }), []);
  return { guide, on: on && !!guide, toggle, error };
}
