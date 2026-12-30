import type { ReactNode } from 'react';
import { Star } from 'lucide-react';
import { REGIONS, type Region } from '@/lib/region';
import { TYPE_FILTERS, type CourseType } from '@/lib/types';
export type PartnerFilter = 'all' | 'plk';
export interface FilterCounts { kind: Record<PartnerFilter, number>; type: Record<CourseType | 'all', number> }
const KINDS: { value: PartnerFilter; label: string; dot?: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'plk', label: 'PLK', dot: 'partner' },
];
// 필터 한 줄: 왼쪽에 무엇을 고르는 줄인지 적고, 오른쪽에 버튼을 둔다.
export function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return <div className="filter-row" role="group" aria-label={label}><span className="filter-label" aria-hidden="true">{label}</span><div className="chips">{children}</div></div>;
}
// 누구나 쓰는 기본 필터: PLK 여부 → 지역 → 구분(운영 형태). 서로 독립이라 함께 고를 수 있다.
export default function GolfCourseFilter({ kind, onKind, counts, region, onRegion, type, onType, favorite }: {
  kind: PartnerFilter;
  onKind: (value: PartnerFilter) => void;
  counts: FilterCounts | null;
  region: Region | 'all';
  onRegion: (value: Region | 'all') => void;
  type: CourseType | 'all';
  onType: (value: CourseType | 'all') => void;
  favorite: { active: boolean; count: number; onToggle: () => void };
}) {
  return <>
    <div className="filter-top">
      <div className="segmented" role="group" aria-label="PLK 이용 가능 여부">{KINDS.map(({ value, label, dot }) => <button key={value} aria-pressed={kind === value} className={kind === value ? 'active' : ''} onClick={() => onKind(value)}>{dot && <i className={`dot ${dot}`}/>}{label}{counts && <span className="count">{counts.kind[value]}</span>}</button>)}</div>
      <button aria-pressed={favorite.active} className={`chip fav-chip${favorite.active ? ' active' : ''}`} onClick={favorite.onToggle}><Star size={15}/>관심{favorite.count > 0 && <span>{favorite.count}</span>}</button>
    </div>
    <FilterRow label="지역">{(['all', ...REGIONS] as const).map((value) => <button key={value} aria-pressed={region === value} className={`chip${region === value ? ' active' : ''}`} onClick={() => onRegion(value)}>{value === 'all' ? '전국' : value}</button>)}</FilterRow>
    <FilterRow label="구분">{(['all', ...TYPE_FILTERS] as const).map((value) => <button key={value} aria-pressed={type === value} className={`chip${type === value ? ' active' : ''}`} onClick={() => onType(value)}>{value === 'all' ? '전체' : value}{counts && value !== 'all' && <span className="count">{counts.type[value]}</span>}</button>)}</FilterRow>
  </>;
}
