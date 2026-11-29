# PreOn 프로젝트 개요 및 작업 인계

## W0 2단계 착수 인계 및 W0 3단계 병렬 CI · 2026-11-29

- 기준 `main` `f4e7fb27ede85abab1e365f32d4634292225119d`: [PR #69](https://github.com/preon-team/preon/pull/69) 병합 완료([병합 기록](https://github.com/preon-team/preon/issues/34#issuecomment-7251354582)). 현재 열린 PR은 보류 중인 Draft [PR #40](https://github.com/preon-team/preon/pull/40) 1건만 유지하며 열람·참조에서 제외한다.
- **사람 역할 조정(사용자 결정)**: [Issue #3 기록](https://github.com/preon-team/preon/issues/3#issuecomment-7251434583) · [Issue #34 등록](https://github.com/preon-team/preon/issues/34#issuecomment-7251430291). 배정호의 다른 업무 사정에 따른 사용자(남성수)의 결정에 근거하여 **남성수**가 PO·Backend·Frontend·Experience·총괄·최종 병합 승인/실행을 담당하고, **배정호**는 **Backend Reviewer·기술 자문 및 후속 검토**를 맡는다. *(배정호의 기술 인수 완료 또는 동의 기록으로 추정하지 않는다.)*
- **후속 검토 관문 및 착수 조건**: 기존 배정호의 Backend 인수 대기 조건을 남성수의 기술 인수 및 Backend 개발 책임 확인으로 전환했다. 배정호의 후속 검토(코드·아키텍처·보안)는 로컬·합성 데이터 개발을 중단시키지 않되, **실제 운영 배포 및 실제 고객 데이터 사용 전 필수 사람 검토 관문**으로 관리한다.
- **병렬 착수 등록 (`W0-2` / `W0-3A`)**:
  - `W0-2` (DB 마이그레이션 `0001`~`0006`·비소유자 `NOBYPASSRLS` 역할·최소 `GRANT`·RLS): **Codex 단일 작성**(`feat/34-w0-db-schema-rls`) · **Antigravity 독립 검토**, 허용 경로 `db/migrations/**`·`apps/api/src/db/**`·`apps/api/tests/db/**`·`apps/api/package.json`(DB 스크립트 한정).
  - `W0-3A` (루트 제품 Linux CI `.github/workflows/product-ci.yml` 및 필수 현황·규칙 문서 반영): **Antigravity 단일 작성**(`ci/34-w0-root-linux-ci`) · **Codex 독립 검토**, `W0-2`와 허용 경로 0건 중첩으로 병렬 진행.
- **순차 병합 및 후속 통합**: `W0-3A`와 `W0-2`는 각각 독립 검토·사용자 `main` 병합 승인 후 순차 병합하며, `W0-2` 병합 후 최신 `main` 기준으로 `W0-3B`(합성 시드 및 PostgreSQL/RLS/로컬 Supabase CI 통합 확장)를 이어간다. 기존 기술 스택(`ADR-001`), 제품 범위, ERD·API·SECURITY·QA 계약, WBS 및 호스팅·실데이터·외부 AI 실자료·파일럿 관문은 유지한다.

## W0 1단계 병합 및 2단계 준비 · 2026-11-29 (이전 이력)

- 기준 main `d5e8dde696b3c639727931a6ecd62d1db6d82371`: [PR #68](https://github.com/preon-team/preon/pull/68) 승인 head `476a1dd7c325b3ce7b2bdd78758a5161cc7b12c8`를 merge commit으로 병합했다. [병합·인계 기록](https://github.com/preon-team/preon/issues/34#issuecomment-7251196903). 이전 현황은 시점별 이력으로 보존한다.
- [회귀 Run 46228101064](https://github.com/preon-team/preon/actions/runs/46228101064): 해당 head의 Linux/Supabase 기존 실험 회귀 성공. 병합 main과 승인 head의 파일 트리 동일 확인. 새 main 전용 실행이나 제품 루트 Linux CI 완료를 의미하지 않는다. W0 3단계에서 제품 CI를 구축한다.
- 현재 담당: Codex가 2단계 착수 준비 문서를 작성, Antigravity가 독립 검토와 진행 관리. 사람의 Backend 책임은 배정호로 유지한다. 후속 SQL 구현은 기존 계획대로 Backend 기술 인수 확인 후 단일 작성 PR로 착수한다. 인수 완료는 아직 공개 기록에서 확인하지 못했다.
- 범위: 기존 ERD·API·SECURITY 기준으로 기업/신원 → 제안·서류·자료 → 여정·배정 → 이수·감사/작업자의 마이그레이션 순서, 비소유자/NOBYPASSRLS 역할·최소 GRANT·RLS, 기업 포함 FK·고유 제약을 준비한다. 이번 변경은 SQL·스키마·DB 역할 생성이 아니다.
- 다음 구현 기본 배정은 Codex 작성 / Antigravity 검토이며 최신 Issue 배정이 우선이다. 실제 PR의 파일 경로·순번·잠금 담당을 먼저 등록하고, 루트 설정/잠금 파일 수정은 단일 공유 PR과 조율한다. 새 제품 코드를 격리 실험에서 일괄 이식하지 않는다.
- 수용 기준 준비: 초기 DB 재현, 기업 A/B 격리·누락 문맥 거부·객체 인가·Data API 우회 차단·비소유자 역할 검증·동일 풀 커밋/롤백 후 격리 회귀. DB/공급자 실제 접속 시험과 합성 Mock 결과를 구분한다. 새 코드의 독립 검토 및 사용자 병합 승인 후 반영한다.
- 다음 단계 선행 조건은 배정호 Backend 인수 확인 및 단일 작성/검토·파일 범위 등록이다. 사람 역할·제품·기술·WBS는 그대로다. 로컬/CI GO와 별개인 호스팅·유료 인프라·AI 실자료·파일럿 승인은 유지한다.

## 현재 AI 개발 운영 · 2026-11-29

- Antigravity: **Main Developer** — 전체 개발과 다음 Issue 선정·구현·브라우저 검증을 주도한다.
- Codex: **Technical Engineer & Reviewer** — 독립 검토와 핵심 기술 직접 개발·난제 해결·통합/회귀 검증. 직접 작성한 작업은 Antigravity가 독립 검토한다.
- ChatGPT: **Product & Business Advisor** — 제품/사업/고객 가설 및 중요한 의사결정을 지원한다. 일상 개발은 두 에이전트가 GitHub에서 처리한다.
- GitHub: 단일 기준. [역할 전환 요청 기록](https://github.com/preon-team/preon/issues/36#issuecomment-7250552701) · [작업·전환 절차](GITHUB_WORKFLOW.md#codexantigravity-협업-프로토콜) · [W0~W7 기본 주도](ROADMAP.md#ai-에이전트의-단계별-주도).
- 최신 확인 main `5d5067cb2c7116f07bce5d5c83d50c2ec7f5a092`: #66은 독립 재검토 후 병합 완료. 같은 변경을 다시 검토하지 않는다. 이 문서 아래의 과거 상태보다 최신 Issue/PR 기록이 우선한다.
- 현재 담당: 역할 전환 문서 작성 Codex / 독립 검토 Antigravity. #34 감사는 Antigravity의 기존 인계를 유지한다. [#34 로컬/CI GO](https://github.com/preon-team/preon/issues/34#issuecomment-7250591124) 이후 W0 공유 파일 작업은 Antigravity 작성·Codex 독립 검토 [PR #68](https://github.com/preon-team/preon/pull/68)로 진행 중이다. 미수락 초대와 계정 매핑은 #3에서 추적하며 호스팅·파일럿은 별도 관문이다.
- 다음 개발: 착수 조건 해소·GO 기록 후 Codex 주도 W0 공통 기반 → W1 계정·인증. Antigravity는 허용 범위의 독립 작업을 병렬 배정할 수 있다. 제품 범위·코어 기술·UX·사람의 역할·WBS 및 운영/보안 관문은 유지한다.

## 2026-11-29 회의 확정 및 현재 작업 기준

- 사용자 전달에 근거한 회의안 확정: [Issue #36 확정 기록](https://github.com/preon-team/preon/issues/36#issuecomment-7250323968). 개별 팀원의 전자 승인이나 실제 GitHub 권한 확인을 대신하지 않는다.
- 확인 기준 main: `56544787fb8d67ec88f41844114cd444918a3543`. 새 세션은 이 값으로 고정하지 않고 최신 원격 main·Issue·PR 인계를 조회한다.
- PreOn Core Phase 1, FR-021 예외 변경 비활성/이수 보존·FR-019 계약 확인 이력·FR-008 인앱 중심/필수 메일·FR-046 권한 유지 중 복습/회수 시 차단을 개발 기준으로 확정했다. 48 FR·8 NFR·14 BR·53 화면·13 흐름의 ID를 보존한다. 고객군·구매자·성과 목표와 기존 미결 질문은 검증/결정 대상으로 유지한다.
- React/Vite·Fastify·PostgreSQL·Supabase Auth/Storage·ELI·SVG+DOM·모듈러 모놀리스·GitHub Actions를 로컬/CI 코어 기준으로 채택했다. 호스팅·AI 공급자·파일럿 승인은 별도다.
- 현재 단계: 팀 확정 기록 반영 및 #34 로컬/CI 개발 착수 조건 재점검. 최소 권한과 공유 파일 담당/단일 PR을 확인한 후 착수 판정을 기록한다. 이번 문서 변경은 스캐폴딩·실제품 개발 착수 완료가 아니다.
- W0~W7 유지, W2 최초 여정 통합 완주·W5 합성 MVP 시연/고객 피드백. 달력 일정·가용시간·모집 일정은 미확정이다. 사용자 검증 B안(역할별 5명 목표, 과업별 Pass 80%·결측 보류·위험 기반 재시험)을 채택했다. 세부 원칙은 위 기록을 따른다.
- #54·#56·#58·#59·#62·#63·#64·#65는 병합 완료다. #40은 접근·참조 제외. 이 문서 아래의 과거 Draft/승인 대기·PR 상태는 해당 시점의 이력이며 현재 상태는 이 절과 최신 GitHub 기록이 우선한다.
- 다음 작업: #34 착수 조건 확인 → 단일 제품 환경 구축 PR 계획 → 계약 기반 단위 작업 배정. 운영 담당·예산·처리국·실 인프라·AI 품질·복구·파일럿 관문은 후속으로 남긴다.

**Draft · 확인일 2026-11-28 · 현재 단계 M3 상세 시스템 아키텍처 Draft · 호스팅 시험 대기.** 제품 기획부터 QA까지 GitHub의 제품 문서와 의사결정 원장을 기준으로 진행한다. 담당자·검토자와 일정은 팀에서 정한다. [GitHub Project #2](https://github.com/orgs/preon-team/projects/2) · [기술 스택 Issue #30](https://github.com/preon-team/preon/issues/30) · [단계별 로드맵](ROADMAP.md)

## 제품 목적과 기준 자료

PreOn은 기업 담당자가 입사 제안·서류·온보딩 교육을 운영하고 입사자가 배정된 여정과 활동을 수행하는 기업별 온보딩 서비스다. PreOn Core 검토 범위는 프리보딩·일반 온보딩, 가상 회사·AI Guide, 교육 콘텐츠 제작·검수·게시, 공통 OJT 카탈로그 28개와 내부 시뮬레이션 3개다. 세 과제도 각 기업의 유효한 승인·게시 버전이 있어야 배정할 수 있다. [제품 범위](../02-product/SCOPE.md) · [PRD](../02-product/PRD.md) · [OJT 콘텐츠 명세](../02-product/OJT_INITIAL_CONTENT.md)

| GitHub 기준 | 확인한 상태 | 문서 |
| --- | --- | --- |
| 제품 기준선 PR #47 · `ec86ab5a5fb6b8ac75d4a6a78599b3757f71ad67` | main에 통합된 기획 Draft. PD-001~102, FR 48개, NFR 8개, BR 14개, 논리 화면 53개, UF 13개. 이 중 어떤 항목이 사용자 확정·팀 승인 대기인지는 원장에 기록한다. | [PR #47](https://github.com/preon-team/preon/pull/47) · [결정 원장](../06-decisions/PRODUCT_DECISIONS.md) · [기능명세](../02-product/FEATURE_SPEC.md) · [규칙](../02-product/BUSINESS_RULES.md) · [추적표](../02-product/REQUIREMENTS_MATRIX.md) · [화면](../03-design/SCREEN_INVENTORY.md) · [흐름](../03-design/USER_FLOW.md) |
| 기술 분석 PR #48 · `dde6b53ad41eb8ebc2e05b2ad89301f160ae8562` | 후보 비교 문서 및 격리 호환성 확인 완료. B 78점, A 74점, C 62점. ADR-001은 Draft / Proposed. 데이터 처리·동시성 시험 후속 결과는 아래 통합 CI에서 확인한다. 팀 채택 승인 대기. | [PR #48](https://github.com/preon-team/preon/pull/48) · [기술 스택과 시험표](../04-engineering/TECH_STACK.md) · [비용 산식](../04-engineering/TECH_STACK_COSTS.md) · [ADR-001](../06-decisions/ADR-001-core-stack.md) |
| 운영 인계 PR #49 · `6fb89b80eda3f716b4f7060fb8eb5e09802609ba` | 핵심 기술 검증 #50이 분기한 기준 커밋. | [PR #49](https://github.com/preon-team/preon/pull/49) · [실행 결과](../04-engineering/CORE_STACK_VALIDATION.md) |
| 핵심 검증 PR #50 · `d21cd2b4707a9268f4ad1bdc5a765e70220f0c1e` | Linux·Supabase 통합 시험 #51의 출발점. | [PR #50](https://github.com/preon-team/preon/pull/50) · [Linux·Supabase 통합 검증](../04-engineering/SUPABASE_INTEGRATION_VALIDATION.md) |
| 공통 개발 기준 `main` · `de8590dc99e1b3e3fcae3e67a67bd64b93dd92f4` | 2026-11-28에 확인한 #55 병합 직후의 원격 기준. 새 작업을 시작하기 전에 최신 `origin/main`을 다시 확인한다. | [확인한 커밋](https://github.com/preon-team/preon/commit/de8590dc99e1b3e3fcae3e67a67bd64b93dd92f4) · [코드·문서 통합 시점 #51](https://github.com/preon-team/preon/commit/8ce7fdf393c73af151e82037bfaa0d789dd74036) |
| 상세 설계 Draft PR #54 · `docs/32-system-architecture` · `b439be5c94af218f225841f054f47380b8ce5e44` | #32의 현재 작업으로 확인한 base는 위 `main` 커밋이다. 상세 설계 재검토 시 PR의 최신 head와 인계 댓글을 확인한다. | [Issue #32](https://github.com/preon-team/preon/issues/32) · [Draft PR #54](https://github.com/preon-team/preon/pull/54) · [독립 재검토 인계](https://github.com/preon-team/preon/pull/54#issuecomment-7238192613) |

## 통합 당시의 PR 대상 브랜치와 Git 조상

| PR | 대상과 검토 head | Git 관계 및 사용 자료 |
| --- | --- | --- |
| [#38](https://github.com/preon-team/preon/pull/38), [#40](https://github.com/preon-team/preon/pull/40), [#41](https://github.com/preon-team/preon/pull/41) | 모두 main 대상. 각각 `44d0d7f`, `af6f211`, `eebb5f8` | main에서 분기. #38은 협업 설정, #40은 발견 조사, #41은 제품 계획. 셋 중 #41 head가 #47의 조상이다. |
| [#42](https://github.com/preon-team/preon/pull/42), [#43](https://github.com/preon-team/preon/pull/43) | #42 → #41, #43 → #42. 각각 `67fe055`, `75d4175` | #42와 최신 #41의 공통 조상은 `a89e4aa`다. #42·43 head는 #47·48의 조상에 포함되지 않아 고정 커밋으로 참조한다. |
| [#44](https://github.com/preon-team/preon/pull/44), [#45](https://github.com/preon-team/preon/pull/45), [#46](https://github.com/preon-team/preon/pull/46) | #44 → #41, #45 → #44, #46 → #45. 각각 `cb85cc0`, `d7df6c6`, `d8105d1` | 모두 #47의 조상이다. 디자인 시스템, 상세 UX·정책, OJT 영향 분석을 상속한다. |
| [#47](https://github.com/preon-team/preon/pull/47), [#48](https://github.com/preon-team/preon/pull/48) | #47 → #46, #48 → #47 | PR #48의 기준은 #47의 지정 커밋이다. 기준선에서 확인한 요건 식별자 문서 4개는 #48과 내용이 일치한다. |

#42에 레거시 자산 인벤토리·재사용 표가 있다. #43의 ELI 및 SVG 2.5D 검증은 합성 데이터·격리 환경에서 실행됐다. #44의 디자인 갤러리와 잠금 파일은 #47에 포함된다. 이 자료와 #48의 Windows 빌드·테스트 요청은 구현 가능성의 일부 근거다. #50의 로컬 검증에서 Fastify와 실제 PostgreSQL의 인가·동시성 모델을 확인했다. Linux와 실제 로컬 Supabase 검증은 후속 CI에서 통과했고, 호스팅·고객 환경은 검증 대기다. [#42 자산 인벤토리](https://github.com/preon-team/preon/blob/67fe055ed2d44b79c5071eb7a65a4ded9eac9e3b/docs/04-engineering/LEGACY_ASSET_INVENTORY.md) · [#42 재사용표](https://github.com/preon-team/preon/blob/67fe055ed2d44b79c5071eb7a65a4ded9eac9e3b/docs/04-engineering/REUSE_MATRIX.md) · [#43 ELI 검증](https://github.com/preon-team/preon/blob/75d41754134ff29ea0a85f84f96a68311fee711f/docs/04-engineering/ELI_FEASIBILITY_REPORT.md) · [#43 공간 검증](https://github.com/preon-team/preon/blob/75d41754134ff29ea0a85f84f96a68311fee711f/docs/04-engineering/VIRTUAL_SPACE_FEASIBILITY_REPORT.md) · [#43 실험과 잠금 파일](https://github.com/preon-team/preon/tree/75d41754134ff29ea0a85f84f96a68311fee711f/experiments/interaction) · [#44 갤러리 검증](../../experiments/design-system/VERIFICATION.md)

## main 통합과 승인 기록

사용자는 12개 PR의 `main` 병합을 승인했다. merge commit으로 기존 브랜치와 원 커밋을 보존했다. 사용자 병합 승인, 제품 정책의 사용자 확정, 팀 검토·승인, ADR 기술 채택의 상태는 각각 해당 원장과 ADR로 판단한다. [제품 의사결정 원장](../06-decisions/PRODUCT_DECISIONS.md) · [ADR-001](../06-decisions/ADR-001-core-stack.md)

[#38](https://github.com/preon-team/preon/pull/38) → [#41](https://github.com/preon-team/preon/pull/41) → [#42](https://github.com/preon-team/preon/pull/42) → [#43](https://github.com/preon-team/preon/pull/43) → [#44](https://github.com/preon-team/preon/pull/44) → [#45](https://github.com/preon-team/preon/pull/45) → [#46](https://github.com/preon-team/preon/pull/46) → [#47](https://github.com/preon-team/preon/pull/47) → [#48](https://github.com/preon-team/preon/pull/48) → [#49](https://github.com/preon-team/preon/pull/49) → [#50](https://github.com/preon-team/preon/pull/50) → [#51](https://github.com/preon-team/preon/pull/51)

[#40](https://github.com/preon-team/preon/pull/40)은 조사 출처의 개인 식별 가능 표기를 비식별화하고 재검수할 때까지 Draft로 보류한다. Discovery 문서의 본문 반영은 이 검토 이후 별도로 처리한다.

최신 main과 병합한 #51 후보의 Linux 회귀 18개와 로컬 Supabase 통합 23개가 각각 3회 연속 통과했다. PostgreSQL 풀 종료 뒤 남은 소켓의 제거 이벤트를 기다리며 기존 시험과 수용 기준을 유지했다. 검증용 #52는 병합 없이 닫았다. 실제 `main`에서도 Linux 회귀 18개와 로컬 Supabase 통합 23개가 통과했다. [검증 1회](https://github.com/preon-team/preon/actions/runs/46115256043/attempts/1) · [검증 2회](https://github.com/preon-team/preon/actions/runs/46115256043/attempts/2) · [검증 3회](https://github.com/preon-team/preon/actions/runs/46115256043/attempts/3) · [main 통합 CI](https://github.com/preon-team/preon/actions/runs/46130797711)

## 현재 진행과 미결 사항

- **완료**. 기존 핵심 시험을 유지하고 풀 종료 회귀를 추가했다. 통합 트리의 Linux 18/18과 실제 로컬 Supabase의 Auth·Mailpit·Storage·PostgREST·PostgreSQL 통합 23/23을 확인했다. [Linux·Supabase 실행 결과](../04-engineering/SUPABASE_INTEGRATION_VALIDATION.md)
- **현재 작업**. #32는 Draft PR #54에서 상세 설계 초안을 작성했다. 9개 도메인과 책임, 테넌트 경계 및 권한 회수, 파일 중계, DB 역할·트랜잭션과 재시도를 검토한다. 조합 B의 React/Vite·Fastify·PostgreSQL·ELI·SVG는 잠정 기준이다. [Draft PR #54](https://github.com/preon-team/preon/pull/54)
- **다음 작업**. [#14](https://github.com/preon-team/preon/issues/14)에서 PRD, [#23](https://github.com/preon-team/preon/issues/23)에서 #32의 선행조건인 M2 산출물의 팀 검토·승인 상태를 확인한다. [#32](https://github.com/preon-team/preon/issues/32) 상세 설계를 검토한 뒤 [#31](https://github.com/preon-team/preon/issues/31) ERD·API, [#33](https://github.com/preon-team/preon/issues/33) 보안 설계로 이어간다.
- **승인 및 미결 사항**. ADR-001은 핵심 조합 승인 심의 가능 상태이며 문서는 Draft / Proposed다. 실제 배포·파일럿 전에 사용자·팀 승인, 운영 책임·처리국·비용·복구 목표 및 호스팅 보안 증거가 필요하다. 팀이 지정한 스테이징의 Auth·Storage·Supavisor·CDN 시험과 AWS 배포, AI 모델 품질, 운영 복원은 상세 설계와 병행할 수 있다. [ADR-001](../06-decisions/ADR-001-core-stack.md) · [제품 정책 미결 사항](../04-engineering/ARCHITECTURE.md#실제-고객-파일럿-전에-결정할-항목)

## 다른 계정이나 AI 도구에서 이어가기

### 공통 시작 절차

1. 사용할 계정에 비공개 `preon-team/preon` 저장소 접근 권한을 부여받고 인증한다. 별도 GitHub 연동이 없는 도구는 권한 있는 계정으로 로컬 복제본을 준비한 뒤 해당 폴더를 연다. 인증정보와 실제 개인정보는 프롬프트·저장소·테스트 로그에 넣지 않는다.
2. 저장소 루트에서 `git fetch origin`, `git status --short --branch`, `git rev-parse origin/main`으로 원격 기준과 로컬 변경을 확인한다. 진행 중인 작업은 GitHub PR 화면이나 `gh pr view 54 --repo preon-team/preon`처럼 해당 PR의 base·head·상태를 확인한다. 원격을 조회할 수 없는 환경에서는 로컬에서 확인한 커밋과 미확인 상태를 구분한다. 새 작업은 최신 `origin/main`, 이어받는 작업은 검증한 기존 PR 브랜치에서 시작한다.
3. [AGENTS.md](../../AGENTS.md)와 [로드맵](ROADMAP.md)을 읽고 PRD·기능명세·추적표에서 대상 요구사항과 수용 기준을 찾는다. 기술 작업은 ADR과 시험 근거를 확인한다. 사용자 확정 정책, 팀 승인 및 기술 제안 상태는 각 원장에 기록된 상태를 따른다.
4. 별도 작업 브랜치와 Draft PR을 기존 Issue에 `Refs #번호`로 연결한다. 변경 근거와 실제 실행한 검증을 기록한다. 범위·보안·주요 기술 변경은 대안과 근거를 공유해 사용자 확인 및 해당 팀 승인을 받는다. `main` 직접 변경과 승인 없는 병합·강제 갱신을 피한다. 단계 전환 PR에서 이 문서의 기준·진행 상태·미결 사항·다음 작업을 갱신한다. [기여 가이드](../../CONTRIBUTING.md) · [GitHub 워크플로](GITHUB_WORKFLOW.md)
5. 실행 환경은 [실험별 재현 방법](../../README.md#실험-코드와-재현-방법)을 따른다. 각 실험의 잠금 파일과 합성 데이터를 사용하고, 실행한 시험과 미검증 환경을 나눠 기록한다.

### 도구별 설정

프로젝트 운영 규칙은 루트 [AGENTS.md](../../AGENTS.md)에 둔다. 자동으로 읽지 않는 도구에서는 세션 시작 시 해당 파일과 이 개요를 먼저 읽도록 지정한다.

| 도구 | 확인할 설정 |
| --- | --- |
| Codex | 로컬 복제본을 열거나 새 Codex 계정에 비공개 저장소 접근을 설정한다. 루트 `AGENTS.md`를 작업 지침으로 읽는다. [Codex 프로젝트 지침](https://learn.chatgpt.com/docs/agent-configuration/agents-md) |
| Gemini CLI | 기본 컨텍스트 파일은 `GEMINI.md`다. 개인 설정의 `context.fileName`에 `AGENTS.md`를 포함하거나 세션에서 파일을 먼저 읽도록 지정한다. [Gemini CLI 컨텍스트 파일](https://geminicli.com/docs/cli/gemini-md/) |
| Google AI Studio·Gemini 채팅 | 사용 환경에서 GitHub 가져오기를 제공하면 승인된 계정으로 저장소를 열고 기준 브랜치·커밋을 확인한다. 저장소·터미널 접근이 없는 채팅에서는 필요한 문서를 명시적으로 제공하고 커밋·테스트 상태는 권한 있는 로컬 환경에서 확인한다. [AI Studio Build 모드](https://aistudio.google.com/docs/aistudio-build-mode) |
| Antigravity | 복제본을 워크스페이스로 열고 루트 `AGENTS.md`가 적용되는지 확인한다. [Antigravity Rules](https://antigravity.google/docs/rules/) |
| Claude Code | 복제본에서 시작한다. 사용 중인 버전·설정이 `AGENTS.md`를 불러오는지 `/memory`로 확인한다. 불러오지 않으면 세션에 파일을 직접 지정한다. [Claude Code 메모리](https://code.claude.com/docs/en/memory) |
| Cursor | 복제본을 프로젝트로 열고 루트 `AGENTS.md`가 적용되는지 확인한다. [Cursor Rules](https://cursor.com/docs/rules) |

실험 폴더의 ELI 스킬과 Codex 훅은 해당 실험의 선택 기능이다. 훅·MCP 등 외부 도구를 활성화하기 전 해당 계정의 권한과 실행 범위를 별도로 확인한다. [디자인 시스템 실험](../../experiments/design-system/README.md) · [인터랙션 실험](../../experiments/interaction/README.md)

### Codex·Antigravity 협업 시작

두 도구는 Issue에서 담당·검토·수정 경로를 확인하고 PR 댓글을 통해 인계한다. 사용자는 Issue 또는 PR 번호와 역할만 전달하면 된다. 작업 시작과 검토 절차는 [다중 에이전트 협업 프로토콜](GITHUB_WORKFLOW.md#codexantigravity-협업-프로토콜), 현재 작업별 배정은 해당 Issue에서, 단계별 선행 조건과 초기 적용 예시는 [로드맵](ROADMAP.md#다중-에이전트-적용-계획)에서 확인한다.

## 팀 공통 AI 최초 인계 프롬프트

팀원은 아래 하나의 프롬프트를 자신의 AI에 전달한다. 실제 권한·담당·진행 상태는 최신 GitHub 기록을 확인한다.

```text
PreOn 저장소 https://github.com/preon-team/preon 에서 프로젝트를 인수해줘.
내 이름을 모르면 확인하고 GitHub 계정만으로 팀원을 추정하지 마. 최신 main, 관련 Issue·PR·Review·인계와 Git 접근 권한을 확인해. AGENTS.md, CONTRIBUTING.md, PROJECT_OVERVIEW.md, TEAM_RULES.md, GITHUB_WORKFLOW.md, ROADMAP.md와 업무 관련 기준 문서를 읽어. Issue #36 회의 확정과 최신 인계 PR 상태를 확인하고 GitHub 최신 기록을 우선해.
Antigravity는 Main Developer로 다음 Issue 선정·구현·브라우저 검증을 주도하고, Codex는 Technical Engineer & Reviewer로 독립 검토와 DB/API/인증/보안 등 핵심 개발을 맡아. Codex 작성 작업은 Antigravity가 검토해. W0/W1/W6은 Codex, W2~W5는 Antigravity, W7은 팀원이 기본 주도하며 최신 Issue 배정이 우선이야. ChatGPT는 제품·사업 주요 판단을 지원하고 일상 개발 보고 관문은 아니야.
남성수는 PO·Backend·Frontend·Experience·총괄, 배정호는 Backend Reviewer·기술 자문 및 후속 검토, 손용국과 김찬영은 QA·Business를 담당한다. 세부 업무는 기존 Issue 배정과 충돌하지 않게 확인해.
작업 전 Issue에 담당 에이전트·독립 검토자·수용 기준·허용 경로·선행 조건·기준 SHA를 기록하고 중복 착수를 방지해. 별도 브랜치와 worktree를 사용하며 공유 파일은 지정 담당과 조율해. #34의 실제 개발 착수 조건을 따르고, 이미 처리된 작업이나 동일 head 검토는 반복하지 마.
W2 입사자·HR 과업과 W5 서류 검수 프리뷰는 별개로 구분해. 검증 결과는 #35 또는 #36에 기록하고 연관된 열린 PR이 있을 때 그 PR에도 남겨. 코드·문서 변경이 필요한 경우에만 Draft PR을 생성해. 실제 수행한 검증과 미검증 사항을 기록해.
합성 데이터를 사용하고 비밀정보·실제 개인정보는 출력·기록·전송하지 마. PR #40은 접근·참조하지 마. 사용자 승인 없는 main 직접 변경·병합·강제 푸시·유료 인프라·외부 AI 실자료 송신은 금지해. 이 인계 프롬프트는 PR 병합 승인이 아니야.
완료 시 해당 Issue와 관련 PR에 기준 main/head SHA, 변경·검증, 미해결 사항과 다음 담당을 남겨. QA가 필요한 PR에는 Refs를 사용해. 사용자와 팀 승인, 로컬 개발 및 운영·파일럿 승인을 구분해. 댓글만으로 다른 AI가 자동 실행된다고 가정하지 마.
일반 작업·다음 Issue 선정·인계는 승인 범위에서 자율 진행해. 제품/주요 기술·사람 권한/책임·보안/개인정보/비용·범위 밖 작업·해결 곤란한 기술 문제·병합/배포/파일럿 결정만 사용자에게 요청해. 세션 사용량 제한/장애 시 SHA와 미커밋·미검증을 기록하고 인수 확인 후 이어가. 다른 세션 직접 시작이 불가능하면 필요한 짧은 메시지만 제공해.
먼저 내 역할의 현재 담당·진행 상태·착수 조건과 가능한 첫 작업을 보고해. 사용자가 이미 작업을 지시했다면 승인 범위 안에서 진행해.
```
