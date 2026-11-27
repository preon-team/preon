export const screens = [
  { id: "EM-03", name: "나의 여정", title: "나의 온보딩 여정", icon: "route" },
  { id: "EM-05", name: "가상 회사", title: "오피스 탐험", icon: "office" },
  { id: "EM-13", name: "학습 미션", title: "팀의 협업 방식", icon: "book" },
  { id: "EM-09", name: "서류 제출", title: "입사 서류 제출", icon: "file" },
  { id: "CA-01", name: "운영 대시보드", title: "온보딩 현황", icon: "grid" },
  {
    id: "CA-13",
    name: "여정 편집기",
    title: "여정 및 미션 편집",
    icon: "route",
  },
  {
    id: "CA-16",
    name: "교육 콘텐츠",
    title: "교육 콘텐츠 제작실",
    icon: "book",
  },
  {
    id: "CA-02",
    name: "입사자·서류",
    title: "입사자 및 서류 관리",
    icon: "file",
  },
  { id: "PA-01", name: "기업 현황", title: "기업 관리 대시보드", icon: "grid" },
  {
    id: "PA-03",
    name: "브랜드·모듈",
    title: "브랜드 및 모듈 설정",
    icon: "settings",
  },
  {
    id: "gallery",
    name: "디자인 갤러리",
    title: "디자인 시스템 갤러리",
    icon: "palette",
  },
] as const;
export type ScreenId = (typeof screens)[number]["id"];
export type Theme = "blue" | "green";
export const tenants = { blue: "오르빗 스튜디오", green: "모스 랩" } as const;
export const roles = {
  EM: "Employee",
  CA: "Company Admin",
  PA: "PreOn Admin",
} as const;
export type Role = keyof typeof roles;
export function go(id: ScreenId) {
  location.hash = id;
}
export function currentScreen() {
  return (
    screens.find((item) => item.id === location.hash.slice(1)) ??
    (location.pathname.startsWith("/design-system") ? screens[10] : screens[0])
  );
}
