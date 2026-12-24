import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import BrandTitle from './BrandTitle';
// 웹 배포에서는 지도가 첫 화면이라 돌아갈 곳이 없으므로 ← 버튼을 숨긴다. NEXT_PUBLIC_BACK_URL을 지정하면 그 주소로 가는 버튼이 나타난다.
const webEntry = process.env.NEXT_PUBLIC_WEB_ENTRY === 'map';
const backUrl = process.env.NEXT_PUBLIC_BACK_URL;
export default function AppHeader({ map = false, children }: { map?: boolean; children?: React.ReactNode }) {
  if (!map) return <header className="app-header"><Link href="/" aria-label="PLKmini 홈" className="brand"><BrandTitle/></Link></header>;
  const back = <><ArrowLeft size={22}/></>;
  return <header className="topbar">
    {webEntry ? backUrl && <a href={backUrl} aria-label="이전 화면으로" className="icon-button">{back}</a> : <Link href="/" aria-label="PLKmini 홈으로" className="icon-button">{back}</Link>}
    <span className="brand"><BrandTitle service="골프장맵"/></span>
    <div className="topbar-end">{children}</div>
  </header>;
}
