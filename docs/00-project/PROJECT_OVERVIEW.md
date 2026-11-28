# PreOn 프로젝트 개요 및 작업 인계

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
