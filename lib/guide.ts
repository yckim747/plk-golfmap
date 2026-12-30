// 관리자 보기: PLK 이용가능 골프장 안내(대외비)의 구분값.
// 이 저장소와 사이트는 공개다. 골프장별 값은 여기에 넣지 않고, 비밀번호로 잠근 파일(lib/guideLock.ts)로만 올린다.
import { choice, isChosen, matchesChoice, matchesState, type Choice, type ChoiceState } from './choice';

export const GUIDE_KINDS = ['제휴', '페이백 전용'] as const;
export const MEMBER_TYPES = ['회원제', '대중제'] as const;
export type GuideKind = (typeof GUIDE_KINDS)[number];
export type MemberType = (typeof MEMBER_TYPES)[number];

// PLK 이용 방식: 골프장마다 하나만 해당한다. 제휴 + 페이백 전용 = PLK, 앱 미노출은 이용할 수는 있지만 PLK 앱에 없으므로 PLK에서 뺀다.
export const GUIDE_USAGES = ['제휴', '페이백 전용', '앱 미노출'] as const;
export type GuideUsage = (typeof GUIDE_USAGES)[number];
export const USAGE_LABELS: Record<GuideUsage, string> = { 제휴: '제휴(대기예약 가능)', '페이백 전용': '페이백 전용', '앱 미노출': 'PLK앱 미노출' };
export const USAGE_TAGS: Record<GuideUsage, string> = { 제휴: '제휴', '페이백 전용': '페이백', '앱 미노출': '앱 미노출' }; // 목록처럼 좁은 자리
export const usageOf = (entry: Pick<GuideEntry, 'kind' | 'hidden'>): GuideUsage => entry.hidden ? '앱 미노출' : entry.kind;

export interface GuideEntry {
  name: string; // 안내 문서에 적힌 이름
  kind: GuideKind;
  area: string; // 문서의 지역 구분
  member: MemberType;
  special?: boolean; // 특별이용
  hidden?: boolean; // PLK 앱에는 노출하지 않지만 이용 가능(PMS에는 노출)
  alias?: string; // 외부용 문서의 표기(코드 등). 문서 이름과 같으면 비워 둔다
  note?: string; // 확인할 점
}
export interface Guide { month: string; courses: Record<string, GuideEntry> } // month: YYYY-MM, courses: 지도 골프장 ID → 구분값

export const monthLabel = (month: string) => `${Number(month.slice(0, 4))}년 ${Number(month.slice(5))}월`;

export function parseGuide(text: string): Guide {
  let data: Guide;
  try { data = JSON.parse(text) as Guide; } catch { throw new Error('관리자 자료 파일을 읽지 못했어요.'); }
  if (!data || !/^\d{4}-\d{2}$/.test(data.month) || typeof data.courses !== 'object' || !data.courses) throw new Error('관리자 자료 형식이 달라요.');
  for (const [id, entry] of Object.entries(data.courses)) {
    if (!entry?.name || !entry.area || !GUIDE_KINDS.includes(entry.kind) || !MEMBER_TYPES.includes(entry.member)) throw new Error(`관리자 자료의 값이 올바르지 않아요: ${id}`);
  }
  return data;
}

// 외부용 문서에서 이름 대신 적는 영문 표기(예: Z-101). "표시 안 함" 같은 한글 표기는 해당하지 않는다.
export const codeOf = (entry: GuideEntry | undefined): string => entry?.alias && /^[A-Za-z]/.test(entry.alias) && !/[가-힣]/.test(entry.alias) ? entry.alias : '';

// ── 골라 보기 ──────────────────────────────────────────────
// 이용 방식은 여러 개를 함께 보거나 뺄 수 있다. 영문 표기와 특별이용은 이용 방식과 별개인 조건이고, 이것도 보기와 빼기가 있다.
// 문서의 세부 지역(경기 동부 등)은 제휴에만 있는 구분이라, 제휴만 골랐을 때 좁히는 조건으로 쓴다.
export interface GuideFilter { usages: Choice<GuideUsage>; code: ChoiceState; special: ChoiceState; area: Choice<string> }
export const EMPTY_GUIDE_FILTER: GuideFilter = { usages: choice(), code: null, special: null, area: choice() };
export const isGuideFiltered = (filter: GuideFilter) => isChosen(filter.usages) || hasDetails(filter);
// 전체·PLK를 누르면 이용 방식의 보기 선택만 풀린다. 빼기는 남는다("PLK에서 페이백 빼고").
export const releaseUsages = (filter: GuideFilter): GuideFilter => ({ ...filter, usages: choice([], filter.usages.not), area: choice() });

// 세부 조건 줄의 "전체": 영문 표기, 특별이용, 세부 지역을 한 번에 푼다. 이용 방식은 그대로 둔다.
export const hasDetails = (filter: GuideFilter) => !!filter.code || !!filter.special || isChosen(filter.area);
export const releaseDetails = (filter: GuideFilter): GuideFilter => ({ ...EMPTY_GUIDE_FILTER, usages: filter.usages });

// 안내 문서에 없는 골프장(entry 없음)은 보기 조건에는 들지 않고, 빼기 조건에는 남는다.
export const matchesGuide = (entry: GuideEntry | undefined, filter: GuideFilter): boolean =>
  matchesChoice(filter.usages, entry && usageOf(entry)) && matchesState(filter.code, !!codeOf(entry)) && matchesState(filter.special, !!entry?.special) && matchesChoice(filter.area, entry?.area);

// 버튼마다 "이 값에 몇 곳인지": 자기 줄의 선택은 빼고 나머지 조건만 적용해 센다. 이용 방식을 바꾸면 세부 지역은 풀리므로 빼고 센다.
export interface GuideCounts { usage: Record<GuideUsage, number>; code: number; special: number; area: Record<string, number> }
export function countGuide(entries: GuideEntry[], filter: GuideFilter): GuideCounts {
  const counts: GuideCounts = { usage: { 제휴: 0, '페이백 전용': 0, '앱 미노출': 0 }, code: 0, special: 0, area: {} };
  for (const entry of entries) {
    if (matchesGuide(entry, { ...filter, usages: choice(), area: choice() })) counts.usage[usageOf(entry)] += 1;
    if (codeOf(entry) && matchesGuide(entry, { ...filter, code: null })) counts.code += 1;
    if (entry.special && matchesGuide(entry, { ...filter, special: null })) counts.special += 1;
    if (matchesGuide(entry, { ...filter, area: choice() })) counts.area[entry.area] = (counts.area[entry.area] ?? 0) + 1;
  }
  return counts;
}
