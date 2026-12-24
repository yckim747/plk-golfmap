// PLK 이용 가능 골프장 목록(data/source/plk-list.csv) → 지도의 plkPartner
// 필요한 컬럼: 골프장코드, 골프장명, PLK(Y/N). 다른 컬럼은 무시한다. 목록에 없는 골프장은 PLK 표시를 하지 않는다.
import { parse } from 'csv-parse/sync';
import type { GolfCourse } from '../../lib/types';
import { normalizeName } from './match';

export const PLK_LIST_FILE = 'data/source/plk-list.csv';
export interface PlkListRow { code: string; name: string; plk: boolean }
export interface PlkResult { listed: number; matched: number; unmatched: PlkListRow[]; plkCount: number }

export function parsePlkList(text: string): PlkListRow[] {
  const rows = parse(text, { bom: true, columns: true, skip_empty_lines: true, trim: true, relax_column_count: true }) as Record<string, string>[];
  if (!rows.length) throw new Error('PLK 목록이 비어 있습니다.');
  for (const column of ['골프장코드', '골프장명', 'PLK']) if (!(column in rows[0])) throw new Error(`PLK 목록에 필요한 컬럼이 없습니다: ${column}`);
  return rows.map((row, index) => {
    const value = row.PLK.toUpperCase();
    if (value !== 'Y' && value !== 'N') throw new Error(`PLK 목록 ${index + 2}행(${row['골프장명']}): PLK는 Y 또는 N이어야 합니다.`);
    return { code: row['골프장코드'], name: row['골프장명'], plk: value === 'Y' };
  });
}

// 코드(지도 ID) → 이름이 똑같은 곳 → 표기만 다른 곳 순으로 찾는다. 후보가 둘 이상이면 고르지 않고 못 찾은 것으로 남긴다.
export function applyPlkList(courses: GolfCourse[], rows: PlkListRow[]): PlkResult {
  const plain = (name: string) => name.replace(/\s+/g, '').toLowerCase();
  const only = (test: (course: GolfCourse) => boolean) => { const found = courses.filter(test); return found.length === 1 ? found[0] : undefined; };
  const targets = rows.map((row) => ({ row, course:
    (row.code && courses.find((course) => course.id === row.code))
    || only((course) => plain(course.name) === plain(row.name))
    || (normalizeName(row.name) && only((course) => normalizeName(course.name) === normalizeName(row.name)))
    || undefined }));
  const decided = new Map<string, boolean>();
  for (const { row, course } of targets) {
    if (!course) continue;
    if (decided.has(course.id) && decided.get(course.id) !== row.plk) throw new Error(`PLK 목록에서 ${course.name}(${course.id})의 값이 서로 다릅니다.`);
    decided.set(course.id, row.plk);
  }
  for (const course of courses) course.plkPartner = decided.get(course.id) ?? false;
  return { listed: rows.length, matched: decided.size, unmatched: targets.filter(({ course }) => !course).map(({ row }) => row), plkCount: courses.filter((course) => course.plkPartner).length };
}

export function describePlkResult({ listed, matched, unmatched, plkCount }: PlkResult): string {
  return `PLK 목록 ${listed}행 중 ${matched}곳 반영, PLK 이용 가능 ${plkCount}곳${unmatched.length ? `. 지도에서 못 찾음: ${unmatched.map((row) => row.name).join(', ')}` : ''}`;
}
