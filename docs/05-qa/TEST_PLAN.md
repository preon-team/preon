# PreOn Core 테스트 계획

## 문서 관리

- 기준일: 2026-11-28
- 기준 커밋: 최신 `main` (`05230f363e7b51b5948467ef9a1fb6e4ae14d761`, PR #54·#57·#59 병합 · `ARCHITECTURE.md`·`ERD.md`·`API_SPEC.md` 반영) · 역사적 제품 기준선 스냅샷 `122d5c68778974ecd18d7f6526aa022cb320e530`
- 상태: Draft / 팀 승인 대기
- 작성 책임자: 미정 (팀 지정 대기)
- 검토자: 미정 (팀 지정 대기)
- 목적: PreOn Core(Phase 1) 통합 요구사항 기준선(PD 102, FR 48, NFR 8, BR 14, 논리 화면 53, UF 13)에 대한 QA 전략, 검증 계층, 진입·종료 기준 및 설계 확정 대기 항목을 정의한다.
- 연결 Issue: [#35 QA 및 고객 검증 계획 수립](https://github.com/preon-team/preon/issues/35) (연계: [#14](https://github.com/preon-team/preon/issues/14), [#23](https://github.com/preon-team/preon/issues/23), [#30](https://github.com/preon-team/preon/issues/30), [#31](https://github.com/preon-team/preon/issues/31), [#32](https://github.com/preon-team/preon/issues/32), [#33](https://github.com/preon-team/preon/issues/33), [#34](https://github.com/preon-team/preon/issues/34), [#36](https://github.com/preon-team/preon/issues/36), [#37](https://github.com/preon-team/preon/issues/37))
- 기준 문서: [PRD](../02-product/PRD.md) · [제품 범위](../02-product/SCOPE.md) · [기능명세](../02-product/FEATURE_SPEC.md) · [비즈니스 규칙](../02-product/BUSINESS_RULES.md) · [요구사항 추적표](../02-product/REQUIREMENTS_MATRIX.md) · [OJT 콘텐츠 명세](../02-product/OJT_INITIAL_CONTENT.md) · [사용자 흐름](../03-design/USER_FLOW.md) · [화면 인벤토리](../03-design/SCREEN_INVENTORY.md) · [디자인 시스템](../03-design/DESIGN_SYSTEM.md) · [기술 스택](../04-engineering/TECH_STACK.md) · [아키텍처](../04-engineering/ARCHITECTURE.md) · [ERD](../04-engineering/ERD.md) · [API 명세](../04-engineering/API_SPEC.md) · [ADR-001](../06-decisions/ADR-001-core-stack.md) · [제품 의사결정 원장](../06-decisions/PRODUCT_DECISIONS.md) · [테스트 케이스](TEST_CASES.md) · [출시 체크리스트](RELEASE_CHECKLIST.md)

> 이 문서는 팀 승인 전 기획 기준선과 잠정 기술 후보(조합 B, ADR-001 Draft / Proposed), `main`에 병합된 [PR #54](https://github.com/preon-team/preon/pull/54)(#32 상세 아키텍처 초안) 및 [PR #59](https://github.com/preon-team/preon/pull/59)(#31 ERD·API 상세 설계 초안)를 반영한 초안이다. 기존 실험 스파이크의 테스트 통과는 기술 타당성 증거이며, 실제 제품 동작·보안 인증·파일럿 적합성 완료를 의미하지 않는다. 비식별화 대기 중인 [PR #40](https://github.com/preon-team/preon/pull/40) 및 실제 고객 개인정보가 포함된 자료는 테스트 설계·실행·외부 AI 호출에서 전면 배제한다.

## 1. 목표와 범위

### 1.1 검증 목표

1. **요구사항 충족 입증**: Phase 1(PreOn Core)의 기능 요구사항 48개(`FR-001`~`FR-048`), 비기능 요구사항 8개(`NFR-001`~`NFR-008`), 공통 비즈니스 규칙 14개(`BR-01`~`BR-14`), 사용자 흐름 13개(`UF-01`~`UF-13`), 핵심 E2E 13개(`TC-E2E-01`~`TC-E2E-13`)와 통합 기준선 정책(`PD-095`~`PD-102`)을 빠짐없이 검증한다.
2. **안전·격리·정합성 최우선 검증**: 기업 간 테넌트 격리, 역할·객체별 서버 인가, 접근 회수 후 재요청 차단, 제안·서류·이수의 동시성 경합 무결성, 승인된 교육자료만 외부 AI로 송신하는 경계를 기능 완성도보다 우선하는 필수 차단 관문으로 둔다.
3. **실험 검증과 제품 검증의 분리**: 기존 스파이크에서 합성 어댑터로 확인한 결과와 실제 제품 코드·호스팅 인프라·실기기·파일럿 환경에서 새로 검증해야 할 범위를 명확히 구분한다.

### 1.2 검증 범위 경계

| 구분 | 포함 범위 (Phase 1 · PreOn Core) | 제외 범위 (초기 미구현 · 차단 경계만 확인) |
|---|---|---|
| 역할 및 테넌트 | PreOn Admin, Company Admin, Employee 3역할, 다중 기업 격리, 기업별 브랜드·모듈 설정 | 기업별 맞춤 RBAC, 기업 SSO/자체 도메인 (후속) |
| 입사 제안·행정 | 최종 합격자 등록(고유 ID/이메일 분리), 정식 제안 버전·기한·수락/거절/문의/연장/철회, 외부 수락자 등록, 입사 준비 체크리스트, 서류 제출·최신본 검수·보완, 외부 전자계약 링크 및 관리자 체결 확인 | ATS 전체(공고·면접·심사), 처우 협상, 자체 전자서명 및 외부 계약 API 연동, 기업별 맞춤 입력 폼 |
| 여정·학습·공간 | 전사 공통 여정(Hybrid Journey, 필수 ≥1 게시 검사), 배정 스냅샷 보존·예외 변경·별도 재이수, 유형 A/B/C 학습, 일반·2.5D 가상 회사(SVG/스프라이트) 공유 진도, 능동형 AI Guide(클릭 이동·동의 동행·중단), 부분 개방형 자유 탐험 및 완료 후 복습 | 그룹·개인별 맞춤 배정, AI Tutor 실시간 질의응답, 완전한 3D·방향키 직접 조작, XP·레벨·배지 보상, 상세 역량·학습 분석, 모바일 전용 네이티브 앱 |
| 콘텐츠·OJT | 기업 교육자료 등록·승인 범위, AI 보조 초안 생성·편집·검수·승인·별도 게시, 공통 OJT 카탈로그 28개 조회 + 기업 승인·게시된 `OJT-01`/`OJT-16`/`OJT-27` 내부 시뮬레이션 3개 | Phase 2 자유 형식 실습·AI 자동 판정, Phase 3 외부 업무 앱 연동·프로젝트 자동 수집·AI 사수, 미준비 25개 OJT 배정(배정 차단만 검증) |

## 2. 통과한 실험 테스트와 실제 제품 추가 검증의 구분

기존 저장소에는 핵심 기술·디자인·상호작용 검증 코드와 실행 결과가 존재한다. 아래 표는 **이미 확인된 실험 자산**과 **실제 제품에서 새로 검증해야 하는 항목**의 경계를 정의한다.

| 검증 자산 | 이미 통과한 실험 범위 (기준 근거) | 실험의 한계 (제품 완료로 간주 불가) | 실제 제품에서 추가 검증할 항목 |
|---|---|---|---|
| **핵심 스택 로컬 회귀** ([validation.test.mjs](../../experiments/core-stack-validation/validation.test.mjs), [CORE_STACK_VALIDATION.md](../04-engineering/CORE_STACK_VALIDATION.md)) | Linux(Ubuntu 24.04)·Windows에서 Node 24.22.3, Fastify 5.12.8, Embedded PG 17.12 기준 **18건 통과** (01~11 핵심 시나리오 17건 + 17 풀 종료 회귀). RLS·초대 1회 교환·제안 6순서 잠금 경합·서류 v1/v2 경합·v2 게시 후 v1 보존 및 재이수·공간/일반 동시 완료·OJT 28/3 자격·AI 승인 철회/불명 격리·감사 원문 배제. | 합성 메모리 어댑터(제한 세션, AI 송신, JSON 1KB 파일 업로드) 사용. 9개 도메인 중 일부 핵심 테이블만 모델링. PreOn Admin 전역 경로, 쿠키/CSRF, ClamAV 스캔, 감사 롤백 분리, 공통 AI 송신 관문 미포함. 기존 `schema.sql`의 `lab_worker` 열 `UPDATE` 2건은 실험 `FOR SHARE` 잠금용 권한이다. | 실제 제품 스키마(#31)와 전체 48 FR 대상 API/DB/작업자 테스트. 운영 작업자가 구성원 활성·자료 승인 열을 변경하지 않도록 #31의 별도 잠금 경계 대체 방식 검증 포함. |
| **로컬 Supabase CLI 통합** ([SUPABASE_INTEGRATION_VALIDATION.md](../04-engineering/SUPABASE_INTEGRATION_VALIDATION.md), [CI 워크플로](../../.github/workflows/core-stack-validation.yml)) | Ubuntu 24.04에서 Supabase CLI 2.108.0(PG 17.6, Auth, Mailpit, Storage, PostgREST) 기준 **23건 통과** (기존 18건 + 12 OTP/미초대 차단, 13 관리자 초대 교환, 14 private Storage 프록시/회수/서명 URL 대조, 15 PostgREST `PGRST106`/비소유자 역할/단일 풀 컨텍스트 초기화, 16 글로벌 로그아웃). | 로컬 CLI 컨테이너 환경이며 호스팅 Supavisor·CDN·실제 SMTP 미검증. Storage 접근에 `SERVICE_ROLE_KEY` 사용(버킷별 작업자 물리 격리 미입증). | 호스팅 스테이징의 Supavisor 트랜잭션 풀, 실제 SES 도메인/반송/메일 보안 스캐너, 버킷별 최소 권한 자격증명 격리, 진행 중 다운로드 스트림 회수 정책 실측. |
| **디자인 시스템 브라우저 검증** ([VERIFICATION.md](../../experiments/design-system/VERIFICATION.md), [DESIGN_SYSTEM.md](../03-design/DESIGN_SYSTEM.md)) | Chrome Playwright로 대표 화면 10개 + 갤러리, 1280/390/320px 가로 넘침 0건, 콘솔 오류 0건, WCAG 명암비, 키보드 포커스·Esc 복귀, 가상 테마 격리, 필수 0개 게시 차단 UI, 모의 검수 확인. | 브라우저 메모리 가상 데이터 사용. 새로고침 시 초기화. 나머지 43개 논리 화면, 실제 API 연동, 스크린 리더, 실기기, Safari/Edge/Firefox 미검증. | 53개 논리 화면(23개 독립 페이지 + 30개 하위 표현) 전체 실제 API 연동 Playwright E2E, 스크린 리더 과업, 멀티 브라우저·실기기 검증. |
| **ELI·2.5D 공간 타당성 검증** ([ELI_FEASIBILITY_REPORT.md](../04-engineering/ELI_FEASIBILITY_REPORT.md), [VIRTUAL_SPACE_FEASIBILITY_REPORT.md](../04-engineering/VIRTUAL_SPACE_FEASIBILITY_REPORT.md)) | React 19.3.0 / Vite 8.1.7 / ELI UI 0.3.0 빌드 통과. 6×6 SVG 등각 공간에서 33×36 BFS 경로, 클릭 이동, Guide 동행 동의·중단, 일반/공간 단일 미션 공유 진도, 90프레임 간격 p95 16.9ms 확인. | 소규모 합성 장면(6×6)과 브라우저 로컬 저장소 기준. 대규모 승인 에셋, 다중 구역 해금/공개 일정, 서버 권한 동기화, 오프라인/실패 복구 미검증. | 실제 공간 템플릿·에셋 규모에서 목표 PC/모바일 기기 프레임 p95·메모리·축소 모션·키보드/낭독기 대체 경로 검증(성능 미달 시 Canvas/PixiJS 재검토 기준 적용, PD-083). |

## 3. PR #54 / #59(#31) / #33 설계 확정 대기 항목 (잠정 테스트 범위)

`main`에 병합된 [PR #54](https://github.com/preon-team/preon/pull/54)(#32 아키텍처 초안) 및 [PR #59](https://github.com/preon-team/preon/pull/59)(#31 ERD·API 초안, `05230f3`)의 계약 초안을 반영하되, #33 세부 권한표·인증 증명 교환·운영 승인 절차 및 실제 실행·호스팅·팀 승인(#23 포함)이 완료되기 전까지 아래 4개 영역은 **`[잠정 테스트 · 설계 확정 대기]`(`PROV-LOCK`)** 상태로 유지한다. 실제 구현·실행 검증과 팀 승인 후 [TEST_CASES.md](TEST_CASES.md#6-설계-확정-대기-잠정-테스트-pr-54--59--33-연동)의 `TC-PROV-01`~`TC-PROV-08`을 공식 제품 통과 기준으로 승격한다.

| 논의 영역 | #59 계약 반영 및 미확정·실행 대기 쟁점 | 잠정 테스트 ID | 확정 선행 문서 |
|---|---|---|---|
| **1. 인증·세션 계약** | `HttpOnly; Secure; SameSite=Lax` 불투명 앱 쿠키 + Origin/CSRF, `app_session` `scope`별(`platform`/`portal`/`offer`) 필수/NULL `CHECK` 및 기업 문맥 전 `인증 전용 세션 해석` 단건 digest 조회, 제한→정식 승격 시 구 세션 폐기, **기업별 회수(`POST T/members/{id}/revoke`) vs 전체 계정 회수(`POST A/security/identities/{id}/revoke`, 공급자 로그아웃 결과와 독립)**, 공급자 검증 기반 **인증 이메일 변경(`POST A/account/email-changes*`)** 및 `hire_id`·이력 연속성, `401 session_required`/`403 access_denied`/`404 not_found` 전제 구분 | `TC-PROV-01`, `TC-PROV-02` | PR #54(#32), PR #59(#31), #33 `SECURITY.md` |
| **2. DB 역할 및 감사 경계** | `인증 전용 세션 해석`(단건 digest 전용)·테넌트 API·플랫폼 API(`PA-01/02` 전역 `tenants` vs `PA-03~06` 단일 `preon.tenant`, `PA-05` 승인·게시 및 HR 테이블 0권한 차단)·작업자 역할 분리, `Audit & Security · 감사`(append-only)와 `비동기 작업과 멱등성`(`outbox`/`job`/`job_attempt`/`idempotency_record`) 권한 분리, 업무 롤백 시 거부·충돌·오류·미식별 테넌트 감사의 독립 커밋 | `TC-PROV-03`, `TC-PROV-04` | PR #54(#32), PR #59(#31), #33 `SECURITY.md` |
| **3. 파일 상태 머신 및 Storage 격리** | 서류 3포인터(**최신 접수본·검수 가능본·승인본**), `document_reviewer_scope`(동일 기업 비지정 `C` 보호 바이트 0), `CA-10` 최신 실패본 안내(`resubmit_notice` 복합 FK+`UNIQUE`, 멱등 `noticeId` vs `409 stale_version`/`invalid_state`), `offer_attachment` 격리·검사·발행 직렬화(`409 invalid_state`, 무첨부 비강제) 및 통과 후 `C`/기수락 본인 `E`/지정 `O` 중계 구분(유효 `O`의 `tenantId` 불일치 조회 전 `403`), `SERVICE_ROLE_KEY` 제거 및 버킷 물리 격리·진행 중 스트림 회수 | `TC-PROV-05`, `TC-PROV-06` | PR #54(#32), PR #59(#31), #33 `SECURITY.md` |
| **4. AI 송신 정책 및 비동기 경계** | 외부 DNS·TCP·TLS·HTTP 쓰기·응답 대기 중 DB 트랜잭션·행 잠금·잠금용 연결 0건, **최종 DB 재확인 커밋↔첫 자료 바이트 인계** 구간의 철회 경합을 순서화하는 공통 송신 관문(소유권 상실·전환·백프레셔·`uncertain` 자동 재송신 0건, 검증 전 실자료 송신 기본 차단), 공급자별 자료 보존·전송 조건(공통 옵션 가정 금지) 및 한국어 합성 20종 평가 | `TC-PROV-07`, `TC-PROV-08` | PR #54(#32), PR #59(#31), #33 `SECURITY.md`, #30 `ADR-001` |

## 4. 검증 유형, 도구 및 책임

팀 역할 분담은 [#3](https://github.com/preon-team/preon/issues/3) 확정 대기이며, 현재는 검증 계층과 실행 주체 유형을 기준으로 책임을 정의한다.

| 코드 | 테스트 유형 | 검증 대상 | 표준 도구 / 실행 방식 | 실행 시점 |
|---|---|---|---|---|
| `UT` | 단위 테스트 | 도메인 상태 전이, Zod 입력 검증, 여정 선행 조건 순환 검사, 필수 진도·재이수 분모 산식, 2.5D BFS 경로·충돌 규칙, Guide 결정적 추천 규칙 | Node 내장 `node:test`, `tsc --noEmit` | 로컬 개발 및 모든 PR CI |
| `DB` | DB·트랜잭션·동시성 테스트 | 복합 테넌트 FK·고유 제약, 비소유자 `NOBYPASSRLS` RLS, 트랜잭션 범위 `preon.tenant` 초기화, 독립 연결 2개+ 기반 잠금 경합(`pg_blocking_pids`), 감사 append-only (SQLite 대체 승인 금지) | 실제 PostgreSQL 17 + `pg`/Kysely 마이그레이션부터 실행 | 모든 DB/도메인 PR CI |
| `API` | API·인가·보안 계약 테스트 | 48 FR별 정상/오류/경합 응답, 2기업 × 3역할 × 회수 전후 세션 교차 차단, 제한 세션 스코프, 쿠키/CSRF, Range 포함 파일 중계, `Cache-Control: private, no-store` | Fastify `inject` + 실제 루프백 HTTP | 모든 API PR CI |
| `WRK` | 비동기 작업자·Outbox 테스트 | 메일 발송·파일 스캔·AI 초안 생성의 임대, 재시도 상한, 송신 직전 권한 재검증, 작업자 크래시 후 `uncertain` 격리, 고아 객체 정리 | Node 작업자 하네스 + 모의 메일/스캐너/AI 수신기 | 작업자·통합 PR CI |
| `E2E` | 브라우저 E2E 테스트 | `UF-01`~`UF-13`, `TC-E2E-01`~`TC-E2E-13`, 통합 기준선(`PD-095`~`PD-102`), URL 직접 접근 우회 차단, 새로고침 재개, 공간↔일반 동일 활동 공유 | Playwright 1.65.1 (Chromium 기준, 릴리스 전 멀티 브라우저 확장) | 주요 기능 병합 및 스테이징 검증 |
| `A11Y/UI` | UI·반응형·접근성·성능 테스트 | 1280/390/320px 레이아웃, WCAG 명암비, 키보드 전용 완주·포커스 트랩·Esc 복귀, 축소 모션, 2.5D 프레임 p95·메모리, 스크린 리더 과업 | Playwright + axe/수동 키보드·스크린 리더 점검 | UI 변경 및 마일스톤 종료 전 |
| `OPS/SEC` | 호스팅·운영·보안·파일럿 검증 | 호스팅 Supabase(Supavisor·Storage·PostgREST 차단), AWS 서울 배포·롤백, 실제 SES/ClamAV, AI 합성 20종 품질·비용, DB·객체 백업 복원 및 회수 원장 재적용, Trivy/`npm audit`, 파일럿 KPI 측정 | 스테이징 리허설 + 체크리스트 + 고객 파일럿 관측 | M-B 파일럿 진입 전 필수 |

## 5. 환경 및 테스트 데이터 전략

### 5.1 검증 환경 4단계

| 환경 | 구성 | 허용 데이터 | 핵심 검증 목적 |
|---|---|---|---|
| **Local Isolated** | Embedded PG 17 또는 로컬 Supabase CLI(Auth·Mailpit·Storage·PostgREST), 모의 AI·모의 스캐너 | 100% 합성 데이터 | 빠른 단위·DB·API·동시성·작업자 회귀 |
| **CI (GitHub Actions)** | Ubuntu 24.04, Node 24.22.3, `npm ci --engine-strict`, 실제 PG + 로컬 Supabase CLI, Playwright, Trivy | 100% 합성 데이터 | PR별 자동 회귀(잠금 설치 → 타입/lint → UT/DB/API/WRK → 빌드/E2E → 취약점 감사) |
| **Isolated Staging** | 팀 승인 격리 호스팅 Supabase(서울), 서울 API/Worker 배포본, 허용목록(allowlist) 제한 SES, 격리 ClamAV, 별도 키 | 100% 합성 데이터 + 합성 한국어 교육자료 20종 | 호스팅 Supavisor·CDN·실제 SMTP·ClamAV·AI 품질/비용·백업 복원 리허설 |
| **Pilot** | 운영 DB·Storage·백업·모니터링 분리 환경, 기업별 승인 완료 | 파일럿 기업의 승인된 교육자료 및 합의된 대상자 (최소 수집 원칙) | M-B 실제 기업 운영, HR 순 업무시간 절감 및 입사자 경험 검증 |

### 5.2 표준 합성 데이터 픽스처 및 데이터 보호 규칙

- **표준 멀티테넌트 픽스처**: 최소 2개 합성 기업(기업 A: 제안·서류·가상 회사 모두 활성 / 기업 B: 제안·가상 회사 비활성 또는 상이 브랜드) × 6개 기준 행위자(`platform`, `companyA_reviewer`, `companyA_otherReviewer`, `companyA_employee`, `companyA_colleague`, `companyB_member`) + 동일 식별자 충돌 패턴(기업 A/B 동일 문서 ID·활동 ID).
- **금지 데이터**: 실제 지원자/입사자 실명·이메일·전화번호·주민등록번호·연봉·근로계약서·입사 서류 원문 및 [PR #40](https://github.com/preon-team/preon/pull/40)의 비식별화 대기 자료는 개발·CI·스테이징·외부 AI 시험에 절대 사용하지 않는다.
- **로그·증거 마스킹**: 테스트 실패 로그, 스크린샷, 감사 테이블 출력에 인증 토큰, 초대 증명, 서류 원문, AI 발췌 원문이 노출되지 않음을 자동 단언으로 확인한다(`NFR-005`).

## 6. 진입·종료 기준 및 마일스톤 관문

### 6.1 QA 착수(진입) 기준

- 대상 기능의 기준 요구사항(FR/NFR/BR/UF)과 승인 상태가 확인되고, 관련 Issue가 연결되어 있어야 한다.
- 제품 코드 변경 PR은 `tsc --noEmit`, lint, 기존 회귀선(Linux 18건 + 로컬 Supabase 23건 또는 이를 승계한 제품 회귀 스위트)을 통과해야 QA에 진입한다.
- 실제 연동과 모의 동작의 경계가 PR 본문에 명시되어 있어야 한다(`BR-10`, [AGENTS.md](../../AGENTS.md)).

### 6.2 마일스톤별 종료(통과) 기준

| 마일스톤 | 종료(통과) 조건 | 필수 산출물 |
|---|---|---|
| **M-A · Interactive Prototype** (`PD-072`) | 1) PreOn Admin·Company Admin·Employee 3역할의 `TC-E2E-01`~`TC-E2E-13` 및 `PD-095`~`PD-102` 확장 시나리오 전체 통과.<br>2) `Blocker/Critical` 및 `High` 결함 0건.<br>3) 모의 연동 범위(이메일·AI·스캔·외부 계약)와 미구현 목록을 명시. | 실행 커밋 SHA, Playwright/API 결과 리포트, 모의 범위 목록 |
| **M-B · Pilot-ready MVP** (`NFR-001`~`008`) | 1) `FR-001`~`FR-048` 및 `NFR-001`~`NFR-008` 전체 통과(`TC-PROV-01`~`08` 설계 확정 및 통과 포함).<br>2) 교차 테넌트·비인가 파일 열람·회수 후 재접근·미승인 AI 송신 결함 **0건**.<br>3) 호스팅 스테이징의 Supavisor·SES·ClamAV·Storage 물리 격리·백업 복원(회수 원장 재적용 포함) 통과.<br>4) 합성 한국어 문서 20종 AI 평가에서 미검수 오류 게시 **0건**.<br>5) 파일럿 기업의 개인정보 수집·보존·파기·위탁, 입사 전 교육/계약 법률 검토, 운영 담당·RPO/RTO·측정 기준선 승인([출시 체크리스트](RELEASE_CHECKLIST.md)). | 스테이징 실측 보고서, 보안·복원 리허설 증거, AI 평가표, 파일럿 합의서 |

