# ELI 디자인 시스템 기술 검증

**Draft · 2026-11-27** · 작성·검토 책임자 팀 지정 대기. 제품 기획 #41 `a89e4aa` 및 자산 감사 #42 `67fe055` 기준. 관련 업무 [#22](https://github.com/preon-team/preon/issues/22), [#30](https://github.com/preon-team/preon/issues/30).

**권장 범위는 관리자 기본 UI의 제한적 도입 실험이다.** 공개 CLI로 설치한 입력·모달·탐색·상태·진행률은 작은 React 화면에서 함께 작동했다. 기존 P3 환경에 바로 설치할 때는 버전 경계가 있다. [실행 방법 및 테스트](../../experiments/interaction/README.md)

## 배포 및 호환성

| 확인 대상 | 관찰 |
| --- | --- |
| 공식 소스 | README, packages/cli, packages/ui, packages/harness, LICENSE와 TRADEMARKS를 커밋 2a5d8fa에서 검토했다. [공식 소스](https://github.com/ELI-team/ELI/tree/2a5d8face8ddaf570ed1671b7f66179f24917004) |
| npm / 레지스트리 | 실제 npm 공개판 eli-design 0.6.0, CLI init이 지정한 UI 콘텐츠 0.3.0, 하네스 0.6.0. npm 잠금 파일, .eli/config.json·lock.json·harness.json에 버전과 무결성 기록이 있다. |
| Node / React | CLI의 Node 범위는 24.21 이상 25 미만 또는 26 이상이다. 기존 환경 Node 24.11.0은 범위 밖이다. 격리 Node 24.22.3에서도 기존 React 19.2.6을 유지했을 때 add가 거부됐다. React/React DOM 19.3.0으로 맞춘 뒤 성공했다. UI 요구 범위는 ^19.3.0이다. |
| 패키지 매니저·환경 | 공식 개발 저장소는 pnpm 12.8.1을 선언한다. 소비 프로젝트는 npm 11.6.1로 고정 설치·번들링했다. 신규 후보 중 React와 로컬 CSS를 번들링하는 구성만 실측했다. Vinext SSR, 다른 React 메이저, Vue, pnpm 소비 프로젝트는 미검증이다. |
| 라이선스 | 소스·문서는 MIT이며 설치 소스와 하네스에 고지를 보존했다. ELI 명칭·로고·마스코트는 별도 상표 지침 대상이다. 데모의 두 로고와 실내 그림은 직접 만든 도형이다. [라이선스](https://github.com/ELI-team/ELI/blob/2a5d8face8ddaf570ed1671b7f66179f24917004/LICENSE) · [상표 지침](https://github.com/ELI-team/ELI/blob/2a5d8face8ddaf570ed1671b7f66179f24917004/TRADEMARKS.md) |

설치 순서는 고정 CLI의 init → add navigation-drawer text-field modal badge progress-indicator였다. add는 Button·Dim 등 의존 소스도 해결했다. 설치된 로컬 경로에서 import해 빌드했다. 토큰은 primitive 색상, semantic 색상, typography, layout CSS로 나뉜다.

## 실제 브라우저 검증

- NavigationDrawer 안에서 여정/공간을 전환했다. 모바일 재배치는 데모 CSS가 담당한다. 390px와 1280px에서 가로 넘침이 없었다.
- TextField 입력값, Modal의 Escape 취소와 확인, Badge의 완료 표시와 함께 갱신되는 ProgressIndicator 값을 확인했다. 자동 검사는 진행률의 접근성 값 0/100을 단언했다.
- 가상 기업을 바꿔 로고와 실제 헤더·진행 막대의 계산 색상을 비교했다. 기업 컨테이너에서 CSS 사용자 정의 속성을 덮어썼다. 두 기업의 미션 기록도 독립적으로 유지됐다. 이 검증은 클라이언트 표현 수준이며 서버 테넌트 격리는 검증 대상 밖이다.

## Codex 하네스

사용자 승인 후 데모 폴더에서만 공식 harness --agent codex를 실행했다. .agents/skills 아래의 9개 스킬은 setup, doctor, 디자인 문서/시스템, UX 문구, 아이콘, 검증·업데이트 작업을 안내한다. 이 중 setup은 레퍼런스와 브랜드 의사결정을 요구하므로 이번 실험에서 제품 방향을 정하는 용도로 호출하지 않았다.

| 항목 | 확인한 동작 | 남은 검증 |
| --- | --- | --- |
| SessionStart | 공식 Codex 설정에 등록. 설치 기록·스킬 상태를 읽고 현재 UI 설치 안내를 출력하는 것을 격리 Node에서 직접 확인 | 데모 폴더를 작업 루트로 연 새 Codex 세션의 /hooks 신뢰 및 자동 실행 |
| PostToolUse | 제공 스크립트가 편집 파일을 읽어 직접 입력 색상을 찾음. 데모 CSS를 넣자 예상한 종료 코드 2 | 이 공식 버전은 Codex용 설정에 SessionStart만 등록한다. PostToolUse 자동 실행은 확인되지 않았다. |
| 문서 MCP | 공식 읽기 전용 조회 스크립트가 https://eli-design.dev/mcp 의 list_components 호출에 성공 | 새 Codex 세션의 네이티브 MCP 도구 노출은 미검증. 전역 설정은 조정하지 않았다. |

## 제품 전용 UI와 채택 조건

공개 목록에는 서류 검수·버전 비교, 입사 제안 회신과 계약 확인, 필수 미션 해금 지도, 이수 현황표, 기업별 권한·배정 편집기가 없다. Badge·TextField·Modal은 이 화면들의 표현 재료가 될 수 있다. 승인/보완·회수·완료를 판정하는 상태 모델, 데이터 접근 통제, 업무별 키보드 동선은 PreOn 설계가 필요하다. 다음 검토에서 실제 관리자 과제 하나로 입력 오류·포커스 복원·긴 한국어 문구와 색 대비를 확인한 뒤 적용 범위를 결정한다.
