// 운영 형태 목록(data/source/course-types.csv) → 지도의 courseType
// 필요한 컬럼: 골프장코드(지도 ID), 골프장명, 구분. 출처·비고는 기록용이라 읽지 않는다. 구분이 빈칸이면 값을 지우고(확인하지 못함), 목록에 없는 곳은 그대로 둔다.
import { parse } from 'csv-parse/sync';
import { COURSE_TYPES, type CourseType, type GolfCourse } from '../../lib/types';

export const COURSE_TYPES_FILE = 'data/source/course-types.csv';
export interface CourseTypeRow { code: string; name: string; type: CourseType | null }
export interface CourseTypesResult { listed: number; changed: number; counts: string; unmatched: CourseTypeRow[] }

export function parseCourseTypes(text: string): CourseTypeRow[] {
  const rows = parse(text, { bom: true, columns: true, skip_empty_lines: true, trim: true, relax_column_count: true }) as Record<string, string>[];
  if (!rows.length) throw new Error('운영 형태 목록이 비어 있습니다.');
  for (const column of ['골프장코드', '골프장명', '구분']) if (!(column in rows[0])) throw new Error(`운영 형태 목록에 필요한 컬럼이 없습니다: ${column}`);
  const seen = new Set<string>();
  return rows.map((row, index) => {
    const at = `운영 형태 목록 ${index + 2}행(${row['골프장명']})`;
    const code = row['골프장코드'];
    if (!code) throw new Error(`${at}: 골프장코드가 없습니다.`);
    if (seen.has(code)) throw new Error(`${at}: 같은 골프장코드가 두 번 있습니다.`);
    seen.add(code);
    const type = COURSE_TYPES.find((value) => value === row['구분']) ?? null;
    if (row['구분'] && !type) throw new Error(`${at}: 구분은 ${COURSE_TYPES.join(', ')} 또는 빈칸이어야 합니다.`);
    return { code, name: row['골프장명'], type };
  });
}

export function applyCourseTypes(courses: GolfCourse[], rows: CourseTypeRow[]): CourseTypesResult {
  const byId = new Map(courses.map((course) => [course.id, course]));
  let changed = 0;
  const unmatched: CourseTypeRow[] = [];
  for (const row of rows) {
    const course = byId.get(row.code);
    if (!course) { unmatched.push(row); continue; }
    if ((course.courseType ?? null) === row.type) continue;
    if (row.type) course.courseType = row.type; else delete course.courseType;
    changed += 1;
  }
  const counts = [...COURSE_TYPES.map((type) => `${type} ${courses.filter((course) => course.courseType === type).length}`), `없음 ${courses.filter((course) => !course.courseType).length}`].join(', ');
  return { listed: rows.length, changed, counts, unmatched };
}

export const describeCourseTypes = ({ listed, changed, counts, unmatched }: CourseTypesResult) =>
  `운영 형태 목록 ${listed}행, 바뀐 곳 ${changed}곳 (${counts})${unmatched.length ? `. 지도에 없는 코드: ${unmatched.map((row) => `${row.name}(${row.code})`).join(', ')}` : ''}`;
