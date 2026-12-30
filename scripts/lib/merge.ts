import { COURSE_TYPES, type GolfCourse } from '../../lib/types';
import type { OverrideRow, PartnerType, PlkCourseRow } from './csv';
import { distanceKm, type KakaoPlace, type MatchResult } from './match';

export type ReportStatus = 'confirmed' | 'override' | 'source_coords' | 'address_fallback' | 'excluded' | 'no_coords';
// 빌드 중에만 쓰는 마스터 구분. 결과 파일에는 PLK 이용 가능 여부(plkPartner)만 남긴다(toPublicCourse).
export interface BuildCourse extends GolfCourse { partnerType?: PartnerType; status?: '협의중' }
export function toPublicCourse({ partnerType: _type, status: _status, ...course }: BuildCourse): GolfCourse { return course; }
export interface MergeResult { course: BuildCourse | null; status: ReportStatus; place: KakaoPlace | null; note: string }

export function normalizeHomepage(value: string): string {
  if (!value) return '';
  const url = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try { const parsed = new URL(url); return parsed.hostname.includes('.') ? parsed.href : ''; } catch { return ''; }
}

// 우선순위: 보정 CSV > PLK 파일 > 카카오. PLK 값이 있으면 덮어쓰지 않고 빈 값만 채운다.
export function mergeCourse(row: PlkCourseRow, override: OverrideRow | undefined, match: MatchResult, places: KakaoPlace[], addressPoint: { lat: number; lng: number } | null): MergeResult {
  if (override?.exclude) return { course: null, status: 'excluded', place: null, note: '보정 CSV에서 제외' };
  const notes: string[] = [];
  let place: KakaoPlace | null = null;
  let status: ReportStatus = 'address_fallback';
  if (override?.kakaoPlaceId) {
    place = places.find((candidate) => candidate.id === override.kakaoPlaceId) ?? null;
    if (place) status = 'override';
    else notes.push(`보정 kakao_place_id ${override.kakaoPlaceId}를 검색 결과에서 찾지 못함`);
  } else if (match.status === 'confirmed' && match.best) {
    place = match.best.place;
    status = 'confirmed';
  }
  // 좌표 우선순위: 보정 CSV > 카카오 확정 장소 > 원본 위·경도 > 주소 지오코딩
  // 지도 바탕이 카카오맵이라, 카카오 장소 좌표를 써야 지도 위 골프장 표기와 핀이 맞는다.
  const sourcePoint = row.lat != null && row.lng != null ? { lat: row.lat, lng: row.lng } : null;
  const placePoint = place ? { lat: Number(place.y), lng: Number(place.x) } : null;
  let point = placePoint ?? sourcePoint ?? addressPoint;
  if (placePoint && sourcePoint && distanceKm(placePoint, sourcePoint) > 0.3) notes.push(`마스터 좌표와 ${distanceKm(placePoint, sourcePoint).toFixed(1)}km 차이 → 카카오 위치 사용`);
  if (override?.lat != null && override.lng != null) { point = { lat: override.lat, lng: override.lng }; status = 'override'; }
  if (!point) return { course: null, status: 'no_coords', place, note: [...notes, '좌표를 찾지 못해 제외'].join(' / ') };
  if (status === 'address_fallback' && sourcePoint) status = 'source_coords';
  if (status === 'address_fallback') notes.push('장소 매칭 미확정: 주소 좌표 사용');
  if (status === 'source_coords') notes.push('카카오 장소 미확정: 원본 좌표 사용 (전화·카카오맵 링크 없음)');
  const homepage = normalizeHomepage(row.homepage);
  if (row.homepage && !homepage) notes.push(`홈페이지 형식 오류: ${row.homepage}`);
  const course: BuildCourse = {
    id: row.plkCode,
    name: row.name,
    address: row.address,
    lat: point.lat,
    lng: point.lng,
    holes: row.holes,
    phone: row.phone || place?.phone || '',
    homepage,
    plkPartner: row.partnerType !== null && !row.status,
  };
  if (row.partnerType && !row.status) course.partnerType = row.partnerType;
  if (row.status) course.status = row.status;
  if (row.partnerNote) course.partnerNote = row.partnerNote;
  if (place?.place_url) course.kakaoPlaceUrl = place.place_url.replace(/^http:/, 'https:');
  return { course, status, place, note: notes.join(' / ') };
}

export function validateCourses(courses: GolfCourse[]): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const course of courses) {
    const label = `${course.id} ${course.name}`;
    if (ids.has(course.id)) errors.push(`${label}: id 중복`);
    ids.add(course.id);
    if (!course.id || !course.name || !course.address) errors.push(`${label}: 필수값 누락`);
    if (!(course.lat >= 33 && course.lat <= 39 && course.lng >= 124 && course.lng <= 132)) errors.push(`${label}: 좌표가 대한민국 범위를 벗어남 (${course.lat}, ${course.lng})`);
    if (course.holes !== null && !(Number.isInteger(course.holes) && course.holes > 0)) errors.push(`${label}: 홀 수 오류`);
    if (course.courseType !== undefined && !COURSE_TYPES.includes(course.courseType)) errors.push(`${label}: 운영 형태 오류`);
    if (course.homepage && !/^https?:\/\//.test(course.homepage)) errors.push(`${label}: 홈페이지는 http(s)만 허용`);
  }
  return errors;
}
