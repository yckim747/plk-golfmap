'use client';
import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, LoaderCircle, LockKeyhole, X } from 'lucide-react';
import './guide.css';

export default function GuideLogin({ onOpen, onCancel }: { onOpen: (password: string, remember: boolean) => Promise<void>; onCancel: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { const element = dialog.current; if (element && !element.open) { element.showModal(); element.querySelector<HTMLInputElement>('#guide-password')?.focus(); } return () => element?.close(); }, []);
  const submit = async () => {
    if (!password || busy) return;
    setBusy(true); setError('');
    try { await onOpen(password, remember); } catch (reason) { setError((reason as Error).message); setBusy(false); }
  };
  return <dialog ref={dialog} className="guide-login" aria-labelledby="guide-login-title" onCancel={(event) => { event.preventDefault(); onCancel(); }}>
    <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <div className="guide-login-top"><h2 id="guide-login-title">관리자 보기</h2><button type="button" className="icon-button" aria-label="닫기" onClick={onCancel}><X size={20}/></button></div>
      <label htmlFor="guide-password">관리자 비밀번호</label>
      <div className="guide-password"><input id="guide-password" type={visible ? 'text' : 'password'} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={password} onChange={(event) => { setPassword(event.target.value); setError(''); }} aria-invalid={!!error} aria-describedby="guide-login-error"/><button type="button" className="icon-button" aria-label={visible ? '비밀번호 숨기기' : '비밀번호 보기'} aria-pressed={visible} onClick={() => setVisible((value) => !value)}>{visible ? <EyeOff size={20}/> : <Eye size={20}/>}</button></div>
      <p id="guide-login-error" role="alert">{error}</p>
      <label className="guide-remember"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)}/>이 기기에서 기억하기</label>
      <button type="submit" className="primary-button" disabled={busy || !password}>{busy ? <LoaderCircle className="spin" size={18}/> : <LockKeyhole size={18}/>}{busy ? '확인하는 중' : '열기'}</button>
    </form>
  </dialog>;
}
