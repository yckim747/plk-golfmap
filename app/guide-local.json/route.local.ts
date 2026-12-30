import { readFile } from 'node:fs/promises';
// 이 PC에서 미리 볼 때만 쓰는 관리자 자료(npm run dev:admin, localhost 전용). 배포 빌드에는 포함되지 않는다(next.config.ts).
export const dynamic = 'force-static';
export async function GET() {
  try { return new Response(await readFile('data/source/guide.json', 'utf8'), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }); }
  catch { return new Response('null', { status: 404 }); }
}
