import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { MissionWorkspace } from "../components/MissionWorkspace";
import { useDemo } from "../demo/store";
import { OjtActivity } from "../ojt/OjtEntry";
import { opensOjtPractice } from "../ojt/integration";

export function EmployeeLearningView() {
  const { activityId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { activeHire, state } = useDemo();
  const activity = activeHire.assignedActivities.find(
    (item) => item.id === activityId,
  );
  const content = state.contents.find(
    (item) => item.id === activity?.contentId,
  );

  const channel = searchParams.get("channel") === "space" ? "space" : "journey";
  if (activity && opensOjtPractice(activity, content)) {
    const returnUrl =
      channel === "space"
        ? `/employee/space?spot=${encodeURIComponent(activity.zoneId)}`
        : "/employee/journey";
    return (
      <div className="ojt-page">
        <OjtActivity
          key={activity.id}
          activityId={activity.id}
          returnUrl={returnUrl}
          returnLabel={
            channel === "space"
              ? "가상 오피스로 돌아가기"
              : "온보딩 여정으로 돌아가기"
          }
        />
      </div>
    );
  }

  return (
    <div className="ojt-page">
      <MissionWorkspace
        activityId={activityId ?? ""}
        channel={channel}
        mode="page"
        onNavigateActivity={(nextId) =>
          navigate(`/employee/learn/${nextId}?channel=${channel}`)
        }
      />
    </div>
  );
}
