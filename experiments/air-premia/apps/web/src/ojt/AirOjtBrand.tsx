import { Link } from "react-router-dom";
import "./AirOjtBrand.css";

export function AirOjtLogo() {
  return (
    <img
      className="air-ojt-logo"
      src="/ojt-brand/air-premia-logo.png"
      alt="AIR PREMIA"
      width={477}
      height={57}
    />
  );
}

export function AirOjtHero({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <header className="air-ojt-hero">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <Link to="/" className="air-ojt-switch">
        화면 선택
      </Link>
    </header>
  );
}
