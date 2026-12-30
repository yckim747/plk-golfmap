'use client';
import { LockKeyhole } from 'lucide-react';
import { FLAG_LABELS, GUIDE_KINDS, isGuideFiltered, MEMBER_TYPES, monthLabel, type Guide, type GuideCounts, type GuideEntry, type GuideFilter, type GuideFlag } from '@/lib/guide';
import './guide.css';

// 지도 위쪽의 관리자 보기 스위치와 골라 보기 버튼. 비밀번호로 연 브라우저에서만 그려진다.
export default function GuideBar({ guide, on, onToggle, onLock, filter, onFilter, counts }: { guide: Guide; on: boolean; onToggle: () => void; onLock: () => void; filter: GuideFilter; onFilter: (filter: GuideFilter) => void; counts: GuideCounts }) {
  const pick = <K extends keyof GuideFilter>(key: K, value: GuideFilter[K], extra: Partial<GuideFilter> = {}) => onFilter({ ...filter, ...extra, [key]: filter[key] === value ? null : value });
  const chip = (label: string, count: number, active: boolean, onClick: () => void, look = '') => <button key={label} className={`chip guide-chip${active ? ' active' : ''}`} aria-pressed={active} onClick={onClick}><b className={look}>{label}</b><span>{count}</span></button>;
  const areas = [...new Set(Object.values(guide.courses).map((entry) => `${entry.kind}|${entry.area}`))];
  return <section className="guide-bar" aria-label="관리자 보기">
    <div className="guide-head">
      <button role="switch" aria-checked={on} className="guide-switch" onClick={onToggle}><i/>관리자 보기</button>
      <small>{monthLabel(guide.month)} · 대외비</small>
      {on && isGuideFiltered(filter) && <button className="guide-clear" onClick={() => onFilter({ kind: null, member: null, flag: null, area: null })}>선택 해제</button>}
      <button className="guide-lock" onClick={onLock}><LockKeyhole size={16}/>잠그기</button>
    </div>
    {on && <div className="chips guide-chips" role="group" aria-label="관리자 구분">
      {GUIDE_KINDS.map((kind) => chip(kind, counts.kind[kind], filter.kind === kind, () => pick('kind', kind, { area: null })))}
      {MEMBER_TYPES.map((member) => chip(member, counts.member[member], filter.member === member, () => pick('member', member), member === '회원제' ? 'guide-member' : ''))}
      {(Object.keys(FLAG_LABELS) as GuideFlag[]).map((flag) => chip(FLAG_LABELS[flag], counts.flag[flag], filter.flag === flag, () => pick('flag', flag), `guide-${flag}`))}
      <select className={`chip${filter.area ? ' active' : ''}`} aria-label="문서의 지역 구분" value={filter.area ?? ''} onChange={(event) => onFilter({ ...filter, area: event.target.value || null })}>
        <option value="">문서 지역 전체</option>
        {GUIDE_KINDS.filter((kind) => !filter.kind || filter.kind === kind).map((kind) => <optgroup key={kind} label={kind}>{areas.filter((area) => area.startsWith(`${kind}|`)).map((area) => <option key={area} value={area}>{area.split('|')[1]} ({counts.area[area] ?? 0})</option>)}</optgroup>)}
      </select>
    </div>}
  </section>;
}

// 문서의 색 표시를 이름에 입힌다: 회원제 빨강, 특별이용 노랑 형광, 앱 미노출 하늘색 형광
export const guideNameClass = (entry: GuideEntry | undefined) => entry ? [entry.member === '회원제' ? 'guide-member' : '', entry.special ? 'guide-special' : '', entry.hidden ? 'guide-hidden' : ''].filter(Boolean).join(' ') : '';
// 색만으로 구분하지 않도록 같은 내용을 글자로도 적는다.
export const guideSummary = (entry: GuideEntry) => [entry.member, entry.special ? FLAG_LABELS.special : '', entry.hidden ? FLAG_LABELS.hidden : '', entry.area].filter(Boolean).join(' · ');

export function GuideDetail({ guide, entry }: { guide: Guide; entry: GuideEntry | undefined }) {
  const rows: [string, string][] = entry ? [['구분', entry.kind], ['운영', entry.member], ['문서 지역', entry.area], ['문서 이름', entry.name], ['특별이용', entry.special ? '예' : '아니요'], ['PLK 앱 노출', entry.hidden ? '안 함(이용은 가능)' : '함'], ['외부용 표기', entry.alias ?? '이름 그대로'], ...(entry.note ? [['확인할 점', entry.note] as [string, string]] : [])] : [];
  return <section className="guide-detail" aria-label="관리자 정보"><h3>관리자 정보 <small>{monthLabel(guide.month)} · 대외비</small></h3>
    {entry ? <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl> : <p>{monthLabel(guide.month)} 안내 문서에 없는 골프장입니다.</p>}
  </section>;
}
