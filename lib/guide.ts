// 관리자 보기: PLK 이용가능 골프장 안내(대외비)의 구분값.
// 이 저장소와 사이트는 공개다. 골프장별 값은 여기에 넣지 않고 비공개 저장소의 guide.json에만 둔다.
export const GUIDE_KINDS = ['제휴', '페이백 전용'] as const;
export const MEMBER_TYPES = ['회원제', '대중제'] as const;
export type GuideKind = (typeof GUIDE_KINDS)[number];
export type MemberType = (typeof MEMBER_TYPES)[number];
export type GuideFlag = 'special' | 'hidden';
export const FLAG_LABELS: Record<GuideFlag, string> = { special: '특별이용', hidden: '앱 미노출' };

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

export const GUIDE_PATH = 'guide.json';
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

// ── 골라 보기 ──────────────────────────────────────────────
// area는 "제휴|경기 동부"처럼 구분과 함께 적는다(같은 지역 이름이 양쪽에 있을 수 있다).
export interface GuideFilter { kind: GuideKind | null; member: MemberType | null; flag: GuideFlag | null; area: string | null }
export const EMPTY_GUIDE_FILTER: GuideFilter = { kind: null, member: null, flag: null, area: null };
export const areaKey = (entry: GuideEntry) => `${entry.kind}|${entry.area}`;
export const isGuideFiltered = (filter: GuideFilter) => Object.values(filter).some(Boolean);

export function matchesGuide(entry: GuideEntry | undefined, filter: GuideFilter): boolean {
  if (!isGuideFiltered(filter)) return true;
  if (!entry) return false;
  return (!filter.kind || entry.kind === filter.kind) && (!filter.member || entry.member === filter.member) && (!filter.flag || !!entry[filter.flag]) && (!filter.area || areaKey(entry) === filter.area);
}

// 버튼마다 "이것을 누르면 몇 곳인지": 같은 묶음의 선택은 빼고 나머지 조건만 적용해 센다.
export interface GuideCounts { kind: Record<GuideKind, number>; member: Record<MemberType, number>; flag: Record<GuideFlag, number>; area: Record<string, number> }
export function countGuide(entries: GuideEntry[], filter: GuideFilter): GuideCounts {
  const counts: GuideCounts = { kind: { 제휴: 0, '페이백 전용': 0 }, member: { 회원제: 0, 대중제: 0 }, flag: { special: 0, hidden: 0 }, area: {} };
  for (const entry of entries) {
    if (matchesGuide(entry, { ...filter, kind: null, area: null })) counts.kind[entry.kind] += 1;
    if (matchesGuide(entry, { ...filter, member: null })) counts.member[entry.member] += 1;
    if (matchesGuide(entry, { ...filter, flag: null })) { if (entry.special) counts.flag.special += 1; if (entry.hidden) counts.flag.hidden += 1; }
    if (matchesGuide(entry, { ...filter, area: null })) counts.area[areaKey(entry)] = (counts.area[areaKey(entry)] ?? 0) + 1;
  }
  return counts;
}

// ── 비공개 저장소에서 읽기 ─────────────────────────────────────
export interface GuideAccess { repo: string; token: string }
export class GuideAccessError extends Error { constructor(message: string, public denied: boolean) { super(message); } }

export async function fetchGuide({ repo, token }: GuideAccess, request: typeof fetch = fetch): Promise<Guide> {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new GuideAccessError('저장소는 "계정/저장소" 형식으로 적어 주세요.', true);
  const headers = { Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' };
  const get = async (path: string, accept: string) => {
    let response: Response;
    try { response = await request(`https://api.github.com/repos/${repo}${path}`, { headers: { ...headers, Accept: accept }, cache: 'no-store' }); }
    catch { throw new GuideAccessError('GitHub에 연결하지 못했어요. 네트워크를 확인해 주세요.', false); }
    if (response.ok) return response;
    const messages: Record<number, string> = { 401: '토큰이 올바르지 않거나 만료되었어요.', 403: '토큰 권한이 부족해요. 비공개 저장소의 Contents 읽기 권한이 필요해요.', 404: `비공개 저장소나 ${GUIDE_PATH} 파일을 찾지 못했어요. 저장소 이름과 토큰 권한을 확인해 주세요.` };
    throw new GuideAccessError(messages[response.status] ?? `GitHub 오류 ${response.status}`, response.status in messages);
  };
  // 저장소가 실수로 공개로 바뀌면 쓰지 않고 알린다.
  const info = await (await get('', 'application/vnd.github+json')).json() as { private?: boolean };
  if (info.private !== true) throw new GuideAccessError('이 저장소는 공개 상태예요. 대외비 자료는 비공개 저장소에만 둘 수 있어요.', true);
  return parseGuide(await (await get(`/contents/${GUIDE_PATH}`, 'application/vnd.github.raw+json')).text());
}
