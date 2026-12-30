import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

// 정적 파일로 내보내 Apache 등 일반 웹서버 폴더에 그대로 업로드한다.
// BASE_PATH는 .env.production에서만 지정하므로 `npm run dev`는 루트(/)에서 동작한다.
const config: NextConfig = {
  output: 'export',
  trailingSlash: true,
  basePath: process.env.BASE_PATH || '',
};

// route.local.ts(관리자 자료 미리보기)는 `npm run dev:admin`에서만 주소가 된다.
// 빌드에서는 파일 자체가 경로로 인식되지 않아 대외비 자료가 out/에 들어가지 않는다.
export default function nextConfig(phase: string): NextConfig {
  const local = phase === PHASE_DEVELOPMENT_SERVER && process.env.npm_lifecycle_event === 'dev:admin';
  return local ? { ...config, pageExtensions: ['local.ts', 'tsx', 'ts'] } : { ...config, pageExtensions: ['tsx', 'ts'] };
}
