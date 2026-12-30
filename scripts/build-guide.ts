// 관리자 보기 자료 만들기: data/source/plk-guide-YYMM.csv 중 가장 최근 달 → data/source/guide.json (모두 git 제외)
// 사용: npm run data:guide
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { applyCorrections, EMPTY_CORRECTIONS, type Corrections } from '../lib/corrections';
import { GUIDE_KINDS, type Guide } from '../lib/guide';
import type { GolfCourse } from '../lib/types';
import { decodeCsv } from './lib/csv';
import { diffGuides, GUIDE_CSV, parseGuideCsv } from './lib/guide';

const dir = 'data/source';
const files = readdirSync(dir).filter((file) => GUIDE_CSV.test(file)).sort();
if (!files.length) throw new Error(`${dir}/plk-guide-YYMM.csv 파일이 없습니다.`);
const load = (file: string): Guide => { const [, year, month] = GUIDE_CSV.exec(file)!; return parseGuideCsv(decodeCsv(readFileSync(`${dir}/${file}`)), `20${year}-${month}`); };
const latest = files.at(-1)!;
const guide = load(latest);

const json = <T>(file: string) => JSON.parse(readFileSync(file, 'utf8')) as T;
const onMap = new Set(applyCorrections(json<GolfCourse[]>('data/golf-courses.json'), { ...EMPTY_CORRECTIONS, ...json<Partial<Corrections>>('data/corrections.json') }).map((course) => course.id));
const missing = Object.entries(guide.courses).filter(([id]) => !onMap.has(id)).map(([id, entry]) => `${entry.name}(${id})`);
if (missing.length) throw new Error(`지도에 없는 골프장이 있습니다. 지도ID를 확인해 주세요: ${missing.join(', ')}`);

writeFileSync(`${dir}/guide.json`, JSON.stringify(guide, null, 1) + '\n');
const entries = Object.values(guide.courses);
console.log(`${latest} → ${dir}/guide.json: ${entries.length}곳 (${GUIDE_KINDS.map((kind) => `${kind} ${entries.filter((entry) => entry.kind === kind).length}`).join(', ')}, 특별이용 ${entries.filter((entry) => entry.special).length}, 앱 미노출 ${entries.filter((entry) => entry.hidden).length})`);
if (files.length > 1) {
  const { added, removed, changed } = diffGuides(load(files.at(-2)!), guide);
  for (const [label, list] of [['추가', added], ['삭제', removed], ['변경', changed]] as const) console.log(`${label} ${list.length}곳${list.length ? `\n  ${list.join('\n  ')}` : ''}`);
}
