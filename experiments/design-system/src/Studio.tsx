import { useId } from "react";

export const rooms = ["로비", "팀 자료실", "공용 라운지"];
type Vec = [number, number, number?];
const point = ([x, y, z = 0]: Vec) => [
  345 + (x - y) * 24,
  86 + (x + y) * 11 - z,
];
const points = (v: Vec[]) => v.map((p) => point(p).join(",")).join(" ");
type Material = [string, string, string];
const oak: Material = ["#e2b88e", "#aa7961", "#825d51"];
const moss: Material = ["#88ad9c", "#60877a", "#476f67"];
const cream: Material = ["#fff3dc", "#dbccb0", "#b8a997"];
const navy: Material = ["#6e899a", "#415c70", "#32475a"];
function Face({ v, color }: { v: Vec[]; color: string }) {
  return <polygon points={points(v)} fill={color} />;
}
function Box({
  x,
  y,
  w,
  d,
  z = 0,
  h,
  mat,
}: {
  x: number;
  y: number;
  w: number;
  d: number;
  z?: number;
  h: number;
  mat: Material;
}) {
  return (
    <g>
      <Face
        color={mat[1]}
        v={[
          [x, y + d, z],
          [x + w, y + d, z],
          [x + w, y + d, z + h],
          [x, y + d, z + h],
        ]}
      />
      <Face
        color={mat[2]}
        v={[
          [x + w, y, z],
          [x + w, y + d, z],
          [x + w, y + d, z + h],
          [x + w, y, z + h],
        ]}
      />
      <Face
        color={mat[0]}
        v={[
          [x, y, z + h],
          [x + w, y, z + h],
          [x + w, y + d, z + h],
          [x, y + d, z + h],
        ]}
      />
    </g>
  );
}
function Plant({ x, y }: { x: number; y: number }) {
  const [a, b] = point([x, y]);
  return (
    <g transform={"translate(" + a + " " + b + ")"}>
      <ellipse cy="1" rx="13" ry="5" fill="#374f4c" opacity=".18" />
      <path d="M-8-13h16L6 0q-6 4-12 0z" fill="#bf8062" />
      {[-48, -25, 0, 26, 52].map((r, i) => (
        <path
          key={r}
          transform={"rotate(" + r + " 0 -12)"}
          d="M0-12Q-14-26-4-43Q8-33 0-12"
          fill={i % 2 ? "#608f70" : "#427862"}
        />
      ))}
    </g>
  );
}
function Person({
  x,
  y,
  label,
  npc = false,
}: {
  x: number;
  y: number;
  label: string;
  npc?: boolean;
}) {
  const [a, b] = point([x, y]);
  return (
    <g className="sprite" transform={"translate(" + a + " " + b + ")"}>
      <ellipse rx="10" ry="4" fill="#334d57" opacity=".27" />
      <path d="M-4-8v8m8-8v8" stroke="#293b49" strokeWidth="4" />
      <path d="M-8-8v-11q6-9 16 0v11z" fill={npc ? "#ac644b" : "#3155a4"} />
      <circle cy="-26" r="6.5" fill="#eac19b" />
      <path d="M-7-27q-1-12 13-6l1 6-8-3z" fill="#39434c" />
      <rect x="-24" y="-55" width="48" height="16" rx="8" fill="#203a47" />
      <text y="-43" textAnchor="middle" fontSize="10" fill="white">
        {label}
      </text>
    </g>
  );
}
export function Guide({ children }: { children: React.ReactNode }) {
  return (
    <div className="guidePanel">
      <span className="orb" aria-hidden="true">
        <i />
        <i />
      </span>
      <div>
        <small>AI Guide</small>
        <p>{children}</p>
      </div>
    </div>
  );
}
export function Studio({
  spot = 0,
  guided = false,
  onMove,
}: {
  spot?: number;
  guided?: boolean;
  onMove?: (n: number) => void;
}) {
  const gradient = useId();
  const positions = [
    [5.9, 7.4],
    [3.1, 4.1],
    [9, 4.5],
  ];
  return (
    <svg
      className="studio"
      viewBox="75 -10 585 330"
      role={onMove ? "group" : "img"}
      aria-label="오픈 오피스 단면도. 로비와 서가, 라운지를 잇는 실내 통로"
    >
      <defs>
        <linearGradient id={gradient} x2="1" y2="1">
          <stop stopColor="#e3ecdf" />
          <stop offset="1" stopColor="#b5cfc5" />
        </linearGradient>
      </defs>
      <ellipse
        cx="370"
        cy="235"
        rx="245"
        ry="65"
        fill="#527164"
        opacity=".15"
      />
      <Box
        x={0}
        y={0}
        w={11}
        d={8}
        h={8}
        z={-8}
        mat={["#efe4ce", "#a7ad9b", "#8e9e90"]}
      />
      {Array.from({ length: 11 }, (_, i) => (
        <Face
          key={i}
          color={i % 2 ? "#e7d9bb" : "#f0e3c7"}
          v={[
            [i, 0],
            [i + 0.98, 0],
            [i + 0.98, 8],
            [i, 8],
          ]}
        />
      ))}
      <Box x={0} y={0} w={0.18} d={8} h={63} mat={cream} />
      <Box x={0} y={0} w={11} d={0.18} h={63} mat={cream} />
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i}>
          <Face
            color="#426b70"
            v={[
              [i + 2, 0.2, 54],
              [i + 2.87, 0.2, 54],
              [i + 2.87, 0.2, 24],
              [i + 2, 0.2, 24],
            ]}
          />
          <Face
            color={"url(#" + gradient + ")"}
            v={[
              [i + 2.08, 0.23, 52],
              [i + 2.8, 0.23, 52],
              [i + 2.8, 0.23, 28],
              [i + 2.08, 0.23, 28],
            ]}
          />
        </g>
      ))}
      {/* Daylight crosses the oak floor in the direction of the glazed facade. */}
      {[3.4, 4.6, 5.8, 7].map((x) => (
        <g opacity=".4" key={x}>
          <Face
            color="#fff8db"
            v={[
              [x, 0.3, 1],
              [x + 0.85, 0.3, 1],
              [x + 2.4, 4.8, 1],
              [x + 1.55, 4.8, 1],
            ]}
          />
        </g>
      ))}
      {[2.9, 5.3, 7.7].map((x) => (
        <Box key={x} x={x} y={0.2} w={0.1} d={0.19} h={61} mat={oak} />
      ))}
      <Box x={0.24} y={0.65} w={0.2} d={0.94} z={27} h={27} mat={navy} />
      <Face
        color="#eaba8f"
        v={[
          [0.46, 0.75, 50],
          [0.46, 1.44, 50],
          [0.46, 1.44, 32],
          [0.46, 0.75, 32],
        ]}
      />
      <Face
        color="#53746a"
        v={[
          [0.47, 0.75, 32],
          [0.47, 1.04, 45],
          [0.47, 1.44, 32],
        ]}
      />
      {[2, 4.1, 6.2].map((y) => (
        <g key={y}>
          <Box x={0.3} y={y} w={0.8} d={1.7} h={45} mat={oak} />
          {[9, 24].map((z) => (
            <g key={z}>
              <Box x={1.04} y={y} w={0.14} d={1.7} h={12} z={z} mat={navy} />
              {[0, 0.33, 0.62, 0.96, 1.3].map((k, i) => (
                <Box
                  key={k}
                  x={1.15}
                  y={y + k}
                  w={0.08}
                  d={0.17}
                  z={z}
                  h={8 + (i % 3)}
                  mat={i % 2 ? cream : moss}
                />
              ))}
            </g>
          ))}
        </g>
      ))}
      <Box x={6.7} y={1.4} w={3.8} d={3.3} h={1} mat={moss} />
      <Box x={7} y={1.7} w={2.6} d={0.9} h={12} mat={moss} />
      <Box x={7} y={1.65} w={2.6} d={0.2} z={12} h={11} mat={moss} />
      <Box x={8} y={3.1} w={1.4} d={0.7} h={8} mat={oak} />
      <Box x={8.15} y={3.2} w={0.45} d={0.35} z={8} h={2} mat={cream} />
      <Box x={2} y={2} w={1.8} d={1.2} h={17} mat={oak} />
      <Box x={2.4} y={2.25} w={0.7} d={0.45} h={2} z={17} mat={navy} />
      <Box x={1.95} y={3.5} w={0.6} d={0.5} h={8} mat={navy} />
      <Box x={1.95} y={3.95} w={0.6} d={0.12} z={6} h={9} mat={oak} />
      <Box x={4.05} y={1.9} w={0.56} d={0.65} h={8} mat={navy} />
      <Box x={4.56} y={1.9} w={0.12} d={0.65} z={7} h={10} mat={oak} />
      <Box x={9.8} y={3.5} w={0.6} d={0.9} h={10} mat={oak} />
      <Box x={10.27} y={3.5} w={0.18} d={0.92} z={9} h={9} mat={oak} />
      <Box x={7} y={1.8} w={0.6} d={0.35} z={12} h={6} mat={cream} />
      <Box x={8.8} y={1.8} w={0.55} d={0.35} z={12} h={6} mat={oak} />
      {[2.65, 7.9].map((x) => {
        const [a, b] = point([x, 2.1, 68]);
        return (
          <g key={x}>
            <path d={"M" + a + " " + (b - 17) + "v17"} stroke="#697979" />
            <ellipse cx={a} cy={b + 2} rx="13" ry="4" fill="#a58257" />
            <path
              d={"M" + (a - 13) + " " + (b + 1) + "q13-21 26 0z"}
              fill="#dfb87e"
            />
            <ellipse cx={a} cy={b + 2} rx="10" ry="2" fill="#fff3c9" />
          </g>
        );
      })}
      <Plant x={5} y={0.8} />
      <Plant x={10.5} y={2.1} />
      <Person x={4.3} y={5.7} label="안내 NPC" npc />
      <Box x={3.9} y={6.2} w={2.5} d={0.72} h={16} mat={cream} />
      <Plant x={1.2} y={7.5} />
      {Array.from({ length: 16 }, (_, i) => (
        <Face
          key={i}
          color="#bb9c77"
          v={[
            [3.94 + i * 0.151, 6.925, 14],
            [3.97 + i * 0.151, 6.925, 14],
            [3.97 + i * 0.151, 6.925, 1],
            [3.94 + i * 0.151, 6.925, 1],
          ]}
        />
      ))}
      <Box x={4.4} y={6.28} w={0.58} d={0.17} h={8} z={16} mat={navy} />
      <Person x={positions[spot][0]} y={positions[spot][1]} label="나" />
      {guided && (
        <g transform={"translate(" + point([3.8, 4, 25]).join(" ") + ")"}>
          <circle r="10" fill="#216c62" />
          <text textAnchor="middle" y="3" fill="white" fontSize="9">
            Guide
          </text>
        </g>
      )}
      {onMove &&
        rooms.map((room, i) => {
          const [x, y] = [
            [320, 267],
            [216, 142],
            [539, 159],
          ][i];
          return (
            <g
              key={room}
              role="button"
              tabIndex={0}
              aria-label={room + " 지도에서 이동"}
              onClick={() => onMove(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onMove(i);
                }
              }}
              transform={"translate(" + x + " " + y + ")"}
              className="mapPin"
            >
              <rect
                x="-40"
                y="-13"
                width="80"
                height="26"
                rx="13"
                fill={i === spot ? "#203f48" : "#fffdf3"}
              />
              <text
                textAnchor="middle"
                y="4"
                fontSize="12"
                fontWeight="650"
                fill={i === spot ? "white" : "#203f48"}
              >
                {i === 1 ? "◆ " : ""}
                {room}
              </text>
            </g>
          );
        })}
    </svg>
  );
}
