// 운영 형태. 혼합: 한 골프장에 회원제 코스와 대중제(또는 비회원제) 코스가 함께 등록된 곳. 체력단련장: 군·경 시설(체육시설업 등록 대상이 아님)
export const COURSE_TYPES = ['회원제', '대중제', '비회원제', '혼합', '체력단련장'] as const;
export type CourseType = (typeof COURSE_TYPES)[number];
// 지도 필터에 놓는 순서(많이 찾는 것부터)
export const TYPE_FILTERS: readonly CourseType[] = ['회원제', '대중제', '혼합', '비회원제', '체력단련장'];

export interface GolfCourse {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  holes: number | null;
  courseType?: CourseType; // 확인하지 못한 곳은 없음
  phone: string;
  homepage: string;
  plkPartner: boolean; // PLK로 이용할 수 있는 골프장(지도의 유일한 구분)
  partnerNote?: string;
  kakaoPlaceUrl?: string;
}
