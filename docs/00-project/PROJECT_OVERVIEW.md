# PreOn 프로젝트 개요 및 Codex 작업 인계

**Draft · 확인일 2026-11-28 · 현재 단계 M3 main 통합 · 상세 시스템 아키텍처 설계 착수 가능 · 호스팅 시험 대기.** 제품 기획, 기술 설계, 개발 계획, 구현과 QA는 Codex를 작업 환경으로 사용한다. 기준과 승인 이력은 GitHub 제품 문서와 의사결정 원장이 관리한다. 담당자·검토자와 일정은 팀에서 정한다. [GitHub Project #2](https://github.com/orgs/preon-team/projects/2) · [기술 스택 Issue #30](https://github.com/preon-team/preon/issues/30) · [단계별 로드맵](ROADMAP.md)

## 제품 목적과 기준 자료

PreOn은 기업 담당자가 입사 제안·서류·온보딩 교육을 운영하고 입사자가 배정된 여정과 활동을 수행하는 기업별 온보딩 서비스다. PreOn Core 검토 범위는 프리보딩·일반 온보딩, 가상 회사·AI Guide, 교육 콘텐츠 제작·검수·게시, 공통 OJT 카탈로그 28개와 내부 시뮬레이션 3개다. 세 과제도 각 기업의 유효한 승인·게시 버전이 있어야 배정할 수 있다. [제품 범위](../02-product/SCOPE.md) · [PRD](../02-product/PRD.md) · [OJT 콘텐츠 명세](../02-product/OJT_INITIAL_CONTENT.md)

| GitHub 기준 | 확인한 상태 | 문서 |
| --- | --- | --- |
| 제품 기준선 PR #47 · `ec86ab5a5fb6b8ac75d4a6a78599b3757f71ad67` | main에 통합된 기획 Draft. PD-001~102, FR 48개, NFR 8개, BR 14개, 논리 화면 53개, UF 13개. 이 중 어떤 항목이 사용자 확정·팀 승인 대기인지는 원장에 기록한다. | [PR #47](https://github.com/preon-team/preon/pull/47) · [결정 원장](../06-decisions/PRODUCT_DECISIONS.md) · [기능명세](../02-product/FEATURE_SPEC.md) · [규칙](../02-product/BUSINESS_RULES.md) · [추적표](../02-product/REQUIREMENTS_MATRIX.md) · [화면](../03-design/SCREEN_INVENTORY.md) · [흐름](../03-design/USER_FLOW.md) |
| 기술 분석 PR #48 · `dde6b53ad41eb8ebc2e05b2ad89301f160ae8562` | 후보 비교 문서 및 격리 호환성 확인 완료. B 78점, A 74점, C 62점. ADR-001은 Draft / Proposed. 안전한 데이터 처리와 동시성 시험, 팀 채택 승인 대기. | [PR #48](https://github.com/preon-team/preon/pull/48) · [기술 스택과 시험표](../04-engineering/TECH_STACK.md) · [비용 산식](../04-engineering/TECH_STACK_COSTS.md) · [ADR-001](../06-decisions/ADR-001-core-stack.md) |
| 운영 인계 PR #49 · `6fb89b80eda3f716b4f7060fb8eb5e09802609ba` | 핵심 기술 검증의 기준 커밋. 이번 검증은 이 커밋에서 분기했다. | [PR #49](https://github.com/preon-team/preon/pull/49) · [실행 결과](../04-engineering/CORE_STACK_VALIDATION.md) |
| 핵심 검증 PR #50 · `d21cd2b4707a9268f4ad1bdc5a765e70220f0c1e` | 이번 Linux·Supabase 통합의 출발점. | [PR #50](https://github.com/preon-team/preon/pull/50) · [Linux·Supabase 통합 검증](../04-engineering/SUPABASE_INTEGRATION_VALIDATION.md) |
| 통합 개발 기준 `main` · `8ce7fdf393c73af151e82037bfaa0d789dd74036` | #51 병합 직후의 코드·문서 통합 기준 커밋. 새 작업은 현 시점의 `origin/main`에서 시작한다. | [통합 기준 커밋](https://github.com/preon-team/preon/commit/8ce7fdf393c73af151e82037bfaa0d789dd74036) |

## PR 대상 브랜치와 Git 조상

| PR | 대상과 검토 head | Git 관계 및 사용 자료 |
| --- | --- | --- |
| [#38](https://github.com/preon-team/preon/pull/38), [#40](https://github.com/preon-team/preon/pull/40), [#41](https://github.com/preon-team/preon/pull/41) | 모두 main 대상. 각각 `44d0d7f`, `af6f211`, `eebb5f8` | main에서 분기. #38은 협업 설정, #40은 발견 조사, #41은 제품 계획. 셋 중 #41 head가 #47의 조상이다. |
| [#42](https://github.com/preon-team/preon/pull/42), [#43](https://github.com/preon-team/preon/pull/43) | #42 → #41, #43 → #42. 각각 `67fe055`, `75d4175` | #42와 최신 #41의 공통 조상은 `a89e4aa`다. #42·43 head는 #47·48의 조상에 포함되지 않아 고정 커밋으로 참조한다. |
| [#44](https://github.com/preon-team/preon/pull/44), [#45](https://github.com/preon-team/preon/pull/45), [#46](https://github.com/preon-team/preon/pull/46) | #44 → #41, #45 → #44, #46 → #45. 각각 `cb85cc0`, `d7df6c6`, `d8105d1` | 모두 #47의 조상이다. 디자인 시스템, 상세 UX·정책, OJT 영향 분석을 상속한다. |
| [#47](https://github.com/preon-team/preon/pull/47), [#48](https://github.com/preon-team/preon/pull/48) | #47 → #46, #48 → #47 | PR #48의 기준은 #47의 지정 커밋이다. 기준선에서 확인한 요건 식별자 문서 4개는 #48과 내용이 일치한다. |

#42에 레거시 자산 인벤토리·재사용 표가 있다. #43의 ELI 및 SVG 2.5D 검증은 합성 데이터·격리 환경에서 실행됐다. #44의 디자인 갤러리와 잠금 파일은 #47에 포함된다. 이 자료와 #48의 Windows 빌드·테스트 요청은 구현 가능성의 일부 근거다. 이번 로컬 검증에서 Fastify와 실제 PostgreSQL의 인가·동시성 모델을 확인했다. Linux와 실제 로컬 Supabase 검증은 후속 CI에서 통과했고, 호스팅·고객 환경은 검증 대기다. [#42 자산 인벤토리](https://github.com/preon-team/preon/blob/67fe055ed2d44b79c5071eb7a65a4ded9eac9e3b/docs/04-engineering/LEGACY_ASSET_INVENTORY.md) · [#42 재사용표](https://github.com/preon-team/preon/blob/67fe055ed2d44b79c5071eb7a65a4ded9eac9e3b/docs/04-engineering/REUSE_MATRIX.md) · [#43 ELI 검증](https://github.com/preon-team/preon/blob/75d41754134ff29ea0a85f84f96a68311fee711f/docs/04-engineering/ELI_FEASIBILITY_REPORT.md) · [#43 공간 검증](https://github.com/preon-team/preon/blob/75d41754134ff29ea0a85f84f96a68311fee711f/docs/04-engineering/VIRTUAL_SPACE_FEASIBILITY_REPORT.md) · [#43 실험과 잠금 파일](https://github.com/preon-team/preon/tree/75d41754134ff29ea0a85f84f96a68311fee711f/experiments/interaction) · [#44 갤러리 검증](../../experiments/design-system/VERIFICATION.md)

## main 통합과 승인 기록

사용자는 12개 PR의 `main` 병합을 승인했다. merge commit으로 기존 브랜치와 원 커밋을 보존했다. 사용자 병합 승인, 제품 정책의 사용자 확정, 팀 검토·승인, ADR 기술 채택의 상태는 각각 해당 원장과 ADR로 판단한다. [제품 의사결정 원장](../06-decisions/PRODUCT_DECISIONS.md) · [ADR-001](../06-decisions/ADR-001-core-stack.md)

[#38](https://github.com/preon-team/preon/pull/38) → [#41](https://github.com/preon-team/preon/pull/41) → [#42](https://github.com/preon-team/preon/pull/42) → [#43](https://github.com/preon-team/preon/pull/43) → [#44](https://github.com/preon-team/preon/pull/44) → [#45](https://github.com/preon-team/preon/pull/45) → [#46](https://github.com/preon-team/preon/pull/46) → [#47](https://github.com/preon-team/preon/pull/47) → [#48](https://github.com/preon-team/preon/pull/48) → [#49](https://github.com/preon-team/preon/pull/49) → [#50](https://github.com/preon-team/preon/pull/50) → [#51](https://github.com/preon-team/preon/pull/51)

[#40](https://github.com/preon-team/preon/pull/40)은 조사 출처의 개인 식별 가능 표기를 비식별화하고 재검수할 때까지 Draft로 보류한다. Discovery 문서의 본문 반영은 이 검토 이후 별도로 처리한다.

최신 main과 병합한 #51 후보의 Linux 회귀 18개와 로컬 Supabase 통합 23개가 각각 3회 연속 통과했다. PostgreSQL 풀 종료 뒤 남은 소켓의 제거 이벤트를 기다리며 기존 시험과 수용 기준을 유지했다. 검증용 #52는 병합 없이 닫았다. [검증 1회](https://github.com/preon-team/preon/actions/runs/46115256043/attempts/1) · [검증 2회](https://github.com/preon-team/preon/actions/runs/46115256043/attempts/2) · [검증 3회](https://github.com/preon-team/preon/actions/runs/46115256043/attempts/3)

## 현재 진행과 미결 사항

- **완료**. 기존 핵심 시험을 유지하고 풀 종료 회귀를 추가했다. 통합 트리의 Linux 18/18과 실제 로컬 Supabase의 Auth·Mailpit·Storage·PostgREST·PostgreSQL 통합 23/23을 확인했다. [Linux·Supabase 실행 결과](../04-engineering/SUPABASE_INTEGRATION_VALIDATION.md)
- **다음 작업**. 최신 `origin/main`에서 #32에 연결할 별도 설계 브랜치를 만든다. 조합 B의 React/Vite·Fastify·PostgreSQL·ELI·SVG를 잠정 기준으로 사용한다. 9개 도메인과 책임, 테넌트 경계, JWT와 현재 소속, 파일 중계, DB 역할·트랜잭션과 재시도를 먼저 설계하고 #31·#33으로 이어간다. #32의 M2 산출물 팀 검토·승인 선행조건은 #23에서 별도로 확인한다. 팀이 지정한 스테이징의 Auth·Storage·Supavisor·CDN 시험을 병행할 수 있다. [#32 시스템 아키텍처](https://github.com/preon-team/preon/issues/32) · [#33 보안](https://github.com/preon-team/preon/issues/33)
- **승인 및 미결 사항**. ADR-001은 핵심 조합 승인 심의 가능 상태이며 문서는 Draft / Proposed다. 실제 배포·파일럿 전에 사용자·팀 승인, 운영 책임·처리국·비용·복구 목표 및 호스팅 보안 증거가 필요하다. AWS 배포, AI 모델 품질과 운영 복원은 상세 설계와 병행한다. [ADR-001](../06-decisions/ADR-001-core-stack.md) · [제품 정책 미결 사항](../04-engineering/ARCHITECTURE.md#실제-고객-파일럿-전에-결정할-항목)

## 새 Codex 세션에서 이어가기

1. 저장소의 [AGENTS.md](../../AGENTS.md)와 이 문서를 읽고, GitHub에서 제품 기준선 PR, 관련 Issue, 작업 브랜치의 base/head와 승인 상태를 확인한다. 검토 중인 범위는 명시된 Draft와 커밋을 기준으로 작업하고 제품 승인 판단은 원장의 상태를 따른다.
2. PRD·기능명세·추적표에서 대상 요구사항과 수용 기준을 확인한다. 기술 검토는 ADR과 검증 증거를 연결한다. 사용자 확정 정책, 팀 승인 상태, 제안 상태를 각각 기록한다.
3. 작업 브랜치·Draft PR을 기존 Issue에 연결한다. 보통 구현 세부사항은 관련 PR에 선택과 근거를 기록하고, 범위·보안·주요 기술 선택은 대안·트레이드오프·권장안·근거를 문서화해 사용자 확인과 해당 팀 승인을 받는다.
4. 문서와 구현·시험 결과를 같은 변경 이력에 연결한다. 완료한 산출물, 실제 확인한 시험과 미검증 사항을 명시한다. 이 문서의 확인일·기준 PR/head·현재 단계·미결 사항·다음 작업을 단계 전환 PR에서 갱신한다. `main` 병합과 승인 상태 변경은 사용자 및 팀 승인 절차를 따른다. [기여 가이드](../../CONTRIBUTING.md) · [GitHub 워크플로](GITHUB_WORKFLOW.md)
