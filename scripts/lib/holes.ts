// 홀 수 목록(data/source/holes.csv) → 지도의 holes
// 필요한 컬럼: 골프장코드(지도 ID), 골프장명, 홀수. 출처·비고는 기록용이라 읽지 않는다. 목록에 없거나 홀수가 빈칸인 곳은 기존 값을 그대로 둔다.
import { parse } from 'csv-parse/sync';
import type { GolfCourse } from '../../lib/types';

export const HOLES_FILE = 'data/source/holes.csv';
export interface HolesRow { code: string; name: string; holes: number | null }
export interface HolesResult { listed: number; changed: number; filled: number; unmatched: HolesRow[] }

export function parseHoles(text: string): HolesRow[] {
  const rows = parse(text, { bom: true, columns: true, skip_empty_lines: true, trim: true, relax_column_count: true }) as Record<string, string>[];
  if (!rows.length) throw new Error('홀 수 목록이 비어 있습니다.');
  for (const column of ['골프장코드', '골프장명', '홀수']) if (!(column in rows[0])) throw new Error(`홀 수 목록에 필요한 컬럼이 없습니다: ${column}`);
  const seen = new Set<string>();
  return rows.map((row, index) => {
    const at = `홀 수 목록 ${index + 2}행(${row['골프장명']})`;
    const code = row['골프장코드'];
    if (!code) throw new Error(`${at}: 골프장코드가 없습니다.`);
    if (seen.has(code)) throw new Error(`${at}: 같은 골프장코드가 두 번 있습니다.`);
    seen.add(code);
    const holes = row['홀수'] ? Number(row['홀수']) : null;
    if (holes !== null && !(Number.isInteger(holes) && holes > 0)) throw new Error(`${at}: 홀수는 양의 정수여야 합니다.`);
    return { code, name: row['골프장명'], holes };
  });
}

export function applyHoles(courses: GolfCourse[], rows: HolesRow[]): HolesResult {
  const byId = new Map(courses.map((course) => [course.id, course]));
  let changed = 0;
  const unmatched: HolesRow[] = [];
  for (const row of rows) {
    const course = byId.get(row.code);
    if (!course) { unmatched.push(row); continue; }
    if (row.holes !== null && course.holes !== row.holes) { course.holes = row.holes; changed += 1; }
  }
  return { listed: rows.length, changed, filled: courses.filter((course) => course.holes !== null).length, unmatched };
}

export const describeHolesResult = ({ listed, changed, filled, unmatched }: HolesResult, total: number) =>
  `홀 수 목록 ${listed}행, 바뀐 곳 ${changed}곳, 홀 수 있음 ${filled}/${total}곳${unmatched.length ? `. 지도에 없는 코드: ${unmatched.map((row) => `${row.name}(${row.code})`).join(', ')}` : ''}`;
