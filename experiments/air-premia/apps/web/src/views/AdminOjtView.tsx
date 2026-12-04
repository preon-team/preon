import { OjtRuntimePane } from "../ojt/OjtEntry";
import { AirOjtHero } from "../ojt/AirOjtBrand";

export function AdminOjtView() {
  return (
    <div className="air-ojt-page">
      <AirOjtHero
        title="공통 OJT 운영"
        description="교육자료를 만들고, 실습을 배정하고, 입사자가 넘긴 결과를 검토하세요."
      />
      <OjtRuntimePane variant="admin" />
    </div>
  );
}
