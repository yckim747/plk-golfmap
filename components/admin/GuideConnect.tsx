'use client';
import { useEffect, useState } from 'react';
import { Check, CircleAlert, EyeOff, LoaderCircle, LockKeyhole } from 'lucide-react';
import { fetchGuide, monthLabel } from '@/lib/guide';
import { clearGuideAccess, savedGuideAccess, saveGuideAccess } from '../useGuide';

// 이 기기에서 지도의 "관리자 보기"를 쓰도록 비공개 저장소를 연결한다. 수정 내용 저장용 GitHub 토큰과는 따로 둔다.
export default function GuideConnect() {
  const [repo, setRepo] = useState('');
  const [token, setToken] = useState('');
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error' | 'info'; text: string } | null>(null);
  useEffect(() => {
    const saved = savedGuideAccess();
    setRepo(saved.repo || (process.env.NEXT_PUBLIC_ADMIN_REPO ? `${process.env.NEXT_PUBLIC_ADMIN_REPO}-private` : ''));
    setConnected(!!saved.token);
  }, []);
  const connect = async () => {
    if (!repo || !token) { setMessage({ tone: 'error', text: '비공개 저장소와 읽기 토큰을 입력해 주세요.' }); return; }
    setBusy(true);
    try {
      const guide = await fetchGuide({ repo, token });
      saveGuideAccess(repo, token);
      setConnected(true); setToken('');
      setMessage({ tone: 'ok', text: `연결했어요. ${monthLabel(guide.month)} 자료 ${Object.keys(guide.courses).length}곳을 지도에서 볼 수 있어요.` });
    } catch (error) { setMessage({ tone: 'error', text: (error as Error).message }); }
    finally { setBusy(false); }
  };
  const disconnect = () => { clearGuideAccess(); setConnected(false); setMessage({ tone: 'info', text: '연결을 끊고 이 기기에서 토큰을 지웠어요.' }); };
  return <section className="admin-connect">
    <h2>관리자 보기 연결 {connected && '· 연결됨'}</h2>
    <p>연결한 기기에서만 지도에 &quot;관리자 보기&quot; 스위치가 나타나요. 자료는 비공개 저장소에서 읽고 이 사이트에는 올라가지 않아요. 토큰은 이 브라우저에만 저장돼요.</p>
    <ol><li>github.com → Settings → Developer settings → <b>Fine-grained tokens</b> → Generate new token</li><li>Repository access: <b>Only select repositories</b> → <b>비공개 저장소만</b> 선택</li><li>Permissions: <b>Contents: Read-only</b> → 생성 후 토큰 복사</li></ol>
    <form onSubmit={(event) => { event.preventDefault(); void connect(); }}>
      <label>비공개 저장소<input value={repo} onChange={(event) => setRepo(event.target.value.trim())} placeholder="계정/저장소"/></label>
      <label>읽기 토큰<input type="password" value={token} onChange={(event) => setToken(event.target.value.trim())} placeholder={connected ? '바꿀 때만 입력' : 'github_pat_…'} autoComplete="off"/></label>
      <div className="row"><button className="primary" type="submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={15}/> : <LockKeyhole size={15}/>}연결</button>{connected && <button type="button" className="ghost" onClick={disconnect}><EyeOff size={15}/>연결 끊기</button>}</div>
    </form>
    {message && <p className={`admin-message ${message.tone}`} role="status" style={{ margin: '10px 0 0' }}>{message.tone === 'error' ? <CircleAlert size={16}/> : <Check size={16}/>}<span>{message.text}</span></p>}
  </section>;
}
