import { Button } from "./components/ui/button";
import { Badge } from "./components/ui/badge";
import type { ReactNode } from "react";

const paths: Record<string, string> = {
  route: "M5 7h11a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h10 M4 5v4 M17 17l2 2-2 2",
  office: "M3 9l9-5 9 5-9 5z M3 9v9l9 5 9-5V9 M12 14v9",
  book: "M3 5q5-2 9 2 4-4 9-2v13q-5-1-9 2-4-3-9-2z M12 8v11",
  file: "M6 3h8l4 4v14H6z M13 3v5h5 M9 12h6 M9 16h5",
  grid: "M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z",
  palette:
    "M12 3a9 9 0 1 0 0 18q3 0 2-3t3-3q5 0 4-4a9 9 0 0 0-9-8z M7 10h.1 M11 7h.1 M16 8h.1",
  settings: "M3 7h6m4 0h8 M3 17h10m4 0h4 M9 4h4v6H9z M13 14h4v6h-4z",
  arrow: "M4 12h15 M14 7l5 5-5 5",
  check: "m4 12 5 5L20 6",
  flag: "M5 21V4q4-3 8 0t7 0v9q-4 3-8 0t-7 0",
};
export function Icon({ name }: { name: string }) {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Action({
  children,
  onClick,
  disabled = false,
  secondary = false,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Button
      className="action"
      size="medium"
      variant={secondary ? "outline" : "solid"}
      disabled={disabled}
      icon={null}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
export function Status({
  children,
  good = false,
}: {
  children: ReactNode;
  good?: boolean;
}) {
  return (
    <Badge
      type={good ? "success" : "neutral"}
      className={good ? "state good" : "state"}
    >
      {children}
    </Badge>
  );
}
export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Stat({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="stat">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}
