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
