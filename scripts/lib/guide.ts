// 매달 받는 안내 문서를 정리한 CSV(data/source/plk-guide-YYMM.csv, git 제외) → 관리자 보기용 자료(guide.json)
import { parse } from 'csv-parse/sync';
import { GUIDE_KINDS, MEMBER_TYPES, type Guide, type GuideEntry, type GuideKind, type MemberType } from '../../lib/guide';

const COLUMNS = ['지도ID', '문서이름', '구분', '문서지역', '회원제대중제', '특별이용', 'PLK앱노출', '외부용표기', '확인할점'];
export const GUIDE_CSV = /^plk-guide-(\d{2})(0[1-9]|1[0-2])\.csv$/;

export function parseGuideCsv(text: string, month: string): Guide {
  const rows = parse(text, { bom: true, columns: true, skip_empty_lines: true, trim: true }) as Record<string, string>[];
  if (!rows.length) throw new Error('안내 문서 목록이 비어 있습니다.');
  for (const column of COLUMNS) if (!(column in rows[0])) throw new Error(`안내 문서 목록에 필요한 컬럼이 없습니다: ${column}`);
  const courses: Record<string, GuideEntry> = {};
  rows.forEach((row, index) => {
    const at = `안내 문서 목록 ${index + 2}행(${row['문서이름']})`;
    const id = row['지도ID'];
    if (!id || !row['문서이름'] || !row['문서지역']) throw new Error(`${at}: 지도ID, 문서이름, 문서지역은 필수입니다.`);
    if (courses[id]) throw new Error(`${at}: 지도ID ${id}가 두 번 나옵니다.`);
    if (!GUIDE_KINDS.includes(row['구분'] as GuideKind)) throw new Error(`${at}: 구분은 ${GUIDE_KINDS.join(' 또는 ')}이어야 합니다.`);
    if (!MEMBER_TYPES.includes(row['회원제대중제'] as MemberType)) throw new Error(`${at}: 회원제대중제는 ${MEMBER_TYPES.join(' 또는 ')}이어야 합니다.`);
    if (!['', 'Y'].includes(row['특별이용'])) throw new Error(`${at}: 특별이용은 Y 또는 빈칸이어야 합니다.`);
    if (!['Y', 'N'].includes(row['PLK앱노출'])) throw new Error(`${at}: PLK앱노출은 Y 또는 N이어야 합니다.`);
    courses[id] = {
      name: row['문서이름'], kind: row['구분'] as GuideKind, area: row['문서지역'], member: row['회원제대중제'] as MemberType,
      ...(row['특별이용'] === 'Y' ? { special: true } : {}), ...(row['PLK앱노출'] === 'N' ? { hidden: true } : {}),
      ...(row['외부용표기'] && row['외부용표기'] !== row['문서이름'] ? { alias: row['외부용표기'] } : {}), ...(row['확인할점'] ? { note: row['확인할점'] } : {}),
    };
  });
  return { month, courses };
}

// 지난달과 비교: 추가, 삭제, 구분이 바뀐 곳
export function diffGuides(before: Guide, after: Guide): { added: string[]; removed: string[]; changed: string[] } {
  const describe = (entry: GuideEntry) => [entry.kind, entry.area, entry.member, entry.special ? '특별이용' : '', entry.hidden ? '앱 미노출' : '', entry.alias ? `외부 표기 ${entry.alias}` : ''].filter(Boolean).join(', ');
  const added: string[] = [], removed: string[] = [], changed: string[] = [];
  for (const [id, entry] of Object.entries(after.courses)) {
    const old = before.courses[id];
    if (!old) added.push(`${entry.name} (${describe(entry)})`);
    else if (describe(old) !== describe(entry)) changed.push(`${entry.name}: ${describe(old)} → ${describe(entry)}`);
  }
  for (const [id, entry] of Object.entries(before.courses)) if (!after.courses[id]) removed.push(`${entry.name} (${describe(entry)})`);
  return { added, removed, changed };
}
