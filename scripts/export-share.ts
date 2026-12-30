// 다른 프로젝트에 넘길 골프장 데이터(제휴 정보 제외) → data/reports/share/
// 사용: npm run data:export (npm run data:build 다음에 실행)
// 운영팀 수정(data/corrections.json)까지 반영해 사이트에 보이는 것과 같은 목록을 만든다.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { applyCorrections, EMPTY_CORRECTIONS, type Corrections } from '../lib/corrections';
import type { GolfCourse } from '../lib/types';

const root = process.cwd();
const shareDir = path.join(root, 'data/reports/share');
const readJson = <T>(file: string): T => JSON.parse(readFileSync(path.join(root, file), 'utf8')) as T;

const base = readJson<GolfCourse[]>('data/golf-courses.json');
const corrections: Corrections = { ...EMPTY_CORRECTIONS, ...readJson<Partial<Corrections>>('data/corrections.json') };

// PLK 제휴 정보(plkPartner·partnerNote)는 넘기지 않는다.
const courses = applyCorrections(base, corrections).map(({ id, name, address, lat, lng, holes, courseType, phone, homepage, kakaoPlaceUrl }) =>
  ({ id, name, address, lat, lng, holes, courseType: courseType ?? '', phone, homepage, kakaoPlaceUrl: kakaoPlaceUrl ?? '' }));

const today = new Date().toISOString().slice(0, 10);
const count = (test: (course: (typeof courses)[number]) => boolean) => courses.filter(test).length;
const guide = `# 한국 골프장 데이터

\`golf-courses.json\` — 국내 골프장 ${courses.length}곳의 이름·주소·위치·연락처. ${today} 생성.
plk-golfmap 프로젝트(골프장 지도)에서 정리한 데이터를 PLK 제휴 정보 없이 내보낸 것이다.

## 필드

| 필드 | 형식 | 설명 |
|---|---|---|
| id | string | 고유 ID (아래 규칙) |
| name | string | 골프장 이름 |
| address | string | 도로명 주소(없으면 지번) |
| lat, lng | number | 위도·경도 (WGS84, 카카오맵·구글맵 좌표와 같음) |
| holes | number \\| null | 홀 수. 확인하지 못한 곳은 null (${count((c) => c.holes != null)}곳 있음) |
| courseType | string | 운영 형태: 회원제, 대중제, 비회원제, 혼합(회원제와 대중제 코스가 함께 있음), 체력단련장(군·경 시설). 확인하지 못한 곳은 "" (${count((c) => !c.courseType)}곳) |
| phone | string | 대표 전화. 없으면 "" (${count((c) => !c.phone)}곳) |
| homepage | string | 홈페이지 URL. 없으면 "" |
| kakaoPlaceUrl | string | 카카오맵 장소 페이지. 없으면 "" (${count((c) => !c.kakaoPlaceUrl)}곳) |

## id 규칙

- \`KR-지자체코드-관리번호\`: 행정안전부 생활 골프장 인허가 데이터에서 추가한 곳 (${count((c) => c.id.startsWith('KR-'))}곳)
- \`KK-카카오장소ID\`: 카카오 로컬 검색에서 추가한 곳 (${count((c) => c.id.startsWith('KK-'))}곳)
- 그 밖(\`A-104\`, \`X-12\` 등): PLK 골프장 마스터 코드. 형식이 일정하지 않으니 문자열로만 다룰 것

## 출처와 정리 기준

- 기준 목록은 PLK 운영팀 골프장 마스터이고, 마스터에 없는 골프장은 공공데이터(인허가 영업 중)와 카카오 전국 검색으로 보충했다.
- 위치는 카카오 장소 좌표를 우선한다. 같은 골프장이 이름만 달리 여러 번 등록된 경우는 하나로 합쳤다.
- 뺀 것: 골프장이 아닌 곳(연습장·스크린골프·파크골프·사무실·라운지), 개장 예정, 위치를 확인할 수 없는 곳.
- 운영팀이 관리 화면에서 고친 위치·이름 등은 반영되어 있다.

## 갱신

이 파일은 직접 고치지 말고 plk-golfmap에서 다시 만든다: \`npm run data:build\` → \`npm run data:export\` → \`data/reports/share/\`를 복사.
`;

mkdirSync(shareDir, { recursive: true });
writeFileSync(path.join(shareDir, 'golf-courses.json'), JSON.stringify(courses, null, 2) + '\n');
writeFileSync(path.join(shareDir, 'GOLF_DATA.md'), guide);
console.log(`내보내기: ${path.relative(root, shareDir)}/ (골프장 ${courses.length}곳, golf-courses.json + GOLF_DATA.md)`);
