# PreOn 디자인 시스템 미리보기

ELI 소스 컴포넌트를 설치한 독립 React·TypeScript·Vite 앱이다. 가상 기업 두 곳에서 세 역할의 대표 화면 10개와 공통 컴포넌트 갤러리를 검토한다.

## 실행

Node.js 24.22.3 사용.

```sh
npm ci
npm run dev
```

저장소 루트에서 `experiments/design-system`으로 이동한 뒤 위 명령을 실행한다. Vite가 표시한 주소의 `/design-system`은 갤러리, `/#EM-03`은 입사자 여정이다. 상단 기업 선택과 역할 메뉴로 가상 데이터를 전환한다.

`npm run build` 후 `node verify.mjs`를 실행하면 설치된 Google Chrome을 사용해 검증표와 1280px·390px PNG를 다시 만든다. Playwright는 빌드된 앱을 임시 로컬 포트로 열고 종료한다. [스크린샷과 검증표](VERIFICATION.md) · [설계 및 추적 관계](../../docs/03-design/DESIGN_SYSTEM.md)

기존 설치의 Vite 8.0.13에서 npm audit가 높은 심각도 경고를 보고해 미리보기의 Vite를 8.1.7로 올렸다. `npm run build`는 TypeScript 검사와 정적 빌드를 실행한다.

## 설치 기준

| 항목 | 버전 |
| --- | --- |
| Node.js | 24.22.3 |
| React · React DOM | 19.3.0 |
| TypeScript · Vite | 5.9.3 · 8.1.7 |
| ELI CLI · UI 콘텐츠 · Codex 하네스 | 0.6.0 · 0.3.0 · 0.6.0 |
| Pretendard | 1.3.9 |

CLI에서 `init`, `add button badge progress-indicator text-field modal`, `harness --agent codex`를 실행했다. 의존성은 npm 잠금 파일, UI와 하네스는 `.eli/`의 설치 기록에 고정했다. `npx --no-install eli-design status --json`으로 상태를 확인할 수 있다.

ELI UI와 스킬의 MIT 고지를 설치 경로에 보존했다. Pretendard는 npm 패키지에서 불러오며 SIL Open Font License 1.1 원문을 public/licenses에 함께 제공한다. [ELI 공식 설치 안내](https://github.com/ELI-team/ELI#ai-에이전트가-읽는-설치-안내) · [ELI 라이선스](https://github.com/ELI-team/ELI/blob/2a5d8face8ddaf570ed1671b7f66179f24917004/LICENSE) · [Pretendard 라이선스](https://github.com/orioncactus/pretendard/blob/v1.3.9/LICENSE)

## 미리보기 입력

- Employee — Playful Learning
- Company Admin — Professional + Immersive
- PreOn Admin — Professional SaaS
- 브랜드 색상 `#3584FB`, 글꼴 Pretendard
- 디자인 레퍼런스 Duolingo, Gather, 토스, Linear, Notion, Stripe Dashboard

## Codex 하네스

스킬과 훅 설정은 이 폴더 안의 `.agents/`, `.codex/`에 있다. 공식 Codex 설정이 등록하는 자동 훅은 로컬 설치 정보를 읽는 SessionStart다. 함께 설치된 PostToolUse 검사 스크립트는 Codex 설정에 등록되지 않는다. 훅 신뢰 설정 및 전역 MCP 등록은 변경하지 않았다.

## v0.2 디자인 리뷰

로컬 주소의 /design-system에서 역할별 레이아웃을 비교한다. 상단 디자인 리뷰 띠에서 기업과 역할을 바꾼다. EM-09에서 입사자 A의 확인서를 제출한 뒤 CA-02에서 같은 행의 검수 상세를 열면 보완 요청·재제출·승인을 재현할 수 있다. 검증 스크립트는 현재 기본 화면과 주요 상태 캡처를 다시 생성한다. [이전 원본](screenshots/v0.1/) · [현재 결과](VERIFICATION.md)

## 독립 입사자 Experience 실험

Vite가 표시한 주소에 `/?preview=experience#EM-03`을 붙여 연다. EM-03 여정, EM-05 가상 회사, EM-13 협업 미션을 일반 화면과 공간에서 같은 합성 배정 활동으로 확인한다. 기업 A에서는 Guide 동행을 수락하거나 중단할 수 있다. 기업 B는 일반 학습 대체 경로를 사용한다. 협업 미션에서 모의 저장 실패를 한 번 주입해 같은 답변의 재시도를 확인할 수 있다.

`src/experience/contract.ts`의 배정·활동·응답 모델은 [API 명세](../../docs/04-engineering/API_SPEC.md)의 활동 조회·응답 형태를 참고했다. UI가 `LearningPort`를 사용하며 메모리의 모의 응답은 새로고침 시 초기화된다. 실제 API·백엔드·인증 및 권한은 연결하지 않는다. 향후 연동에는 비동기 전송과 서버 인가를 포함한 별도 구현·검증이 필요하다.

`npm run build` 후 `node verify-experience.mjs`를 실행한다. Chrome에서 두 기업의 진행 분리, 공간 이동과 일반 대체 경로, 실패·재시도, 화면 너비 1280px·390px·320px를 검사한다.

공간 지도는 목적지 버튼으로 이동한다. 지도 타일 직접 클릭은 아직 지원하지 않는다. 축소 모션 설정에서도 Guide 동행은 중단 동작을 확인하도록 단계별로 이동한다. 신규 Experience 검증 스크립트는 로컬에서 실행하며 기존 CI는 빌드와 기존 회귀만 수행한다.
