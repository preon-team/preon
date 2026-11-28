# PreOn Core 개발 착수 검토 (Development Readiness Review)

## 문서 관리

- 기준일: 2026-11-28
- 기준 커밋: 최신 `main` (`05230f363e7b51b5948467ef9a1fb6e4ae14d761`, PR #54·#57·#59 병합 반영)
- 상태: Draft / 팀 승인 및 Codex 독립 검토 대기
- 작성 책임자: 미정 (팀 지정 대기 · 초안 작성 Antigravity)
- 검토자: 미정 (팀 지정 대기 · 독립 검토 대기 Codex)
- 목적: PreOn Core(Phase 1)의 실제 제품 개발 환경 구축(`package.json`·잠금 파일·마이그레이션·CI·격리 스테이징)에 들어가기 전, 선행 조건 충족 여부를 감사하고 승인 후 재현 절차와 차단 해제 기준을 정의한다.
- 연결 Issue: [#34 개발 착수 검토](https://github.com/preon-team/preon/issues/34) (연계: [#4](https://github.com/preon-team/preon/issues/4), [#14](https://github.com/preon-team/preon/issues/14), [#23](https://github.com/preon-team/preon/issues/23), [#30](https://github.com/preon-team/preon/issues/30), [#31](https://github.com/preon-team/preon/issues/31), [#32](https://github.com/preon-team/preon/issues/32), [#33](https://github.com/preon-team/preon/issues/33), [#35](https://github.com/preon-team/preon/issues/35), [#36](https://github.com/preon-team/preon/issues/36))
- 기준 문서: [프로젝트 개요](../00-project/PROJECT_OVERVIEW.md) · [로드맵](../00-project/ROADMAP.md) · [GitHub 워크플로](../00-project/GITHUB_WORKFLOW.md) · [ADR-001](../06-decisions/ADR-001-core-stack.md) · [제품 의사결정 원장](../06-decisions/PRODUCT_DECISIONS.md) · [기술 스택](TECH_STACK.md) · [아키텍처](ARCHITECTURE.md) · [ERD](ERD.md) · [API 명세](API_SPEC.md) · [핵심 스택 검증](CORE_STACK_VALIDATION.md) · [로컬 Supabase 통합 검증](SUPABASE_INTEGRATION_VALIDATION.md) · [저장소 README](../../README.md) · [CI 워크플로](../../.github/workflows/core-stack-validation.yml)

> 이 문서는 `main`(`05230f3`)에 병합된 문서와 GitHub의 실시간 Issue·PR 상태를 기준으로 작성한 개발 착수 검토 초안이다. 본 PR은 문서 전용이며 실제 제품 소스 코드, 루트 `package.json`/잠금 파일, DB 마이그레이션, 유료·관리형 호스팅 인프라는 생성하지 않는다. 비식별화 대기 중인 [PR #40](https://github.com/preon-team/preon/pull/40)과 실제 고객 개인정보는 모든 개발 환경 및 검증 범위에서 배제한다.

---

## 1. 종합 착수 판정 (Go / No-Go)

- **현재 판정: `NO-GO` (제품 앱 스캐폴딩·공유 루트 파일 생성·호스팅 인프라 구축 보류)**
- **판정 근거**:
  1. **기술 설계 기반 확보(완료)**: 상세 시스템 아키텍처([PR #54](https://github.com/preon-team/preon/pull/54), `ec6ac0b`), ERD·API 초안([PR #59](https://github.com/preon-team/preon/pull/59), `05230f3`), 로컬 실험 회귀(Linux 18/18, 로컬 Supabase CLI 23/23)가 `main`에 반영되었다.
  2. **필수 팀 승인 게이트 미충족(차단)**: Issue #34의 공식 선행 조건인 M2 UX 설계 승인([#23](https://github.com/preon-team/preon/issues/23)), PRD 팀 승인([#14](https://github.com/preon-team/preon/issues/14)), 기술 조합 B 채택 승인([#30](https://github.com/preon-team/preon/issues/30), [ADR-001](../06-decisions/ADR-001-core-stack.md) `Draft / Proposed`)이 모두 미완료 상태다.
  3. **독립 검토 대기(차단)**: [#59](https://github.com/preon-team/preon/pull/59) 확정 계약과 동기화된 QA([PR #56](https://github.com/preon-team/preon/pull/56), `dbc6a55`) 및 보안 기준([PR #58](https://github.com/preon-team/preon/pull/58), `1b947fa`)이 Codex 복귀 후 독립 재검토와 `main` 병합을 대기 중이다(작성 에이전트의 자체 검증을 독립 검토로 대체하지 않음).
  4. **공유 파일 및 인프라 통제**: 루트 `package.json`·잠금 파일·DB 마이그레이션 순번은 [협업 프로토콜](../00-project/GITHUB_WORKFLOW.md#작업-등록과-시작)의 공유 파일 규정에 따라 승인된 단일 PR로 착수해야 하며, 유료·관리형 호스팅 인프라는 사전 사용자·팀 승인 없이 생성할 수 없다.

---

## 2. 선행 조건 감사 매트릭스 (`main` `05230f3` 실측 기준)

| 영역 | 연결 Issue / PR | 현재 GitHub 상태 | 착수 영향 | 차단 해제 조건 |
|---|---|---|---|---|
| **M1 · PRD 승인** | [#14](https://github.com/preon-team/preon/issues/14) | `OPEN` (승인 기록 없음) | **필수 차단** | PRD 및 통합 기준선(`PD-001`~`102`) 팀 승인 기록 |
| **M2 · UX 설계 승인** | [#23](https://github.com/preon-team/preon/issues/23) | `OPEN` (승인 기록 없음) | **필수 차단** (`#34` 공식 선행) | 53개 화면·13개 흐름·정책 원장 팀 검토 및 승인 기록 |
| **M3 · 기술 스택 채택** | [#30](https://github.com/preon-team/preon/issues/30) · [ADR-001](../06-decisions/ADR-001-core-stack.md) | `OPEN` · `Draft / Proposed` | **필수 차단** | 조합 B 채택(또는 A 재평가), 운영 담당·월 예산·처리국 승인 |
| **M3 · 시스템 아키텍처** | [#32](https://github.com/preon-team/preon/issues/32) · [PR #54](https://github.com/preon-team/preon/pull/54) | `PR #54 MERGED` (`ec6ac0b`) · Issue `OPEN` | 충족(문서 초안) | 팀 최종 승인 및 실행 검증 연계 유지 |
| **M3 · ERD 및 API 명세** | [#31](https://github.com/preon-team/preon/issues/31) · [PR #59](https://github.com/preon-team/preon/pull/59) | `PR #59 MERGED` (`05230f3`) · Issue `OPEN` | 충족(문서 초안) | 실제 DDL·RLS·계약 테스트 구현 및 검증 |
| **M3 · 보안 기준** | [#33](https://github.com/preon-team/preon/issues/33) · [PR #58](https://github.com/preon-team/preon/pull/58) | Draft `OPEN` (`1b947fa`) | **검토·병합 대기** | Codex 복귀 후 `1b947fa` 독립 재검토 통과 및 사용자 `main` 병합 승인 |
| **M5 · QA 테스트 계획** | [#35](https://github.com/preon-team/preon/issues/35) · [PR #56](https://github.com/preon-team/preon/pull/56) | Draft `OPEN` (`dbc6a55`) | **검토·병합 대기** | Codex 복귀 후 `dbc6a55` 독립 재검토 통과 및 사용자 `main` 병합 승인 |
| **M0 · 협업 프로토콜** | [#4](https://github.com/preon-team/preon/issues/4) · [PR #57](https://github.com/preon-team/preon/pull/57) · [PR #60](https://github.com/preon-team/preon/pull/60) | `#57 MERGED` (`850bdab`) · `#60` Draft `OPEN` (`3967f60`, 독립 검토 완료·차단 0) | 비차단(병합 권장) | 사용자 `#60` Draft 해제 및 `main` 병합 승인 |
| **M4 · MVP 구현 WBS** | [#36](https://github.com/preon-team/preon/issues/36) | `OPEN` (착수 전) | **착수 전 정리 필요** | M3 승인 후 구현 묶음·담당·선행 순서 구체화 |
| **M1 · Discovery 비식별화** | [PR #40](https://github.com/preon-team/preon/pull/40) | Draft 보류 | 개발·테스트 배제 | 비식별화 및 재검수 완료 전까지 열람·참조 금지 유지 |

---

## 3. 검증된 개발·CI 재현 기준 (현재 기준선)

실제 제품 개발 환경 구축 시 아래 검증된 실험 환경 기준([README](../../README.md), [CI 워크플로](../../.github/workflows/core-stack-validation.yml))을 그대로 승계한다.

### 3.1 런타임 및 도구 버전 고정

| 구성 요소 | 검증된 기준 버전 | 비고 및 제약 |
|---|---|---|
| Node.js / npm | `Node.js 24.22.3` / `npm 11.6.1` | `npm ci --engine-strict`로 잠금 파일·엔진 일치 강제 |
| CI OS | `ubuntu-24.04` (GitHub Actions) | 권한 `contents: read`, `persist-credentials: false`, Actions SHA 고정 |
| 로컬 DB / 인증·저장소 | Embedded PG `17.12` · Supabase CLI `2.108.0` (PG `17.6`, Auth, Mailpit, Storage, PostgREST) | 로컬 통합 실행 시 Docker 호환 런타임 필요; SQLite 대체 승인 금지 |
| 앱 프레임워크 후보 (조합 B) | React `19.3.0`, Vite `8.1.7`, ELI UI `0.3.0`, Fastify `5.12.8` | [ADR-001](../06-decisions/ADR-001-core-stack.md) 팀 채택 승인 전까지 잠정 기준 |
| Windows 경로 제약 | 비ASCII 경로(한글 포함) 주의 | Windows 로컬 실행 시 [핵심 스택 검증 README](../../experiments/core-stack-validation/README.md)의 별도 절차를 따르며, 공식 회귀 판정은 Linux CI 기준 유지 |

### 3.2 환경 격리, 비밀 및 테스트 데이터 규칙

1. **4환경 완전 분리**: `Local` / `CI` / `Isolated Staging` / `Pilot(Prod)`의 DB 프로젝트, Storage 버킷, SMTP 발신 허용목록, 외부 AI 키, 세션 서명 키를 절대 공유하지 않는다.
2. **비밀 관리**: `.env`, 실제 API 키, DB 비밀번호, `service_role` 키는 저장소에 커밋하지 않는다. 저장소에는 키 이름과 합성 자리표시자만 담은 `.env.example`만 둔다. API·스캐너·메일·AI 작업자는 프로세스별 최소 비밀만 주입한다.
3. **합성 데이터 전용**: 로컬·CI·격리 스테이징은 100% 합성 데이터(기업 A/B × 6 역할, OJT 카탈로그 28개, EICAR 표준 테스트 파일, 합성 한국어 교육자료)만 사용한다. 실제 고객 개인정보와 [PR #40](https://github.com/preon-team/preon/pull/40)은 절대 투입하지 않는다.
4. **실제 연동과 모의 구현 구분**: 외부 이메일(SES), 악성코드 검사(ClamAV), 외부 AI 호출, 외부 전자계약의 모의 어댑터와 실제 연동 경계를 코드·환경 변수·PR 본문에 명확히 구분한다(`BR-10`).

---

## 4. 승인 완료 후 개발 환경 구축 실행 순서 (Blueprint · 미실행)

섹션 2의 필수 차단 항목(`#14`, `#23`, `#30` 팀 승인 및 `#56`·`#58` 독립 재검토·병합, `#36` WBS 정리)이 해소된 뒤 아래 순서로 개발 환경 구축 PR을 단계적으로 착수한다.

| 단계 | 작업 단위 | 주요 산출물 및 검증 관문 | 선행 조건 |
|---|---|---|---|
| **1단계** | 루트 워크스페이스 및 공통 설정 초기화 (단일 담당 PR) | 루트 `package.json`, 잠금 파일, TypeScript(`tsc --noEmit`)·lint·테스트 스크립트, `.env.example`(자리표시자 전용), worktree 로컬 실행 가이드 | `#14`·`#23`·`#30` 팀 승인, 공유 파일 단일 담당 지정 |
| **2단계** | PostgreSQL 스키마·마이그레이션 순번 및 DB 역할 구축 | [ERD](ERD.md#db-역할-수명과-변경-절차) 순서(기업/신원 → 제안/서류/자료 → 여정/배정 → 이수/감사·작업자)의 초기 마이그레이션, `인증 전용 세션 해석`·테넌트 API·플랫폼 API·목적별 작업자·감사/마이그레이션 비소유자(`NOBYPASSRLS`) 역할 및 `GRANT`/RLS 자동 검증 | 1단계 + `#58` 보안 기준 병합 |
| **3단계** | 합성 시드 및 제품 CI 파이프라인 확장 | 기업 A/B 멀티테넌트 합성 시드, 기존 Linux 18 + 로컬 Supabase 23 불변 조건의 제품 테스트 승계, `npm ci --engine-strict` → `tsc`/lint → UT/DB/API/WRK → Playwright E2E → `npm audit`/Trivy 이미지 스캔 | 2단계 + `#56` QA 계획 병합 |
| **4단계** | 격리 호스팅 스테이징 및 운영 관문 실측 | 사용자·팀 별도 승인 후 서울 리전 관리형 환경(Supavisor 트랜잭션 풀, Storage 물리 격리 실측, 허용목록 SES, 격리 ClamAV, AI 송신 관문 무잠금·철회 경합, 백업 복원 및 회수 원장 재적용 리허설) 검증 | 3단계 + 유료·호스팅 인프라 사전 승인 + 운영 담당·예산·처리국 확정 |

---

## 5. Codex 복귀 후 검토 및 후속 연계 목록

현재 Codex 사용량 한도로 일시 중단된 동안의 독립 검토 대기 항목은 아래와 같다(별도 관리 시스템 없이 기존 Issue·PR 기록만 사용).

| 우선순위 | 대상 PR / Issue | 검토 대상 head SHA | 요청 내용 | 비고 |
|---|---|---|---|---|
| **1** | [PR #56](https://github.com/preon-team/preon/pull/56) (`Refs #35`) | `dbc6a554cb3b4f13b9768b342d29e08061e2a7be` | `#59` 확정 계약 동기화 변경분(`53b45a8..dbc6a55`) 독립 재검토 | [인계 코멘트](https://github.com/preon-team/preon/pull/56#issuecomment-7239362576) 등록 완료; 자체 검증을 독립 검토로 대체하지 않음 |
| **2** | [PR #58](https://github.com/preon-team/preon/pull/58) (`Refs #33`) | `1b947fa99d8c82c393afb046ec18ec3526523c97` | `#59` 확정 계약 동기화 변경분(`f99708d..1b947fa`) 독립 재검토 | [인계 코멘트](https://github.com/preon-team/preon/pull/58#issuecomment-7239362882) 등록 완료; 자체 검증을 독립 검토로 대체하지 않음 |
| **3** | 본 `#34` Draft PR (`Refs #34`) | 본 PR 최신 head | 개발 착수 검토(Go/No-Go 기준·재현 절차·실행 순서) 독립 검토 | 기존 설계 변경 및 코드·인프라 생성 없음 |
| **참고** | [PR #60](https://github.com/preon-team/preon/pull/60) (`Refs #4`) | `3967f6015005bc51da1768d0b1a48d4c44cf822f` | Antigravity 독립 검토 완료(병합 차단 0건, 동일 커밋 재검토 불필요) | 사용자 Draft 해제 및 `main` 병합 승인 대기 |

---

## 6. 미검증 항목 및 완료·승인 기준

### 미검증 항목
- 본 문서는 `05230f3` 기준 문서 전용 검토 결과이며, 실제 제품 루트 워크스페이스 설치, PostgreSQL DDL·`GRANT`·RLS 실행, 제품 CI 파이프라인, 호스팅 Supavisor·Storage 물리 격리·SES·ClamAV·AI 송신 관문·백업 복원 리허설은 **미실행(미검증)** 상태다.

### 완료 및 승인 기준
- [ ] 선행 조건 감사(`#14`, `#23`, `#30`, `#31`, `#32`, `#33`, `#35`, `#36`, `#40`)와 현재 `NO-GO` 판정 근거가 최신 GitHub 상태와 일치한다.
- [ ] Codex 독립 검토를 통해 누락된 차단 조건이나 환경 재현 오류가 없음을 확인한다.
- [ ] 팀이 `#14`·`#23`·`#30`(`ADR-001`) 및 운영 담당·예산·처리국을 승인하고, 실제 개발 환경 구축 PR(1단계) 착수 시점을 결정한다.
