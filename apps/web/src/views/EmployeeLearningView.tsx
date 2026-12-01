import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { MissionWorkspace } from "../components/MissionWorkspace";

export function EmployeeLearningView() {
  const { activityId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const channel = searchParams.get("channel") === "space" ? "space" : "journey";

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
