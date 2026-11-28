import { useEffect, useState } from "react";
import { Modal } from "../components/ui/modal";
import { Action, Section } from "../shared";
import { path, point, rooms, size, walls } from "./spaceMap";

export function Space({
  enabled,
  onOpenActivity,
}: {
  enabled: boolean;
  onOpenActivity: () => void;
}) {
  if (!enabled) {
    return (
      <Section title="일반 학습으로 이동">
        <p>
          이 배정에서는 가상 회사가 꺼져 있어요. 일반 화면에서 같은 미션을
          진행할 수 있어요.
        </p>
        <Action onClick={onOpenActivity}>협업 미션 열기</Action>
      </Section>
    );
  }
  return <SpaceMap onOpenActivity={onOpenActivity} />;
}

function SpaceMap({ onOpenActivity }: { onOpenActivity: () => void }) {
  const [movement, setMovement] = useState({
    cell: 0,
    route: [] as number[],
    guided: false,
    message: "가고 싶은 장소를 선택하세요.",
  });
  const [consent, setConsent] = useState(false);
  const { cell, route, guided, message } = movement;
  const room = rooms.find((item) => item.cell === cell);
  const character = point(cell);

  useEffect(() => {
    if (!route.length) return;
    const timeout = window.setTimeout(() => {
      setMovement((current) => {
        const [next, ...remaining] = current.route;
        if (next === undefined) return current;
        return {
          ...current,
          cell: next,
          route: remaining,
          guided: current.guided && remaining.length > 0,
          message: remaining.length ? current.message : "목적지에 도착했어요.",
        };
      });
    }, 190);
    return () => window.clearTimeout(timeout);
  }, [route]);

  function move(destination: number, withGuide: boolean) {
    const next = path(cell, destination);
    if (!next.length) {
      setMovement({
        cell,
        route: [],
        guided: false,
        message: "이미 이 장소에 있어요.",
      });
      return;
    }
    if (
      !withGuide &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setMovement({
        cell: destination,
        route: [],
        guided: false,
        message: "목적지에 도착했어요.",
      });
      return;
    }
    setMovement({
      cell,
      route: next,
      guided: withGuide,
      message: withGuide
        ? "Guide와 팀 자료실로 이동 중이에요."
        : "목적지로 이동 중이에요.",
    });
  }

  return (
    <div className="experience-split">
      <Section title="오피스 지도">
        <div className="experience-map">
          <svg viewBox="0 0 420 230" aria-hidden="true">
            {Array.from({ length: size * size }, (_, index) => {
              const { x, y } = point(index);
              const wall = walls.has(index);
              return (
                <g key={index}>
                  <path
                    className="experience-floor"
                    d={`M${x} ${y - 16} l31 16 -31 16 -31 -16z`}
                  />
                  {wall && (
                    <path
                      className="experience-wall"
                      d={`M${x - 31} ${y} v-18 l31 16 31 -16 v18 l-31 16z`}
                    />
                  )}
                </g>
              );
            })}
            {route.length > 0 && (
              <polyline
                className="experience-route"
                points={[cell, ...route]
                  .map((index) => {
                    const { x, y } = point(index);
                    return `${x},${y}`;
                  })
                  .join(" ")}
              />
            )}
          </svg>
          <span
            className="experience-sprite"
            aria-hidden="true"
            style={{
              left: `${character.x / 4.2}%`,
              top: `${character.y / 2.3}%`,
            }}
          >
            {guided && <span className="experience-guide">G</span>}
            <span className="experience-player">나</span>
          </span>
        </div>
        <div className="experience-actions" aria-label="목적지 선택">
          {rooms.map((item) => (
            <Action
              key={item.cell}
              secondary
              onClick={() => move(item.cell, false)}
            >
              {item.label} 이동
            </Action>
          ))}
        </div>
      </Section>
      <Section title={room?.label ?? "이동 경로"}>
        <p>{room?.detail ?? "지도의 통로를 따라 이동하고 있어요."}</p>
        <p role="status">{message}</p>
        <div className="experience-actions">
          {guided ? (
            <Action
              onClick={() =>
                setMovement({
                  cell,
                  route: [],
                  guided: false,
                  message: "동행을 중단했어요. 목적지를 직접 선택할 수 있어요.",
                })
              }
            >
              동행 중단
            </Action>
          ) : (
            <Action
              disabled={cell === 35 && !route.length}
              onClick={() => setConsent(true)}
            >
              Guide 동행 요청
            </Action>
          )}
          {cell === 35 && !route.length && (
            <Action secondary onClick={onOpenActivity}>
              교육 게시판 미션 열기
            </Action>
          )}
        </div>
      </Section>
      <Modal
        open={consent}
        onOpenChange={setConsent}
        title="Guide와 함께 이동할까요?"
        subMessage={null}
        message="팀 자료실까지 안내해요. 이동 중 언제든 동행을 중단할 수 있어요."
        positiveAction="함께 이동"
        secondaryAction="취소"
        onPositiveAction={() => {
          setConsent(false);
          move(35, true);
        }}
      />
    </div>
  );
}