### 6.3 파일럿 고객 검증 연계 (PRD 섹션 6)

기능 QA 통과 후 실제 파일럿에서 아래 제품 지표를 별도 측정한다(이수율만으로 조직 적응이나 역량을 판정하지 않음, `BR-09`).

- **핵심 지표**: HR 순 업무시간 절감 = `기존 동일 범위 HR 투입시간 - (도입 후 운영시간 + 추가 설정·검수·유지관리 시간)` (PreOn 팀 대행 시간 별도 계상).
- **필수 입사자 지표**: 교육 전후 회사 이해도 과업, 동일 정보 탐색시간 및 입사 준비도, 입사 후 조직 적응 정성 인터뷰·설문, 가능 시 동일 콘텐츠의 가상 회사 vs 일반 화면 비교.
- **운영·사업성 보조**: 필수 미션 기준 이수율·오류·이탈·만족도, 기업별 초기 구축 공수 및 도입 협의 결과.

## 7. 위험 관리, 결함 심각도 및 보고 절차

### 7.1 주요 테스트 위험과 대응

| 위험 | 영향 | 완화 및 검증 대책 |
|---|---|---|
| 실험 통과 결과를 제품 동작으로 오인 | 실제 53개 화면·호스팅 경계에서 누락 결함 발생 | [TEST_CASES.md](TEST_CASES.md)에서 `EXP-PASS`와 `PROD-TODO`/`PILOT-GATE`를 분리 추적 |
| PR #54/#31/#33 설계 변경 중 테스트 계약 불일치 | 인증·파일·DB 역할 테스트 재작성 비용 증가 | 미확정 4대 영역을 `PROV-LOCK`으로 격리하고 설계 확정 PR에서 계약을 동시 갱신 |
| 동시성·경합 결함의 간헐적 재현 실패 | 제안·서류·이수 이중 반영이 운영에서 노출 | 시간 지연(`sleep`) 대신 DB 행 잠금 대기(`pg_stat_activity`/`pg_blocking_pids`)를 결정적으로 검증 |
| 한글 경로(Windows) 또는 풀 종료 레이스로 인한 CI 불안정 | 회귀 신뢰도 저하 | Linux CI 표준 실행 및 `pool-lifecycle` 소켓 종료 대기 회귀 유지 |
| 민감 데이터/실제 고객 자료의 테스트 혼입 | 개인정보 유출 및 계약 위반 | 합성 픽스처 전용 원칙, 감사·로그 원문 비포함 자동 단언, PR #40 비식별화 완료 전 열람 금지 |

