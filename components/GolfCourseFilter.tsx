import type { ReactNode } from 'react';
import { Minus, Star } from 'lucide-react';
import { choice, isChosen, nextState, setChoice, stateOf, type Choice, type ChoiceState } from '@/lib/choice';
import { REGIONS, type Region } from '@/lib/region';
import { TYPE_FILTERS, type CourseType } from '@/lib/types';
export type PartnerFilter = 'all' | 'plk' | 'non'; // non: PLK 빼고
export interface FilterCounts { kind: Record<PartnerFilter, number>; type: Record<CourseType, number> }
export type Tell = (label: string, state: ChoiceState) => void; // 보기·빼기로 바뀔 때 안내
const NEXT_KIND: Record<PartnerFilter, PartnerFilter> = { all: 'plk', plk: 'non', non: 'all' };
// 필터 한 줄: 왼쪽에 무엇을 고르는 줄인지 적고, 오른쪽에 버튼을 둔다.
export function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return <div className="filter-row" role="group" aria-label={label}><span className="filter-label" aria-hidden="true">{label}</span><div className="chips">{children}</div></div>;
}
// 조건 버튼: 누를 때마다 보기(남색) → 빼기(빨강, − 표시) → 해제로 바뀐다.
export function ConditionChip({ label, state, onState, tell, count, look = '', children }: { label: string; state: ChoiceState; onState: (state: ChoiceState) => void; tell: Tell; count?: number; look?: string; children?: ReactNode }) {
  return <button aria-pressed={state !== null} aria-label={`${label}${count === undefined ? '' : ` ${count}곳`}${state === 'only' ? ', 보기' : state === 'not' ? ', 빼기' : ''}`} title="누를 때마다 보기 → 빼기 → 해제" className={`chip ${look}${state === 'only' ? ' active' : state === 'not' ? ' excluded' : ''}`} onClick={() => { const next = nextState(state); onState(next); tell(label, next); }}>
    {state === 'not' && <Minus size={14} strokeWidth={3}/>}<span className="chip-text">{children ?? label}</span>{count !== undefined && <span className="count">{count}</span>}
  </button>;
}
// 줄 맨 앞의 전체 버튼: 그 줄에 고른 조건이 없으면 켜져 있고, 누르면 그 줄의 조건이 모두 풀린다.
export function AllChip({ label, active, onClear, tell }: { label: string; active: boolean; onClear: () => void; tell: Tell }) {
  return <button aria-pressed={active} className={`chip${active ? ' active' : ''}`} onClick={() => { onClear(); tell(label, null); }}>{label}</button>;
}
// 여러 개를 함께 고르는 버튼 묶음. 맨 앞의 전체를 누르면 모두 풀린다.
export function MultiChips<T extends string>({ all, options, value, onChange, tell, counts, labelOf = (option) => option, content }: { all: string; options: readonly T[]; value: Choice<T>; onChange: (value: Choice<T>) => void; tell: Tell; counts?: Record<T, number>; labelOf?: (option: T) => string; content?: (option: T) => ReactNode }) {
  return <>
    <AllChip label={all} active={!isChosen(value)} onClear={() => onChange(choice())} tell={tell}/>
    {options.map((option) => <ConditionChip key={option} label={labelOf(option)} state={stateOf(value, option)} onState={(state) => onChange(setChoice(value, option, state))} tell={tell} count={counts?.[option]}>{content?.(option)}</ConditionChip>)}
  </>;
}
// 누구나 쓰는 기본 필터: PLK 여부 → 지역 → 구분(운영 형태). 서로 독립이라 함께 고를 수 있고, 지역과 구분은 한 줄에서 여러 개를 고를 수 있다.
export default function GolfCourseFilter({ kind, onKind, counts, regions, onRegions, types, onTypes, favorite, tell }: {
  kind: PartnerFilter;
  onKind: (value: PartnerFilter) => void;
  counts: FilterCounts | null;
  regions: Choice<Region>;
  onRegions: (value: Choice<Region>) => void;
  types: Choice<CourseType>;
  onTypes: (value: Choice<CourseType>) => void;
  favorite: { state: ChoiceState; count: number; onState: (state: ChoiceState) => void };
  tell: Tell;
}) {
  const non = kind === 'non';
  return <>
    <div className="filter-top">
      <div className="segmented" role="group" aria-label="PLK 이용 가능 여부">
        <button aria-pressed={kind === 'all'} className={kind === 'all' ? 'active' : ''} onClick={() => onKind('all')}>전체{counts && <span className="count">{counts.kind.all}</span>}</button>
        <button aria-pressed={kind !== 'all'} aria-label={`PLK${counts ? ` ${counts.kind[non ? 'non' : 'plk']}곳` : ''}${non ? ', 빼기' : kind === 'plk' ? ', 보기' : ''}`} title="누를 때마다 보기 → 빼기 → 해제" className={non ? 'active excluded' : kind === 'plk' ? 'active' : ''} onClick={() => onKind(NEXT_KIND[kind])}>{non ? <Minus size={15} strokeWidth={3}/> : <i className="dot partner"/>}<span className="chip-text">PLK</span>{counts && <span className="count">{counts.kind[non ? 'non' : 'plk']}</span>}</button>
      </div>
      <ConditionChip label="관심" look="fav-chip" state={favorite.state} onState={favorite.onState} tell={tell} count={favorite.count || undefined}>{favorite.state !== 'not' && <Star size={15}/>}관심</ConditionChip>
    </div>
    <FilterRow label="지역"><MultiChips all="전국" options={REGIONS} value={regions} onChange={onRegions} tell={tell}/></FilterRow>
    <FilterRow label="구분"><MultiChips all="전체" options={TYPE_FILTERS} value={types} onChange={onTypes} tell={tell} counts={counts?.type}/></FilterRow>
  </>;
}
