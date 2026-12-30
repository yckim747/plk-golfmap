import { choice, isChosen, setChoice, type Choice } from './choice';
import type { Region } from './region';
import type { CourseType } from './types';

export interface ParsedQuery { keywords: string[]; notKeywords: string[]; regions: Choice<Region>; types: Choice<CourseType>; plk: 'plk' | 'non' | null; nearby: boolean }

// 권역 단어(시·도 단위). 시·군 이름(용인, 부산 등)은 주소 검색어로 남긴다.
const REGION_WORDS: [Region, string[]][] = [
  ['수도권', ['수도권', '경기도', '경기권']],
  ['강원', ['강원', '강원도', '강원권']],
  ['충청', ['충청', '충청도', '충청권', '충북', '충남', '충청북도', '충청남도']],
  ['전라', ['전라', '전라도', '전라권', '호남', '전북', '전남', '전라북도', '전라남도']],
  ['경상', ['경상', '경상도', '경상권', '영남', '경북', '경남', '경상북도', '경상남도']],
  ['제주', ['제주', '제주도', '제주권']],
];
// PLK로 이용할 수 있는 골프장만 찾는 말
const PLK_WORDS = ['plk', '피엘케이', 'plk제휴', '제휴', '이용협약', '협약', '파트너'];
// 구분(운영 형태)을 찾는 말
const TYPE_WORDS: [CourseType, string[]][] = [
  ['회원제', ['회원제']],
  ['대중제', ['대중제', '퍼블릭', '대중골프장']],
  ['비회원제', ['비회원제']],
  ['혼합', ['혼합']],
  ['체력단련장', ['체력단련장', '군골프장']],
];
// 바로 앞의 조건을 빼는 말: "제주 빼고 대중제"
const NOT_WORDS = ['빼고', '빼줘', '제외', '제외하고', '제외한', '말고'];
const NEARBY_WORDS = ['가까운', '가까이', '근처', '주변', '근방', '인근', '내위치', '여기'];
// 검색 의미가 없는 말(음성 검색에서 자주 붙는 표현)
const STOP_WORDS = new Set(['골프장', '골프', '골프장들', '찾아줘', '찾아', '찾기', '찾고', '싶어', '보여줘', '보여', '알려줘', '알려', '검색', '검색해줘', '해줘', '있는', '있나', '어디', '어디야', '곳', '좀', '내', '나', '목록', '리스트', '모두', '전부', '다']);
// 끝에 붙은 조사: "용인에" → 용인, "강원도의" → 강원도
const JOSA = /(에서|에있는|으로|에는|에도|에|의|은|는|이|가|을|를|로|도|만)$/;

function normalizeToken(token: string): string {
  const lower = token.toLowerCase().replace(/[.,!?~]/g, '');
  const stripped = lower.replace(JOSA, '');
  return stripped.length >= 2 ? stripped : lower;
}

// "강원도 PLK 골프장 찾아줘" → { regions: 강원 보기, plk: 'plk', keywords: [] }
// "가까운 골프장" → nearby, "용인에 있는 골프장" → keywords: [용인]
export function parseSearchQuery(text: string): ParsedQuery {
  const result: ParsedQuery = { keywords: [], notKeywords: [], regions: choice(), types: choice(), plk: null, nearby: false };
  const compact = text.replace(/\s+/g, '');
  if (NEARBY_WORDS.some((word) => compact.includes(word))) result.nearby = true;
  let exclude: (() => void) | null = null; // 바로 앞 조건을 빼기로 바꾸는 일
  // "제주빼고"처럼 붙여 쓴 말도 나눈다.
  for (const raw of text.replace(/(\S)(빼고|제외하고|말고)(?=\s|$)/g, '$1 $2').split(/\s+/).filter(Boolean)) {
    if (NOT_WORDS.includes(raw.replace(/[.,!?~]/g, ''))) { exclude?.(); exclude = null; continue; }
    const token = normalizeToken(raw);
    if (STOP_WORDS.has(token) || STOP_WORDS.has(raw.toLowerCase())) continue;
    if (NEARBY_WORDS.some((word) => token === word || token.startsWith(word))) continue;
    // 조사를 떼기 전 단어로도 확인한다("경상남도"의 '도'는 조사가 아니다).
    const forms = [raw.toLowerCase().replace(/[.,!?~]/g, ''), token];
    const region = REGION_WORDS.find(([, words]) => forms.some((form) => words.includes(form)))?.[0];
    if (region) { result.regions = setChoice(result.regions, region, 'only'); exclude = () => { result.regions = setChoice(result.regions, region, 'not'); }; continue; }
    const type = TYPE_WORDS.find(([, words]) => forms.some((form) => words.includes(form)))?.[0];
    if (type) { result.types = setChoice(result.types, type, 'only'); exclude = () => { result.types = setChoice(result.types, type, 'not'); }; continue; }
    if (forms.some((form) => PLK_WORDS.includes(form))) { result.plk = 'plk'; exclude = () => { result.plk = 'non'; }; continue; }
    result.keywords.push(token);
    exclude = () => { result.keywords.pop(); result.notKeywords.push(token); };
  }
  return result;
}

export const hasConditions = (parsed: ParsedQuery) => isChosen(parsed.regions) || isChosen(parsed.types) || !!parsed.plk;
// 버튼으로 옮긴 조건을 빼고 검색창에 남길 글
export const remainingText = (parsed: ParsedQuery) => [...parsed.keywords, ...parsed.notKeywords.map((keyword) => `${keyword} 빼고`)].join(' ');
export function describeParsed(parsed: ParsedQuery): string {
  const without = (value: string) => `${value} 빼고`;
  return [...parsed.regions.only, ...parsed.regions.not.map(without), ...parsed.types.only, ...parsed.types.not.map(without), parsed.plk === 'plk' ? 'PLK' : parsed.plk ? without('PLK') : null, parsed.nearby ? '가까운 순' : null, ...parsed.keywords.map((keyword) => `'${keyword}'`), ...parsed.notKeywords.map((keyword) => without(`'${keyword}'`))].filter(Boolean).join(' · ');
}