### 7.2 결함 심각도 및 이슈 보고 규칙

| 심각도 | 정의 | 출시/병합 통제 |
|---|---|---|
| **Blocker / Critical** | 타 기업·타 사용자 데이터 유출, PreOn Admin의 HR 원문 열람, 회수 후 파일/API 접근 허용, 미승인/HR 자료의 외부 AI 송신, 영구 데이터 손실 또는 이수 기록 훼손 | 즉시 작업 중단 및 병합·배포 차단 |
| **High** | 제안·서류·이수 경합 오판정, 필수 0개 여정 게시 허용, 미준비 OJT 배정·분모 오염, 저장 실패의 완료 오인, 핵심 흐름(UF-01~13) 완주 불가 | 마일스톤 종료 차단 |
| **Medium** | 대체 경로가 존재하는 기능 결함, 상태 문구·오류 안내 불명확, 경미한 반응형·포커스 결함 | M-B 진입 전 해결 또는 팀 승인 후 예외 기록 |
| **Low** | 사소한 시각 정렬·오탈자 등 기능·보안 영향 없음 | 백로그 관리 |

- **결함 보고 필수 항목**: 연결 FR/NFR/BR/TC ID, 실행 환경 및 커밋 SHA, 재현 절차, 기대 결과 vs 실제 결과, 민감 원문이 제거된 로그·스크린샷 증거.
- **GitHub Issue 관리 규칙**: QA가 필요한 PR은 본문에 `Refs #이슈번호`를 사용하며 자동 종료 키워드(`Closes`, `Fixes`, `Resolves`)를 사용하지 않는다. 실제 QA 통과와 팀 승인 확인 후 Issue를 수동 종료한다([GITHUB_WORKFLOW.md](../00-project/GITHUB_WORKFLOW.md)).

## 8. 완료 및 승인 기준

- [ ] `FR-001`~`FR-048`, `NFR-001`~`NFR-008`, `BR-01`~`BR-14`, `UF-01`~`UF-13`, `TC-E2E-01`~`TC-E2E-13`이 [TEST_CASES.md](TEST_CASES.md)와 누락 없이 연결되어 있다.
- [ ] 기존 통과 실험 테스트와 실제 제품 추가 검증, 그리고 PR #54/#31/#33 설계 확정 대기(`PROV-LOCK`) 항목이 명확히 구분되어 있다.
- [ ] 지정된 검토자(QA·엔지니어링·보안·기획)가 검토하고 팀 승인 여부와 담당자·일정을 기록한다.
