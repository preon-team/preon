# 독립 관리자 서류 검수(CA-02 · CA-10) 실험 미리보기

PR #63(`src/experience/`, `src/main.tsx`, `README.md`) 및 공유 파일과 충돌하지 않도록 별도 진입점(`review-desk.html`)으로 분리한 Company Admin 서류 검수 흐름 실험입니다.

## 실행 및 검증 방법

```bash
cd experiments/design-system
npm ci --engine-strict
npm run build
node verify-review-desk.mjs
```

로컬 미리보기 실행 후 `/review-desk.html#CA-02` 또는 `/review-desk.html#CA-10`으로 진입합니다.

## 검증 범위 (100% 합성 데이터 · 메모리 Mock)

- **권한·격리 계약([API 명세](../../docs/04-engineering/API_SPEC.md))**: 회수 세션 `401 session_required`, 동일 기업 비지정 관리자(`document_reviewer_scope` 미포함) 목록 0건(메타데이터 비열거) 및 직접 접근 `403 access_denied`(보호 바이트 0), 타 기업 목록 격리 및 직접 접근 `404 not_found`(존재 비노출), 기업 A/B 독립 상태 분리.
- **3포인터·단일 버전 판정 및 경합 복구**: `최신 접수본` · `최신 검수 가능본` · `승인본` 분리 표시, 동일 제출본의 1회 판정 고정(같은 멱등 키 재시도만 기존 결과 반환, 새 키의 상반·중복 재판정은 `409 invalid_state` 차단, 입사자 새 정상본 접수 시에만 검수 재개하며 기존 승인 이력·완료 미션 보존), `revision_requested`를 목록 `검수 가능` 필터에서 제외(`보완 대기` 분리), 검수 중 신규 접수 주입 시 `409 stale_version` 차단 후 최신 상태 재조회 복구, 페이로드 불일치 `409 idempotency_conflict`, 보완 사유 누락 `422 validation_failed`.
- **CA-10 최신 실패본 재제출 안내**: `scan_failed` 최신본에서 보안 검사 원문을 노출하지 않고 재제출 안내 발송(`noticeId` 멱등 수렴, 새 접수 후 구버전 안내 `409 stale_version`, 3포인터·승인본·이수 상태 불변).
- **접근성·반응형**: 키보드 탐색, `<Modal subMessage={null}>` 확인 및 `Escape` 닫힘, 1280px·390px·320px 가로 넘침 0건, 외부 네트워크 요청 0건.

## Mock과 제품 경계

- 본 미리보기는 브라우저 메모리 Mock과 100% 합성 데이터만 사용하며, 새로고침 시 상태가 초기화됩니다.
- 실제 제품 백엔드, 비동기 HTTP API, PostgreSQL RLS/`GRANT`, 비공개 Storage 중계, ClamAV 스캔은 연결되지 않습니다. 공식 개발 착수 `#34 NO-GO`, 팀 승인(`#3`·`#14`·`#23`·`#30`), `ADR-001 Draft / Proposed` 및 `PR #40` 배제 원칙을 그대로 유지합니다.
