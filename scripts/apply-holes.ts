// 홀 수 목록(data/source/holes.csv)만 바뀌었을 때 지도 데이터에 바로 반영한다(카카오 조회 없음).
// 사용: npm run data:holes
import { readFileSync, writeFileSync } from 'node:fs';
import type { GolfCourse } from '../lib/types';
import { decodeCsv } from './lib/csv';
import { validateCourses } from './lib/merge';
import { applyHoles, describeHolesResult, HOLES_FILE, parseHoles } from './lib/holes';

const file = 'data/golf-courses.json';
const courses = JSON.parse(readFileSync(file, 'utf8')) as GolfCourse[];
const result = applyHoles(courses, parseHoles(decodeCsv(readFileSync(HOLES_FILE))));
const errors = validateCourses(courses);
if (errors.length) throw new Error(errors.join('\n'));
writeFileSync(file, JSON.stringify(courses, null, 2) + '\n');
console.log(describeHolesResult(result, courses.length));
