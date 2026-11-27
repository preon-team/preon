# 요구사항 추적표

## 문서 관리
- 목적: 제품 기획 v0.3의 결정과 요구사항·화면·흐름·검증을 연결한다.
- 작성 책임자: 미정
- 검토자: 미정
- 상태: Draft / 팀 승인 대기
- 연결 문서 [의사결정](../06-decisions/PRODUCT_DECISIONS.md) · [PRD](PRD.md) · [기능명세](FEATURE_SPEC.md) · [비즈니스 규칙](BUSINESS_RULES.md) · [화면](../03-design/SCREEN_INVENTORY.md) · [흐름](../03-design/USER_FLOW.md)

## v0.3 결정과 수용 검증

화면 열은 영향받는 대표 화면을 가리킨다. 화면 인벤토리의 전체 FR 연결 정의는 기존 표를 따른다. 아래 Issue는 기존 검토 대상으로 연결했다.

| 결정 | 규칙·기능 | 대표 화면 | 사용자 흐름 | 수용 시나리오 또는 기술 근거 | 기존 업무 |
|---|---|---|---|---|---|
| PD-076 | BR-04, FR-006/021/025/027 | CA-23, CA-14, EM-03 | UF-05/08/10 | TC-E2E-08/11 | [#15](https://github.com/preon-team/preon/issues/15), [#16](https://github.com/preon-team/preon/issues/16), [#19](https://github.com/preon-team/preon/issues/19) |
| PD-077 | BR-12, FR-020/021/027 | CA-13, CA-14 | UF-08 | TC-E2E-12 | [#16](https://github.com/preon-team/preon/issues/16), [#19](https://github.com/preon-team/preon/issues/19) |
| PD-078 | BR-07, FR-041/042/045 | CA-17, CA-18, CA-22 | UF-07/12 | TC-E2E-13 | [#15](https://github.com/preon-team/preon/issues/15), [#16](https://github.com/preon-team/preon/issues/16), [#19](https://github.com/preon-team/preon/issues/19) |
| PD-079 | BR-11, FR-034/046 | EM-03, EM-05, EM-15 | UF-11/13 | TC-E2E-09 | [#16](https://github.com/preon-team/preon/issues/16), [#18](https://github.com/preon-team/preon/issues/18), [#22](https://github.com/preon-team/preon/issues/22) |
| PD-080 | FR-007/044, NFR-007 | CA-01, CA-24 | UF-01/12 | ELI 기본 UI 및 가상 브랜드 검증 | [#26](https://github.com/preon-team/preon/issues/26), [#30](https://github.com/preon-team/preon/issues/30) |
| PD-081 | FR-025/030/031/033 | EM-05, EM-06, CA-19 | UF-09/10 | SVG 클릭 이동 및 일반 화면의 단일 미션 검증 | [#22](https://github.com/preon-team/preon/issues/22), [#27](https://github.com/preon-team/preon/issues/27) |
| PD-082 | FR-028/032 | EM-04, EM-05 | UF-09 | 로컬 규칙·동행 동의/중단/목적지 재선택 검증. 실제 Guide 정책 검토 대기 | [#22](https://github.com/preon-team/preon/issues/22), [#27](https://github.com/preon-team/preon/issues/27) |
| PD-083 | FR-030, NFR-007 | EM-05 | UF-09 | SVG 소규모 표본. 실제 에셋과 기기 성능, Canvas·PixiJS 실측 대기 | [#22](https://github.com/preon-team/preon/issues/22), [#30](https://github.com/preon-team/preon/issues/30) |
| PD-084 | 설계 작업 환경, 직접 연결 FR 없음 | 적용 대상 없음 | 적용 대상 없음 | 격리 하네스 직접 실행 및 문서 조회 검증. 새 세션 자동 실행 대기 | [#26](https://github.com/preon-team/preon/issues/26), [#30](https://github.com/preon-team/preon/issues/30) |

PD-076~079는 사용자 확정, PD-080~084는 기술 채택 권장이다. 팀 승인, 제품 E2E 및 고객 검증은 대기하고 있다. REQ와 Discovery 가설의 공식 연결은 팀 검토 후 별도로 기록한다. [ELI 검증 보고서](https://github.com/preon-team/preon/blob/75d41754134ff29ea0a85f84f96a68311fee711f/docs/04-engineering/ELI_FEASIBILITY_REPORT.md) · [공간 검증 보고서](https://github.com/preon-team/preon/blob/75d41754134ff29ea0a85f84f96a68311fee711f/docs/04-engineering/VIRTUAL_SPACE_FEASIBILITY_REPORT.md) · [격리 데모 실행 안내](https://github.com/preon-team/preon/blob/75d41754134ff29ea0a85f84f96a68311fee711f/experiments/interaction/README.md)

## 필수 작성 항목
- ID 규칙: PROB-001, HYP-001, REQ-001, FR-001, EMP-001, ADM-001, NFR-001, TC-001, ADR-001
- 변경 시 영향받는 문서, 화면, 업무, 테스트 및 승인 확인

| 문제 | 검증 근거 | PRD | 기능 | 화면 | Figma | Issue | PR | 테스트 | 영향 및 상태 |
|---|---|---|---|---|---|---|---|---|---|
| PROB-001 | HYP-001 / 출처 | REQ-001 | FR-001 | EMP-001 | 미정 | 미정 | 미정 | TC-001 | 예시: 미확정 |

## 작성 예시
> 예시는 형식만 설명한다. 실제 내용과 요구사항은 조사 및 팀 승인 후 기록한다.

## 완료 및 승인 기준
- 필수 항목과 근거, 연결 문서를 작성하고 미확정 사항을 표시한다.
- 지정된 검토자가 검토하고 팀이 승인 여부를 기록한다.

## 전체 화면 추적표

[화면 상세](../03-design/SCREEN_SPEC.md) · [기능·규칙 원장](FEATURE_SPEC.md) · [13개 흐름](../03-design/USER_FLOW.md). UF에는 해당 흐름의 설정·복구를 지원하는 화면도 포함한다. BR은 해당 화면에서 특히 검사할 규칙이며 기업 격리 BR-01은 모든 보호 화면에 적용한다.

| 화면 | 기능 | 흐름 | 비즈니스 규칙 |
|---|---|---|---|
| [AU-01](../03-design/SCREEN_SPEC.md#screen-au-01) | FR-001, FR-002, FR-003, FR-007 | UF-02, UF-03, UF-04, UF-13 | BR-01, BR-02, BR-03, BR-10 |
| [AU-02](../03-design/SCREEN_SPEC.md#screen-au-02) | FR-002, FR-003, FR-004 | UF-02, UF-03, UF-04, UF-13 | BR-01, BR-02, BR-03 |
| [AU-03](../03-design/SCREEN_SPEC.md#screen-au-03) | FR-005, FR-013, FR-021 | UF-03, UF-04 | BR-02, BR-03, BR-04 |
| [AU-04](../03-design/SCREEN_SPEC.md#screen-au-04) | FR-002, FR-003, FR-004, FR-005, FR-006 | UF-02, UF-03, UF-04, UF-13 | BR-01, BR-03, BR-11 |
| [EM-01](../03-design/SCREEN_SPEC.md#screen-em-01) | FR-010, FR-011 | UF-02, UF-03, UF-04 | BR-01, BR-02, BR-03 |
| [EM-02](../03-design/SCREEN_SPEC.md#screen-em-02) | FR-005, FR-011, FR-012 | UF-03 | BR-02, BR-03 |
| [EM-03](../03-design/SCREEN_SPEC.md#screen-em-03) | FR-006, FR-008, FR-021, FR-022, FR-023, FR-025, FR-026, FR-027, FR-028, FR-034, FR-042 | UF-02, UF-03, UF-04, UF-05, UF-06, UF-08, UF-09, UF-10, UF-11, UF-12, UF-13 | BR-04, BR-05, BR-06, BR-07, BR-11, BR-12 |
| [EM-04](../03-design/SCREEN_SPEC.md#screen-em-04) | FR-008, FR-022, FR-023, FR-024, FR-025, FR-028 | UF-05, UF-06, UF-09, UF-10, UF-11 | BR-04, BR-05, BR-06, BR-11 |
| [EM-05](../03-design/SCREEN_SPEC.md#screen-em-05) | FR-025, FR-028, FR-029, FR-030, FR-031, FR-032, FR-034 | UF-09, UF-11, UF-13 | BR-04, BR-05, BR-06, BR-11 |
| [EM-06](../03-design/SCREEN_SPEC.md#screen-em-06) | FR-023, FR-024, FR-033, FR-034, FR-037 | UF-09, UF-11 | BR-05, BR-06, BR-07, BR-11 |
| [EM-07](../03-design/SCREEN_SPEC.md#screen-em-07) | FR-008, FR-014, FR-024, FR-026 | UF-05, UF-06 | BR-04, BR-05, BR-08 |
| [EM-08](../03-design/SCREEN_SPEC.md#screen-em-08) | FR-015, FR-016, FR-017 | UF-05 | BR-01, BR-04, BR-08 |
| [EM-09](../03-design/SCREEN_SPEC.md#screen-em-09) | FR-016, FR-017, FR-024 | UF-05 | BR-01, BR-05, BR-08 |
| [EM-10](../03-design/SCREEN_SPEC.md#screen-em-10) | FR-018, FR-019, FR-024 | UF-06 | BR-02, BR-05, BR-08 |
| [EM-11](../03-design/SCREEN_SPEC.md#screen-em-11) | FR-025, FR-033, FR-036, FR-037, FR-041 | UF-09, UF-10, UF-11 | BR-01, BR-06, BR-07 |
| [EM-12](../03-design/SCREEN_SPEC.md#screen-em-12) | FR-024, FR-025, FR-026, FR-036, FR-041 | UF-09, UF-10, UF-11, UF-13 | BR-05, BR-06, BR-07 |
| [EM-13](../03-design/SCREEN_SPEC.md#screen-em-13) | FR-024, FR-025, FR-026, FR-037 | UF-09, UF-10, UF-11, UF-13 | BR-05, BR-06, BR-07, BR-09 |
| [EM-14](../03-design/SCREEN_SPEC.md#screen-em-14) | FR-024, FR-025, FR-026, FR-038 | UF-09, UF-10, UF-11, UF-13 | BR-05, BR-06, BR-07, BR-09 |
| [EM-15](../03-design/SCREEN_SPEC.md#screen-em-15) | FR-027, FR-034, FR-042, FR-046 | UF-11, UF-13 | BR-04, BR-05, BR-06, BR-07, BR-11 |
| [EM-16](../03-design/SCREEN_SPEC.md#screen-em-16) | FR-008, FR-014, FR-017, FR-028 | UF-05, UF-08, UF-09, UF-10 | BR-01, BR-04, BR-08 |
| [EM-17](../03-design/SCREEN_SPEC.md#screen-em-17) | FR-003, FR-005 | UF-02, UF-13 | BR-01, BR-02, BR-11 |
| [CA-01](../03-design/SCREEN_SPEC.md#screen-ca-01) | FR-044, FR-045 | UF-02, UF-05, UF-12 | BR-01, BR-08, BR-09 |
| [CA-02](../03-design/SCREEN_SPEC.md#screen-ca-02) | FR-009, FR-013, FR-044 | UF-03, UF-04, UF-05, UF-12 | BR-01, BR-02, BR-03 |
| [CA-03](../03-design/SCREEN_SPEC.md#screen-ca-03) | FR-002, FR-005, FR-009, FR-013, FR-021, FR-044, FR-045 | UF-03, UF-04, UF-12, UF-13 | BR-01, BR-02, BR-03, BR-04, BR-11 |
| [CA-04](../03-design/SCREEN_SPEC.md#screen-ca-04) | FR-010, FR-012 | UF-03, UF-04 | BR-01, BR-02, BR-03, BR-04 |
| [CA-05](../03-design/SCREEN_SPEC.md#screen-ca-05) | FR-010 | UF-03 | BR-01, BR-02, BR-03 |
| [CA-06](../03-design/SCREEN_SPEC.md#screen-ca-06) | FR-010, FR-011, FR-012 | UF-03, UF-04 | BR-01, BR-02, BR-03 |
| [CA-07](../03-design/SCREEN_SPEC.md#screen-ca-07) | FR-008, FR-014 | UF-05, UF-06, UF-08 | BR-01, BR-04, BR-05 |
| [CA-08](../03-design/SCREEN_SPEC.md#screen-ca-08) | FR-015 | UF-05 | BR-01, BR-04, BR-08 |
| [CA-09](../03-design/SCREEN_SPEC.md#screen-ca-09) | FR-016, FR-017 | UF-05, UF-12 | BR-01, BR-05, BR-08 |
| [CA-10](../03-design/SCREEN_SPEC.md#screen-ca-10) | FR-016, FR-017, FR-024 | UF-05, UF-12 | BR-01, BR-05, BR-08 |
| [CA-11](../03-design/SCREEN_SPEC.md#screen-ca-11) | FR-018, FR-019 | UF-06 | BR-01, BR-02, BR-05, BR-08 |
| [CA-12](../03-design/SCREEN_SPEC.md#screen-ca-12) | FR-020, FR-021 | UF-08 | BR-01, BR-04, BR-12 |
| [CA-13](../03-design/SCREEN_SPEC.md#screen-ca-13) | FR-008, FR-020, FR-023, FR-024, FR-035 | UF-07, UF-08 | BR-04, BR-05, BR-07, BR-12 |
| [CA-14](../03-design/SCREEN_SPEC.md#screen-ca-14) | FR-006, FR-020, FR-021, FR-024, FR-025, FR-042 | UF-07, UF-08 | BR-04, BR-05, BR-06, BR-07, BR-12 |
| [CA-15](../03-design/SCREEN_SPEC.md#screen-ca-15) | FR-039 | UF-07 | BR-01, BR-07, BR-10, BR-13 |
| [CA-16](../03-design/SCREEN_SPEC.md#screen-ca-16) | FR-040 | UF-07 | BR-01, BR-07, BR-10, BR-13 |
| [CA-17](../03-design/SCREEN_SPEC.md#screen-ca-17) | FR-041, FR-042 | UF-07, UF-08 | BR-01, BR-07 |
| [CA-18](../03-design/SCREEN_SPEC.md#screen-ca-18) | FR-036, FR-037, FR-038, FR-040, FR-041, FR-042 | UF-07 | BR-01, BR-05, BR-07, BR-13 |
| [CA-19](../03-design/SCREEN_SPEC.md#screen-ca-19) | FR-030, FR-035 | UF-01, UF-08, UF-09 | BR-01, BR-04, BR-11 |
| [CA-20](../03-design/SCREEN_SPEC.md#screen-ca-20) | FR-025, FR-031, FR-032, FR-033, FR-035 | UF-08, UF-09, UF-11 | BR-04, BR-05, BR-06, BR-11 |
| [CA-21](../03-design/SCREEN_SPEC.md#screen-ca-21) | FR-026, FR-042, FR-045 | UF-12 | BR-01, BR-04, BR-07, BR-09 |
| [CA-22](../03-design/SCREEN_SPEC.md#screen-ca-22) | FR-024, FR-026, FR-027, FR-042, FR-045, FR-046 | UF-07, UF-12, UF-13 | BR-01, BR-05, BR-07, BR-09, BR-11 |
| [CA-23](../03-design/SCREEN_SPEC.md#screen-ca-23) | FR-006 | UF-01, UF-04, UF-08, UF-10 | BR-01, BR-04, BR-12 |
| [CA-24](../03-design/SCREEN_SPEC.md#screen-ca-24) | FR-007, FR-029 | UF-01, UF-02, UF-09 | BR-01, BR-04 |
| [CA-25](../03-design/SCREEN_SPEC.md#screen-ca-25) | FR-002, FR-004 | UF-01, UF-02, UF-13 | BR-01, BR-03 |
| [PA-01](../03-design/SCREEN_SPEC.md#screen-pa-01) | FR-001, FR-043 | UF-01, UF-02 | BR-01 |
| [PA-02](../03-design/SCREEN_SPEC.md#screen-pa-02) | FR-001, FR-043 | UF-01 | BR-01 |
| [PA-03](../03-design/SCREEN_SPEC.md#screen-pa-03) | FR-006, FR-007, FR-043 | UF-01, UF-08 | BR-01, BR-04 |
| [PA-04](../03-design/SCREEN_SPEC.md#screen-pa-04) | FR-029, FR-030, FR-035, FR-043 | UF-01, UF-09 | BR-01, BR-04, BR-11 |
| [PA-05](../03-design/SCREEN_SPEC.md#screen-pa-05) | FR-020, FR-039, FR-040, FR-041, FR-043 | UF-01, UF-07, UF-08 | BR-01, BR-07, BR-10, BR-12, BR-13 |
| [PA-06](../03-design/SCREEN_SPEC.md#screen-pa-06) | FR-002, FR-004, FR-043 | UF-01, UF-02 | BR-01, BR-03 |
| [PA-07](../03-design/SCREEN_SPEC.md#screen-pa-07) | FR-004, FR-043 | UF-01, UF-13 | BR-01, BR-10 |

## 비기능 검증의 인계 지점

| 요구사항 | 화면 설계에서 관찰할 지점 | 후속 검증 |
|---|---|---|
| NFR-001/002 | AU-02/04, EM-17, CA-03, PA-01에서 현재 기업·역할·회수 경계 | 타 기업·타 사용자 조회와 세션 만료·재사용 차단 |
| NFR-003/005 | EM-01/09, CA-06/10에서 버전·열람 대상·처리 결과 | 저장 및 다운로드 권한·감사 이벤트·보존/파기 |
| NFR-004 | CA-15/16/18에서 출처·전송 허용·승인·게시 확인 | 기업 자료 전송 경계와 미승인 초안 직접 접근 차단 |
| NFR-006 | 업로드·발송·생성·완료 저장 실패 후 같은 대상에서 재진입 | 오류 복구·재시도·중복 반영 방지 및 운영 복원 |
| NFR-007 | EM-03~06/12~15의 목록 대안·포커스·모바일 진행률 | 실제 키보드·스크린 리더·실기기 가독성과 공간 성능 |
| NFR-008 | 기업 인계, CA-07~11의 업무 설정 및 승인 자료 | 파일럿 기업 정책·책임·실제 절차와 지원 체계 검토 |

## PD-089~094 정책 추적

화면별 FR·UF·BR 전체 연결은 위 표에 있다. 아래 시험 참조는 설계 인계용이다. [상세 기대 결과와 경합 조건](BUSINESS_RULES.md#pd-089094-운영-및-수용-기준)

| 정책 | 규칙 | 기능·비기능 | 대표 화면 | 흐름·검증 참조 |
|---|---|---|---|---|
| PD-089 | BR-02, BR-03 | FR-002, FR-003, FR-005, FR-010, FR-011, FR-012, NFR-002, NFR-006 | AU-01~03, EM-01/02, CA-05/06 | UF-02~04, TC-E2E-03/04 · 수락·활성화 중복과 독립 만료 |
| PD-090 | BR-01, BR-08 | FR-015, FR-016, FR-017, NFR-001, NFR-003, NFR-005 | EM-08/09, CA-08~10 | UF-05, TC-E2E-05 · 최신본 검수, 접근 거절과 파기 정책 |
| PD-091 | BR-08 | FR-018, FR-019, NFR-005, NFR-006 | EM-10, CA-11 | UF-06, TC-E2E-06 · 외부 복귀와 체결 확인의 분리 |
| PD-092 | BR-04, BR-07 | FR-021, FR-027, FR-042, FR-045 | EM-03/15, CA-17/21/22 | UF-07/08/12, TC-E2E-11/13 · 기존 이수 유지와 기간이 있는 별도 과제 |
| PD-093 | BR-05, BR-06 | FR-024, FR-025, FR-026, FR-036, FR-037, FR-038, NFR-006 | EM-05/12~14, CA-18/22 | UF-09/10/13, TC-E2E-07/08/09 · 마지막 성공 저장과 동시 완료 |
| PD-094 | BR-07, BR-13 | FR-039, FR-040, FR-041, FR-043, NFR-004, NFR-005 | CA-15/16/18, PA-05 | UF-01/07, TC-E2E-02 · 송신 전 승인 철회 및 미승인 게시 차단 |
