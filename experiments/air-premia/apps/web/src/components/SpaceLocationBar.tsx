import { NavLink } from "react-router-dom";

export function SpaceLocationBar() {
  return (
    <nav className="air-location-bar" aria-label="가상 근무공간 선택">
      <strong>가상 근무공간</strong>
      <div>
        <NavLink end to="/employee/space">
          본사
        </NavLink>
        <NavLink to="/employee/space/airport">인천공항</NavLink>
        <NavLink to="/employee/space/auditorium">대강의장</NavLink>
      </div>
      <small>시연용 재구성</small>
    </nav>
  );
}
