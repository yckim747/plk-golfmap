import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import BrandTitle from './BrandTitle';
// 웹 배포에서는 지도 화면이 첫 화면이므로 ← 버튼이 Mini App 홈 대신 PLK 메인 사이트로 간다.
// 테스트 배포(GitHub Pages)처럼 사이트 주소와 돌아갈 주소가 다르면 NEXT_PUBLIC_BACK_URL로 지정한다.
const siteUrl = process.env.NEXT_PUBLIC_WEB_ENTRY === 'map' ? process.env.NEXT_PUBLIC_BACK_URL || process.env.NEXT_PUBLIC_SITE_URL : undefined;
export default function AppHeader({ map = false, children }: { map?: boolean; children?: React.ReactNode }) {
  if (!map) return <header className="app-header"><Link href="/" aria-label="PLKmini 홈" className="brand"><BrandTitle/></Link></header>;
  const back = <><ArrowLeft size={22}/></>;
  return <header className="topbar">
    {siteUrl ? <a href={siteUrl} aria-label="PLK 홈페이지로" className="icon-button">{back}</a> : <Link href="/" aria-label="PLKmini 홈으로" className="icon-button">{back}</Link>}
    <span className="brand"><BrandTitle service="골프장맵"/></span>
    <div className="topbar-end">{children}</div>
  </header>;
}
