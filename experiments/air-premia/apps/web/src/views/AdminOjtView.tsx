import { OjtRuntimePane } from "../ojt/OjtEntry";
import { AirOjtHero } from "../ojt/AirOjtBrand";

export function AdminOjtView() {
  return (
    <div className="air-ojt-page">
      <AirOjtHero
        title="공통 OJT 운영"
        description="업무앱을 연결하고, 자료를 등록해 입사자에게 실습을 배정하세요."
      />
      <OjtRuntimePane variant="admin" />
    </div>
  );
}
