// 운영 형태 목록(data/source/course-types.csv)을 지도 데이터와 다시 넣은 골프장(corrections.json의 added)에 바로 반영한다(카카오 조회 없음).
// 사용: npm run data:types
import { readFileSync, writeFileSync } from 'node:fs';
import type { Corrections } from '../lib/corrections';
import type { GolfCourse } from '../lib/types';
import { applyCourseTypes, COURSE_TYPES_FILE, describeCourseTypes, parseCourseTypes } from './lib/courseTypes';
import { decodeCsv } from './lib/csv';
import { validateCourses } from './lib/merge';

const file = 'data/golf-courses.json';
const correctionsFile = 'data/corrections.json';
const courses = JSON.parse(readFileSync(file, 'utf8')) as GolfCourse[];
const corrections = JSON.parse(readFileSync(correctionsFile, 'utf8')) as Corrections;
const added = Object.values(corrections.added ?? {}).filter((course) => !courses.some((item) => item.id === course.id));
const all = [...courses, ...added]; // 같은 객체라 all을 고치면 두 파일의 값이 함께 바뀐다
const result = applyCourseTypes(all, parseCourseTypes(decodeCsv(readFileSync(COURSE_TYPES_FILE))));
const errors = validateCourses(all);
if (errors.length) throw new Error(errors.join('\n'));
writeFileSync(file, JSON.stringify(courses, null, 2) + '\n');
writeFileSync(correctionsFile, JSON.stringify(corrections, null, 2) + '\n');
console.log(describeCourseTypes(result));
