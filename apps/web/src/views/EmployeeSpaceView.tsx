import { useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SpaceMap } from "../components/SpaceMap";
import { isHireAssigned } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function EmployeeSpaceView() {
  const { activeHire, recordDiscoveredSpace } = useDemo();
  const navigate = useNavigate();

  const handleDiscover = useCallback(
    (spaceId: string) => {
      recordDiscoveredSpace(activeHire.id, spaceId);
    },
    [activeHire.id, recordDiscoveredSpace],
  );

  if (!isHireAssigned(activeHire)) {
    return (
      <div className="em-stack">
        <section className="em-card">
          <h1>온보딩 여정 배정 대기 중</h1>
          <p className="muted">
            아직 온보딩 여정이 배정되지 않았습니다. 인사 담당자가 여정을
            배정하면 2.5D 가상 오피스와 구역별 활동이 활성화됩니다.
          </p>
          <div className="hero-actions" style={{ marginTop: 14 }}>
            <Link className="btn btn-primary" to="/employee">
              홈으로 돌아가기
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (!activeHire.spaceEnabled) {
    return (
      <div className="em-stack">
        <section className="em-card">
          <h1>일반 온보딩 학습 모드</h1>
          <p className="muted">
            현재 소속 온보딩 설정에서는 일반 학습 경로가 활성화되어 있습니다.
            온보딩 여정 화면에서 모든 교육과 OJT 활동을 동일하게 완료할 수
            있습니다.
          </p>
          <div className="hero-actions" style={{ marginTop: 14 }}>
            <Link className="btn btn-primary" to="/employee/journey">
              온보딩 여정으로 이동
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="em-stack">
      <SpaceMap
        hire={activeHire}
        onLaunchMission={(activityId) =>
          navigate(`/employee/learn/${activityId}?channel=space`)
        }
        onDiscoverSpace={handleDiscover}
      />
    </div>
  );
}
