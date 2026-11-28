# PreOn Core API 상세 설계

**Draft · 2026-11-28 · 기준 main `850bdabc7a9d604e5ecb3fb06c65df579fd95300`.** Codex 초안 · 팀 승인 및 독립 검토 대기. [Issue #31](https://github.com/preon-team/preon/issues/31) · [아키텍처 #54](https://github.com/preon-team/preon/pull/54) · [데이터 모델](ERD.md) · [기능명세](../02-product/FEATURE_SPEC.md) · [접근 흐름](../03-design/USER_FLOW.md)

Phase 1의 동일 출처 서버 API 초안이다. 아래 경로·필드·오류 코드는 설계 이름이며 구현과 전송 보안 실증은 후속이다. 주요 정책 및 기술 승인 상태는 [제품 원장](../06-decisions/PRODUCT_DECISIONS.md)과 [ADR-001](../06-decisions/ADR-001-core-stack.md)을 따른다. #23의 선행 팀 검토를 확인한 뒤 계약을 확정한다.

## 공통 요청과 응답

- 경로 표의 `A`는 `/api/v1`, `T`는 `/api/v1/tenants/{tenantId}`다. 브라우저의 기업 식별자는 후보일 뿐이다. Fastify가 현재 세션과 기업·행위·객체 관계를 확인하고 검증된 문맥만 DB에 사용한다.
- 성공은 단건 JSON 또는 `{ items, nextCursor }` 목록이다. 생성은 `201`, 비동기 접수/스캔·발송·생성은 `202`와 상태 조회 참조를 돌려준다. 상태 응답은 접수와 처리 완료를 구분한다. 리스트의 커서는 같은 기업·정렬·필터에 귀속된다. 서버 UTC 시간을 반환하고 원문·스토리지 경로·인증 토큰은 응답 필드를 허용한 경로에서만 다룬다.
- 상태 변경마다 예상 `revision` 또는 도메인 버전을 필요한 곳에 받는다. 재시도 가능한 쓰기는 `Idempotency-Key`를 사용한다. 동일 기업·주체·명령 유형·논리 요청 키와 정규화한 요청 지문이 일치하면 인가를 다시 검사한 뒤 기존 응답/작업 참조를 돌려준다. 값이 다르면 `409 idempotency_conflict`다. 최초 요청이 처리 중이면 새 작업을 만들지 않는다. DB 상태 변경·감사·키 저장을 원자화하며 기간을 넘긴 요청도 업무 고유키로 재검증한다.
- 비정상 응답은 `application/problem+json` 형식의 `type`, `title`, `status`, `code`, `correlationId`를 사용한다. `detail`은 안전한 문구만 허용한다. 권한 밖 객체나 다른 기업 객체는 존재 여부를 노출하지 않는다. [HTTP 상태](https://www.rfc-editor.org/rfc/rfc9110.html) · [Problem Details](https://www.rfc-editor.org/rfc/rfc9457.html)

| HTTP / 코드 초안 | 해석 및 클라이언트 조치 |
| --- | --- |
| 400 `invalid_request` / 422 `validation_failed` | 구문·형식 오류 또는 형식은 맞지만 허용 범위·업무 입력 조건 미충족. 허용된 필드 오류만 돌려준다. |
| 401 `session_required` / 403 `access_denied` / 404 `not_found` | 유효 세션 필요, 인가/CSRF 거부, 조회 권한 없는 대상의 존재 비노출. UI는 재인증 또는 허용 경로로 복구한다. |
| 409 `stale_version`, `invalid_state`, `idempotency_conflict` | 최신 상태를 다시 읽는다. 권한이 확인된 대상에 한해 현재 버전을 응답한다. 자동으로 새 버전에 쓰기를 재시도하지 않는다. |
| 413 `upload_too_large` / 415 `upload_type_unsupported` / 416 `range_not_satisfiable` | 현재 제한과 허용 파일/요청 범위를 사용자에게 안내한다. 파일 상세 검사는 대상 인가 후에만 응답한다. |
| 429 `rate_limited` / 503 `temporarily_unavailable` | 재시도 가능 시각을 확인한다. 호출 결과를 모르면 같은 키로 조회하고, 불명 외부 AI 작업은 자동 재전송하지 않는다. |

## 인증과 권한

- 보호 브라우저 요청은 서버 발급 불투명 세션 식별자를 `HttpOnly; Secure; SameSite=Lax` 쿠키로 사용한다. 변경 요청은 Origin과 CSRF 증명을 검증한다. 인증 전 OTP 요청·증명 교환도 Origin 검증·짧은 챌린지·속도 제한을 적용하고 초대 존재를 인증 전 응답으로 노출하지 않는다. 공급자 증명은 서버에서 처리한다.
- 제한 세션은 특정 기업·제안·수신자·버전의 본문, 허용 첨부와 회신만 허용한다. 수락과 별도 활성화가 필요하다. 활성화 후 제한 세션을 폐기하고 새 기업 세션을 발급한다. 활성화 응답 유실은 별도 유효 인증으로 복구하며 이전 제한 세션에 다시 권한을 주지 않는다.
- 기업 회수는 해당 기업의 현재 소속과 세션 범위에 반영하고 다른 기업에는 전파하지 않는다. 전체 계정 회수는 모든 보호 요청·재발급을 차단한다. 플랫폼 전체 계정 회수의 승인자·침해 대응 절차 및 관리자 인증 강화는 #33과 검토한다.
- 제한 파일, HR 서류와 민감 응답은 `private, no-store`를 적용한다. 파일은 Fastify 중계 경로에서 GET/Range의 각 전송 시작 직전에 권한을 재검사하고, 이미 진행 중인 스트림의 중단 조건은 #33 증거를 따른다. 브라우저용 원본 서명 URL은 발급하지 않는다.

지정 제안의 `T/offer-session/*`에서는 경로의 `tenantId`가 세션에 고정된 기업과 일치해야 한다. 유효한 제한 세션의 문맥 불일치는 대상 조회·기업 문맥 바인딩 전에 `403 access_denied`로 거부하며 객체 존재 여부를 표시하지 않는다. [세션 범위 제약](ERD.md#세션-해석과-범위-제약)

## 리소스와 명령

표의 모든 명령은 대상 기업과 객체 인가를 전제로 한다. `E`는 활성 입사자 본인, `C`는 현재 기업의 권한 있는 관리자, `P`는 확인된 플랫폼 운영자, `O`는 지정 제안의 제한 세션이다. API가 호출할 내부 작업자 명령은 브라우저에 개방하지 않는다.

| 계약 | 경로와 요청 | 권한 및 주요 응답 |
| --- | --- | --- |
| 기업 생성·전입 | `GET A/platform/tenants`, `POST A/platform/tenants`, `GET A/entry/{slug}` | P의 목록·생성만 전역 운영 메타데이터를 다룬다. 공개 진입은 브랜드 표시 필드만 반환한다. |
| 기업 초기 구축·설정 | `GET/PATCH T/settings`, `GET/POST T/templates`, `POST T/setup-drafts`, `POST T/invites` | C 또는 해당 구축 권한이 있는 P. PA-03~06에서 T의 기업 문맥 필수. PA-05는 초안만 편집한다. 모듈 변경은 새 배정 기준을 갱신한다. 관리자 초대와 입사자 초대는 권한 및 대상 종류를 따로 검증한다. |
| 운영·관리자 조회 | `GET T/administrators`, `GET T/administrator-invites`, `GET T/platform/operational-status` | CA-25는 C의 해당 기업 관리자 관리 권한을 검사하고 허용된 계정·초대 상태만 반환한다. PA-07은 해당 기업의 P만 상태·정제된 오류 요약을 받으며 HR·제안·교육 원문과 고객자료는 반환하지 않는다. |
| 인증/활성화/회수 | `POST A/auth/challenges`, `POST A/auth/exchange`, `GET A/session`, `POST A/session/logout`, `POST T/activation`, `POST T/members/{id}/revoke` | 챌린지 요청은 후보 기업과 초대 증빙을 검증해 최소 응답을 돌려준다. 교환은 제한/정식 범위를 서버에서 결정한다. 활성화는 검증된 내부 수락/외부 수락 근거가 있어야 한다. 기업 관리자 회수는 T에만 적용한다. |
| 전체 계정 회수 | `POST A/security/identities/{id}/revoke` | 침해 대응 권한과 강화 인증을 확인한 승인된 운영 경로만 사용한다. 일반 P 구축 역할과 C의 기업별 회수 경로에는 이 권한을 주지 않는다. 앱 인가 변경 커밋부터 전체 기업/플랫폼 보호 요청과 새 세션을 차단한다. 공급자 세션 폐기는 별도로 추적하고 실패해도 앱 차단은 유지한다. 승인자·운영 절차는 #33 확정 전까지 잠정이다. |
| 인증 이메일 변경 | `POST A/account/email-changes`, `POST A/account/email-changes/{id}/confirm` | 활성 본인의 재인증과 인증 공급자가 확인한 변경 증명이 모두 필요하다. 확인 전에는 기존 주소를 유지한다. 같은 공급자 subject에 연결된 내부 신원·소속·입사자 키와 이수/행정 이력은 유지한다. 요청/증명은 신원·새 주소·만료에 귀속하고 일회용으로 처리한다. 다른 계정과 주소가 겹치면 자동 연결하지 않는다. 세부 증명 교환·재발급은 #33 검토 대상이다. |
| 합격자/외부 수락 | `GET/POST T/hires`, `GET/PATCH T/hires/{id}`, `POST T/hires/{id}/external-acceptance`, `POST T/hire-match-cases/{id}/resolve` | C. 내부 입사자 ID가 이메일과 독립이며 중복 의심은 관리자 확인을 거친다. 외부 수락 증거가 확인되더라도 활성화는 별도다. |
| 제안 작성·회신 | `GET/POST T/hires/{id}/offers`, `POST T/offers/{id}/versions`, `POST T/offers/{id}/actions/{action}`, `GET T/offer-session/offer`, `POST T/offer-session/replies`, `GET T/offer-session/attachments/{id}`, `GET T/offers/{id}/versions/{version}/attachments/{attachmentId}/file`, `POST T/offers/{id}/versions/{version}/attachments`, `PUT T/offers/{id}/versions/{version}/attachments/{attachmentId}/file` | C의 발행·연장·철회·재발송 명령은 예상 버전을 받는다. O의 회신은 지정 제안·버전에 한한다. 발송 실패·거절·문의·만료를 구분하고, 정상 수락한 버전은 기한 경과나 이후 수정으로 변경하지 않는다. 첨부는 격리·검사 후 현재 인가를 받은 C와 해당 기수락 제안의 본인 E, 지정 제안에 제한된 O가 각 경로로 중계받는다. 원문 URL은 발급하지 않는다. |
| 서류 요구 항목·보존 설정 | `GET/POST T/document-requirements`, `GET/PATCH T/document-requirements/{id}` | CA-08의 설정 권한을 가진 C가 항목명·필수 여부·기한·수집 안내·보존 정책 참조를 관리한다. 비활성화는 과거 제출·이력 삭제와 구분한다. 허용 보존 설정 값은 #33/파일럿 관문을 따른다. |
| 입사자 일정·알림 | `GET T/me/schedule`, `GET T/me/notifications`, `POST T/me/notifications/{id}/acknowledge` | EM-16의 E 본인과 현재 기업·배정 범위에 한한다. 이전 알림을 열 때도 연결 활동의 현재 권한과 공개 조건을 검사한다. 확인 상태는 활동 완료와 별도다. |
| 준비·일정·계약 | `GET/PATCH T/preboarding-settings`, `GET T/hires/{id}/preboarding`, `POST T/hires/{id}/checklist/{itemId}/complete`, `POST T/hires/{id}/contract-confirmations` | 설정·체결 확인은 C, 화면 조회 및 허용 준비 항목 수행은 E/C 각각의 범위. 계약 방문·복귀는 완료와 별개다. 미션 일정과 안내는 배정 기준으로 표시하며 발송 옵션은 팀 검토 대상이다. |
| 서류 접수·검수 | `GET T/hires/{id}/documents`, `POST T/documents/{id}/submissions`, `PUT T/documents/{id}/submissions/{version}/file`, `GET T/documents/{id}/submissions/{version}/file`, `POST T/documents/{id}/reviews`, `POST T/documents/{id}/resubmit-notices` | E 본인 제출 및 허용 원문 조회, C 지정 범위 조회·검수·재제출 안내. 같은 기업이라도 검수 대상 범위에 포함되지 않은 C의 보호 바이트는 0이다. 예약 뒤 파일을 서버에 중계하며 검사 통과 전 원문 접근 차단. 승인·보완은 최신 정상본, 별도 안내는 현재 최신 검사 실패본 대상. |
| 소스·AI 작업·게시 | `GET/POST T/education-sources`, `PUT T/education-sources/{id}/versions/{version}/file`, `POST T/education-sources/{id}/approvals`, `POST T/education-sources/{id}/revoke`, `POST T/generation-jobs`, `GET T/generation-jobs/{id}`, `GET/POST T/content`, `PATCH T/content/{id}/versions/{version}`, `POST T/content/{id}/versions/{version}/approve`, `POST T/content/{id}/versions/{version}/publish` | C 중 각각의 자료 승인·생성·게시 권한을 확인한다. 등록·생성은 HR 원문을 받지 않는다. 승인과 게시는 독립 요청이다. 작업 API에 외부 송신 직접 진입점이 없다. |
| 여정·배정·재이수 | `GET/POST T/journeys`, `PATCH T/journeys/{id}/versions/{version}`, `POST T/journeys/{id}/versions/{version}/publish`, `GET T/assignments/{id}`, `POST T/assignments/{id}/changes`, `POST T/assignments/{id}/retraining-tasks` | C가 편집·게시 및 사유 있는 예외 변경·별도 재이수를 요청한다. 필수 0이면 게시 금지. 변경 권한과 진도 이관 기준 확정 전 예외 버튼/명령은 활성화하지 않는다. 조회는 E 본인 또는 C 허용 대상. |
| 활동·공간·운영 | `GET T/assignments/{id}/activities/{activityId}`, `PUT T/assignments/{id}/activities/{activityId}/checkpoint`, `POST T/assignments/{id}/activities/{activityId}/attempts`, `POST T/retraining-tasks/{id}/attempts`, `GET T/assignments/{id}/space`, `GET/PATCH T/space-settings`, `GET/PATCH T/guide-settings`, `GET T/operations/overview`, `GET T/operations/progress` | 공간·일반 경로는 같은 배정 활동과 서버 A/B/C 완료 판단을 사용한다. 활동 조회는 공개 콘텐츠와 사용자에게 공개된 피드백만 반환하며 서버의 평가 조건·정답 키를 노출하지 않는다. 활동 시작/쓰기 인가와 공개·선행 조건을 확인한다. 완료 후 복습도 현재 권한을 확인한다. 이동·Guide 동행은 동의/중단을 다루는 UI 상태다. 운영자는 허용 기업 집계만 받는다. |
| OJT 카탈로그 | `GET T/ojt-catalog` | 28개와 기업별 실행 가능 여부를 구분한다. `T/content`에서 기업 콘텐츠 버전에 카탈로그 코드를 연결한다. OJT-01/16/27은 유효한 게시본이 있을 때 기존 여정 활동 계약으로 배정한다. |

## 대표 요청과 경합 복구

| 명령 | 입력과 응답 예시(필드) | 순서·실패 기대 |
| --- | --- | --- |
| 제안 답변 | `{ offerVersion, expectedRevision, action }` → `{ offerVersion, acceptanceStatus, acceptedAt }`; 문의는 제한된 메시지 필드 | 만료·철회·교체된 버전은 `409` 뒤 최신의 허용 상태를 읽는다. 동일 인가된 정상 수락은 결과 한 건. 응답에 조건 원문 또는 다른 대상 정보는 포함하지 않는다. |
| 제안 첨부 발행·중계 | C의 발행 요청은 제안 개정과 첨부 집합을 같은 경계에서 검증한다. 해당 버전의 첨부가 접수 대기·검사 중 또는 실패라면 `409 invalid_state`로 차단한다. | 발행 상태와 발송 작업을 만들지 않는다. 검사 전/실패 파일의 다운로드는 금지한다. 해당 기업의 권한 있는 C, 기수락 제안의 본인 E, 지정 제안의 O는 현재 인가와 통과한 객체를 확인한 뒤에만 중계한다. |
| OJT 콘텐츠 연결·배정 | 여정 활동의 `{ ojtCode, contentId, contentVersion }`은 `T/content`로 작성·승인·게시한 같은 기업 콘텐츠 버전의 `tenant_ojt_content` 매핑을 참조한다. 작성/검토·게시와 실제 배정에서 현재 자격을 다시 확인한다. | 권한 내 조회가 가능하지만 미게시·미준비 또는 Phase 1 비대상이면 `422 ojt_not_assignable`. 권한이 회수된 확인 가능한 대상은 `403 access_denied`, 공개할 수 없는 타 기업 버전은 `404 not_found`. 실패 시 활동을 실행 대상으로 반영하거나 필수 분모에 포함하지 않는다. |
| CA-10 검수 | `{ submissionVersion, decision, reason }` → `{ reviewedVersion, reviewStatus, approvedVersion }` | 같은 서류의 최신 접수본·검수 가능본과 모두 일치해야 한다. 최신본이 검사 대기/실패이면 v1 검수는 `409 stale_version` 또는 `409 invalid_state`. |
| CA-10 재제출 안내 | `{ failedSubmissionVersion, reasonCode }` → `{ noticeId, failedSubmissionVersion, status }` | 권한 있는 C가 현재 최신 실패 접수본을 대상으로 요청한다. 동일 요청은 안내 한 건, 새 접수 후 오래된 요청은 `409`. EM-08/09의 상태는 보안 검사 원문 없이 갱신한다. |
| 활동 응답 저장 | `{ contentVersion, expectedRevision, answer }` → `{ checkpointRevision, completed, completedAt }` | 일반·공간 경합에도 배정 활동 완료 한 건. 저장 실패는 완료 처리하지 않고 마지막 성공 지점에서 복구한다. 미리보기에는 실제 쓰기 엔드포인트 호출 권한이 없다. |
| AI 생성·철회 | `{ sources: [{ sourceId, version }], contentType }` → `202 { jobId, state }`; 자료 승인 철회는 별도 관리 권한 | 작업 임대/DB 상태는 실제 송신 증거로 표시하지 않는다. 철회 커밋이 첫 자료 전송 인계보다 빠르면 송신 0바이트, 먼저 송신했다면 응답 폐기와 추가 송신 차단. 불명 상태에는 자동 재시도하지 않는다. [#33 검증 관문](ARCHITECTURE.md#ai-송신-직전의-승인과-철회) |

## QA·보안과 맞춘 판정 계약

| 상황 | 정책과 API 판정 | 저장·보안 관찰 결과 |
| --- | --- | --- |
| 기존 세션으로 재접근 | 세션 만료·폐기·누락은 `401 session_required`. 유효한 인증에서 현재 역할·기업 소속 권한이 없는 요청은 `403 access_denied`. 호출자에게 공개할 수 없는 기업/객체의 존재는 `404 not_found`의 같은 응답 형태로 숨긴다. | 세 경우 모두 보호 본문·파일 0바이트. 기업 A만 회수하면 유효한 B 요청은 계속 성공하고 전체 회수면 둘 다 차단한다. “회수 시험은 무조건 403” 대신 테스트의 인증·대상 전제에 맞춰 검증한다. |
| 플랫폼 설정 및 PA-05 | 전역 목록·생성은 PA-01/02만 허용한다. PA-03~06은 인가된 기업이 있어야 한다. PA-05 승인과 게시 요청은 각각 직무 권한에서 거부한다. | 서버 문맥 없는 쓰기·교차 기업 FK는 DB에서도 거부한다. HR 테이블에는 직접 권한이 없으며 구체 DB 오류는 감사에만 사용한다. |
| 최신 실패본 안내 | 유효한 검수자가 현재 검사 실패 접수본을 대상으로 안내한다. 신원과 대상 확인 후 예상 버전 불일치는 `409 stale_version`, 현재 실패 상태가 아니면 `409 invalid_state`. 같은 실패 버전이 여전히 최신일 때 인가된 재시도는 기존 `noticeId`를 반환한다. 새 접수 후에는 이전 안내의 재시도도 `409 stale_version`으로 처리하며 기존 이력은 유지한다. | 원문을 반환하지 않으며 안내·작업을 한 건만 기록한다. 세 포인터·판정·이수는 그대로다. 응답과 감사는 원문 없이 처리 결과만 남긴다. |
| AI 송신 우선순위 | 최종 DB 인가 확인과 `202` 접수는 첫 자료 전송과 별개다. 승인 철회·회수가 먼저 커밋되면 합성 수신기 자료 0바이트, 인계가 먼저면 철회 후 응답 폐기와 새 송신 차단을 기대한다. | 외부 DNS·TCP·TLS·HTTP 쓰기와 응답 대기 동안 DB 트랜잭션·행 잠금·잠금용 연결을 유지하지 않는다. 관문 소유권 상실, 지연·백프레셔, 재시작 또는 불명 결과를 별도로 시험하고 입증 전에는 실자료 전송을 차단한다. |

이 판정은 [#56 QA 재검토 대상](https://github.com/preon-team/preon/pull/56#issuecomment-7238758436)의 TC-PROV-02/03/05/07/08과 [#58 보안 재검토 대상](https://github.com/preon-team/preon/pull/58#issuecomment-7238758805)의 SEC-V02/03/05/06에 연결한다. 단일 HTTP 코드 여부와 중복 요청의 기존 결과 반환은 테스트 입력의 권한 상태·예상 버전·멱등 키를 분리해 확인한다.

## 요구사항과 검증 추적

아래 ID는 기존 기획·QA의 연결 대상이다. 표의 검증은 후속 실행 계획이며 실제 제품이 통과한 결과는 아니다. 경합은 시간 지연 추측 대신 통제된 배리어·DB 관찰·합성 수신 결과로 재현한다.

| 흐름 | 연결 기능 | 확인할 계약 및 기존 E2E |
| --- | --- | --- |
| UF-01 | FR-001, FR-004, FR-006, FR-007, FR-029, FR-030, FR-035, FR-043 | 플랫폼 전역/기업별 권한·초안 전이, TC-E2E-01 |
| UF-02 | FR-002, FR-003, FR-004, FR-005 | OTP·제한 세션·역할, TC-E2E-03/04 |
| UF-03 | FR-009, FR-010, FR-011, FR-012 | 회신·첨부 검사·버전 교체·철회 경합, TC-E2E-03/04 |
| UF-04 | FR-005, FR-013, FR-021 | 외부 수락 근거와 한 건 배정, TC-E2E-04 |
| UF-05 | FR-014, FR-015, FR-016, FR-017 | CA-08 서류 설정·서류 3포인터·검사 실패 안내·지정 검수자 인가, TC-E2E-05 |
| UF-06 | FR-018, FR-019, FR-024 | 관리자 확인·진도 한 번, TC-E2E-06 |
| UF-07 | FR-036~FR-042, FR-047, FR-048 | 승인·게시 분리, AI 송신 경합, OJT 배정 자격, TC-E2E-02/13 |
| UF-08 | FR-006, FR-008, FR-020~FR-027, FR-042 | 필수 0 차단·버전·모듈 보존, TC-E2E-11/12 |
| UF-09 | FR-022~FR-038, FR-048 | 동행 동의·중단과 같은 활동 ID, TC-E2E-07 |
| UF-10 | FR-024~FR-028, FR-036~FR-038 | 일반 경로의 동일 이수·동시 완료, TC-E2E-08 |
| UF-11 | FR-023~FR-027, FR-031~FR-034, FR-046 | 공개·해금·현재 권한, TC-E2E-09 |
| UF-12 | FR-004, FR-042, FR-044, FR-045 | 허용 집계·분모·재이수 분리, TC-E2E-10/13 |
| UF-13 | FR-005, FR-026, FR-046 | 회수 범위·재접속, TC-E2E-09 |

| 비기능·규칙 | 계약 검토 및 증거 |
| --- | --- |
| NFR-001, NFR-002 · BR-01~BR-03 | 쿠키 전환·기업 A/B 회수·전체 회수, DB/API의 플랫폼 및 테넌트 부정 인가. #56 TC-PROV-01/02/03, #58 SEC-V01/02/03. |
| NFR-003 · BR-08 | 격리·검사·검수·프록시·Range·실패 안내. #56 TC-PROV-05/06, #58 SEC-V04/05. |
| NFR-004 · BR-07, BR-13 | 승인 개정, 승인 후 별도 게시, 첫 송신·철회 경합 및 작업자 자격증명. #56 TC-PROV-07/08, #58 SEC-V06/07. |
| NFR-005, NFR-006 · BR-10 | 성공 감사 원자성, 독립 실패 감사, 실패·보호된 복구. #56 TC-PROV-04, #58 SEC-V08/11. |
| NFR-007, NFR-008 · BR-04~BR-06, BR-09, BR-11, BR-12, BR-14 | 필수 분모·과거 이수·별도 재이수 보존, UI 오류 복구 및 접근성, 권한/공개 조건별 탐색, 파일럿의 데이터 승인 관문. #35·#37 및 기존 E2E. |

#58과 #56은 이 명세의 권한·입출력·상태 전이를 각자의 보안·QA 문서에 연결한다. #31은 엔드포인트의 실제 API 스키마, 계약 시험과 마이그레이션을 작성할 구현 순서를 검토 후 확정한다. [보안 #33](https://github.com/preon-team/preon/issues/33) · [QA #35](https://github.com/preon-team/preon/issues/35) · [출시 검토 #37](https://github.com/preon-team/preon/issues/37)
