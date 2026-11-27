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
| [EM-03](../03-design/SCREEN_SPEC.md#screen-em-03) | FR-006, FR-008, FR-021, FR-022, FR-023, FR-025, FR-026, FR-027, FR-028, FR-034, FR-042, FR-047, FR-048 | UF-02, UF-03, UF-04, UF-05, UF-06, UF-08, UF-09, UF-10, UF-11, UF-12, UF-13 | BR-04, BR-05, BR-06, BR-07, BR-11, BR-12, BR-14 |
| [EM-04](../03-design/SCREEN_SPEC.md#screen-em-04) | FR-008, FR-022, FR-023, FR-024, FR-025, FR-028, FR-047, FR-048 | UF-05, UF-06, UF-09, UF-10, UF-11 | BR-04, BR-05, BR-06, BR-11, BR-14 |
| [EM-05](../03-design/SCREEN_SPEC.md#screen-em-05) | FR-025, FR-028, FR-029, FR-030, FR-031, FR-032, FR-034 | UF-09, UF-11, UF-13 | BR-04, BR-05, BR-06, BR-11 |
| [EM-06](../03-design/SCREEN_SPEC.md#screen-em-06) | FR-023, FR-024, FR-033, FR-034, FR-037, FR-048 | UF-09, UF-11 | BR-05, BR-06, BR-07, BR-11 |
| [EM-07](../03-design/SCREEN_SPEC.md#screen-em-07) | FR-008, FR-014, FR-024, FR-026 | UF-05, UF-06 | BR-04, BR-05, BR-08 |
| [EM-08](../03-design/SCREEN_SPEC.md#screen-em-08) | FR-015, FR-016, FR-017 | UF-05 | BR-01, BR-04, BR-08 |
| [EM-09](../03-design/SCREEN_SPEC.md#screen-em-09) | FR-016, FR-017, FR-024 | UF-05 | BR-01, BR-05, BR-08 |
| [EM-10](../03-design/SCREEN_SPEC.md#screen-em-10) | FR-018, FR-019, FR-024 | UF-06 | BR-02, BR-05, BR-08 |
| [EM-11](../03-design/SCREEN_SPEC.md#screen-em-11) | FR-025, FR-033, FR-036, FR-037, FR-041 | UF-09, UF-10, UF-11 | BR-01, BR-06, BR-07 |
| [EM-12](../03-design/SCREEN_SPEC.md#screen-em-12) | FR-024, FR-025, FR-026, FR-036, FR-041 | UF-09, UF-10, UF-11, UF-13 | BR-05, BR-06, BR-07 |
| [EM-13](../03-design/SCREEN_SPEC.md#screen-em-13) | FR-024, FR-025, FR-026, FR-037, FR-048 | UF-09, UF-10, UF-11, UF-13 | BR-05, BR-06, BR-07, BR-09 |
| [EM-14](../03-design/SCREEN_SPEC.md#screen-em-14) | FR-024, FR-025, FR-026, FR-038, FR-048 | UF-09, UF-10, UF-11, UF-13 | BR-05, BR-06, BR-07, BR-09 |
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
| [CA-13](../03-design/SCREEN_SPEC.md#screen-ca-13) | FR-008, FR-020, FR-023, FR-024, FR-035, FR-047 | UF-07, UF-08 | BR-04, BR-05, BR-07, BR-12, BR-14 |
| [CA-14](../03-design/SCREEN_SPEC.md#screen-ca-14) | FR-006, FR-020, FR-021, FR-024, FR-025, FR-042, FR-047 | UF-07, UF-08 | BR-04, BR-05, BR-06, BR-07, BR-12, BR-14 |
| [CA-15](../03-design/SCREEN_SPEC.md#screen-ca-15) | FR-039 | UF-07 | BR-01, BR-07, BR-10, BR-13 |
| [CA-16](../03-design/SCREEN_SPEC.md#screen-ca-16) | FR-040 | UF-07 | BR-01, BR-07, BR-10, BR-13 |
| [CA-17](../03-design/SCREEN_SPEC.md#screen-ca-17) | FR-041, FR-042, FR-047 | UF-07, UF-08 | BR-01, BR-07, BR-14 |
| [CA-18](../03-design/SCREEN_SPEC.md#screen-ca-18) | FR-036, FR-037, FR-038, FR-040, FR-041, FR-042, FR-047, FR-048 | UF-07 | BR-01, BR-05, BR-07, BR-13, BR-14 |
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

## 통합 기준선의 결정과 흐름

| 결정 | 적용 기능 및 규칙 | 화면·기존 흐름 | 기존 시험에 추가할 검증 |
|---|---|---|---|
| PD-095 | FR-047/048 · BR-14 | CA-17/18, EM-03 · UF-07~10 | 기존 온보딩 회귀, 초기 OJT 내부 범위 확인 |
| PD-096 | FR-020/021/027/047 · BR-12/14 | CA-13/14/17, EM-03/04 · UF-07/08 | TC-E2E-11/12와 카탈로그 28·대상 3, 미준비·타사·비대상의 배정/분모 차단 |
| PD-097 | FR-024/025/026/038/047/048 · BR-05/06/07/14 | CA-18, EM-04/06/13/14 · UF-07/09/10 | TC-E2E-07/08의 승인 분기·피드백·저장 실패·동시 완료와 미리보기 불변 검증 |
| PD-098 | 기존 Phase 1 경계와 FR-048 | 영향 비교로 관리 · 외부 흐름은 후속 | 외부 앱 연동, 산출물 AI 자동 판정, 전체 28개 실습 구현 표기가 Phase 1 성립 조건에 포함되지 않음 |
| PD-099 | FR-004/005/009/021 · BR-01/03 | AU-02/03, CA-02/03 · UF-02~04/13 | TC-E2E-03/04에 중복 의심 확인·같은 요청 재시도·이메일 변경 뒤 ID 및 이수 유지 추가 |
| PD-100 | FR-010/011/012 · BR-02/03 | CA-05/06, EM-01/02 · UF-03 | TC-E2E-03/04에 수정 발송·구버전 수락 차단·경합·기존 수락 보존·감사 추가 |
| PD-101 | FR-006/021/026/042/045 · BR-04/07 | CA-14/17/22/23, EM-03/15 · UF-08/12/13 | TC-E2E-11/13에 대상·사유, 적용 버전·진도 일치, 과거 이수 및 재이수, 안전·권한 철회 우선 검증 추가 |
| PD-102 | FR-004/005/016/040 · BR-01/08/13 · NFR-001~005 | AU-04, EM-09, CA-10/16 · UF-02/05/07/13 | 직접 요청·타 기업·이전 세션·링크·송신 대기 중 철회, 민감 조회와 변경 감사 검증 |

[운영 수용 기준](BUSINESS_RULES.md#pd-095102-통합-기준선-수용-기준) · [세 과제 수용 기준](OJT_INITIAL_CONTENT.md)

## OJT 원본 기능의 통합 기준선 판정

[PR #46 원본 매핑](OJT_REQUIREMENTS_MAPPING.md)의 실행 FR 25개와 제작·발행 PF 26개를 대상으로 한다. **초기 구현**은 기존 내부 기능에서 재사용하거나 새 FR-047/048에 반영한 부분을 의미한다. 원문 조건 전체의 충족을 뜻하지 않는다. **초기 제외**는 이 기준선에서 적용하지 않는 원문 조건, **후속 범위**는 Phase 2/3 검토 항목, **검증 필요**는 후속 채택 전에 검증해야 할 항목이다. 원본 문서의 FR-06·07은 종료 번호다.

| 원본 ID | 분류 | 기준선 반영 및 후속 경계 |
|---|---|---|
| 실행 v0.7 FR-01 | 초기 구현 | Phase 1 기업 게시본·버전·승인 조건 조회만 FR-047/048에 반영한다. 외부 발행 계약·실제 역할과 자료원은 후속. |
| 실행 v0.7 FR-02 | 검증 필요 | 28개 및 실제 읽기·게시·인계의 운영 준비는 Phase 3에서 승인 앱별로 검증한다. Core 준비는 FR-047의 기업 게시본 자격만 본다. |
| 실행 v0.7 FR-03 | 초기 제외 | 28개 고정 필수 배정과 자동 외부 발송은 Core 범위 밖이다. 필수·선택 및 유효 배정은 FR-047과 BR-14를 따른다. |
| 실행 v0.7 FR-04 | 초기 구현 | 승인된 내부 시작 상황과 허용 경로만 FR-048로 재사용한다. 실제 업무 위치·역할 게시·프로젝트 근거 연결은 Phase 3. |
| 실행 v0.7 FR-05 | 후속 범위 | 요청형 AI 사수와 실제 원문 조회는 Phase 3이다. 기존 AI Guide는 기존 역할을 유지한다. |
| 실행 v0.7 FR-08 | 후속 범위 | 자유 작업본의 근거 피드백은 Phase 2 후보, 외부 작업본 직접 읽기는 Phase 3 후보다. Core는 승인 선택지 피드백만 제공. |
| 실행 v0.7 FR-09 | 후속 범위 | 기존 앱 재인계와 새 증거·버전 재판정은 Phase 3. Core 재시도는 승인된 활동 안에서 한다. |
| 실행 v0.7 FR-10 | 후속 범위 | 외부 도구 변경의 영향 배정·경로 재검사는 Phase 3. Core 버전과 권한 경계만 PD-101 적용. |
| 실행 v0.7 FR-11 | 후속 범위 | 외부 이벤트 기반 인계 감지와 작업본 수집은 Phase 3. |
| 실행 v0.7 FR-12 | 후속 범위 | AI의 근거별 자동 인수·보완·보류는 Phase 3 후보다. Phase 2의 평가 효력과 정확성은 별도 검증. |
| 실행 v0.7 FR-13 | 검증 필요 | 사례별 예외 종료 증거, 사람의 승인 책임과 이수 분모 반영은 후속 검증 대상. |
| 실행 v0.7 FR-14 | 초기 제외 | 당시 실제 결과·후속 업무의 자동 공개는 Core 범위 밖이다. 승인된 합성 피드백만 FR-048에 표시한다. |
| 실행 v0.7 FR-15 | 초기 제외 | 28개 종료에 의한 확정 과정 분모와 자동 판정 연동은 Core에서 적용하지 않는다. 별도 OJT 이수율은 설계 제안. |
| 실행 v0.7 FR-16 | 초기 구현 | 마지막으로 저장한 내부 활동 위치의 복귀만 FR-026/048을 따른다. 외부 연결과 신호 복구는 Phase 3. |
| 실행 v0.7 FR-17 | 검증 필요 | 근거 부족의 보류·회사 담당 확인과 정상 무수동 판정 가설은 후속 고객 검증 대상. |
| 실행 v0.7 FR-18 | 후속 범위 | 기업의 작업·교육 리소스, 외부 사용자 및 읽기·쓰기 매핑은 Phase 3. |
| 실행 v0.7 FR-19 | 후속 범위 | 과제별 외부 카드 발송 및 발송 결과 동기화는 Phase 3. |
| 실행 v0.7 FR-20 | 후속 범위 | 외부 카드의 실제 작업 위치·사수 채팅 연결은 Phase 3. |
| 실행 v0.7 FR-21 | 후속 범위 | 외부 카드·위치 실패를 정상 발송과 구분하고 복구하는 기능은 Phase 3. |
| 실행 v0.7 FR-22 | 후속 범위 | 실제 교육 앱의 작성·보고·수정·인계는 Phase 3. Phase 2에서 내부 자유 형식 실습을 검토한다. |
| 실행 v0.7 FR-23 | 후속 범위 | 교육용 요청자·검토자·수신자의 외부 역할 게시·이벤트 반응은 Phase 3. |
| 실행 v0.7 FR-24 | 검증 필요 | 실제 앱의 원문·당시 버전·범위 읽기는 Phase 3의 앱별 검증 관문. |
| 실행 v0.7 FR-25 | 후속 범위 | 외부 이벤트·원문·평가 버전과 지연·중복 처리는 Phase 3 설계 확장점. |
| 실행 v0.7 FR-26 | 후속 범위 | 기업·과제별 카드/작성/읽기/인계 앱 역할은 Phase 3. |
| 실행 v0.7 FR-27 | 검증 필요 | 앱별 쓰기·읽기·이벤트를 독립적으로 시험한다. 링크만으로 연결 완료를 판정하지 않는다. |
| 제작 v0.5 PF-01 | 후속 범위 | 승인된 완료 프로젝트 위치의 자동 수집 진입은 Phase 3. |
| 제작 v0.5 PF-02 | 후속 범위 | 자동 수집, 승인 발췌와 부분 실패 처리는 Phase 3. |
| 제작 v0.5 PF-03 | 초기 구현 | 기존 콘텐츠의 출처·승인 범위와 게시 버전 FR-039/041/047만 적용. 실자료 자동 색인·용도별 공개는 후속. |
| 제작 v0.5 PF-04 | 후속 범위 | 실제 업무 사건·인수·산출물의 흐름 복원은 Phase 3. |
| 제작 v0.5 PF-05 | 후속 범위 | 실제 기록에서 필수 근거 공백·충돌·접근 실패 분류는 Phase 3. 기존 게시 검사는 유지. |
| 제작 v0.5 PF-06 | 후속 범위 | 프로젝트 자료 보유자의 보완 요청 카드와 경로는 Phase 3. |
| 제작 v0.5 PF-07 | 후속 범위 | 보유자 응답과 부분 재복원, 근거 유형 관리는 Phase 3. |
| 제작 v0.5 PF-08 | 검증 필요 | 자유 산출물의 사실 근거·판정 기준과 대안·보류 처리 정확도 검증은 Phase 2/3 선행. |
| 제작 v0.5 PF-09 | 초기 구현 | 승인된 합성 시나리오·선택지·피드백 제작만 FR-048에 연결한다. 실제 사례의 추천 학습 구간·자유 작업본은 후속. |
| 제작 v0.5 PF-10 | 후속 범위 | 실제 결과 파일과 후속 근거의 복기 시점별 공개·정답 유출 차단은 후속. 기존 콘텐츠 승인·공개 정책은 적용. |
| 제작 v0.5 PF-11 | 검증 필요 | 실제 교육용 경로의 학습자 권한과 운영 환경 쓰기 차단은 Phase 3에서 실측. |
| 제작 v0.5 PF-12 | 초기 구현 | CA-18 기존 검수·승인·별도 게시와 CA-14 준비 확인만 반영한다. 자동 검사 묶음과 최종 확인 1회 목표는 후속. |
| 제작 v0.5 PF-13 | 초기 구현 | 기업 승인 콘텐츠 게시본과 배정 버전 분리만 FR-041/042/047에 적용한다. 실행 v0.7 자동 전달 계약은 후속. |
| 제작 v0.5 PF-14 | 초기 구현 | 현재 권한 철회 차단과 기존 이수 보존만 PD-101/102로 적용한다. 실제 프로젝트의 영향 분석·검색 전파는 후속. |
| 제작 v0.5 PF-15 | 후속 범위 | 제작 수집·복원·보완 진행과 운영자 업무시간 지표는 Phase 3. |
| 제작 v0.5 PF-16 | 후속 범위 | 실행 지식을 별도 승인하여 새 제작 버전에 반영하는 원문 후속 후보. |
| 제작 v0.5 PF-17 | 후속 범위 | IT·보안의 실제 앱별 승인 연결·수집 범위 및 연동 회수는 Phase 3. |
| 제작 v0.5 PF-18 | 후속 범위 | 실제 프로젝트 원문·연결 자료·메타데이터 백그라운드 수집은 Phase 3. |
| 제작 v0.5 PF-19 | 후속 범위 | 실제 자료 수집기·파싱·호출 제한별 부분 재처리는 Phase 3. |
| 제작 v0.5 PF-20 | 초기 제외 | 28개 실습의 묶음 발행 및 전체 준비 완료 조건은 Core에 반영하지 않는다. 카탈로그와 기업 게시본 상태는 별개다. |
| 제작 v0.5 PF-21 | 후속 범위 | 실제 기록에 근거한 AI 역할 대화·발화 조건 생성은 Phase 3. |
| 제작 v0.5 PF-22 | 후속 범위 | 실제 앱 게시·읽기 위치와 학습자별 연결 규칙 준비는 Phase 3. |
| 제작 v0.5 PF-23 | 후속 범위 | 지정 외부 위치·행위·작성자·증거 버전을 확인하는 최종 인계 규칙은 Phase 3. |
| 제작 v0.5 PF-24 | 후속 범위 | 실제 앱 역할·읽기·신호·검증을 담은 v0.7 연계 규격은 Phase 3. |
| 제작 v0.5 PF-25 | 후속 범위 | 기업 사용 앱 선택과 과제별 역할 설정은 Phase 3. |
| 제작 v0.5 PF-26 | 검증 필요 | 기업별 제작 수집·실습 읽기·게시·인계 기능 독립 검증은 Phase 3 선행. |
