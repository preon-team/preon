# 기존 목업 코드·디자인 자산 인벤토리

- 상태 **Draft** · 기준일 2026-11-27 · 작성 책임자·검토자 팀 지정 대기
- 목적은 다섯 원본의 출처와 실행 수준을 기록하고, 후속 설계에서 다시 검사할 수 있는 재사용 단위를 남기는 것이다.
- 관련 업무 [#29 기존 코드 재사용 가능성 분석](https://github.com/preon-team/preon/issues/29) · [#1 기존 프로토타입 보관](https://github.com/preon-team/preon/issues/1)
- 함께 읽을 문서 [요구사항·화면별 매트릭스](REUSE_MATRIX.md) · [격차와 선행 결정](LEGACY_GAP_REPORT.md) · [제품 의사결정 PD-073~075](../06-decisions/PRODUCT_DECISIONS.md)

## 기획 기준과 출처

[Draft PR #41](https://github.com/preon-team/preon/pull/41)의 `docs/13-product-planning-v0-1`, 커밋 `a89e4aa65b2a1195f3d9b772c11cad31dc1f2234`을 기준으로 삼았다. [PRD](../02-product/PRD.md), [기능명세](../02-product/FEATURE_SPEC.md), [제품 결정](../06-decisions/PRODUCT_DECISIONS.md), [IA](../03-design/IA.md), [사용자 흐름](../03-design/USER_FLOW.md), [논리 화면](../03-design/SCREEN_INVENTORY.md) 여섯 문서는 모두 팀 검토 전이다. 로컬 기획 ZIP과 줄 단위로 비교하면 여섯 파일 모두 다르다. PR에는 문서 관리·승인 기준, Discovery와 제품 범위의 차이, 기존 ID와의 연결, 화면 ID 인계 메모가 추가되어 있다. 아래 대조는 PR의 FR·NFR·AU/EM/CA/PA·UF ID를 따른다.

조사 시 `main`은 `117644e`였다. [설정 PR #38](https://github.com/preon-team/preon/pull/38) `44d0d7f`, [Discovery PR #40](https://github.com/preon-team/preon/pull/40) `af6f211`, #41은 각각 열린 Draft였다. [제품 저장소](https://github.com/preon-team/preon)와 [목업 저장소](https://github.com/preon-team/preon-prototype)는 모두 Private이었다. 목업 저장소 `main`의 `5c206025affcd228a19118dad309c2459dba4d28`에는 README와 `v0.1/`, `v0.2/`, `v0.3/`, `experiments/` 보관용 자리만 있다. 이 커밋은 아래 목업들의 원본 Git 커밋과 구별한다.

전달 ZIP `PreOn_Legacy_Audit_Package.zip`의 SHA-256은 `5ec48c352a1c54b983abf8a4dac77c0c22d0158168bb38e784ab74adc414dbb4`이다. 안쪽 7개 파일의 바이트 수와 SHA-256을 `SOURCE_MANIFEST.json`과 대조했다. ZIP 경로·중복·심볼릭 링크·CRC를 검사한 뒤 원본과 실행용 사본을 분리했다. 소스 ZIP 5개의 일반 파일은 모두 805개다.

| 기호 | 전달 패키지 안 경로 | 원본 루트 · 일반 파일 수 | ZIP 또는 파일 바이트 | SHA-256 |
| --- | --- | --- | ---: | --- |
| P3 | `01_sources/PreOn_v0.3_Project.zip` | `PreOn_v0.3` · 293 | 5,050,363 | `d9e52d58f749e428b769f4e121f9dcfcba9dfded291deb3886b255b72313a658` |
| P2 | `01_sources/PreOn_v0.2_Project.zip` | `PreOn_v0.2` · 238 | 1,016,357 | `c8319d95f999bf9339712569233ee9720fe426ebd5a218bfee4abddd9f7ee166` |
| G | `01_sources/GCS9_Original_Project.zip` | `GCS9_프리보딩_전체프로젝트` · 226 | 967,575 | `22e8592c7101ae3d0dd4e5239d0e88e1400d349b6c19f5efabe82e8789a87ff4` |
| A8 | `01_sources/AirPremia_RM_Onboarding_Demo_v8.0.zip` | `AirPremia_RM_Onboarding_Demo_v8.0` · 16 | 1,113,118 | `d8ae7a441b8c61fa37a73173eb62db5b2dc039d54f8e559db50c6e632ed1289c` |
| A4 | `01_sources/AirPremia_Concept_v4.zip` | `gcs9-two-portals` · 32 | 2,176,698 | `331e22fa33611e81d05551c8f20ef85ec3d73874ffb465251d20cbed3ebf3944` |
| v0.4 제안 | `02_reference/PreOn_v0.4_Hybrid_Codex_Spec.md` | 참고 자료 | 26,326 | `c01c2577e80d84787de9bb4501bbc55b3988eb6b0e14faabe4160aaefe71c58b` |
| v0.2 기획 대조본 | `02_reference/PreOn_Planning_v0.2.zip` | 참고 자료 | 35,832 | `5309d50e9c4304a1718f2fc7e51b3734b89770b322c895908a394e39a82319dc` |

G의 전달 전 파일명은 `GCS9 프리보딩 - 전체 프로젝트.zip`, A4의 전달 전 파일명은 `airpremia(1).zip`이다. 모든 소스의 원본 Git 커밋은 **unknown**이다. 내부에 `.git`이나 출처 커밋 증빙이 없다. 아래 `P3/` 등의 첫 경로는 위 표 원본 루트를 지칭한다. v0.4 자료는 2.5D 전환 **제안서**로만 읽었다.

## 버전별 구성과 계보

| 원본 | 코드·디자인·테스트 특징 | 비교 판단 |
| --- | --- | --- |
| G | `app/workspace.tsx`, `lib/domain.ts`, `lib/operations.ts`, `offline/`. app 17개, lib 12개, components 62개, tests 7개, 배포 산출물 dist 72개 파일 | A/B 데모 기업·담당자·행정 업무의 원형. 기존 기본 단위 테스트는 37개다. |
| P2 | `app/company-explorer.tsx`, `app/article-experience.tsx`, `lib/preon-experience.ts`. app 22개, lib 13개, components 62개, tests 9개 | 가벼운 공간/목록 탐색과 선택형 교육 UI를 P3의 복잡한 3D 경로와 별도로 검토할 수 있다. |
| P3 | `app/v03-*.tsx`, `lib/v03-*.ts`, `offline/entry.tsx`, `worker/index.ts`. app 32개, lib 18개, components 62개, tests 13개, dist 78개 | 주 분석 대상. 로컬 서버용 소스와 단일 HTML 배포물이 함께 있다. `PREON_V03_CHANGELOG.md`에 적힌 P2 ZIP 해시가 이번 P2와 일치한다. |
| A4 | `domain.mjs`, `server.mjs`, `public/candidate.mjs`, `public/admin.mjs`, `qa/browser.mjs`, `screenshots/` 11장 | 별도 Node/브라우저 모듈형 데모. 입사 제안, 검수 목록과 상세 패널, 조직도·환영 포털의 UX 참고 자료다. |
| A8 | `domain.mjs`, `server.mjs`, `public/candidate.mjs`, `public/admin.mjs`, `career-rm-v8.mjs`, `community-v7.mjs` | 가상 지원 건의 제안·회신·서류·첫날 절차. 직무 경력 시뮬레이션·커뮤니티는 별도 브랜드 실험이다. |

`app, lib, components, tests, offline, worker, db, drizzle, public, vendor, examples`에서 **같은 상대 경로의 바이트 해시**를 대조했다. G→P2는 112→121개 중 동일 96, 수정 16, 추가 9, 삭제 0이다. P2→P3는 121→148개 중 동일 98, 수정 23, 추가 27, 삭제 0이다. 공통 선조를 추정할 자료이며, Git 이력이나 저장소 병합 근거는 별도로 필요하다. A4·A8은 별도 데모로 분류했고 PreOn의 버전 번호를 부여하지 않았다.

P3에 포함된 `SCREEN_INVENTORY.md`의 제목은 v0.2 화면 인벤토리다. 함께 들어 있는 `UX_HANDOFF_V03.md`와 캡처는 구형 UI의 맥락으로 활용했다. 이번 매핑의 53개 화면 ID는 #41의 화면 목록에서 가져왔다.

## 재사용 후보와 제외 자산

| 단위 | 원본 경로·심벌 | 처리 | 근거와 적용 조건 |
| --- | --- | --- | --- |
| 외부 주소 형식 검사 | `P3/lib/operations.ts:25` `safeLink` | REUSE | 표준 URL만 사용하는 함수 본문. 정상 HTTPS·HTTP·잘못된 문자열 3개 입력을 직접 확인했다. 허용 도메인이나 계약 체결 여부 판정은 이 함수의 역할 밖이다. |
| 6자리 색상·흰색 텍스트 대비 검사 | `P3/lib/v03-model.ts:81` `isColor`, `:85` `legible` | REUSE | 입력 형식과 어둡고 밝은 배경 4개 입력을 직접 확인했다. 흰 전경의 대비에 한정한다. 화면 전체의 접근성 검사는 별도다. |
| 공통 UI·테마·아이콘 | `P3/components/ui/button.tsx`, `badge.tsx`(동일 디렉터리), `P3/app/v03.css`, `P3/public/favicon.svg` | REFACTOR | React, Radix/스타일 변형, CSS 토큰·Lucide에 의존한다. 대상 스택·컴포넌트명·테마·라이선스가 정해지면 버튼, 상태 배지, 초점을 각각 재평가한다. |
| 다음 할 일과 단계별 여정 | `P3/app/v03-journey.tsx:9` `JourneyRoad`, `P3/lib/journey.ts:7`, `P3/screenshots/02-roadmap.png` | REFACTOR | 원본 이미지는 다음 행정 행동·첫 출근 카드를 위에, 날짜별 카드를 아래에 배치한다. 상태·진입 UI는 유용하다. 90일·개인 경력·고정 행정 분모는 새 공통 여정과 다르다. |
| 여정·권한 검증 규칙 | `P3/lib/v03-model.ts:59` `appliedJourney`, `P3/lib/service.ts:18` `view`, `P3/lib/operations.ts:31` `publishPlan` | REFACTOR | 게시/적용 버전과 기존 배정 보존 규칙을 후보로 둔다. 팀/경력 배정과 시연용 역할을 분리해야 한다. |
| 데모 세션·기업 저장 경계 | `P3/app/api/workspace/route.ts:9` `context`, `P3/db/schema.ts:3`, `P3/lib/demo-session.ts` | REWRITE | 데모 방문자별 A/B 상태·JSON 워크스페이스다. 신규 기업 초대, 세 역할, 수락 전 접근과 회수가 가능한 계정 모델이 필요하다. |
| 수동 초대 및 외부 수락 확인 | `P3/lib/operations.ts:37` `runOperation`, `P3/app/details.tsx:95` `HireForm` | REFACTOR | 수락 확인의 근거, 수동 안내 유효기간과 재발행 사례가 있다. 실제 이메일 인증·발송·정식 계정과 분리해 사용한다. |
| 제안 수락·거절 | `A4/public/candidate.mjs:40`, `A8/public/candidate.mjs:47` `offer`, `A8/domain.mjs:495` | REFACTOR | 두 원본에서 양 응답을 실행했다. 합성 단일 지원 건·모의 ATS이며, 원본 버전·실제 발송·문의 기록은 설계가 필요하다. |
| 서류 검수 UI 및 제출 이력 | `P3/app/details.tsx:14`, `P3/lib/service.ts:32`, `A8/domain.mjs:647`, `A4/screenshots/10_airpremia_hr_document_review.png` | REFACTOR | A4 이미지는 목록 옆에 접근 담당·기한·버전을 놓는다. 목록/상세 패턴과 버전 충돌 테스트를 참고한다. A8은 샘플 자료 선택, P3 서버 소스는 실제 파일 바이트 처리다. |
| 비공개 파일 저장 경계 | `P3/app/api/files/route.ts:6` GET, `:13` POST, `P3/offline/runtime.ts:5` `execute` | REWRITE | 서버 코드는 R2 객체·열람 이력·기본 형식/크기 검사, 오프라인은 IndexedDB다. 실제 접근제어, 검사·파기·보존 증빙은 운영 환경에서 검증한다. |
| 자체 서명·사본 교부 | `P3/lib/service.ts:136`, `P3/app/details.tsx:24` | RETIRE | 레거시는 본문 발행→샘플 양측 서명→교부 방식이다. 초기 제품의 외부 계약 진입·수동 확인과 분리 보관한다. |
| 클릭형 장소·목록·조직도 | `P2/app/company-explorer.tsx`, `P3/app/company-explorer.tsx:25`·`:90`, `P3/app/v03-explorer.tsx:19`, `A8/domain.mjs:129` | REFACTOR | 장소→자료, 공개 조직 구성원 표시와 WebGL 대체는 참고할 수 있다. 신규 미션의 잠금/공개·일반 경로에 같은 접근 규칙이 필요하다. |
| 3D 직접 이동·카메라 | `P3/app/v03-world.tsx:30` `VirtualWorld`, `P3/screenshots/04-3d-third-person.png` | RETIRE | Three.js·WASD·1/3인칭을 실제 구형 테스트에서 재현했다. 초기 제품에서는 원본과 테스트를 기술 비교용으로 보관한다. |
| 이미지 배경·독립 캐릭터/Guide | `P3/app/v03-world.tsx:92`, `P3/app/v03-buddy.tsx:11`, v0.4 제안서 | NEW | 기존 메시/버디 얼굴과 지도 버튼은 있다. 이미지 좌표계에서 독립 스프라이트가 클릭 목적지로 이동하거나 확인 후 동행하는 구현은 미발견이다. |
| 공간 편집·공개 검사 | `P3/app/v03-editors.tsx:167` `OfficeFloor`, `P3/lib/v03-model.ts:91`, `P3/screenshots/13-space-editor.png` | REFACTOR | 원본 이미지에 방 사각형·위치 핀·입사자 미리보기·초안/게시 버전이 보인다. 배경 교체·2.5D 통행 경로·미션 ID에 맞게 편집 규칙을 바꿔야 한다. |
| 자료 확인·분기·승인 피드백 | `P3/app/article-experience.tsx:45`, `P3/lib/v03-learning.ts:34`·`:56`, `P3/app/v03-activity.tsx:8` | REFACTOR | 승인된 선택지·분기·재개·재시도가 동작한다. A/B/C별 완료 조건에 맞추고 기존 사전·사후 점수 전제는 분리한다. |
| Guide의 먼저 말 걸기·표현 | `P3/app/v03-buddy.tsx:14` `BuddyNudge`, `P3/app/v03-editors.tsx:31`, `P3/app/v03-activity.tsx:42` | REFACTOR | 상태·화면·브랜드에 맞는 안내가 있다. 추천의 근거는 현재 수행 가능한 미션이며 동행 동작은 별도 설계 대상이다. |
| 관리자 AI 초안·원문 추출 | `P3/app/v03-builder.tsx:44`, `P3/app/v03-file-extract.ts:3`, `P3/lib/v03-ai.ts:103`·`:151`, `P3/lib/v03-provider-server.ts:7` | REFACTOR | 규칙/모델/fixture, 추출·출처·검토·게시를 각각 확인했다. 제공처·전송 허용·오류 시 수동 편집과 기업 승인 절차를 검수해야 한다. |
| 버디 자유 질의·음성, 자동 공간 생성, 직무·커뮤니티 | `P3/app/v03-buddy.tsx:29`, `P3/lib/v03-ai.ts:103`, `A8/career-rm-v8.mjs`, `A8/community-v7.mjs` | RETIRE | 이전 실험으로 보존한다. 능동 Guide와 관리자 초안 제작의 수용 기준에 포함시키지 않는다. |
| 브랜드 원본·사진·화면 캡처 | `A8/public/assets/air-premia-logo.png`, `air-premia-boeing-787-9.jpg`(동일 디렉터리), `A4/public/assets/window-dawn.svg` | TBD | A8 README는 항공기 사진에 All rights reserved를 표시한다. 사진·로고·벡터별 사용 허가/공급 주체를 확인할 때까지 제품 에셋으로 채택하지 않는다. |
| 기존 테스트/고정 자료 | `P3/tests/v03.test.ts`, `P3/tests/v03-browser.mjs`, `P3/examples/v03/source-sample.pdf`, `A4/qa/browser.mjs` | REFACTOR | 검토·오류·미게시·다시 열기 등 행동 단언을 후보로 둔다. 시연 계정·정해진 이름·화면 문구·고정 시계·3D 입력에 결합된 기대값을 새 검수에 그대로 사용하기 어렵다. |

## 실행 환경과 재현 로그

Windows x64 빌드 26300, Node.js 24.11.0, npm 11.6.1, Chrome 158.0.8127.88, Playwright 1.65.1이었다. P3 `package.json`의 최소 Node 버전은 22.13.0, `package-lock.json`은 v3다. 고정된 의존성에는 React 19.2.6, Vinext 1.0.0-beta.5, Vite 8.0.13, Wrangler 4.92.0, Three 0.187.0, PDF.js 4.10.38, fflate 0.8.3이 포함된다. 이는 원본을 재현한 환경이다.

각 원본과 별도로 실행 사본을 만들고 동봉 `dist/`를 제외했다. P3의 `worker/index.ts`, `vite.config.ts`, `drizzle/0000_luxuriant_butterfly.sql`은 서버 측 D1/R2 로컬 바인딩 경로, `offline/engine.ts`·`offline/runtime.ts`는 같은 도메인 함수를 사용하는 IndexedDB 경로다. `demo.html`은 원본 바이트 그대로 3,137,660바이트다. 확인한 설치·테스트 스크립트만 사용했고 자식 프로세스에는 클라우드 자격증명을 전달하지 않았다.

| 원본·검증 경로 | 실행 명령 또는 조건 | 이번 결과 | 근거 및 한계 |
| --- | --- | --- | --- |
| G 기본 테스트 | `node --test tests/domain.test.ts tests/operations.test.ts` | REPRODUCED_PASS · 37/37 | G의 package.json에 기재된 두 파일. 별도 서버를 기동하지 않았다. |
| P2 기본 테스트 | `node --test tests/domain.test.ts tests/operations.test.ts tests/offline.test.ts tests/preon-experience.test.ts` | REPRODUCED_PASS · 45/45 | 이전 세대의 서버 도메인·오프라인·체험 테스트. |
| P3 의존성 | `npm ci --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org` | REPRODUCED_PASS · 종료 0 | 911개 설치. 뒤이어 레지스트리 캐시를 사용해 `NPM_CONFIG_OFFLINE=true`에서 원본 `npm run install:ci`도 종료 0. |
| P3 단위 테스트 | `npm test` | REPRODUCED_PASS · 53/53 | domain·operations·offline·preon-experience·v03의 다섯 파일. 순환·개정·재제출, 출처/모델 오류 fixture 등을 포함한다. |
| P3 정적 타입 | `npm run typecheck` | REPRODUCED_PASS · 종료 0 | `tsc --noEmit`. 소스 타입 검사 범위다. |
| P3 깨끗한 서버 빌드 | `npm run build` → `node scripts/run-framework.mjs build` | REPRODUCED_FAIL · 3회 | 최초, 작업 스레드 제한 재시도, 원본 설치 절차 성공 후 재시도에서 같은 Windows 종료값 3221226505(`0xC0000409`). Vite 배너 뒤 하위 원인을 특정할 오류 메시지가 없었다. |
| P3 단일 HTML 검사 | `node scripts/validate-offline.mjs` | REPRODUCED_PASS · 종료 0 | 내장 HTML/CSS/JS, 외부 네트워크 의존성 검사 및 구문 검사. 프로그램 실행과 구별된다. |
| P3 파일 직접 열기 | `node tests/v03-browser.mjs` 및 `node tests/v03-fallback.mjs`, 기본 `file:` URL, Chrome 오프라인 | REPRODUCED_FAIL · 각각 종료 1 | 첫 홈 제목이 나타나지 않음. 별도 fallback 테스트도 3D 버튼 대기에서 중단됐다. 데이터가 열리기 전이므로 이 실패만으로 3D 동작을 평가할 수 없다. |
| P3 같은 HTML을 로컬 주소로 표시 | 아래 로컬 경로 재현 조건, `tests/v03-browser.mjs`의 UI 시나리오 | REPRODUCED_PASS · 9/9 | 첫 화면/키보드, 버디·재제출, 3D 이동·복원, 분기 재개, 검수 승인, TXT·DOCX·PDF/로컬 초안, 콘텐츠 게시·배정, 설정 편집·발행, 모바일·모션 감소. 외부 HTTP(S) 요청 0. |
| P3 WebGL 대체 | 같은 조건에서 `tests/v03-fallback.mjs`의 WebGL 비활성 처리와 UI 단언 실행 | REPRODUCED_PASS · 1/1 | 오류 안내→클릭형 공간→동일 게시 자료 목록·canvas 0개를 확인했다. 새 2.5D 이동의 검증은 별도다. |
| P3 독립 순수 함수 | Node에서 `safeLink` 3개 입력 및 `isColor/legible` 4개 입력을 단언 | REPRODUCED_PASS · 7/7 | 정상·비정상 형식과 흰색 전경 대비를 구분했다. 전체 사이트 안전/접근성 인증으로 사용하지 않는다. |
| A4·A8 합성 제안 | 각각 `createState()` → `command`(가져오기·초대·수락 또는 거절) → 두 역할 `projection` | REPRODUCED_PASS · 버전별 두 응답 | 매번 새 상태에서 실행. 가상 상태 전이를 확인했다. |
| A4·A8 로컬 웹 | 각 `node server.mjs`를 `127.0.0.1`에 실행, 임시 상태 경로 및 새 Chrome 컨텍스트 | REPRODUCED_PASS · 4개 포털 | 두 버전의 `/candidate`·`/admin`에서 제목과 조작 요소가 표시되고, 대응 조회가 각각 HTTP 200이었다. 위 제안 분기 전체는 메모리 테스트에서 확인했다. |
| P3 재빌드된 서버·실서비스 | 로컬 Wrangler D1/R2 서버 E2E, 실제 공급자/메일/서명, 운영 데이터·기기 마이크 | NOT_RUN | 서버 빌드가 성공하지 않았다. 실제 공급자·메시지 발송·계약은 실행하지 않았다. 기존 dist로 대체하여 성공 판정을 내리지 않았다. |

### Windows 파일 직접 열기와 로컬 주소 재현

`P3/offline/runtime.ts:12`는 현재 문서 주소를 기준으로 요청을 해석한 뒤 `/api/workspace` 등의 경로와 대조한다. Windows에서 `new URL('/api/workspace', 'file:///C:/example/demo.html').pathname`은 `/C:/api/workspace`이고, 로컬 HTTP 문서 주소에서는 `/api/workspace`다. 직접 열기 실패 화면에는 네트워크 없는 데모라는 오류가 표시됐다. 이 차이는 첫 데이터 조회 실패와 일치한다.

재검증에서는 원본 앱·HTML·UI 단언을 유지하고 **감사용 테스트 사본의 최초 탐색과 요청 계수**만 조정했다. 새 Playwright 컨텍스트를 `offline: true`로 연다. 두 테스트가 여는 문서 URL을 `http://127.0.0.1/demo.html`로 지정하고 브라우저 테스트의 `offline` 시나리오를 유지한다. 다음 규칙으로 최초 탐색·새로고침만 메모리에서 처리한다. 네트워크 계수에서는 이 문서 탐색만 제외한다. 실제 HTTP 서버·D1·R2는 이 재현 경로에 없다.

```js
await context.route("**/*", async (route) => {
  const req = route.request();
  const url = new URL(req.url());
  if (req.isNavigationRequest() && url.origin === "http://127.0.0.1" && url.pathname === "/demo.html") {
    await route.fulfill({ contentType: "text/html; charset=utf-8", body: await readFile("demo.html") });
    return;
  }
  await route.abort();
});
```

`readFile`은 `node:fs/promises`에서 가져온다. 묶음의 기본 파일 경로 결과, 이 전송 조건의 결과, 원격 서비스 결과는 서로 다른 검증 수준으로 기록했다.

### 민감정보를 제거한 실행 로그 발췌

```text
G   node --test                  tests 37 / pass 37 / fail 0
P2  node --test                  tests 45 / pass 45 / fail 0
P3  npm test                     tests 53 / pass 53 / fail 0 / skipped 0
P3  npm run typecheck            tsc --noEmit, exit 0
P3  npm run build                vinext build (Vite 8.0.13), exit 0xC0000409
P3  validate-offline             PASS single embedded HTML, CSS and JavaScript
P3  file 브라우저                 expect(locator).toBeVisible() failed, 첫 홈 제목 대기 5000ms
P3  file WebGL 대체               TimeoutError, 3D 탐험 버튼 대기
P3  로컬 문서 주소                 PASS 9, 예상 외 HTTP(S) 요청 0
P3  로컬 문서 주소 / WebGL 차단    PASS T15, 클릭형·자료 목록 전환
A4  candidate / admin             portal rendered, projection HTTP 200 / 200
A8  candidate / admin             portal rendered, projection HTTP 200 / 200
```

`P3/PREON_V03_QA.md`는 Linux, Node 24.22.3, Chromium 158에서 서버 빌드, 로컬 D1/R2, 서버/오프라인 브라우저 양쪽의 통과를 **LEGACY_QA_REPORTED**로 기록한다. `P3/screenshots/01-home.png`부터 `16-mobile-home.png`까지 16장과 A4 이미지 11장은 원본 증빙이다. 위 실행 결과는 이번 환경에서 새로 측정했다. 구버전 테스트 수를 합산해 새 제품의 통과율을 계산하지 않았다.

## 출처·보안과 보관 계획

- P3에는 `.env.example`, `.openai/hosting.json`, 번들 안 `dist/server/wrangler.json`이 있다. 저장소 전체의 원본 ZIP에서 `node_modules/`·`.git/`·`.wrangler/`는 발견되지 않았다. 일반 텍스트의 알려진 토큰/개인키 패턴은 0건이었다. 이메일 모양 문자열은 G 13, P2 14, P3 14, A4 2, A8 1개 파일에서 발견했다. 문자열·식별자 원문은 싣지 않았다. 이름·스크린샷·문서 메타데이터·권리의 전수 검증은 별도다.
- P3의 `vendor/v03/`에 Three.js·fflate·types-three의 MIT 고지와 PDF.js의 Apache 고지가 있다. `vendor/shadcn-tailwind-4.13.0.LICENSE.md`, `scripts/vite/sites-vite-plugin.LICENSE`도 동봉됐다. 개별 파일·아이콘·폰트의 출처와 재배포 조건을 사용할 단위마다 확인한다. `A8/README.md`는 가상 자료라고 명시하며 사진 권리도 별도 표기한다.
- 첫 단계로 수신 ZIP 원본을 팀의 접근 제한 보관소에 해시와 함께 보존한다. 제공자·원래 파일명·전달일·원본 Git 이력 유무·사용권 확인자를 기록한다. 원본 커밋이 발견되면 태그/커밋과 이번 ZIP의 대응 관계를 추가한다.
- 사용권 확인 뒤 목업 저장소에 보관 전용 브랜치와 검토 PR을 사용한다. P2·P3는 `v0.2/`·`v0.3/`, G·A4·A8은 출처별 `experiments/` 하위가 후보다. 허용한 소스·테스트·라이선스를 선별하고 README에 원본 해시와 제외 파일 목록을 남긴다. 새 import 커밋은 보관 시점으로 기록한다.
- `dist/`, `node_modules/`, `.wrangler/`, 실제 환경 파일·배포 바인딩, 상태 DB·첨부·로그·사용권 미확인 이미지 및 이를 내장한 번들은 보관용 소스 import에서 제외한다. 검토용 재현 로그는 이 문서의 비식별 발췌로 보존한다. 이번 PR의 범위는 분석 문서 3개다.

## 검토 및 승인 기준

팀은 대표 자산을 원본 해시와 상대 경로로 다시 찾고, 성공·실패·미실행 경계를 확인한다. 운영용 데이터 모델·브랜드 권리·파일럿 조건이 결정되면 매트릭스의 해당 행과 관련 Issue에 결론을 남긴다.
