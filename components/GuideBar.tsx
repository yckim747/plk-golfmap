'use client';
import { LockKeyhole } from 'lucide-react';
import { codeOf, GUIDE_USAGES, hasDetails, monthLabel, releaseDetails, USAGE_LABELS, usageOf, type Guide, type GuideCounts, type GuideEntry, type GuideFilter, type GuideUsage } from '@/lib/guide';
import type { GolfCourse } from '@/lib/types';
import { choice } from '@/lib/choice';
import { AllChip, ConditionChip, FilterRow, MultiChips, type Tell } from './GolfCourseFilter';
import './guide.css';

export const USAGE_LOOK: Record<GuideUsage, 'partner' | 'payback' | 'unlisted'> = { 제휴: 'partner', '페이백 전용': 'payback', '앱 미노출': 'unlisted' };

// 지도 위쪽의 관리자 보기 스위치와 PLK 이용 방식 버튼. 비밀번호로 연 브라우저에서만 그려진다.
// 지역·구분(회원제, 대중제)은 누구나 쓰는 기본 필터에 있으므로 여기에는 PLK 이용 방식만 둔다.
export default function GuideBar({ guide, on, onToggle, onLock, filter, onFilter, counts, tell }: { guide: Guide; on: boolean; onToggle: () => void; onLock: () => void; filter: GuideFilter; onFilter: (filter: GuideFilter) => void; counts: GuideCounts; tell: Tell }) {
  const partnerOnly = filter.usages.only.length === 1 && filter.usages.only[0] === '제휴';
  const area = filter.area.only[0] ?? (filter.area.not.length ? `-${filter.area.not[0]}` : '');
  const areas = [...new Set(Object.values(guide.courses).filter((entry) => usageOf(entry) === '제휴').map((entry) => entry.area))].filter((name) => counts.area[name] || area.endsWith(name));
  return <section className="guide-bar" aria-label="관리자 보기">
    <div className="guide-head">
      <button role="switch" aria-checked={on} className="guide-switch" onClick={onToggle}><i/>관리자 보기</button>
      <small>{monthLabel(guide.month)} · 대외비</small>
      <button className="guide-lock" onClick={onLock}><LockKeyhole size={16}/>잠그기</button>
    </div>
    {on && <FilterRow label="이용 방식">
      <MultiChips all="전체" options={GUIDE_USAGES} value={filter.usages} onChange={(usages) => onFilter({ ...filter, usages, area: choice() })} tell={tell} counts={counts.usage} labelOf={(usage) => USAGE_LABELS[usage]} content={(usage) => <><i className={`dot ${USAGE_LOOK[usage]}`}/>{USAGE_LABELS[usage]}</>}/>
    </FilterRow>}
    {on && <FilterRow label="세부 조건">
      <AllChip label="전체" active={!hasDetails(filter)} onClear={() => onFilter(releaseDetails(filter))} tell={tell}/>
      <ConditionChip label="영문 표기" state={filter.code} onState={(code) => onFilter({ ...filter, code })} tell={tell} count={counts.code}/>
      <ConditionChip label="특별이용" state={filter.special} onState={(special) => onFilter({ ...filter, special })} tell={tell} count={counts.special}><b className="guide-special">특별이용</b></ConditionChip>
      {partnerOnly && <select className={`chip${filter.area.only.length ? ' active' : filter.area.not.length ? ' excluded' : ''}`} aria-label="제휴 세부 지역" value={area} onChange={({ target: { value } }) => onFilter({ ...filter, area: !value ? choice() : value.startsWith('-') ? choice([], [value.slice(1)]) : choice([value]) })}>
        <option value="">세부 지역</option>
        <optgroup label="이 지역만 보기">{areas.map((name) => <option key={name} value={name}>{name} ({counts.area[name] ?? 0})</option>)}</optgroup>
        <optgroup label="이 지역 빼고 보기">{areas.map((name) => <option key={name} value={`-${name}`}>{name} 빼고</option>)}</optgroup>
      </select>}
    </FilterRow>}
  </section>;
}

// 특별이용은 안내 문서처럼 이름에 노랑 형광을 입힌다. 이용 방식은 핀과 표시(제휴, 페이백, 앱 미노출)로 구분한다.
export const guideNameClass = (entry: GuideEntry | undefined) => entry?.special ? 'guide-special' : '';
// 색만으로 구분하지 않도록 같은 내용을 글자로도 적는다.
export const guideSummary = (entry: GuideEntry) => [entry.special ? '특별이용' : '', entry.area].filter(Boolean).join(' · ');

// 외부용 문서의 영문 표기: 이름 옆에 붙인다.
export function GuideCode({ entry }: { entry: GuideEntry | undefined }) {
  const code = codeOf(entry);
  return code ? <span className="guide-code" title="외부용 문서의 영문 표기">{code}</span> : null;
}

export function GuideDetail({ guide, entry, course }: { guide: Guide; entry: GuideEntry | undefined; course: GolfCourse }) {
  const month = monthLabel(guide.month);
  const rows: [string, string][] = entry ? [['이용 방식', entry.hidden ? `${USAGE_LABELS['앱 미노출']} · 이용은 가능(문서 구분: ${entry.kind})` : USAGE_LABELS[usageOf(entry)]], ['세부 지역', entry.area], ['특별이용', entry.special ? '예' : '아니요'], ['문서 이름', entry.name], ['외부용 표기', entry.alias ?? '이름 그대로'], ...(entry.member !== course.courseType ? [['문서의 구분', `${entry.member}(지도와 다름)`] as [string, string]] : []), ...(entry.note ? [['확인할 점', entry.note] as [string, string]] : [])] : [];
  return <section className="guide-detail" aria-label="관리자 정보"><h3>관리자 정보 <small>{month} · 대외비</small></h3>
    {entry ? <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl> : <p>{course.plkPartner ? `지도에는 PLK로 표시되지만 ${month} 안내 문서에 없습니다. 확인이 필요합니다.` : `${month} 안내 문서에 없는 골프장입니다.`}</p>}
  </section>;
}
