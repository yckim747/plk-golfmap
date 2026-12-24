export interface GolfCourse {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  holes: number | null;
  phone: string;
  homepage: string;
  plkPartner: boolean; // PLK로 이용할 수 있는 골프장(지도의 유일한 구분)
  partnerNote?: string;
  kakaoPlaceUrl?: string;
}
