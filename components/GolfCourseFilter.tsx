import type { ReactNode } from 'react';
import { Star } from 'lucide-react';
import { REGIONS, type Region } from '@/lib/region';
import { TYPE_FILTERS, type CourseType } from '@/lib/types';
export type PartnerFilter = 'all' | 'plk';
export interface FilterCounts { kind: Record<PartnerFilter, number>; type: Record<CourseType, number> }
const KINDS: { value: PartnerFilter; label: string; dot?: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'plk', label: 'PLK', dot: 'partner' },
];
// 필터 한 줄: 왼쪽에 무엇을 고르는 줄인지 적고, 오른쪽에 버튼을 둔다.
export function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return <div className="filter-row" role="group" aria-label={label}><span className="filter-label" aria-hidden="true">{label}</span><div className="chips">{children}</div></div>;
}
// 여러 개를 고를 수 있는 버튼 묶음. 고른 것을 다시 누르면 빠지고, 맨 앞의 전체를 누르면 모두 풀린다.
export function MultiChips<T extends string>({ all, options, values, onChange, counts, content = (value) => value }: { all: string; options: readonly T[]; values: T[]; onChange: (values: T[]) => void; counts?: Record<T, number>; content?: (value: T) => ReactNode }) {
  return <>
    <button aria-pressed={!values.length} className={`chip${values.length ? '' : ' active'}`} onClick={() => onChange([])}>{all}</button>
    {options.map((value) => { const on = values.includes(value); return <button key={value} aria-pressed={on} className={`chip${on ? ' active' : ''}`} onClick={() => onChange(options.filter((option) => option === value ? !on : values.includes(option)))}>{content(value)}{counts && <span className="count">{counts[value]}</span>}</button>; })}
  </>;
}
// 누구나 쓰는 기본 필터: PLK 여부 → 지역 → 구분(운영 형태). 서로 독립이라 함께 고를 수 있고, 지역과 구분은 한 줄에서 여러 개를 고를 수 있다.
export default function GolfCourseFilter({ kind, onKind, counts, regions, onRegions, types, onTypes, favorite }: {
  kind: PartnerFilter;
  onKind: (value: PartnerFilter) => void;
  counts: FilterCounts | null;
  regions: Region[];
  onRegions: (values: Region[]) => void;
  types: CourseType[];
  onTypes: (values: CourseType[]) => void;
  favorite: { active: boolean; count: number; onToggle: () => void };
}) {
  return <>
    <div className="filter-top">
      <div className="segmented" role="group" aria-label="PLK 이용 가능 여부">{KINDS.map(({ value, label, dot }) => <button key={value} aria-pressed={kind === value} className={kind === value ? 'active' : ''} onClick={() => onKind(value)}>{dot && <i className={`dot ${dot}`}/>}{label}{counts && <span className="count">{counts.kind[value]}</span>}</button>)}</div>
      <button aria-pressed={favorite.active} className={`chip fav-chip${favorite.active ? ' active' : ''}`} onClick={favorite.onToggle}><Star size={15}/>관심{favorite.count > 0 && <span>{favorite.count}</span>}</button>
    </div>
    <FilterRow label="지역"><MultiChips all="전국" options={REGIONS} values={regions} onChange={onRegions}/></FilterRow>
    <FilterRow label="구분"><MultiChips all="전체" options={TYPE_FILTERS} values={types} onChange={onTypes} counts={counts?.type}/></FilterRow>
  </>;
}
