// 공유 링크: 주소에 조건을 담아 원하는 화면으로 바로 연다(게시판·배너·카카오톡 공유용).
// 예) …/golfmap/?region=강원&type=대중제&plk=1, …/golfmap/?course=A-104, …/golfmap/?q=용인&sort=near
import { choice, isChosen, type Choice, type ChoiceState } from './choice';
import type { Region } from './region';
import { REGIONS } from './region';
import { COURSE_TYPES, type CourseType } from './types';

export interface ViewParams { q: string; regions: Choice<Region>; types: Choice<CourseType>; plk: ChoiceState; sort: 'default' | 'distance'; course: string | null; view: 'map' | 'list'; fav: ChoiceState }
// 예전 공유 링크(?kind=제휴, ?kind=이용협약)도 PLK 필터로 연다.
const OLD_PLK_KINDS = ['제휴', '이용협약'];

// 여러 개를 고르면 쉼표로 잇고, 빼는 값 앞에는 -를 붙인다(?type=회원제,대중제 / ?type=-체력단련장). 모르는 값은 버린다.
const readChoice = <T extends string>(text: string | null, known: readonly T[]): Choice<T> => { const parts = (text ?? '').split(','); return choice(known.filter((value) => parts.includes(value)), known.filter((value) => parts.includes(`-${value}`) && !parts.includes(value))); };
const writeChoice = (value: Choice<string>) => [...value.only, ...value.not.map((item) => `-${item}`)].join(',');
// 켜고 끄는 조건: 1은 보기, 0은 빼기
const readState = (text: string | null): ChoiceState => text === '1' ? 'only' : text === '0' ? 'not' : null;

export function readViewParams(search: string): Partial<ViewParams> {
  const params = new URLSearchParams(search);
  const result: Partial<ViewParams> = {};
  const q = params.get('q'); if (q) result.q = q;
  const regions = readChoice(params.get('region'), REGIONS); if (isChosen(regions)) result.regions = regions;
  const types = readChoice(params.get('type'), COURSE_TYPES); if (isChosen(types)) result.types = types;
  const plk = readState(params.get('plk')) ?? (OLD_PLK_KINDS.includes(params.get('kind') ?? '') ? 'only' : null); if (plk) result.plk = plk;
  if (params.get('sort') === 'near') result.sort = 'distance';
  const course = params.get('course'); if (course) result.course = course;
  if (params.get('view') === 'list') result.view = 'list';
  const fav = readState(params.get('fav')); if (fav) result.fav = fav;
  return result;
}

// 기본값은 빼서 짧은 주소를 만든다.
export function buildViewSearch(view: Partial<ViewParams>): string {
  const params = new URLSearchParams();
  if (view.q) params.set('q', view.q);
  if (view.regions && isChosen(view.regions)) params.set('region', writeChoice(view.regions));
  if (view.types && isChosen(view.types)) params.set('type', writeChoice(view.types));
  if (view.plk) params.set('plk', view.plk === 'only' ? '1' : '0');
  if (view.sort === 'distance') params.set('sort', 'near');
  if (view.course) params.set('course', view.course);
  if (view.view === 'list') params.set('view', 'list');
  if (view.fav) params.set('fav', view.fav === 'only' ? '1' : '0');
  const text = params.toString();
  return text ? `?${text}` : '';
}

// 모바일은 시스템 공유 창, 그 외는 클립보드 복사. 결과 문구를 돌려준다.
export async function shareLink(url: string, title: string): Promise<string> {
  try {
    if (navigator.share && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) { await navigator.share({ title, url }); return ''; }
    await navigator.clipboard.writeText(url);
    return '링크를 복사했어요. 게시판·카카오톡에 붙여 넣으세요.';
  } catch (error) {
    if ((error as Error).name === 'AbortError') return '';
    return `이 링크를 복사해 주세요: ${url}`;
  }
}
