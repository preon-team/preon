# 제품 로드맵

## W0 2단계 착수 인계 및 W0 3단계 병렬 CI · 2026-11-29

- 기준 `main` `f4e7fb27ede85abab1e365f32d4634292225119d`: [PR #69](https://github.com/preon-team/preon/pull/69) 병합 완료([병합 기록](https://github.com/preon-team/preon/issues/34#issuecomment-7251354582)).
- **역할 및 착수 조건 조정(사용자 결정)**: [Issue #34 등록](https://github.com/preon-team/preon/issues/34#issuecomment-7251430291) · [Issue #36 기록](https://github.com/preon-team/preon/issues/36#issuecomment-7251435833). 사용자(남성수) 결정에 따라 남성수가 Backend 개발 책임을 직접 인수하고 배정호는 Backend Reviewer·기술 자문 및 후속 검토를 맡는다. *(배정호가 기술 인수를 완료했거나 변경에 동의했다고 기록하지 않는다.)* 배정호의 후속 검토는 로컬·합성 데이터 개발을 차단하지 않으나, **실제 운영 배포 및 실제 고객 데이터 사용 전 필수 기술 검토**로 관리한다.
- **병렬 진행 및 순차 통합**:
  1. `W0-2`: **Codex 작성**(`feat/34-w0-db-schema-rls`) / **Antigravity 독립 검토** — `db/migrations/0001`~`0006` 및 DB/RLS 검증.
  2. `W0-3A`: **Antigravity 작성**(`ci/34-w0-root-linux-ci`) / **Codex 독립 검토** — 루트 워크스페이스 Linux(`ubuntu-24.04`, Node `24.22.3`) CI(`.github/workflows/product-ci.yml`) 및 필수 역할·현황 문서 반영(`W0-2`와 파일 중첩 0건).
  3. `W0-3B`: `W0-2` 병합 후 최신 `main` 기준으로 합성 시드 및 DB/RLS/로컬 Supabase CI 통합 확장.
- 기존 `W0`~`W7` WBS, `ADR-001` 기술 스택, `ERD`/`API`/`SECURITY`/`QA` 계약, 독립 리뷰 및 호스팅·유료 인프라·실데이터·외부 AI 실자료·파일럿 관문은 변경 없이 유지한다.

## W0 1단계 병합 및 2단계 준비 · 2026-11-29 (이전 이력)

- 기준 main `d5e8dde696b3c639727931a6ecd62d1db6d82371`: [PR #68](https://github.com/preon-team/preon/pull/68) 승인 head `476a1dd7c325b3ce7b2bdd78758a5161cc7b12c8`를 merge commit으로 병합했다. [병합·인계 기록](https://github.com/preon-team/preon/issues/34#issuecomment-7251196903). 이전 현황은 시점별 이력으로 보존한다.
- [회귀 Run 46228101064](https://github.com/preon-team/preon/actions/runs/46228101064): 해당 head의 Linux/Supabase 기존 실험 회귀 성공. 병합 main과 승인 head의 파일 트리 동일 확인. 새 main 전용 실행이나 제품 루트 Linux CI 완료를 의미하지 않는다. W0 3단계에서 제품 CI를 구축한다.
- 현재 담당: Codex가 2단계 착수 준비 문서를 작성, Antigravity가 독립 검토와 진행 관리. 사람의 Backend 책임은 배정호로 유지한다. 후속 SQL 구현은 기존 계획대로 Backend 기술 인수 확인 후 단일 작성 PR로 착수한다. 인수 완료는 아직 공개 기록에서 확인하지 못했다.
- 범위: 기존 ERD·API·SECURITY 기준으로 기업/신원 → 제안·서류·자료 → 여정·배정 → 이수·감사/작업자의 마이그레이션 순서, 비소유자/NOBYPASSRLS 역할·최소 GRANT·RLS, 기업 포함 FK·고유 제약을 준비한다. 이번 변경은 SQL·스키마·DB 역할 생성이 아니다.
- 다음 구현 기본 배정은 Codex 작성 / Antigravity 검토이며 최신 Issue 배정이 우선이다. 실제 PR의 파일 경로·순번·잠금 담당을 먼저 등록하고, 루트 설정/잠금 파일 수정은 단일 공유 PR과 조율한다. 새 제품 코드를 격리 실험에서 일괄 이식하지 않는다.
- 수용 기준 준비: 초기 DB 재현, 기업 A/B 격리·누락 문맥 거부·객체 인가·Data API 우회 차단·비소유자 역할 검증·동일 풀 커밋/롤백 후 격리 회귀. DB/공급자 실제 접속 시험과 합성 Mock 결과를 구분한다. 새 코드의 독립 검토 및 사용자 병합 승인 후 반영한다.
- 다음 단계 선행 조건은 배정호 Backend 인수 확인 및 단일 작성/검토·파일 범위 등록이다. 사람 역할·제품·기술·WBS는 그대로다. 로컬/CI GO와 별개인 호스팅·유료 인프라·AI 실자료·파일럿 승인은 유지한다.

## AI 에이전트의 단계별 주도

2026-11-29 사용자 요청에 따라 기본 주도만 조정한다. 기존 W0~W7 업무·순서·기간·W2/W5 검증 기준과 사람의 역할은 변경하지 않는다. [확정 요청 기록](https://github.com/preon-team/preon/issues/36#issuecomment-7250552701) · [협업 프로토콜](GITHUB_WORKFLOW.md#codexantigravity-협업-프로토콜)

| 단계 | 개발 내용 | 주도 | 보조·독립 검토 |
| --- | --- | --- | --- |
| W0 | 개발 환경 및 공통 기반 | Codex | Antigravity |
| W1 | 기업·입사자 계정 및 인증 | Codex | Antigravity |
| W2 | 온보딩 핵심 기능 | Antigravity | Codex |
| W3 | 프리보딩 및 행정 | Antigravity | Codex |
| W4 | AI 콘텐츠 및 OJT | Antigravity | Codex |
| W5 | 2.5D 가상 회사 및 몰입형 경험 | Antigravity | Codex |
| W6 | 통합 QA 및 스테이징 | Codex | Antigravity |
| W7 | 파일럿 운영 준비 | 팀원 | Antigravity·Codex·ChatGPT |

실제 Issue 담당·진행 상태·의존성을 우선한다. Codex의 직접 개발은 Antigravity가 검토하며, 독립적인 Antigravity 작업은 W0/W1에서도 경로 분리 후 병렬 진행할 수 있다. 에이전트의 사용량 제한/장애 때 담당 전환을 기록하고 기존 작업을 이어간다. 단계명에 배포/파일럿이 있어도 해당 승인은 별도로 받아야 한다.

현재 기준 main `5d5067cb2c7116f07bce5d5c83d50c2ec7f5a092`: #66 병합 완료. #34는 [로컬/CI GO](https://github.com/preon-team/preon/issues/34#issuecomment-7250591124)이며 W0 단일 공유 파일 작업은 현재 Antigravity 작성·Codex 독립 검토 [PR #68](https://github.com/preon-team/preon/pull/68)로 진행 중이다. #3의 미수락 초대·계정 매핑과 별도 호스팅/파일럿 관문을 유지한다. 아래 이전 현황은 시점별 이력이다.

## 2026-11-29 회의 확정 및 현재 작업 기준

- 사용자 전달에 근거한 회의안 확정: [Issue #36 확정 기록](https://github.com/preon-team/preon/issues/36#issuecomment-7250323968). 개별 팀원의 전자 승인이나 실제 GitHub 권한 확인을 대신하지 않는다.
- 확인 기준 main: `56544787fb8d67ec88f41844114cd444918a3543`. 새 세션은 이 값으로 고정하지 않고 최신 원격 main·Issue·PR 인계를 조회한다.
- PreOn Core Phase 1, FR-021 예외 변경 비활성/이수 보존·FR-019 계약 확인 이력·FR-008 인앱 중심/필수 메일·FR-046 권한 유지 중 복습/회수 시 차단을 개발 기준으로 확정했다. 48 FR·8 NFR·14 BR·53 화면·13 흐름의 ID를 보존한다. 고객군·구매자·성과 목표와 기존 미결 질문은 검증/결정 대상으로 유지한다.
- React/Vite·Fastify·PostgreSQL·Supabase Auth/Storage·ELI·SVG+DOM·모듈러 모놀리스·GitHub Actions를 로컬/CI 코어 기준으로 채택했다. 호스팅·AI 공급자·파일럿 승인은 별도다.
- 현재 단계: 팀 확정 기록 반영 및 #34 로컬/CI 개발 착수 조건 재점검. 최소 권한과 공유 파일 담당/단일 PR을 확인한 후 착수 판정을 기록한다. 이번 문서 변경은 스캐폴딩·실제품 개발 착수 완료가 아니다.
- W0~W7 유지, W2 최초 여정 통합 완주·W5 합성 MVP 시연/고객 피드백. 달력 일정·가용시간·모집 일정은 미확정이다. 사용자 검증 B안(역할별 5명 목표, 과업별 Pass 80%·결측 보류·위험 기반 재시험)을 채택했다. 세부 원칙은 위 기록을 따른다.
- #54·#56·#58·#59·#62·#63·#64·#65는 병합 완료다. #40은 접근·참조 제외. 이 문서 아래의 과거 Draft/승인 대기·PR 상태는 해당 시점의 이력이며 현재 상태는 이 절과 최신 GitHub 기록이 우선한다.
- 다음 작업: #34 착수 조건 확인 → 단일 제품 환경 구축 PR 계획 → 계약 기반 단위 작업 배정. 운영 담당·예산·처리국·실 인프라·AI 품질·복구·파일럿 관문은 후속으로 남긴다.

## 문서 관리
- 목적: 아래 항목을 작성하고 근거와 결정을 공유한다.
- 작성 책임자: 미정
- 검토자: 미정
- 상태: Draft (Draft / In Review / Approved / Deprecated)
- 연결 Issue 및 문서: 미정

## 필수 작성 항목
- M0 협업 환경
- M1 발견과 PRD
- M2 기능 및 UX 설계
- M3 UI 및 기술 설계
- M4 MVP 구현
- M5 QA 및 고객 검증
- M6 출시
- 일정과 의존성: 미정

## 작성 예시
> 예시는 형식만 설명한다. 실제 내용과 요구사항은 조사 및 팀 승인 후 기록한다.

## 완료 및 승인 기준
- 필수 항목과 근거, 연결 문서를 작성하고 미확정 사항을 표시한다.
- 지정된 검토자가 검토하고 팀이 승인 여부를 기록한다.

## UX/UI 설계 인계 우선순위 제안

다음 순서는 기존 마일스톤의 내부 작업 순서 제안이다. 담당자·일정·기술 스택은 팀 결정 대기다. [전체 화면 명세](../03-design/SCREEN_SPEC.md) · [미결 정책](../06-decisions/PRODUCT_DECISIONS.md)

| 순서 | 디자인 검토 및 개발 단위 | 복잡도와 선행 조건 | 단계 종료 시 확인 |
|---|---|---|---|
| 1 | 기업 구축·인증·제안·활성화의 최소 경로 | 높음. 초대 수명, 제한 세션, 수락 근거, 테넌트·소유권 모델 합의 필요 | 다른 기업·사용자의 링크 차단, 내부/외부 수락 분기, 회수 후 재접근 차단 |
| 2 | CA-13/14 게시 검사 → EM-03/04 → 일반 학습 A/B/C → 이수 상세 | 높음. 배정 스냅샷, 승인된 완료 조건, 상태 동기화가 공간과 행정의 선행 계약 | 유효 필수 0개 차단, 같은 미션 한 번만 집계, 기존 버전 보존 |
| 3 | 서류 보완·계약 확인 및 기업 자료 검수·승인·게시 | 높음. 최신본 경쟁 처리, 개인정보·외부 전송 정책, 버전·재이수 이력 | 첨부 열람 범위와 실패 복구, 승인/게시 분리, 신규 배정 및 재이수만 새 버전에 연결 |
| 4 | 일반 미션을 공간 탐험 및 Guide와 연결 | 높음. 공개 조건·경로·레이블 밀도·렌더 성능과 접근성 확인 | 직접 이동·동행 중단·일반 대체 경로·완료 후 복습이 같은 기록을 사용 |
| 5 | 운영 목록·인계·반응형·파일럿 회귀검증 | 목록 표현은 중간. 권한·복구·민감자료 검증은 높음. 가상 데이터 뒤 파일럿 정책 별도 승인 | 13개 흐름의 정상·차단·복귀 시험, NFR-001~008 및 실제 사용자 검토 |

디자인 리뷰는 의존성이 큰 동작을 저비용으로 비교하는 순서로 진행한다. 첫 리뷰에서는 EM-03의 모바일 진행·완료와 EM-05의 목적지 식별, EM-12~14의 A/B/C 차이를 한 입사자 여정으로 읽는다. 다음에는 CA-13/14·16/18과 CA-22를 나란히 놓고 ‘게시된 버전’과 ‘현재 배정 버전’을 검토한다. 세 번째에는 제안·외부 수락·서류·계약에 실제 파일럿 담당자의 업무 순서를 대입한다. 개발은 위 표의 권한·배정 경계를 먼저 마련한 뒤 연결한다.

## 통합 기준선 이후의 작업 순서

**Draft · 순서와 완료 조건 제안.** 풀 종료 회귀를 포함한 Linux 18개와 실제 로컬 Supabase 통합 23개를 통과했다. 공통 개발 기준은 `main`에 통합됐으며, 4단계 상세 설계는 Draft PR #54에서 진행 중이다. 3단계 핵심 조합의 승인 심의는 별도로 진행한다. 호스팅·운영 검증은 별도 관문으로 병행한다. 팀은 담당·일정과 주요 결정의 승인자를 정한다. 각 단계의 작업은 기존 Issue에 연결하고 검증 결과에 따라 다음 단계의 선택과 근거를 기록한다. [현재 상태와 인계](PROJECT_OVERVIEW.md) · [범위](../02-product/SCOPE.md) · [기능·화면·흐름 추적](../02-product/REQUIREMENTS_MATRIX.md)

| 순서 | 작업 및 기존 Issue | 종료 시 남길 산출물과 다음 단계 판단 |
| --- | --- | --- |
| 1 | 기술 스택 비교 및 채택 후보 선정 · [#30](https://github.com/preon-team/preon/issues/30) | 비교표·비용·재사용·승인 조건을 #48에 제출했다. B를 우선 검증하고 운영 여건에 따라 A를 재평가한다. |
| 2 | 필수 기술 검증 · [#30](https://github.com/preon-team/preon/issues/30), [#33](https://github.com/preon-team/preon/issues/33) | [로컬 핵심 시험](../04-engineering/CORE_STACK_VALIDATION.md) 17건 통과. [Linux·Supabase 통합](../04-engineering/SUPABASE_INTEGRATION_VALIDATION.md)에서 기존 시험과 풀 종료 회귀를 포함해 18개 단독 및 23개 통합 통과. 호스팅 프로젝트의 Supavisor·CDN과 배포 네트워크는 스테이징에서 추가 확인한다. |
| 3 | 기술 스택 승인 · [#30](https://github.com/preon-team/preon/issues/30) | #14·23의 팀 검토 상태와 로컬 통과 증거로 핵심 조합을 심의한다. 관리형 환경 설정과 배포 승인은 스테이징 증거, 월 예산, 운영 담당 및 처리국·복구 목표를 확인한다. [ADR-001](../06-decisions/ADR-001-core-stack.md)에 채택·재시험·보류 결정과 승인 이력을 남긴다. |
| 4 | 시스템 아키텍처 상세 설계 · [#32](https://github.com/preon-team/preon/issues/32) | [아키텍처](../04-engineering/ARCHITECTURE.md)에 9개 도메인, API와 작업자 권한, 트랜잭션·비동기 경계, 환경 격리와 복구 경로를 구체화한다. [Draft PR #54](https://github.com/preon-team/preon/pull/54)에서 9개 도메인 간 책임, 기업 격리·권한 회수, 데이터·작업 경계를 수용 기준과 대조한다. AWS 배포·AI 품질·운영 복구 시험은 설계와 병행한다. |
| 5 | ERD 및 데이터 모델 · [#31](https://github.com/preon-team/preon/issues/31) | [ERD](../04-engineering/ERD.md)에 기업 키와 관계, 상태·버전·이수·감사 이력, 고유 제약·경합·마이그레이션을 정의한다. 기존 배정 보존과 재이수·철회 사례를 대조한다. |
| 6 | API·인증·권한·보안 설계 · [#31](https://github.com/preon-team/preon/issues/31), [#33](https://github.com/preon-team/preon/issues/33) | [API](../04-engineering/API_SPEC.md)와 [보안](../04-engineering/SECURITY.md)에 역할·객체별 인가, 오류·멱등성, 제한 세션·회수, 서류·AI 데이터 경계와 위협 대응을 정의한다. 정책 판단이 필요한 사항은 원장·ADR 검토로 연결한다. |
| 7 | 테스트 계획 · [#35](https://github.com/preon-team/preon/issues/35) | [테스트 계획](../05-qa/TEST_PLAN.md)과 [케이스](../05-qa/TEST_CASES.md)에 요구사항별 단위·DB·API·브라우저 검증과 정상·실패·동시성·복구를 연결한다. 파일럿 이전에 필요한 운영 시험을 명시한다. |
| 8 | WBS 및 개발 Issue 정리 · [#36](https://github.com/preon-team/preon/issues/36) | 기존 보드와 Issue를 확인하고 기능 묶음·선행 관계·수용 기준·검증 담당을 제안한다. 팀이 우선순위·용량·담당을 확인한 뒤 부족한 구현 Issue를 구체화한다. |
| 9 | 개발 환경 구축 · [#34](https://github.com/preon-team/preon/issues/34), [#36](https://github.com/preon-team/preon/issues/36) | 잠금 파일, 격리된 환경, 합성 데이터, 마이그레이션, CI와 비밀 관리의 재현 절차를 만든다. 새 작업 환경에서 테스트와 스테이징 승격 경로를 확인한다. |
| 10 | 실제 제품 개발 · [#36](https://github.com/preon-team/preon/issues/36) | 기업·인증·제안 기반부터 행정과 여정·학습, 공간·Guide, 교육 제작·OJT 범위까지 선행 순서에 맞춰 구현한다. 변경별로 문서·코드·시험·PR을 연결하고 완료 기준을 확인한다. |
| 11 | 통합 QA 및 파일럿 준비 · [#35](https://github.com/preon-team/preon/issues/35), [#37](https://github.com/preon-team/preon/issues/37) | 13개 흐름과 비기능 요건, 접근성·회귀·복원·감사·실제 처리 조건을 점검한다. 미결 정책, 기업 승인, 데이터 처리와 운영 지원을 [출시 체크리스트](../05-qa/RELEASE_CHECKLIST.md)에 연결해 파일럿 준비 상태를 판단한다. |

제품 후속 범위인 Phase 2 PreOn Practice와 Phase 3 PreOn OJT의 책임, 상세 범위, 일정은 별도 팀 검토를 따른다. [제품 범위와 단계](../02-product/SCOPE.md)

## main 통합 인계

기획·설계와 기술 검증 PR의 통합 기준 커밋은 `8ce7fdf393c73af151e82037bfaa0d789dd74036`이다. [통합 커밋](https://github.com/preon-team/preon/commit/8ce7fdf393c73af151e82037bfaa0d789dd74036) · [병합 기록 및 운영 기준](PROJECT_OVERVIEW.md#main-통합과-승인-기록)

- [#32 상세 시스템 아키텍처](https://github.com/preon-team/preon/issues/32)의 검토 대상은 [Draft PR #54](https://github.com/preon-team/preon/pull/54)다. [현재 기준 브랜치·커밋](PROJECT_OVERVIEW.md#제품-목적과-기준-자료)과 [진행·미결 사항](PROJECT_OVERVIEW.md#현재-진행과-미결-사항)을 먼저 확인한다. 상세 설계 검토 이후 데이터 모델·API는 [#31](https://github.com/preon-team/preon/issues/31), 보안은 [#33](https://github.com/preon-team/preon/issues/33)에서 이어간다.
- [#40](https://github.com/preon-team/preon/pull/40) Discovery는 비식별화·재검수 대기다. 고객 가설 검증과 팀의 PRD·UX 검토, ADR 최종 승인 및 파일럿 검증은 각 Issue에서 추적한다. [#14](https://github.com/preon-team/preon/issues/14) · [#23](https://github.com/preon-team/preon/issues/23) · [#30](https://github.com/preon-team/preon/issues/30) · [#35](https://github.com/preon-team/preon/issues/35)

## 다중 에이전트 적용 계획

단계별 선행 조건은 이 로드맵에 두고 현재 담당·검토자·허용 파일은 각 Issue에서 확인한다. 초기 적용 예시로 [#32 상세 설계](https://github.com/preon-team/preon/issues/32)는 PR에서 고정 head의 독립 검토를 기록하며, [#35 QA 계획](https://github.com/preon-team/preon/issues/35)은 설계 종속 케이스를 잠정 상태로 관리한다. 실제 제품 QA와 종료는 M4 검토·승인 및 실행 증거를 따른다. [공동 작업 규칙](GITHUB_WORKFLOW.md#codexantigravity-협업-프로토콜)
