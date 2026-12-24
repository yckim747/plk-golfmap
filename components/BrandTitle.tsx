// PLKmini 서비스 공통 타이틀: 공식 심볼 + PLKmini | 서비스 이름 (모양은 app/brand.css)
export default function BrandTitle({ service }: { service?: string }) {
  return <><span className="m-brand"><span>PLK<em>mini</em></span></span>{service && <span className="m-service">{service}</span>}</>;
}
