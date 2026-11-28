# PreOn Core ERD 및 데이터 모델

**Draft · 2026-11-28 · 기준 main `850bdabc7a9d604e5ecb3fb06c65df579fd95300`.** Codex 초안 · 팀 승인 및 독립 검토 대기. [Issue #31](https://github.com/preon-team/preon/issues/31) · [병합된 #54](https://github.com/preon-team/preon/pull/54) · [아키텍처](ARCHITECTURE.md) · [API 명세](API_SPEC.md) · [요구사항 추적표](../02-product/REQUIREMENTS_MATRIX.md) · [정책 원장](../06-decisions/PRODUCT_DECISIONS.md) · [ADR-001](../06-decisions/ADR-001-core-stack.md)

이 문서는 잠정 PostgreSQL 기반의 논리 스키마와 트랜잭션 설계다. 정책 상태는 원장을 따르고, #23의 M2 검토·팀 승인 및 #31의 계약 검토 후 구현한다. #58/#33은 보안 기준과 운영 실증, #56/#35는 QA 계획을 각각 소유한다.

## 키와 소유권

- 업무 레코드는 서버 발급 UUID와 UTC `timestamptz`를 사용한다. 테넌트 업무 행의 PK 또는 후보키는 `(tenant_id, id)`이며, 관계 FK도 `tenant_id`를 포함한다. 버전·포인터 FK에는 상위 리소스 키까지 포함한다. 역참조에는 조회·삭제 패턴에 맞춘 인덱스를 검토한다.
- `hire_id`는 합격자 등록부터 존재하고 이메일·인증과 독립이다. `identity`는 공급자 `(issuer, subject)`에 연결된 앱 신원이다. `membership`은 해당 신원의 기업별 소속과 역할을 가진다. 입사자 연결은 동일 기업의 확인된 `hire_id ↔ membership_id`로 만든다. Company Admin은 입사자 레코드 없이 구성원이 될 수 있다. PreOn Admin의 플랫폼 역할은 별도의 범위다.
- 중복 의심은 `hire_match_case`에 후보와 결정 근거를 기록한다. 이메일이 같아도 자동 결합하지 않는다. 승인된 연결·해결을 동시 수정할 때 두 업무 키를 일관된 순서로 잠그고 대상·기업·현재 연결을 재검사한다. 기존 이수·수락의 참조 키를 다시 쓰는 병합 절차는 별도 팀 검토 대상이다. 연락처나 인증 이메일의 검증된 변경은 업무 ID와 기존 이력을 변경하지 않는다.

```mermaid
erDiagram
  TENANT ||--o{ MEMBERSHIP : scopes
  IDENTITY ||--o{ MEMBERSHIP : belongs
  TENANT ||--o{ HIRE : registers
  HIRE ||--o| HIRE_MEMBERSHIP : links
  MEMBERSHIP ||--o| HIRE_MEMBERSHIP : links
  HIRE ||--o{ OFFER : receives
  OFFER ||--o{ OFFER_VERSION : versions
  HIRE ||--o{ DOCUMENT : submits
  DOCUMENT ||--o{ DOCUMENT_SUBMISSION : versions
  CONTENT ||--o{ CONTENT_VERSION : versions
  JOURNEY ||--o{ JOURNEY_VERSION : versions
  JOURNEY_VERSION ||--o{ JOURNEY_ACTIVITY : contains
  CONTENT_VERSION o|--o{ JOURNEY_ACTIVITY : supplies
  HIRE ||--o{ ASSIGNMENT : receives
  JOURNEY_VERSION ||--o{ ASSIGNMENT : pins
  ASSIGNMENT ||--|{ ASSIGNMENT_ACTIVITY : freezes
  ASSIGNMENT_ACTIVITY ||--o| COMPLETION : completes
  ASSIGNMENT ||--o{ RETRAINING_TASK : schedules
  SPACE_VERSION ||--o{ SPACE_ACTIVITY_LINK : maps
  JOURNEY_ACTIVITY ||--o{ SPACE_ACTIVITY_LINK : maps
```

## 도메인별 논리 스키마

| 도메인 | 엔터티와 주요 필드 | 제약 및 책임 |
| --- | --- | --- |
| Tenant | `tenant(id, slug, status)`, `tenant_config(tenant_id, version, brand, enabled_modules)`, `tenant_template` | slug 고유. 설정 게시 버전은 보존하고, 새 배정이 최신 설정을 참조한다. 공개 진입 조회는 허용된 브랜드 필드만 반환한다. |
| Identity & Access | `identity(id, issuer, subject, status)`, `membership(tenant_id, id, identity_id, role, revoked_at)`, `platform_role`, `invite(tenant_id, id, kind, target_ref, expires_at, consumed_at)`, `app_session(token_digest, scope, identity_id, tenant_id, membership_id, offer_id, offer_version, expires_at, revoked_at)` | 발급자·subject 고유. 기업별 활성 소속의 중복 방지. 초대·공급자 인증 증명·제안 만료는 독립. 세션은 플랫폼, 기업 포털, 지정 제안 중 한 범위만 가진다. 제한 세션은 해당 수신자/버전만 허용하며 전환 시 폐기한다. 인증 공급자 토큰·OTP 원문은 업무 표에 저장하지 않는다. |
| Employment | `hire(tenant_id, id, lifecycle_status, contact_ref)`, `hire_membership`, `hire_match_case`, `offer(tenant_id,id,hire_id,current_version,revision)`, `offer_version(tenant_id,offer_id,version,terms_ref,reply_deadline)`, `offer_attachment`, `offer_event`, `acceptance_evidence(tenant_id,id,hire_id,source,offer_ref,confirmed_by,confirmed_at)`, `activation(tenant_id,id,hire_id,acceptance_evidence_id,activated_at)` | 기업+입사자 연결 고유. 수락 근거는 내부 제안 버전 또는 외부 확인 중 하나만 참조한다. 제안별 내부 최종 수락은 한 건. 새 발행·연장·철회와 발송 시도는 이력을 남긴다. 정당한 수락 후 별도 활성화 근거로만 사용한다. |
| HR Administration | `checklist_item`, `checklist_result`, `document_requirement`, `document(tenant_id,id,hire_id,latest_received_version,latest_reviewable_version,latest_approved_version)`, `document_submission(tenant_id,document_id,version,object_id,checksum,scan_state)`, `document_review`, `resubmit_notice`, `contract_link`, `contract_confirmation` | 원문은 비공개 객체에 두고 버전과 해시를 연결한다. 검수자·입사자·요구 항목 모두 같은 기업 관계다. 계약은 링크·확인 상태만 관리한다. 서류/계약 승인형 활동 결과는 Learning Records와 같은 업무 트랜잭션에서 반영한다. |
| Learning Content | `education_source(tenant_id,id,version,classification,object_ref)`, `source_approval(tenant_id,source_id,source_version,revision,purpose,scope,revoked_at)`, `content`, `content_version`, `content_approval`, `content_publication`, `ojt_catalog(code)`, `tenant_ojt_content` | 편집·기업 승인·별도 게시가 각각 기록된다. 게시 기록은 같은 버전의 승인 근거를 참조한다. 카탈로그 28개는 공통 읽기 자료다. OJT-01/16/27도 기업의 게시된 실행 버전이 유효할 때만 진입·배정할 수 있다. |
| Journey & Assignment | `journey`, `journey_version`, `journey_stage`, `journey_activity(tenant_id,journey_id,journey_version,activity_id,required,release_rule,completion_rule,content_ref)`, `activity_prerequisite`, `assignment(tenant_id,id,hire_id,activation_id,journey_ref,config_version)`, `assignment_activity`, `assignment_change`, `retraining_task` | 게시와 배정은 분리한다. 최초 배정의 기업·입사자·활성화 관계를 FK로 검증하고 같은 입사 절차의 최초 배정 키에는 고유 제약을 둔다. 귀속 활동과 선행 활동은 동일 여정 버전에 속한다. 배정은 게시본·설정·필수 활동 집합을 고정한다. 변경은 대상·사유·전후 버전을 남기며 재이수는 별도의 기한·콘텐츠 버전을 갖는다. |
| Learning Records | `checkpoint(tenant_id,assignment_id,assignment_activity_id,revision,saved_state)`, `learning_attempt`, `completion(tenant_id,assignment_id,assignment_activity_id,completed_at,evidence_ref)`, `retraining_completion(tenant_id,retraining_task_id,completed_at)` | 기본 활동 완료는 기업+배정+배정 활동당 한 건. 별도 재이수 키는 기본 분모·분자에 합산하지 않는다. 활동과 배정 FK는 같은 배정에 고정한다. A/B/C 승인 완료 규칙은 서버만 평가한다. 관리자 미리보기와 이동은 이수 쓰기 권한이 없다. |
| Virtual Space & Guide | `space_version`, `space_zone`, `space_object`, `space_activity_link`, `guide_config` | 공간·오브젝트·활동 연결은 배정의 공간/여정 버전으로 검증한다. 사용자별 해금은 인가, 공개, 같은 배정의 이수에서 계산한다. 클릭 이동·경로·동행 동의는 UI 세션 상태로 관리하며 Guide 이벤트에 이수 권한을 주지 않는다. |
| Audit & Security | `tenant_audit`, `platform_security_event`, `idempotency_record`, `outbox`, 목적별 `job`, `job_attempt` | 감사는 상관 ID, 행위자, 대상, 결과와 시각을 최소한으로 남긴다. 큐·시도에는 자료 분류, 식별자와 승인 개정 정보만 보관한다. 플랫폼 미식별 감사와 확인된 기업 감사는 서로 다른 범위다. |

## 경합과 데이터 불변 조건

| 명령 | 원자적 처리 및 복구 |
| --- | --- |
| 로그인 전환·회수 | 제한 세션을 소비하고 별도 포털 세션을 발급한다. 활성화와 최초 배정·감사를 한 트랜잭션에 둔다. 회수는 현재 소속·인가 개정과 세션 범위를 갱신한다. 기업 A만 회수할 때 B는 유지한다. 전체 계정 회수는 모든 보호 요청·재발급을 차단한다. 이미 폐기된 자격증명으로 멱등 결과를 읽을 수 없다. |
| 발행·수락·연장·철회 | 같은 제안 상위 행을 직렬화 지점으로 사용한다. 잠금을 얻은 뒤 기업·예상 버전과 개정·현재 상태·서버 시각을 확인한다. 수락은 유효 시점의 버전을 바꾸지 않는다. 먼저 성공한 명령 뒤 나머지는 최신 상태로 재판정한다. 수정본 발행과 구 미수락본 무효화·발송 작업 등록은 원자적이다. 발송 성공/실패는 별도로 기록한다. 수락 후 조건 변경은 수락본을 덮지 않는 별도의 이력이다. |
| 업로드·검사·검수 | 예약은 포인터를 바꾸지 않는다. 격리 객체 확인과 접수·스캔 작업 등록이 커밋될 때 최신 접수본을 단조 증가시킨다. 검사 통과 객체·해시 확인 후 검수 가능본을 단조 증가시킨다. 각 포인터는 `(tenant_id, document_id, version)` FK다. 승인/보완은 `선택본 = 최신 접수본 = 최신 검수 가능본`이고 통과 상태일 때만 한다. 새 검사 실패는 기존 승인·이수를 되돌리지 않는다. 재제출 안내는 현재 실패 버전에만 기록하며 포인터·검수·이수를 변경하지 않는다. |
| 게시·배정·진도 | 유효한 필수 활동 1개 이상과 게시 버전 참조를 확인한다. 게시 중 승인·공개 철회와 경합하면 같은 근거를 재확인한다. 신규 배정의 필수 분모는 생성 시 고정하며 기존 버전과 분리한다. 예외 변경의 과거 이력은 보존한다. 현재 인정 이수 매핑 기준이 검토되기 전에는 구 배정과 새 분모를 임의 합산하지 않는다. |
| 일관된 활동 완료 | 공간과 일반 경로가 같은 배정 활동을 쓴다. 체크포인트는 예상 개정으로 갱신한다. 완료는 승인 규칙과 근거 저장이 성공할 때 고유 키로 한 번 확정하며 늦은 체크포인트·재시도·실패가 완료를 되돌리지 않는다. 계약 링크 방문·공간 도착은 이수 근거가 아니다. |
| 감사 및 외부 작업 | 업무 상태·성공 감사·outbox를 함께 커밋한다. 거부·충돌·롤백은 검증된 기업 범위 또는 제한된 플랫폼 범위에 별도 append-only 기록한다. AI 작업 등록과 승격은 송신 허가가 아니다. [송신 관문](ARCHITECTURE.md#ai-송신-직전의-승인과-철회)과 #33 실증이 선행되며 외부 네트워크 동안 DB 트랜잭션·잠금을 보유하지 않는다. 불명 시도는 자동 재전송하지 않는다. |

### 경합 처리에 필요한 업무 키

| 경계 | 저장 제약 및 판정 |
| --- | --- |
| 세션과 회수 | 동일 기업 명령은 `identity_id`와 `membership_id`를 함께 확인한다. 변경 명령의 인가와 회수 명령은 같은 현재 인가 상태로 순서를 판정한다. 기업 A의 소속 변경은 기업 B의 상태를 바꾸지 않는다. 전체 비활성화는 신원 상태로 모든 기업과 플랫폼을 차단한다. 폐기된 세션은 멱등 결과에 대한 읽기 권한을 주지 않는다. |
| 제안별 수락 | `acceptance_evidence`의 내부 수락 근거는 `(tenant_id, offer_id, version, hire_id)`로 대상에 귀속시키고 하나의 제안에 내부 최종 수락을 한 건만 허용한다. 같은 제안 행의 개정을 조건으로 발행·회신·연장·철회를 판정한다. 작성 중 버전은 회신 가능한 현재 버전과 분리한다. |
| 최신 실패본 재제출 | `resubmit_notice`는 `(tenant_id, document_id, failed_submission_version)`에 귀속된다. 최초 안내와 발송·표시용 outbox를 원자적으로 등록하고 이 논리 키의 동시·중복 요청은 기존 결과 한 건으로 수렴한다. 새 접수로 현재 버전이 바뀌면 오래된 안내 생성은 거부한다. 안내는 `document_review`와 별도이며 3포인터와 이수는 변경하지 않는다. |
| 플랫폼 PA-05 | 초안 쓰기는 인가된 대상 기업이 고정된 쓰기 경로로만 허용한다. 초안 행의 임의 상태 값 갱신으로 승인·게시를 만들 수 없으며, 승인·게시 근거 레코드의 쓰기 역할을 분리한다. HR 테이블은 플랫폼 역할에 권한을 부여하지 않는다. |

## DB 역할, 수명과 변경 절차

| 역할 | 허용 | 차단 |
| --- | --- | --- |
| 테넌트 API | 서버 검증이 끝난 기업을 업무 트랜잭션 로컬 문맥으로 설정하고, RLS의 행 범위와 API의 객체 인가를 함께 적용 | 누락·타 기업 문맥, 운영자 권한 전환, 스키마 소유·`BYPASSRLS`, 브라우저 Data API |
| 플랫폼 API | 별도 풀·비소유자·`NOBYPASSRLS`. PA-01/02의 제한된 기업 목록/생성, PA-03~06의 승인된 기업별 설정·초안·초대 | 전역 범용 업무 접근, HR/제안/제출본 GRANT, PA-05 승인·게시. 초안 작성의 DB 역할에는 승인·게시 표 쓰기 권한을 주지 않는다. |
| 파일·메일·AI 작업자 | 목적별 DB 역할·자격증명. 검사기는 배정 객체·검사 결과, 메일은 발송 작업, AI는 승인 교육자료 참조와 생성 초안 | AI·메일의 HR 원문과 전역 서비스 키, AI의 승인 개정·소속 변경 및 게시 권한, 작업자 간 역할 상속 |
| 감사·마이그레이션 | 감사 추가·조회·스키마 배포 역할을 분리 | 업무 API의 감사 조회/삭제·DDL·소유자 권한. 비상 복원 경로는 별도 승인·감사 |

민감 원문·제안 내용·연락처·인증 자료는 목적별로 분리한다. 원문 및 이전 버전의 조회는 현재 인가·보존 조건을 적용한다. 파기·회수 시 객체와 캐시, 백업 복원 후 파기/회수 원장 재적용을 확인한다. 파기 후 허용된 최소 증빙만 남긴다. 실제 기간·처리국·파기 승인권한은 #33 및 파일럿 검토 대상이다.

구현 착수 후 배포 역할로 FK·고유 제약·권한·RLS를 함께 검증한다. 순서는 기업/신원 → 제안·서류·자료 → 여정·배정 → 이수·감사/작업자 연결이며, 참조가 있는 데이터는 일괄 삭제나 ID 재사용을 피한다. 기업 포함 FK, 누락된 인가 문맥, 복원·마이그레이션 및 동일 풀의 커밋/롤백 후 격리는 합성 데이터로 시험한다. 물리 마이그레이션, 인덱스 실측·운영 권한은 구현 및 #33 검토 시 확정한다. [PostgreSQL 제약](https://www.postgresql.org/docs/17/ddl-constraints.html) · [행 보안](https://www.postgresql.org/docs/17/ddl-rowsecurity.html)

## 검토 및 구현 관문

모델 구조는 FR-001~048, NFR-001~008 및 BR-01~14를 [API 추적표](API_SPEC.md#요구사항과-검증-추적)에 연결한다. 책임 분장·검토자는 팀 지정 대기다. 보존 기간, 인증 수명, 중복 병합 기준, 수락 후 조건 변경의 승인 절차, 예외 배정 이수 인정 및 실제 호스팅/송신 검증을 각각 해당 Issue에서 확정한다. [보안 #33](https://github.com/preon-team/preon/issues/33) · [QA #35](https://github.com/preon-team/preon/issues/35)
