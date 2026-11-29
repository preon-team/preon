import { Link, useNavigate } from "react-router-dom";
import { SpaceMap } from "../components/SpaceMap";
import { isHireAssigned } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function EmployeeSpaceView() {
  const { activeHire } = useDemo();
  const navigate = useNavigate();

  if (!isHireAssigned(activeHire)) {
    return (
      <div className="view-stack">
        <section className="card">
          <h1>온보딩 여정 최초 배정 대기 중</h1>
          <p className="muted">
            현재 선택된 입사자({activeHire.name})는 아직 온보딩 여정이 배정되지
            않았습니다. HR 관리자 화면에서 최초 여정을 배정하면 2.5D 가상 회사
            구역 미션이 활성화됩니다.
          </p>
          <div className="hero-actions" style={{ marginTop: 12 }}>
            <Link className="btn btn-primary" to="/admin/hires">
              HR 입사자 배정으로 이동
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (!activeHire.spaceEnabled) {
    return (
      <div className="view-stack">
        <section className="card">
          <h1>일반 온보딩 학습 모드</h1>
          <p className="muted">
            현재 선택된 입사자({activeHire.name})는 2.5D 가상 회사 모듈이 꺼져
            있습니다. 일반 여정 화면에서도 동일한 교육과 OJT 미션을 수행할 수
            있습니다.
          </p>
          <div className="hero-actions" style={{ marginTop: 12 }}>
            <Link className="btn btn-primary" to="/employee">
              일반 여정 화면으로 이동
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="view-stack">
      <SpaceMap
        hire={activeHire}
        onLaunchMission={(activityId) =>
          navigate(`/employee/learn/${activityId}?channel=space`)
        }
      />
    </div>
  );
}
