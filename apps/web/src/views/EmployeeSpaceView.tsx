import { Link, useNavigate } from "react-router-dom";
import { SpaceMap } from "../components/SpaceMap";
import { useDemo } from "../demo/store";

export function EmployeeSpaceView() {
  const { activeHire } = useDemo();
  const navigate = useNavigate();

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
