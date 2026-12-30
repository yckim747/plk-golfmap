import { usageOf, type GuideEntry } from '@/lib/guide';
import type { GolfCourse } from '@/lib/types';
export type MarkerKind = 'partner' | 'regular' | 'payback' | 'unlisted'; // payback, unlisted는 관리자 보기에서만 쓴다
export const MARKER_COLORS: Record<MarkerKind, string> = { partner: '#04599E', regular: '#ffffff', payback: '#ffffff', unlisted: '#0B7A53' };
export const markerKind = (course: GolfCourse): MarkerKind => course.plkPartner ? 'partner' : 'regular';
// 관리자 보기: 제휴는 채운 남색, 페이백 전용은 남색 테두리, 앱 미노출은 녹색, 안내 문서에 없는 곳은 회색 테두리
export const guideKind = (entry: GuideEntry | undefined): MarkerKind => entry ? ({ 제휴: 'partner', '페이백 전용': 'payback', '앱 미노출': 'unlisted' } as const)[usageOf(entry)] : 'regular';
// SVG 핀은 Kakao MarkerClusterer와 함께 쓸 수 있다. 모든 핀에 골프 깃발을 넣고 구분은 색으로만 한다
// (PLK 이용 가능 남색 · 그 외 흰색). 'P'는 퍼블릭으로 오해될 수 있어 쓰지 않는다.
const FLAG_INK: Record<MarkerKind, string> = { partner: '#ffffff', regular: '#292929', payback: '#04599E', unlisted: '#ffffff' };
export function markerImageUrl(kind: MarkerKind) {
  const fill = MARKER_COLORS[kind];
  const stroke = kind === 'regular' ? '#9aa3b2' : kind === 'payback' ? '#04599E' : '#ffffff';
  const ink = FLAG_INK[kind];
  // 깃대 + 삼각 깃발 + 홀컵(작은 타원)
  const flag = `<g transform="translate(0.4 3.6)"><path d="M15.5 8.5v15" stroke="${ink}" stroke-width="1.8" stroke-linecap="round"/><path d="M16.2 8.6l7.3 3.1-7.3 3.1z" fill="${ink}"/><ellipse cx="15.5" cy="23.6" rx="3.4" ry="1.1" fill="${ink}" opacity=".55"/></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="44" viewBox="0 0 36 44"><defs><filter id="s" x="-30%" y="-20%" width="160%" height="150%"><feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#292929" flood-opacity=".28"/></filter></defs><g><path filter="url(#s)" d="M18 41c-1-2.6-3.4-5.4-6.4-8.1A14 14 0 1 1 24.4 32.9C21.4 35.6 19 38.4 18 41Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>${flag}</g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
