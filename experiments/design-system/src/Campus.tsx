// Original axonometric illustration. Coordinates use the office floor grid.
const project = (x: number, y: number, z = 0) => [
  252 + (x - y) * 23,
  65 + (x + y) * 11 - z,
];
type Point = [number, number, number?];
function Face({ points, fill }: { points: Point[]; fill: string }) {
  return (
    <polygon
      points={points.map(([x, y, z]) => project(x, y, z).join(",")).join(" ")}
      fill={fill}
    />
  );
}
function Block({
  x,
  y,
  w,
  d,
  h,
  roof,
  left,
  right,
}: {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  roof: string;
  left: string;
  right: string;
}) {
  return (
    <g>
      <Face
        fill={left}
        points={[
          [x, y + d, h],
          [x + w, y + d, h],
          [x + w, y + d],
          [x, y + d],
        ]}
      />
      <Face
        fill={right}
        points={[
          [x + w, y, h],
          [x + w, y + d, h],
          [x + w, y + d],
          [x + w, y],
        ]}
      />
      <Face
        fill={roof}
        points={[
          [x, y, h],
          [x + w, y, h],
          [x + w, y + d, h],
          [x, y + d, h],
        ]}
      />
    </g>
  );
}
const building = { roof: "#ffebc9", left: "#f1bc89", right: "#c48061" };
const glass = { roof: "#cee6ff", left: "#84acdc", right: "#5879ad" };
const garden = { roof: "#99d6aa", left: "#6aa98d", right: "#568c80" };
export function Campus({
  destination = 0,
  guided = false,
}: {
  destination?: number;
  guided?: boolean;
}) {
  const [cx, cy] = project(
    ...(
      [
        [5, 6],
        [2, 5],
        [7, 5],
      ] as [number, number][]
    )[destination],
  );
  return (
    <svg
      className="campus"
      viewBox="0 0 510 275"
      role="img"
      aria-label="가상 회사의 축소 지도. 서쪽에 자료실, 동쪽에 라운지가 있어요."
    >
      <ellipse
        cx="253"
        cy="204"
        rx="192"
        ry="41"
        fill="#b1cdbf"
        opacity=".45"
      />
      <Block
        x={0}
        y={0}
        w={9}
        d={9}
        h={8}
        roof="#daeed0"
        left="#93bc97"
        right="#78a998"
      />
      <Face
        fill="#fff3d6"
        points={[
          [0, 4, 9],
          [9, 4, 9],
          [9, 5.5, 9],
          [0, 5.5, 9],
        ]}
      />
      <Face
        fill="#fff3d6"
        points={[
          [4, 0, 9],
          [5, 0, 9],
          [5, 9, 9],
          [4, 9, 9],
        ]}
      />
      <Block x={0.7} y={0.8} w={2.8} d={2.5} h={45} {...building} />
      <Block x={1.25} y={1.2} w={1.6} d={1.5} h={55} {...building} />
      <Block x={5.3} y={0.6} w={2.7} d={2.6} h={56} {...glass} />
      {[6, 6.8, 7.6].map((x) => (
        <Face
          key={x}
          fill="#e5f5ff"
          points={[
            [x, 3.22, 42],
            [x + 0.35, 3.22, 42],
            [x + 0.35, 3.22, 25],
            [x, 3.22, 25],
          ]}
        />
      ))}
      <Block x={1} y={6} w={2.5} d={1.7} h={27} {...garden} />
      {[
        [0.6, 4],
        [3, 8],
        [8, 7],
        [8.4, 6],
        [4, 0.2],
      ].map(([x, y]) => {
        const [a, b] = project(x, y, 8);
        return (
          <g key={a}>
            <ellipse cx={a + 3} cy={b} rx="11" ry="4" fill="#a9c8a6" />
            <path
              d={"M" + a + " " + b + "v-14"}
              stroke="#805c45"
              strokeWidth="4"
            />
            <ellipse cx={a} cy={b - 18} rx="10" ry="14" fill="#558967" />
            <ellipse cx={a - 3} cy={b - 21} rx="6" ry="9" fill="#79ae78" />
          </g>
        );
      })}
      {guided && (
        <g transform={"translate(" + (cx + 16) + " " + (cy - 27) + ")"}>
          <circle r="9" fill="#28564d" />
          <path d="M-4 0h8" stroke="white" strokeWidth="2" />
          <circle cy="-11" r="2" fill="#28564d" />
        </g>
      )}
      <g
        className="traveler"
        transform={"translate(" + cx + " " + (cy - 10) + ")"}
      >
        <ellipse rx="9" ry="4" fill="#a6bb9a" />
        <path d="M-6 -2v-10a6 6 0 0 1 12 0v10z" fill="#244d96" />
        <circle cy="-19" r="6" fill="#ffc996" />
        <path d="M-6 -20q0-12 12-3v3z" fill="#38404b" />
      </g>
    </svg>
  );
}
