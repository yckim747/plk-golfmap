// PLK 목록(data/source/plk-list.csv)만 바뀌었을 때 지도 데이터에 바로 반영한다(카카오 조회 없음).
// 사용: npm run data:plk
import { readFileSync, writeFileSync } from 'node:fs';
import type { GolfCourse } from '../lib/types';
import { decodeCsv } from './lib/csv';
import { validateCourses } from './lib/merge';
import { applyPlkList, describePlkResult, parsePlkList, PLK_LIST_FILE } from './lib/plk';

const file = 'data/golf-courses.json';
const courses = JSON.parse(readFileSync(file, 'utf8')) as GolfCourse[];
const result = applyPlkList(courses, parsePlkList(decodeCsv(readFileSync(PLK_LIST_FILE))));
const errors = validateCourses(courses);
if (errors.length) throw new Error(errors.join('\n'));
writeFileSync(file, JSON.stringify(courses, null, 2) + '\n');
console.log(describePlkResult(result));
