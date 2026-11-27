# 기존 목업과 v0.2 기획의 재사용 매트릭스

- 상태 **Draft** · 기준일 2026-11-27 · 작성 및 검토 책임자 팀 지정 대기
- 목적은 승인 전 제품 기획의 수용 기준과 기존 목업의 코드·화면·검증 범위를 항목별로 비교하는 것이다.
- 기획 기준은 [PR #41의 검토 커밋](https://github.com/preon-team/preon/commit/a89e4aa65b2a1195f3d9b772c11cad31dc1f2234)이다. 자산 경로는 원본 ZIP 내부 기준이다. 자료별 루트와 해시는 인벤토리에 있다.
- 관련 업무 [#29 재사용 분석](https://github.com/preon-team/preon/issues/29) · [#22 혼합형 공간](https://github.com/preon-team/preon/issues/22) · [#33 보안·개인정보](https://github.com/preon-team/preon/issues/33)
- 연결 문서 [기능명세](../02-product/FEATURE_SPEC.md) · [화면 목록](../03-design/SCREEN_INVENTORY.md) · [사용자 흐름](../03-design/USER_FLOW.md) · [원본과 실행 로그](LEGACY_ASSET_INVENTORY.md) · [설계 격차](LEGACY_GAP_REPORT.md)

## 판정과 검증 읽는 법

처리는 행 전체를 새 기획에 옮길 때의 권고다. **REUSE**는 독립 재사용, **REFACTOR**는 구조·권한·UX 조정 후 재사용, **REWRITE**는 비교할 선례가 있는 재개발, **RETIRE**는 초기 제외·원본 보존, **NEW**는 일치하는 구현 미발견, **TBD**는 정책이나 근거 확보 후 판정이다. 화면의 REFACTOR는 해당 서버 기능의 준비도를 뜻하지 않는다. 표의 **부분**은 구형 동작 중 요구와 겹치는 부분, **유사**는 목적이나 데이터 구조가 다른 참고 선례, **없음**은 해당 수용 기준에 대응하는 구현 미발견, **미확인**은 현장 증빙이 필요한 경우다.

| 검증 기호 | 의미와 적용 범위 |
| --- | --- |
| S | STATIC_INSPECTED. 옆에 기재한 원본 코드·에셋을 정적으로 확인했다. |
| U | REPRODUCED_PASS. v0.3 기존 단위/도메인/오프라인 엔진 테스트 중 관련 동작이 통과했다. 브라우저의 해당 화면 전체 검증은 별도다. |
| H | REPRODUCED_PASS. 변경 없는 데모 HTML에 로컬 문서 주소를 부여한 격리 브라우저에서 관련 구형 상호작용이 통과했다. 파일 직접 열기 두 테스트는 REPRODUCED_FAIL이다. |
| A | REPRODUCED_PASS. A4·A8의 합성 단일 제안 등록·초대·수락/거절 및 양쪽 역할 projection을 메모리에서 실행했다. 두 포털의 첫 화면 렌더링은 따로 확인했다. 제안 회신 전체를 브라우저로 검증한 결과는 없다. |
| N | NOT_RUN. 일치하는 신규 동작·실환경 검증이 없다. 다른 기호는 주변 레거시 동작의 근거다. |

모든 행에서 새 FR/NFR의 운영 수용 테스트는 미실행이다. 경로에 붙은 근거 기호를 따라가면 관련 함수·다른 원본·테스트 범위를 확인할 수 있다. 예를 들어 FR-031에서 H는 기존 3D/장소 선택을 가리키고 N은 신규 목적지 클릭 이동을 가리킨다.

## 분류 집계

| 대상 | 분모 | REUSE | REFACTOR | REWRITE | RETIRE | NEW | TBD |
| --- | --- | --- | --- | --- | --- | --- | --- |
| FR | 46 | 0 | 29 | 9 | 0 | 6 | 2 |
| NFR | 8 | 0 | 3 | 4 | 0 | 0 | 1 |
| 화면 | 53 | 0 | 34 | 9 | 0 | 10 | 0 |
| UF | 13 | 0 | 6 | 4 | 0 | 2 | 1 |

행마다 한 번만 집계했다. 화면·기능·흐름은 서로 다른 분모다. 독립 유틸리티의 REUSE와 폐기 범위의 RETIRE는 [자산 인벤토리](LEGACY_ASSET_INVENTORY.md)에 따로 집계 대상 없이 기록했다.

## 기능 요구사항

| ID | 기획 항목 | 기획 화면 | 기존 대응 | 처리 | 코드 및 근거 | 검증 | 차이와 후속 검수 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| FR-001 | 기업 생성 및 접속 경로 | AU-01, PA-01, PA-02 | 없음 | NEW | `P3/app/api/workspace/route.ts:9` · [TEN](#src-ten), [BRAND](#src-brand) | S · N | A/B 시드만 존재한다. 기업 생성·고유 진입 주소·주소 중복 처리와 기업별 조회 범위를 두 기업으로 검수한다. |
| FR-002 | 기업 초대 | AU-01, AU-02, AU-04, CA-03, CA-25, PA-06 | 유사 | REWRITE | `P3/lib/operations.ts:37` · [INV](#src-inv), [OFFER](#src-offer) | S · U · A | 수동 코드 발행·재발행·기한은 참고한다. 초대한 주소의 소유자, 수신자별 제안 접근, 취소와 재발급을 서버에서 연결한다. |
| FR-003 | 이메일 Passwordless 인증 | AU-01, AU-02, AU-04, EM-17 | 없음 | NEW | `P3/lib/domain.ts:10` · [ROLE](#src-role), [INV](#src-inv) | S · N | 데모 세션과 수동 안내 자체로 이메일 소유를 확인할 수 없다. 일회성 인증의 발급·만료·회수와 전송 방식 검증이 필요하다. |
| FR-004 | 세 가지 역할 및 접근 범위 | AU-02, AU-04, CA-25, PA-06, PA-07 | 부분 | REWRITE | `P3/lib/domain.ts:10` · [ROLE](#src-role), [TEN](#src-ten), [ADMIN](#src-admin) | S · U | 기존 HR·팀·급여 등의 필터는 업무 사례다. 세 역할의 기업 멤버십 및 서버의 행·파일 단위 권한을 새로 정의한다. |
| FR-005 | 계정 활성화 및 접근 회수 | AU-03, AU-04, EM-02, EM-17, CA-03 | 부분 | REWRITE | `P3/lib/operations.ts:37` · [INV](#src-inv), [ROLE](#src-role), [OFFER](#src-offer) | S · U · A | 초대 회수와 제안 회신 동작이 서로 다른 목업에 있다. 제안 전용 접근, 내부/외부 수락, 정식 활성화, 회수를 분리한다. |
| FR-006 | 기업별 모듈 활성화 | AU-04, EM-03, CA-14, CA-23, PA-03 | 부분 | REFACTOR | `P3/lib/domain.ts:21` · [MODULE](#src-module), [PLAN](#src-plan) | S · U | 기능 플래그·검증 함수를 참고한다. 모듈을 끄면 보호 API·여정 필수 미션·안내·진도에서 함께 제외되는지 검수한다. |
| FR-007 | 기업 브랜드 설정 | AU-01, CA-24, PA-03 | 부분 | REFACTOR | `P3/app/v03-editors.tsx:31` · [BRAND](#src-brand), [AIR](#src-air) | S | 이름·색상·아바타 편집과 게시 흐름을 살린다. 기업별 로그인 로고 및 타 기업 분리와 에셋 사용권이 필요하다. |
| FR-008 | 일정 및 알림 | EM-03, EM-04, EM-07, EM-16, CA-07, CA-13 | 부분 | REFACTOR | `P3/lib/v03-model.ts:74` · [SCHED](#src-sched), [ROAD](#src-road) | S · U | 입사일 상대 날짜와 상태 알림을 활용한다. 미션별 공개/마감·중복 알림·실패 상태를 정의하고 외부 채널은 팀 결정으로 둔다. |
| FR-009 | 최종 합격자 등록 | CA-02, CA-03 | 부분 | REFACTOR | `P3/app/details.tsx:94` · [CAND](#src-cand), [ADMIN](#src-admin) | S · U | HireForm의 입사 예정일·수정 흐름을 참고한다. 기업 귀속, 중복 등록 정책, 최소 입력 항목을 확인한다. |
| FR-010 | 정식 입사 제안 구성/발송 | EM-01, CA-04, CA-05, CA-06 | 유사 | REWRITE | `A8/domain.mjs:495` · [OFFER](#src-offer), [CAND](#src-cand) | S · A | 브랜드 목업의 초대·조건 열람은 재현했다. 제안 원본/첨부 버전·회신 기한·개인별 전송 이력은 별도 설계한다. |
| FR-011 | 제안 확인·수락·거절·문의 | EM-01, EM-02, CA-06 | 부분 | REFACTOR | `A8/domain.mjs:495` · [OFFER](#src-offer), [INV](#src-inv) | S · A | 수락·거절 분기를 살린다. 제안 전용 인증, 정확한 버전·시각, 문의 접수, 재요청 시 동일 결과를 검수한다. |
| FR-012 | 제안 상태 관리 | EM-02, CA-04, CA-06 | 부분 | REFACTOR | `A8/domain.mjs:495` · [OFFER](#src-offer), [ADMIN](#src-admin) | S · A | 데모 단일 건 상태를 여러 건의 발송·열람·문의·만료 기록으로 확장한다. 수정 제안·리마인드는 결정 대기다. |
| FR-013 | 외부 수락자 등록 | AU-03, CA-02, CA-03 | 부분 | REFACTOR | `P3/lib/operations.ts:37` · [INV](#src-inv), [CAND](#src-cand) | S · U | offerConfirm의 외부 수락 근거를 활용한다. 제안 모듈이 꺼진 경우에도 확인→초대→활성화 경로를 검수한다. |
| FR-014 | 입사 준비 체크리스트 | EM-07, EM-16, CA-07 | 부분 | REFACTOR | `P3/lib/domain.ts:53` · [CHECK](#src-check), [SCHED](#src-sched) | S · U | 준비 항목·첫날 안내·기한을 기업 공통 설정으로 옮기고 승인 서류와 자기 확인의 완료 기준을 구별한다. |
| FR-015 | 서류 목록 설정 | EM-08, CA-08 | 부분 | REFACTOR | `P3/lib/domain.ts:21` · [MODULE](#src-module), [CHECK](#src-check) | S · U | 사용자 정의 서류의 필수·담당·보존 검사를 참고한다. 실제 수집 목록·기한·열람 주체는 파일럿 확인이 필요하다. |
| FR-016 | 서류 업로드·조회 | EM-08, EM-09, CA-09, CA-10 | 부분 | REWRITE | `P3/app/details.tsx:14` · [DOC](#src-doc), [STORE](#src-store) | S · U | 오프라인 파일 왕복·서버 저장 코드가 있다. 운영용 비공개 저장, 검사·권한·보존·감사를 새 경계에서 검증한다. |
| FR-017 | 서류 검수·보완 | EM-08, EM-09, EM-16, CA-09, CA-10 | 부분 | REFACTOR | `P3/app/details.tsx:14` · [DOC](#src-doc), [REVIEW](#src-review) | S · U | 반려·재제출·구버전 승인 거부를 살린다. 최신 승인만 미션에 반영되고 이전 이력이 보존되는지 확인한다. |
| FR-018 | 외부 전자계약 연결 | EM-10, CA-11 | 유사 | REWRITE | `P3/lib/service.ts:136` · [CONTRACT](#src-contract), [DOC](#src-doc) | S · U | 기존 자체 서명과 외부 자료 링크는 용도가 다르다. 기업별 외부 계약 주소·안내·접속 실패와 미완료 상태를 설계한다. |
| FR-019 | 외부 계약 완료 확인 | EM-10, CA-11 | 없음 | NEW | `P3/lib/service.ts:136` · [CONTRACT](#src-contract), [REVIEW](#src-review) | S · N | 범용 외부 확인/자체 서명은 있으나 전용 외부 계약 확인 기록이 없다. 체결 확인자·근거·시각과 오처리 정정을 설계한다. |
| FR-020 | 여정 템플릿 및 구성 | CA-12, CA-13, CA-14, PA-05 | 부분 | REFACTOR | `P3/lib/v03-model.ts:59` · [PLAN](#src-plan), [ROAD](#src-road) | S · U | 단계 편집, 순서·순환 검사 및 게시 버전을 살린다. 전사 공통 단계/미션의 필수·선택·공개 정책으로 단순화한다. |
| FR-021 | 전사 공통 여정 배정 | AU-03, EM-03, CA-03, CA-12, CA-14 | 유사 | REFACTOR | `P3/lib/v03-model.ts:59` · [PLAN](#src-plan), [PROG](#src-prog) | S · U | 기존 그룹·개별 설정 적용을 기업 공통 배정으로 바꾼다. 두 입사자의 진도 독립성과 개정 후 배정 기준을 검증한다. |
| FR-022 | 여정 지도 기본 화면 | EM-03, EM-04 | 부분 | REFACTOR | `P3/app/v03-journey.tsx:9` · [ROAD](#src-road), [PROG](#src-prog) | S · H | 단계·기한·잠금 표현과 상세 진입을 참고한다. 고정 90일 표시를 공통 여정의 필수 진도·다음 가능 미션과 연결한다. |
| FR-023 | Hybrid Journey 및 해금 | EM-03, EM-04, EM-06, CA-13 | 부분 | REFACTOR | `P3/lib/v03-model.ts:59` · [PLAN](#src-plan), [ROAD](#src-road) | S · U | 선행·공개 제한 검사를 살린다. 필수 선행과 자유 선택이 공존할 때 잠금 사유와 부분 개방을 같은 규칙으로 계산한다. |
| FR-024 | 활동별 완료 판단 | EM-04, EM-06, EM-07, EM-09, EM-10, EM-12, EM-13, EM-14, CA-10, CA-13, CA-14, CA-22 | 부분 | REFACTOR | `P3/lib/v03-learning.ts:34` · [LEARN](#src-learn), [REVIEW](#src-review), [CONTRACT](#src-contract) | S · U | 선택지 수행·서류 승인·읽음은 서로 다른 완료 사건이다. 외부 계약 확인까지 미션별 조건으로 통합 검증한다. |
| FR-025 | 일반 화면과 공간 간 연동 | EM-03, EM-04, EM-05, EM-11, EM-12, EM-13, EM-14, CA-14, CA-20 | 유사 | REWRITE | `P2/app/company-explorer.tsx:1` · [MAP](#src-map), [PLACE](#src-place), [PROG](#src-prog) | S · H | 공간과 목록에서 자료를 여는 동작은 있다. 같은 미션 ID의 배정·진도·완료 기록을 공유하고 공간이 꺼진 경로도 검증한다. |
| FR-026 | 진행 상태·재접속 | EM-03, EM-07, EM-12, EM-13, EM-14, CA-21, CA-22 | 부분 | REFACTOR | `P3/app/api/workspace/route.ts:23` · [STORE](#src-store), [PROG](#src-prog), [LEARN](#src-learn) | S · U | revision·중복 요청 제어·학습 재개를 활용한다. 정식 계정과 미션·게시 버전을 기준으로 재접속과 재제출을 검수한다. |
| FR-027 | 성취 및 완료 경험 | EM-03, EM-15, CA-22 | 부분 | REFACTOR | `P3/app/v03-journey.tsx:9` · [ROAD](#src-road), [PROG](#src-prog) | S · U | 행정 필수 분모와 90일 로드맵이 병존한다. 선택 미션 잔여 시에도 필수 완료만으로 단계/최종 완료되는지 확인한다. |
| FR-028 | 능동형 AI Guide | EM-03, EM-04, EM-05, EM-16 | 부분 | REFACTOR | `P3/app/v03-buddy.tsx:14` · [NUDGE](#src-nudge), [PLAN](#src-plan) | S | 상태·화면 기반 먼저 말 걸기를 살린다. 배정·해금·비활성 모듈을 반영한 다음 미션 추천과 이벤트 중복 억제를 시험한다. |
| FR-029 | AI Guide 설정 | EM-05, CA-24, PA-04 | 부분 | REFACTOR | `P3/app/v03-editors.tsx:31` · [BRAND](#src-brand), [NUDGE](#src-nudge) | S · U | 이름·표현·표시 설정을 활용한다. 말투와 추천·이동 로직을 분리하고 여정/공간 양쪽에 같은 설정을 적용한다. |
| FR-030 | 2.5D 공간 템플릿 | EM-05, CA-19, PA-04 | 유사 | REWRITE | `P3/app/v03-world.tsx:30` · [WORLD](#src-world), [MAP](#src-map), [PLACE](#src-place) | S · H | 3D 지오메트리·클릭형 방 UI를 참고한다. 이미지 배경·독립 스프라이트·이동 가능 영역을 가진 공통 2.5D 템플릿이 필요하다. |
| FR-031 | 클릭 이동 | EM-05, CA-20 | 없음 | NEW | `P3/app/v03-world.tsx:30` · [WORLD](#src-world), [MAP](#src-map) | S · H · N | 지도 버튼/3D 대상 선택은 존재한다. 이미지상 목적지 클릭→독립 캐릭터 이동→도착 상호작용의 구현은 확인되지 않았다. |
| FR-032 | AI Guide 자동 동행 | EM-05, CA-20 | 없음 | NEW | `P3/app/v03-buddy.tsx:14` · [NUDGE](#src-nudge), [WORLD](#src-world) | S · N | 아바타 안내와 3D 캐릭터는 있다. 동행 확인→Guide와 캐릭터의 목적지 이동·취소·경로 실패 대체가 필요하다. |
| FR-033 | NPC/오브젝트 상호작용 | EM-06, EM-11, CA-20 | 부분 | REFACTOR | `P3/lib/v03-model.ts:66` · [PLACE](#src-place), [MAP](#src-map) | S · H | NPC·장소의 자료 연결을 참고한다. 서버의 미션 공개/접근을 확인한 뒤 소개 또는 활동으로 분기한다. |
| FR-034 | 자유 탐험 및 복귀 | EM-03, EM-05, EM-06, EM-15 | 유사 | REWRITE | `P3/lib/v03-model.ts:66` · [PLACE](#src-place), [PROG](#src-prog), [MAP](#src-map) | S · U | 공개 범위·복귀 UI는 있으나 필수 완료 전후의 부분 개방 규칙이 다르다. 선택 미션·공개일·복습 중복을 조합해 검증한다. |
| FR-035 | 공간 설정 | CA-13, CA-19, CA-20, PA-04 | 부분 | REFACTOR | `P3/lib/v03-model.ts:66` · [PLACE](#src-place), [WORLD](#src-world), [BRAND](#src-brand) | S · U | 편집기·중복/연결성 검사를 살린다. 배경 교체, 통행·도착점 정합성, 미션 연결은 2.5D 좌표로 다시 검수한다. |
| FR-036 | 콘텐츠 학습(A) | EM-11, EM-12, CA-18 | 부분 | REFACTOR | `P3/app/details.tsx:27` · [READ](#src-read), [PUBLISH](#src-publish) | S · U | 게시 자료·열람 확인을 활용한다. 승인 버전·지원 미디어·콘텐츠별 완료 조건 및 일반 화면 접근을 검증한다. |
| FR-037 | 인터랙티브 미션(B) | EM-06, EM-11, EM-13, CA-18 | 부분 | REFACTOR | `P3/lib/v03-learning.ts:34` · [LEARN](#src-learn), [PLACE](#src-place) | S · U | 퀴즈·피드백과 시도 기록을 살린다. 탐색/퀴즈별 성공 조건과 일반 화면 대체 활동은 콘텐츠별로 승인한다. |
| FR-038 | 상황 시뮬레이션(C) | EM-14, CA-18 | 부분 | REFACTOR | `P3/lib/v03-learning.ts:34` · [LEARN](#src-learn), [PUBLISH](#src-publish) | S · H | 분기 선택·재개·피드백 UI를 재현했다. 승인 시나리오의 제한된 C 범위로 좁히고 사전·사후 점수 강제와 분리한다. |
| FR-039 | 기업 자료 등록 | CA-15, PA-05 | 부분 | REFACTOR | `P3/app/v03-file-extract.ts:3` · [SOURCE](#src-source), [PUBLISH](#src-publish) | S · U | 자료 추출과 출처 버전 표시를 살린다. 파일럿 허용 형식·용량·권리·전송 동의를 등록 단계와 연결한다. |
| FR-040 | AI 보조 초안 생성 | CA-16, CA-18, PA-05 | 부분 | REFACTOR | `P3/lib/v03-ai.ts:103` · [GEN](#src-gen), [SOURCE](#src-source) | S · U | 로컬 규칙·모델 fixture 검증과 출처 검사를 재사용 후보로 둔다. 실제 공급자·전송 허용·실패 후 수동 편집은 별도 검증한다. |
| FR-041 | 콘텐츠 편집·검수·승인·게시 | EM-11, EM-12, CA-17, CA-18, PA-05 | 부분 | REFACTOR | `P3/lib/v03-actions.ts:40` · [PUBLISH](#src-publish), [READ](#src-read) | S · U | 검수·게시·열람 권한 분리를 활용한다. 구축 지원과 기업 승인 권한을 분리하고 게시된 버전만 입사자에게 노출한다. |
| FR-042 | 콘텐츠 변경 및 버전 관리 | CA-14, CA-17, CA-18 | 부분 | TBD | `P3/lib/v03-actions.ts:40` · [PUBLISH](#src-publish), [PLAN](#src-plan), [LEARN](#src-learn) | S · U | 구버전·분기 기록은 있다. 기존 배정자의 버전 고정/이관 및 재이수 정책 결정 후 적용 전략을 판정한다. |
| FR-043 | PreOn Admin 구축 화면 | PA-01, PA-02, PA-03, PA-04, PA-05, PA-06, PA-07 | 없음 | NEW | `P3/app/workspace.tsx:24` · [ADMIN](#src-admin), [TEN](#src-ten), [BRAND](#src-brand) | S · N | 회사별 편집기는 있다. 기업 생성→최소 권한 구축→기업 관리자 초대·인계를 수행하는 플랫폼 운영면이 필요하다. |
| FR-044 | Company Admin 운영 화면 | CA-01, CA-02, CA-03 | 부분 | REFACTOR | `P3/app/workspace.tsx:24` · [ADMIN](#src-admin), [CAND](#src-cand), [MODULE](#src-module) | S · U | 기존 운영 큐·입사자 편집·검토를 하나의 Company Admin 권한 범위에 맞추고 기업 간 격리를 검수한다. |
| FR-045 | 입사자 이수 현황 | CA-01, CA-03, CA-21, CA-22 | 부분 | REFACTOR | `P3/app/workspace.tsx:24` · [ADMIN](#src-admin), [PROG](#src-prog), [LEARN](#src-learn) | S · U | 기존 집계·입사 건 상세를 살린다. 필수 기준 미완료·기한 초과·완료를 입사자 화면과 대조하고 상세 점수 평가는 제외한다. |
| FR-046 | 온보딩 종료 및 재접근 | EM-15, CA-22 | 유사 | TBD | `P3/lib/journey.ts:3` · [PROG](#src-prog), [LEARN](#src-learn), [ROLE](#src-role) | S · U | 준비 완료·재연습이 있다. 필수 완료 후 공개 범위, 계정 유지/회수 기간과 복습 기록 정책을 정한 뒤 재사용 범위를 평가한다. |

## 비기능 요구사항

| ID | 기획 항목 | 기획에서 직접 연결한 UF | 기존 대응 | 처리 | 코드 및 근거 | 검증 | 차이와 후속 검수 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| NFR-001 | 테넌트 격리 | UF-02 | 유사 | REWRITE | `P3/app/api/workspace/route.ts:9` · [TEN](#src-ten), [ROLE](#src-role), [DOC](#src-doc) | S · U | 데모별 저장소·담당자 필터를 증거로 한정한다. 운영 기업 둘, 같은 기업의 입사자 둘, 권한 회수와 비공개 파일의 격리 검수가 필요하다. |
| NFR-002 | 인증 및 세션 보호 | UF-02, UF-13 | 유사 | REWRITE | `P3/lib/operations.ts:37` · [INV](#src-inv), [ROLE](#src-role), [TEN](#src-ten) | S · U | 데모 초대 만료·회수는 재현됐다. 실제 인증 수명, 재발급, 관리자 세션 보호와 계정 회수를 검수한다. |
| NFR-003 | 서류/제안 정보 보호 | UF-05 | 부분 | REWRITE | `P3/app/details.tsx:14` · [DOC](#src-doc), [OPS](#src-ops), [OFFER](#src-offer) | S · U | 파일 형식·열람 이벤트·보존 플래그는 있다. 실제 저장/전송 보호, 파일 검사와 파기, 제안 원본 접근의 운영 증빙이 필요하다. |
| NFR-004 | 기업 AI 자료 보호 | UF-07 | 부분 | REWRITE | `P3/lib/v03-ai.ts:103` · [GEN](#src-gen), [SOURCE](#src-source), [PUBLISH](#src-publish) | S · U | 출처 화이트리스트와 모델 fixture가 있다. 기업별 전송 동의·제공처 처리 조건·저장 범위·게시 전 비공개를 입증해야 한다. |
| NFR-005 | 감사/운영 기록 | 직접 표기 없음 | 부분 | REFACTOR | `P3/app/maintenance.tsx:4` · [OPS](#src-ops), [REVIEW](#src-review), [STORE](#src-store) | S · U | 열람·상태 이벤트 형식을 살린다. 신원이 확인된 행위자·기업·대상·시각, 원문 최소화, 열람권·보존을 설계한다. |
| NFR-006 | 장애 처리 및 복구 | UF-13 | 부분 | REFACTOR | `P3/app/maintenance.tsx:4` · [OPS](#src-ops), [STORE](#src-store), [GEN](#src-gen) | S · U | 데모 백업·버전 충돌·모델 시간 초과 처리를 활용한다. 독립 저장소 복원과 이메일/외부 계약 장애·재시도를 검증한다. |
| NFR-007 | PC UX 및 접근성 | 직접 표기 없음 | 부분 | REFACTOR | `P3/components/ui/button.tsx:1` · [UI](#src-ui), [MAP](#src-map), [ROAD](#src-road) | S · H | 키보드·대체 경로 표본이 있다. 기준 PC/접근성 목표와 성능 예산을 정한 뒤 새 2.5D 및 일반 경로 모두 검사한다. |
| NFR-008 | 파일럿 운영 적합성 | 직접 표기 없음 | 미확인 | TBD | `A4/public/candidate.mjs:40` · [AIR](#src-air), [CHECK](#src-check), [PUBLISH](#src-publish) | S · N | 가상 기업 자료만 있다. 실제 기업의 승인 교안·업무 절차·개인정보/계약 검토·지원 창구와 측정 계획을 확보해야 한다. |

## 논리 화면

화면 목록의 정방향 FR 연결을 그대로 사용했다. UF는 흐름 본문·예외에 화면 ID가 명시된 경우에만 연결했다. 직접 표기가 없는 화면도 검토 대상에 포함했다.

화면→FR 정방향 표와 FR→화면 역색인의 집합이 일치했다.

| ID | 논리 화면 | 기획 FR | 직접 연결 UF | 기존 대응 | 처리 | 코드 및 근거 | 검증 | 화면별 차이와 후속 작업 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| AU-01 | 기업별 초대·로그인 | FR-001, FR-002, FR-003, FR-007 | UF-02, UF-03, UF-04, UF-13 | 유사 | REWRITE | `P3/app/api/workspace/route.ts:9` · [TEN](#src-ten), [INV](#src-inv), [BRAND](#src-brand) | S · N | A/B 미리보기에서 기업별 전용 진입·대상 이메일 입력·발송 실패 화면으로 전환한다. |
| AU-02 | 이메일 인증 | FR-002, FR-003, FR-004 | UF-02, UF-03, UF-04, UF-13 | 없음 | NEW | `P3/lib/operations.ts:37` · [INV](#src-inv), [ROLE](#src-role) | S · N | 수동 초대 확인과 독립된 이메일 소유 확인, 만료/오류/재발급 상태가 필요하다. |
| AU-03 | 온보딩 계정 활성화 | FR-005, FR-013, FR-021 | UF-03, UF-04 | 없음 | NEW | `P3/lib/operations.ts:37` · [INV](#src-inv), [OFFER](#src-offer), [PLAN](#src-plan) | S · N | 수락 근거·초대·공통 여정 배정을 조합한 정식 활성화 화면을 설계한다. |
| AU-04 | 접근·초대 오류 | FR-002, FR-003, FR-004, FR-005, FR-006 | UF-02 | 유사 | REWRITE | `P3/lib/domain.ts:10` · [ROLE](#src-role), [INV](#src-inv) | S · U | 분산된 권한 오류를 만료·취소·타 기업·회수별 안전한 재초대 안내로 재구성한다. |
| EM-01 | 입사 제안 확인 | FR-010, FR-011 | UF-02, UF-03, UF-04 | 부분 | REFACTOR | `A8/domain.mjs:495` · [OFFER](#src-offer), [DOC](#src-doc) | S · A | 브랜드 제안 UI와 조건 확인을 참고하고 본인 전용 첨부·버전·회신 기한을 검증한다. |
| EM-02 | 입사 제안 회신 결과 | FR-005, FR-011, FR-012 | UF-03 | 부분 | REFACTOR | `A8/domain.mjs:495` · [OFFER](#src-offer), [INV](#src-inv) | S · A | 수락/거절 결과를 활용하고 문의·만료와 계정 활성화를 독립 상태로 보여준다. |
| EM-03 | 나의 여정 지도 | FR-006, FR-008, FR-021, FR-022, FR-023, FR-025, FR-026, FR-027, FR-028, FR-034 | UF-02, UF-03, UF-04, UF-05, UF-06, UF-08, UF-09, UF-10, UF-11, UF-13 | 부분 | REFACTOR | `P3/app/v03-journey.tsx:9` · [ROAD](#src-road), [PROG](#src-prog) | S · H | 단계·진도 UI를 활용하고 공통 여정의 다음 가능 미션·잠금 이유·필수 분모를 연결한다. |
| EM-04 | 미션 상세·진입 | FR-008, FR-022, FR-023, FR-024, FR-025, FR-028 | UF-09, UF-10 | 부분 | REFACTOR | `P3/app/v03-journey.tsx:9` · [ROAD](#src-road), [PLACE](#src-place) | S · H | 기존 단계 상세의 진입 동선을 미션 단위로 바꾸고 공개 전·완료·일반 경로를 표시한다. |
| EM-05 | 가상 회사 탐험 | FR-025, FR-028, FR-029, FR-030, FR-031, FR-032, FR-034 | UF-09, UF-11, UF-13 | 유사 | REWRITE | `P2/app/company-explorer.tsx:1` · [MAP](#src-map), [WORLD](#src-world), [PLACE](#src-place) | S · H | 클릭형 안내·목록은 참고한다. 2.5D 배경·캐릭터·동행·부분 해금·복귀 조작은 새로 설계한다. |
| EM-06 | NPC·오브젝트 상호작용 | FR-023, FR-024, FR-033, FR-034, FR-037 | UF-09, UF-11 | 부분 | REFACTOR | `P3/lib/v03-model.ts:66` · [PLACE](#src-place), [LEARN](#src-learn) | S · H | 장소별 대화/자료 연결을 소개·미션으로 구분하고 잠긴 미션에 실행 상태가 생기지 않게 한다. |
| EM-07 | 입사 준비 체크리스트 | FR-008, FR-014, FR-024, FR-026 | UF-05 | 부분 | REFACTOR | `P3/lib/domain.ts:53` · [CHECK](#src-check), [SCHED](#src-sched) | S · U | 준비 목록을 기업별 필수·선택 항목과 첫 출근 안내·기한에 맞춘다. |
| EM-08 | 서류 목록·제출 상태 | FR-015, FR-016, FR-017 | UF-05 | 부분 | REFACTOR | `P3/app/details.tsx:14` · [DOC](#src-doc), [PROG](#src-prog) | S · U | 제출 대기·검토·보완·승인을 사용자 본인 배정과 최신 버전에 한정해 표시한다. |
| EM-09 | 서류 제출·재제출 | FR-016, FR-017, FR-024 | UF-05 | 부분 | REFACTOR | `P3/app/details.tsx:14` · [DOC](#src-doc), [REVIEW](#src-review) | S · H | 샘플 서류 재제출 UI를 활용한다. 실제 실패·검사 대기·권한 회수·재시도는 별도 검증한다. |
| EM-10 | 외부 계약 안내·상태 | FR-018, FR-019, FR-024 | UF-06 | 유사 | REWRITE | `P3/lib/service.ts:136` · [CONTRACT](#src-contract) | S · U | 기존 자체 서명 단계를 제거 대상으로 두고 외부 안내·진행·담당자 완료 확인을 구분한다. |
| EM-11 | 회사·조직 소개 | FR-025, FR-033, FR-036, FR-037, FR-041 | 직접 표기 없음 | 부분 | REFACTOR | `P3/app/company-explorer.tsx:90` · [ORG](#src-org), [READ](#src-read) | S | 조직도·공개 콘텐츠 동선을 활용하고 공통 교육과 연계한다. 타사 직무·인물 예시는 분리 보관한다. |
| EM-12 | 콘텐츠 학습 A | FR-024, FR-025, FR-026, FR-036, FR-041 | UF-09, UF-10 | 부분 | REFACTOR | `P3/app/details.tsx:27` · [READ](#src-read), [PUBLISH](#src-publish) | S · U | 게시 자료 확인 UI를 활용한다. 지원 형식·승인된 A 완료 조건과 일반 경로를 연결한다. |
| EM-13 | 인터랙티브 미션 B | FR-024, FR-025, FR-026, FR-037 | UF-09, UF-10 | 부분 | REFACTOR | `P3/lib/v03-learning.ts:34` · [LEARN](#src-learn), [PLACE](#src-place) | S · H | 퀴즈/선택과 피드백을 콘텐츠별 B 완료 조건으로 바꾸고 공간 없는 대체 동선을 확인한다. |
| EM-14 | 상황 시뮬레이션 C | FR-024, FR-025, FR-026, FR-038 | UF-09, UF-10 | 부분 | REFACTOR | `P3/lib/v03-learning.ts:34` · [LEARN](#src-learn), [PUBLISH](#src-publish) | S · H | 분기·재개·승인 피드백을 활용한다. 점수 비교와 자유 AI 평가를 제한적 C 범위에서 분리한다. |
| EM-15 | 온보딩 완료·복습 | FR-027, FR-034, FR-046 | UF-11, UF-13 | 유사 | REWRITE | `P3/lib/journey.ts:3` · [PROG](#src-prog), [LEARN](#src-learn) | S · U | 준비 완료·재연습 데이터에서 필수 미션 전체 완료와 복습 가능 범위를 다시 설계한다. |
| EM-16 | 알림·일정 | FR-008, FR-014, FR-017, FR-028 | 직접 표기 없음 | 부분 | REFACTOR | `P3/lib/v03-model.ts:74` · [SCHED](#src-sched), [ADMIN](#src-admin) | S · U | 문의/알림과 기한 정보를 살리고 공개일·보완·안내 상태, 읽음·재발송 범위를 정한다. |
| EM-17 | 계정·로그아웃 | FR-003, FR-005 | 직접 표기 없음 | 없음 | NEW | `P3/lib/domain.ts:10` · [ROLE](#src-role), [INV](#src-inv) | S · N | 검증용 역할 전환 UI는 참고 범위다. 실제 계정 정보, 로그아웃, 회수 후 화면을 설계한다. |
| CA-01 | 기업 운영 대시보드 | FR-044, FR-045 | UF-02, UF-12 | 부분 | REFACTOR | `P3/app/workspace.tsx:24` · [ADMIN](#src-admin), [PROG](#src-prog) | S · H | 운영 큐와 대상자 요약을 살리고 단일 기업의 입사 행정·필수 미션과 불일치를 점검한다. |
| CA-02 | 입사자 목록·등록 | FR-009, FR-013, FR-044 | UF-03, UF-04 | 부분 | REFACTOR | `P3/app/details.tsx:94` · [CAND](#src-cand), [INV](#src-inv) | S · U | 입사 건 등록/편집을 재사용 후보로 두고 기업별 중복·외부 수락 입력을 정한다. |
| CA-03 | 입사자 상세·초대 | FR-002, FR-005, FR-009, FR-013, FR-021, FR-044, FR-045 | UF-04, UF-12, UF-13 | 부분 | REFACTOR | `P3/app/details.tsx:94` · [CAND](#src-cand), [INV](#src-inv), [PROG](#src-prog) | S · U | 상세·재발행·회수 흐름을 활용한다. 외부 수락 근거, 정식 활성화, 공통 여정 배정을 표시한다. |
| CA-04 | 입사 제안 목록 | FR-010, FR-012 | UF-04 | 유사 | REWRITE | `A8/domain.mjs:495` · [OFFER](#src-offer), [ADMIN](#src-admin) | S · A | 단일 제안의 대시보드를 다건 목록·발송/열람/문의/기한별 필터로 재구성한다. |
| CA-05 | 입사 제안 작성 | FR-010 | UF-03, UF-04 | 없음 | NEW | `A8/domain.mjs:495` · [OFFER](#src-offer), [CAND](#src-cand) | S · N | 기업별 조건·첨부·회신 기한·제안 버전을 한 초안에서 편집/검토하는 화면이 필요하다. |
| CA-06 | 입사 제안 상세 | FR-010, FR-011, FR-012 | UF-03, UF-04 | 부분 | REFACTOR | `A8/domain.mjs:495` · [OFFER](#src-offer), [ADMIN](#src-admin) | S · A | 초대·회신 확인을 활용하고 원본 버전별 발송·문의·철회 이력과 재발송 정책을 보충한다. |
| CA-07 | 입사 준비 항목 설정 | FR-008, FR-014 | UF-05 | 부분 | REFACTOR | `P3/lib/domain.ts:53` · [CHECK](#src-check), [SCHED](#src-sched), [MODULE](#src-module) | S · U | 준비물·첫날 안내·기한을 회사 공통 템플릿으로 구성하고 변경 적용 시점을 안내한다. |
| CA-08 | 서류 제출 항목 설정 | FR-015 | UF-05 | 부분 | REFACTOR | `P3/lib/domain.ts:21` · [MODULE](#src-module), [CHECK](#src-check) | S · U | 사용자 정의 서류 규칙을 최소 수집·필수 여부·안내·마감 및 승인 주체와 연결한다. |
| CA-09 | 서류 검수 목록 | FR-016, FR-017 | UF-05 | 부분 | REFACTOR | `P3/lib/service.ts:32` · [REVIEW](#src-review), [ADMIN](#src-admin) | S · H | 검토 큐를 기업 내 접근 가능한 최신 제출본과 마감·보완 상태에 한정한다. |
| CA-10 | 서류 검수 상세 | FR-016, FR-017, FR-024 | UF-05, UF-12 | 부분 | REFACTOR | `P3/app/details.tsx:14` · [DOC](#src-doc), [REVIEW](#src-review) | S · H | 열람·승인·사유 있는 보완 및 이력 UI를 살리고 파일 검사·회수·구버전 경고를 확인한다. |
| CA-11 | 외부 계약 설정·확인 | FR-018, FR-019 | UF-06 | 없음 | NEW | `P3/lib/service.ts:136` · [CONTRACT](#src-contract), [REVIEW](#src-review) | S · N | 외부 계약 설정·링크 관리와 담당자 수동 확인·정정을 결합한 관리 화면이 필요하다. |
| CA-12 | 공통 여정 목록 | FR-020, FR-021 | UF-08 | 유사 | REFACTOR | `P3/lib/v03-model.ts:59` · [PLAN](#src-plan), [ROAD](#src-road) | S · U | 기존 구성·발행본을 단일 기업 공통 여정의 초안/게시/배정 상태로 정리한다. |
| CA-13 | 단계·미션 편집 | FR-008, FR-020, FR-023, FR-024, FR-035 | UF-07, UF-08 | 부분 | REFACTOR | `P3/lib/v03-model.ts:59` · [PLAN](#src-plan), [PLACE](#src-place) | S · H | 단계 순서 편집과 검사 UI를 활용하고 필수·선택, 공개일·선행 미션을 표현한다. |
| CA-14 | 활동 연결·여정 검토 | FR-006, FR-020, FR-021, FR-024, FR-025, FR-042 | UF-07, UF-08 | 부분 | REFACTOR | `P3/lib/v03-model.ts:59` · [PLAN](#src-plan), [PUBLISH](#src-publish), [PROG](#src-prog) | S · U | 게시 전 검사 화면을 미션 ID 기준으로 묶고 공간/일반 대체·미승인 콘텐츠·비활성 모듈을 확인한다. |
| CA-15 | 교육 자료 목록·등록 | FR-039 | UF-07 | 부분 | REFACTOR | `P3/app/v03-file-extract.ts:3` · [SOURCE](#src-source), [PUBLISH](#src-publish) | S · H | 자료 추출·출처 등록을 활용하고 기업 소유권·전송 허용 범위·파일 제한을 입력받는다. |
| CA-16 | AI 콘텐츠 초안 생성 | FR-040 | UF-07 | 부분 | REFACTOR | `P3/lib/v03-ai.ts:103` · [GEN](#src-gen), [SOURCE](#src-source) | S · H | 규칙 기반 생성·편집을 재현했다. 모델 사용 여부를 구분하고 동의 없는 자료, 실패 후 수동 경로를 확인한다. |
| CA-17 | 콘텐츠 목록·버전 | FR-041, FR-042 | UF-07 | 부분 | REFACTOR | `P3/lib/v03-actions.ts:40` · [PUBLISH](#src-publish), [READ](#src-read) | S · U | 초안·게시본 목록과 개정 이력을 살리고 적용 중인 버전·연결 미션을 노출한다. |
| CA-18 | 콘텐츠 편집·승인·게시 | FR-036, FR-037, FR-038, FR-040, FR-041, FR-042 | UF-07 | 부분 | REFACTOR | `P3/lib/v03-actions.ts:40` · [PUBLISH](#src-publish), [LEARN](#src-learn) | S · H | 편집·검토·게시 동선을 살린다. 기업 최종 승인자와 제한적 C 피드백 승인 범위를 구분한다. |
| CA-19 | 가상 회사 공간 구성 | FR-030, FR-035 | 직접 표기 없음 | 유사 | REWRITE | `P3/lib/v03-model.ts:66` · [PLACE](#src-place), [WORLD](#src-world) | S · H | 3D 편집/검사는 참조한다. 기업별 이미지 배경·스프라이트·통행 가능 영역과 미리보기가 필요하다. |
| CA-20 | 공간 상호작용 연결 | FR-025, FR-031, FR-032, FR-033, FR-035 | 직접 표기 없음 | 부분 | REFACTOR | `P3/lib/v03-model.ts:66` · [PLACE](#src-place), [MAP](#src-map) | S · H | 장소 배치·자료 연결을 살리고 미션 ID·도착 위치·동행 경로·잠금·일반 대체 경로를 연결한다. |
| CA-21 | 입사자 이수 목록 | FR-026, FR-045 | UF-12 | 부분 | REFACTOR | `P3/app/workspace.tsx:24` · [ADMIN](#src-admin), [PROG](#src-prog) | S · U | 기존 대상자별 집계를 필수 미션 분모·기한 초과·배정 버전으로 바꾸고 입사자 값과 대조한다. |
| CA-22 | 입사자 이수 상세 | FR-024, FR-026, FR-027, FR-045, FR-046 | UF-12 | 부분 | REFACTOR | `P3/app/details.tsx:94` · [CAND](#src-cand), [LEARN](#src-learn), [PROG](#src-prog) | S · U | 입사 건 상세·시도 이력에서 미션별 최신 상태·보완·복습을 보여주고 평가 점수는 분리한다. |
| CA-23 | 모듈 설정 | FR-006 | 직접 표기 없음 | 부분 | REFACTOR | `P3/lib/domain.ts:21` · [MODULE](#src-module), [ADMIN](#src-admin) | S · U | 설정 의존성 검사를 살리고 변경 후 기존 배정·안내·접근에 미치는 영향을 검토한다. |
| CA-24 | 브랜드·아바타 설정 | FR-007, FR-029 | 직접 표기 없음 | 부분 | REFACTOR | `P3/app/v03-editors.tsx:31` · [BRAND](#src-brand), [NUDGE](#src-nudge) | S · H | 이름·색상·외형 설정 UI를 활용한다. 기업별 적용 범위와 로고 권리·Guide 표현 일관성을 검수한다. |
| CA-25 | 관리자·초대 설정 | FR-002, FR-004 | 직접 표기 없음 | 없음 | NEW | `P3/lib/operations.ts:37` · [INV](#src-inv), [ROLE](#src-role) | S · N | 입사자 수동 초대와 달리 기업 관리자 멤버십·초대·회수 및 자신의 권한 변경 제한이 필요하다. |
| PA-01 | 기업 목록 | FR-001, FR-043 | UF-01, UF-02 | 없음 | NEW | `P3/app/api/workspace/route.ts:9` · [TEN](#src-ten), [ADMIN](#src-admin) | S · N | A/B 선택기를 대체할 플랫폼 기업 목록과 구축 상태 조회가 필요하다. |
| PA-02 | 기업 생성·상세 | FR-001, FR-043 | UF-01 | 없음 | NEW | `P3/app/api/workspace/route.ts:9` · [TEN](#src-ten), [BRAND](#src-brand) | S · N | 기업 생성·전용 경로 충돌·초기 상태·허용 데이터 범위를 다루는 화면을 설계한다. |
| PA-03 | 초기 브랜드·모듈 | FR-006, FR-007, FR-043 | UF-01 | 유사 | REFACTOR | `P3/app/v03-editors.tsx:31` · [BRAND](#src-brand), [MODULE](#src-module) | S · H | 회사 편집 위젯은 활용 가능하다. 플랫폼 구축자의 변경 범위·기업별 저장·인계를 분리한다. |
| PA-04 | 공간·아바타 템플릿 | FR-029, FR-030, FR-035, FR-043 | UF-01 | 유사 | REWRITE | `P3/app/v03-world.tsx:30` · [WORLD](#src-world), [PLACE](#src-place), [BRAND](#src-brand) | S · H | 구형 공간 편집기는 참고한다. 공통 2.5D 템플릿 선택과 기업별 표현/이동 검증을 설계한다. |
| PA-05 | 콘텐츠·여정 구축 지원 | FR-020, FR-039, FR-040, FR-041, FR-043 | UF-01 | 유사 | REWRITE | `P3/app/v03-file-extract.ts:3` · [SOURCE](#src-source), [PUBLISH](#src-publish), [PLAN](#src-plan) | S · H | 기존 회사 작성 UI를 참조해 플랫폼의 지원 초안과 기업의 검수/게시 권한을 분리한다. |
| PA-06 | 기업 관리자 초대·인계 | FR-002, FR-004, FR-043 | UF-01 | 없음 | NEW | `P3/lib/operations.ts:37` · [INV](#src-inv), [ROLE](#src-role) | S · N | 플랫폼→기업 관리자 초대, 만료·최초 활성화·구축 인계 기록이 필요하다. |
| PA-07 | 플랫폼 운영 지원 | FR-004, FR-043 | 직접 표기 없음 | 없음 | NEW | `P3/app/maintenance.tsx:4` · [OPS](#src-ops), [ADMIN](#src-admin) | S · N | 기업별 장애 신호와 제한된 운영 지원 화면을 설계하고 입사자 민감 원문 접근은 기본 차단한다. |

## 사용자 흐름

각 행은 전체 흐름의 권고다. 레거시에서 재현한 구간과 신규 종단 검증이 필요한 구간은 마지막 열에 표시했다. FR·NFR·TC 표기는 기획의 연결 식별자다.

| 흐름 | 기획 범위 | 본문·예외에 명시된 화면 | 기획의 연결 ID | 처리 | 코드 및 근거 | 검증 | 레거시 근거와 미충족 경로 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UF-01 | 플랫폼 구축: PreOn Admin 인증 | PA-01, PA-02, PA-03, PA-04, PA-05, PA-06 | FR-001/004/006/007/029/030/035/043, TC-E2E-01 | NEW | `P3/app/v03-editors.tsx:31` · [BRAND](#src-brand), [ADMIN](#src-admin), [TEN](#src-ten) | S · N | 회사 설정 위젯은 있으나 플랫폼 인증→기업 생성→인계의 종단 흐름이 없다. 구축 지원과 최종 기업 게시 권한을 나눈다. |
| UF-02 | 인증 및 기업 진입: 초대/로그인 | AU-01, AU-02, AU-04, EM-01, EM-03, CA-01, PA-01 | FR-002~005, NFR-001/002 | REWRITE | `P3/lib/operations.ts:37` · [INV](#src-inv), [ROLE](#src-role), [TEN](#src-ten) | S · U | 재초대 수명은 참고한다. 대상 이메일 인증 뒤 서버 멤버십·활성 상태에 따라 기본 화면/제안 전용 화면으로 이동해야 한다. |
| UF-03 | 내부 입사 제안 | AU-01, AU-02, AU-03, EM-01, EM-02, EM-03, CA-02, CA-05, CA-06 | FR-002/003/005/009~012, TC-E2E-03/04 | REWRITE | `A8/domain.mjs:495` · [OFFER](#src-offer), [CAND](#src-cand), [INV](#src-inv) | S · A | A4·A8의 가져오기→초대→수락·거절만 실행했다. 개인 제안 원본·인증·문의·활성화까지 이어지는 경로가 필요하다. |
| UF-04 | 외부 입사 수락 또는 오퍼 모듈 비활성화 | AU-01, AU-02, AU-03, EM-01, EM-03, CA-02, CA-03, CA-04, CA-05, CA-06 | FR-005/006/013/021, TC-E2E-04 | REFACTOR | `P3/lib/operations.ts:37` · [INV](#src-inv), [CAND](#src-cand), [MODULE](#src-module) | S · U | 외부 수락 확인과 수동 안내를 살린다. 오퍼 모듈이 꺼진 기업의 계정 활성화와 공통 여정 배정까지 확인한다. |
| UF-05 | 입사 준비 및 서류 | EM-03, EM-07, EM-08, EM-09, CA-07, CA-08, CA-09, CA-10 | FR-014~017/024/026, TC-E2E-05, NFR-003 | REFACTOR | `P3/lib/domain.ts:53` · [CHECK](#src-check), [DOC](#src-doc), [REVIEW](#src-review) | S · U · H | 서류 재제출·검토는 재현했다. 실제 보호된 파일과 최신 승인본만 여정에 반영되는지 운영 경계에서 검수한다. |
| UF-06 | 외부 전자계약 | EM-03, EM-10, CA-11 | FR-018/019/024, TC-E2E-06 | NEW | `P3/lib/service.ts:136` · [CONTRACT](#src-contract), [REVIEW](#src-review) | S · N | 링크 진입→외부 처리→담당자 확인→공통 진도 경로가 없다. 클릭·사용자 선언·자체 서명과 체결 확인을 구별한다. |
| UF-07 | 기업 콘텐츠 제작 | CA-13, CA-14, CA-15, CA-16, CA-17, CA-18 | FR-039~042, TC-E2E-02, NFR-004 | REFACTOR | `P3/app/v03-file-extract.ts:3` · [SOURCE](#src-source), [GEN](#src-gen), [PUBLISH](#src-publish) | S · U · H | 자료→규칙 초안→검토·게시→배정은 재현했다. 실제 전송 동의·공급자 실패·기업 최종 승인과 미게시본 격리를 검수한다. |
| UF-08 | 공통 여정 구성 및 배정 | EM-03, CA-12, CA-13, CA-14 | FR-006/008/020~027/042 | REFACTOR | `P3/lib/v03-model.ts:59` · [PLAN](#src-plan), [MODULE](#src-module), [ROAD](#src-road) | S · U · H | 기존 편집기 발행·기존 배정에 적용을 재현했다. 공통 여정, 필수/선택, 비활성 모듈, 개정 적용 정책을 맞춘다. |
| UF-09 | 학습 미션: 가상공간 활성화 | EM-03, EM-04, EM-05, EM-06, EM-12, EM-13, EM-14 | FR-022~038, TC-E2E-07 | REWRITE | `P2/app/company-explorer.tsx:1` · [MAP](#src-map), [WORLD](#src-world), [LEARN](#src-learn) | S · H | 3D와 분기 학습은 각각 동작한다. 동일 미션 ID의 2.5D 이동/동행→도착→활동→진도 반영 경로는 새로 설계한다. |
| UF-10 | 학습 미션: 공간 비활성화 또는 일반 화면 | EM-03, EM-04, EM-12, EM-13, EM-14 | FR-006/024~028/036~038, TC-E2E-08 | REFACTOR | `P3/app/details.tsx:27` · [READ](#src-read), [LEARN](#src-learn), [MAP](#src-map) | S · H | 목록 대체와 학습을 각각 재현했다. 공간 모듈을 꺼도 같은 목표·완료 규칙을 달성하도록 하나의 배정으로 대조한다. |
| UF-11 | 부분 개방형 자유 탐험·복습 | EM-03, EM-05, EM-06, EM-15 | FR-023~027/031~034/046, TC-E2E-09 | REWRITE | `P3/lib/v03-model.ts:66` · [PLACE](#src-place), [PROG](#src-prog), [LEARN](#src-learn) | S · U · H | 탐험·재연습은 있다. 필수 완료 전 부분 개방과 완료 후 공개 범위 확장, 선택 잔여·중복 이수 조건을 함께 검증한다. |
| UF-12 | 관리자 이수 현황 및 후속 조치 | CA-01, CA-03, CA-10, CA-21, CA-22 | FR-004/026/044/045, TC-E2E-10 | REFACTOR | `P3/app/workspace.tsx:24` · [ADMIN](#src-admin), [PROG](#src-prog), [REVIEW](#src-review) | S · U | 건별 현황과 조치를 공통 미션 기준으로 집계하고, 관리자·입사자 시점의 값과 마감 판정을 비교한다. |
| UF-13 | 중단·재접속·종료·접근 회수 | AU-01, AU-02, EM-03, EM-05, EM-15, CA-03 | FR-005/026/046, NFR-002/006 | TBD | `P3/app/api/workspace/route.ts:23` · [STORE](#src-store), [ROLE](#src-role), [LEARN](#src-learn) | S · U · H | 일부 학습 재개·초대 회수를 확인했다. 실제 계정의 재개 단위·완료 후 보존/회수·복습 정책을 정한 뒤 종단 재검증한다. |

## 코드 근거 색인

| 근거 | 원본 내부 경로와 시작 줄 | 심벌·확인 범위 | 관련 기존 테스트/추가 검사 |
| --- | --- | --- | --- |
| <a id="src-ten"></a>TEN | `P3/app/api/workspace/route.ts:9`<br>`P3/db/schema.ts:3` | context, workspaces. 데모 사용자·A/B별 JSON 스냅숏과 revision. 운영 기업 디렉터리와 멤버십이 필요한 경계. | `P3/tests/domain.test.ts:19`<br>`P3/tests/offline.test.ts:7` · 데모 저장 경계 |
| <a id="src-role"></a>ROLE | `P3/lib/domain.ts:10`<br>`P3/lib/service.ts:9`<br>`P3/lib/demo-session.ts:1` | roles, authorizeRole, 데모 세션. HR·급여·팀 등의 도메인 접근 규칙과 입사자별 투영. | `P3/tests/domain.test.ts:43`<br>`P3/tests/operations.test.ts:10` · 타 입사 건·재배정 |
| <a id="src-inv"></a>INV | `P3/lib/operations.ts:37`<br>`P3/app/operations-panels.tsx:19` | runOperation의 issueInvite·acceptInvite·offerConfirm. 수동 안내·외부 수락 근거 수집. 이메일 소유 증명 없음. | `P3/tests/operations.test.ts:5`<br>`P3/tests/operations.test.ts:9`<br>`P3/tests/domain.test.ts:48` · 수락·수동 초대·회수 |
| <a id="src-offer"></a>OFFER | `A8/domain.mjs:495`<br>`A8/public/candidate.mjs:47`<br>`A8/public/admin.mjs:56` | import·invite·accept·decline, offer, dashboard. 합성 지원 건의 버전·회신·기한. A4/public/candidate.mjs:40과 비교. | `A8/domain.mjs:500`<br>`A4/public/candidate.mjs:40` · 감사 추가 실행으로 두 버전 합성 제안의 수락/거절 확인 |
| <a id="src-cand"></a>CAND | `P3/app/details.tsx:94`<br>`P3/app/details.tsx:95`<br>`P3/lib/operations.ts:37` | HireDetail·HireForm, 대상자 생성·초대·기존 템플릿 적용. | `P3/tests/domain.test.ts:57`<br>`P3/tests/operations.test.ts:6` · 가상 입사자 생성 |
| <a id="src-module"></a>MODULE | `P3/lib/domain.ts:21`<br>`P3/lib/domain.ts:54`<br>`P3/lib/operations.ts:14` | validateConfig·enabled·operationalConfig. 레거시 기능 플래그와 담당 의존성. | `P3/tests/domain.test.ts:41`<br>`P3/tests/domain.test.ts:50` · 모듈 의존·비활성 |
| <a id="src-brand"></a>BRAND | `P3/app/v03-editors.tsx:31`<br>`P3/app/v03-buddy.tsx:11`<br>`P3/lib/v03-model.ts:115` | WorldSettings·BuddyFace·validateV3Config. 기업 표현, 설정 발행, 색상·표시 검증. | `P3/tests/v03.test.ts:118`<br>`P3/tests/v03-browser.mjs:156` · 브랜드/아바타 설정·게시 |
| <a id="src-sched"></a>SCHED | `P3/lib/v03-model.ts:74`<br>`P3/app/v03-journey.tsx:25`<br>`P3/app/operations-panels.tsx:10` | offsetDay, 단계 날짜, ActionInbox. 상태 안내 및 입사일 기준 계산. | `P3/tests/operations.test.ts:11`<br>`P3/tests/v03.test.ts:17` · 일정 발행·날짜 계산 |
| <a id="src-check"></a>CHECK | `P3/lib/domain.ts:53`<br>`P3/lib/operations.ts:26`<br>`A8/public/candidate.mjs:392` | syncTasks·applyRules·firstDay. 필수 준비 업무, 마감·안내, 데모별 상태. | `P3/tests/operations.test.ts:7`<br>`P3/tests/domain.test.ts:53` · 템플릿·필수 분모 |
| <a id="src-doc"></a>DOC | `P3/app/details.tsx:14`<br>`P3/app/api/files/route.ts:6`<br>`A8/public/admin.mjs:94` | TaskDetail, GET/POST, docDetail. 원본 권한·재제출·버전, A8은 샘플 선택. | `P3/tests/offline.test.ts:8`<br>`P3/tests/offline.test.ts:11`<br>`P3/tests/v03-browser.mjs:52` · 합성 파일 다운로드·오류·재제출 |
| <a id="src-review"></a>REVIEW | `P3/lib/service.ts:32`<br>`P3/app/operations-panels.tsx:10`<br>`A8/domain.mjs:679` | mutate·ActionInbox·reviewDoc. 검토 결과와 제출 이력, 담당 범위. | `P3/tests/domain.test.ts:47`<br>`P3/tests/v03-browser.mjs:122` · 구버전 승인 거부·급여 역할 검수 |
| <a id="src-contract"></a>CONTRACT | `P3/lib/service.ts:136`<br>`P3/app/details.tsx:24`<br>`P3/lib/operations.ts:25` | contract는 자체 서명 상태. safeLink는 외부 링크 형식만 검사. 외부 체결 사실은 별도. | `P3/tests/domain.test.ts:51` · 자체 서명/교부 테스트. 외부 서명 서비스는 미실행 |
| <a id="src-plan"></a>PLAN | `P3/lib/v03-model.ts:59`<br>`P3/app/v03-editors.tsx:31`<br>`P3/lib/operations.ts:31` | appliedJourney·WorldSettings·publishPlan. 팀·경력 조건, 게시 버전, 입사자별 적용. | `P3/tests/preon-experience.test.ts:46`<br>`P3/tests/v03.test.ts:17` · 발행본 적용·순환 |
| <a id="src-road"></a>ROAD | `P3/app/v03-journey.tsx:9`<br>`P3/lib/journey.ts:7` | JourneyRoad·journey. 단계·상세 진입, 90일 로드맵과 행정 단계. | `P3/tests/v03-browser.mjs:42`<br>`P3/tests/operations.test.ts:4` · 지도·키보드·깃발 |
| <a id="src-prog"></a>PROG | `P3/lib/journey.ts:3`<br>`P3/lib/v03-actions.ts:10`<br>`P3/offline/engine.ts:7` | isDone·journeyProgress·v3View·offlineStep. 완료 산식, 개인별 확인·시도, revision. | `P3/tests/domain.test.ts:10`<br>`P3/tests/v03.test.ts:79` · 구형 분모·시도/재연습 |
| <a id="src-nudge"></a>NUDGE | `P3/app/v03-buddy.tsx:14`<br>`P3/app/v03-activity.tsx:42` | BuddyNudge·LearningGuide. 화면·상태별 안내와 추천. BuddyChat은 별개. | `P3/tests/v03-browser.mjs:52`<br>`P3/tests/v03.test.ts:118` · 구형 대화·표시 설정. 새 추천 이벤트 전체는 미실행 |
| <a id="src-map"></a>MAP | `P2/app/company-explorer.tsx:1`<br>`P3/app/company-explorer.tsx:25`<br>`P3/app/v03-explorer.tsx:10` | CompanyExplorer·Explorer. 클릭형 장소/자료 목록 및 모드 전환. | `P3/tests/v03-fallback.mjs:15`<br>`P3/tests/v03-browser.mjs:74` · 목록 대체와 3D/장소 선택 |
| <a id="src-world"></a>WORLD | `P3/app/v03-world.tsx:30`<br>`P3/lib/v03-model.ts:91` | VirtualWorld·validateOffice. Three.js 카메라/입력·타일·통행 및 장소 배치 검사. | `P3/tests/v03-browser.mjs:74`<br>`P3/tests/v03.test.ts:67` · 구형 렌더링·이동·배치 |
| <a id="src-place"></a>PLACE | `P3/lib/v03-model.ts:66`<br>`P3/app/v03-explorer.tsx:19`<br>`P3/app/v03-editors.tsx:167` | appliedOffice·interact·OfficeFloor. 가시 장소와 연계 자료·NPC, 배치 편집. | `P3/tests/v03.test.ts:67`<br>`P3/tests/preon-experience.test.ts:26` · 연결성·공개·게시 |
| <a id="src-org"></a>ORG | `P3/app/company-explorer.tsx:90`<br>`A8/public/candidate.mjs:375`<br>`A8/domain.mjs:129` | TeamDirectory·org·publicOrg. 조직 소개와 공개 프로필, 브랜드 데모의 열람 화면. | `A4/public/candidate.mjs:154`<br>`A8/public/candidate.mjs:375` · 조직도 정적 검사. 양 포털 첫 화면만 별도 브라우저 확인 |
| <a id="src-read"></a>READ | `P3/app/details.tsx:27`<br>`P3/lib/journey.ts:5`<br>`A8/domain.mjs:623` | ArticleDetail·articleApplies·read. 대상별 게시 자료 열람/확인. | `P3/tests/preon-experience.test.ts:9`<br>`P3/tests/operations.test.ts:19` · 열람/확인 구별·게시 범위 |
| <a id="src-learn"></a>LEARN | `P3/lib/v03-learning.ts:34`<br>`P3/lib/v03-learning.ts:56`<br>`P3/app/v03-activity.tsx:8` | validateGraph·recordActivity·BranchExperience. 승인 선택지·피드백, 분기, 재시도와 완료. | `P3/tests/v03.test.ts:79`<br>`P3/tests/v03-browser.mjs:102` · 분기·재개·결과 |
| <a id="src-source"></a>SOURCE | `P3/app/v03-file-extract.ts:3`<br>`P3/app/v03-builder.tsx:44`<br>`P3/lib/v03-ai.ts:95` | extractKnowledge·EducationBuilder·generationSources. 텍스트/DOCX/PDF 추출·출처 선택. | `P3/tests/v03-browser.mjs:126`<br>`P3/tests/v03.test.ts:94` · 원문 추출·출처 버전 |
| <a id="src-gen"></a>GEN | `P3/lib/v03-ai.ts:103`<br>`P3/lib/v03-ai.ts:151`<br>`P3/lib/v03-provider-server.ts:7` | localGeneration·modelGeneration·prepareV3. 로컬 규칙·모델 어댑터 분기, 입력/결과 출처 검사. | `P3/tests/v03.test.ts:46`<br>`P3/tests/v03.test.ts:127` · 모델 fixture·오류/시간 초과와 규칙 생성 |
| <a id="src-publish"></a>PUBLISH | `P3/lib/v03-actions.ts:40`<br>`P3/app/v03-builder.tsx:131`<br>`P3/app/details.tsx:27` | runV3·GeneratedCard·ArticleDetail. 초안·수정·검토·발행, 자료/버전 링크. | `P3/tests/v03.test.ts:94`<br>`P3/tests/v03-browser.mjs:146` · 검수·승인·게시/배정 |
| <a id="src-admin"></a>ADMIN | `P3/app/workspace.tsx:24`<br>`P3/app/operations-panels.tsx:10`<br>`P3/app/details.tsx:94` | adminMenu·ActionInbox·HireDetail. 역할별 업무·입사자 상세. 플랫폼 운영 UI와 구별. | `P3/tests/domain.test.ts:44`<br>`P3/tests/v03-browser.mjs:122` · 레거시 담당자 표시·검수 |
| <a id="src-store"></a>STORE | `P3/app/api/workspace/route.ts:23`<br>`P3/offline/runtime.ts:5`<br>`P3/db/schema.ts:3` | save·execute·workspaces. 서버 revision과 IndexedDB 저장 경계. | `P3/tests/offline.test.ts:9`<br>`P3/tests/offline.test.ts:11` · 오프라인 복구·충돌. 서버 저장은 정적 검사 |
| <a id="src-ops"></a>OPS | `P3/app/maintenance.tsx:4`<br>`P3/app/api/maintenance/route.ts:1`<br>`P3/app/api/files/route.ts:10` | Maintenance·점검/복구 핸들러·첨부 열람 이벤트. 데모 백업과 이벤트. | `P3/tests/offline.test.ts:10`<br>`P3/tests/operations.test.ts:16` · 보존·복원. 운영 감사 시스템은 미검증 |
| <a id="src-ui"></a>UI | `P3/components/ui/button.tsx:1`<br>`P3/app/v03.css:1`<br>`P3/tests/v03-browser.mjs:1` | 버튼·초점/상태 스타일과 브라우저 상호작용. 앱 화면은 레거시 역할과 결합. | `P3/tests/v03-browser.mjs:42`<br>`P3/tests/v03-browser.mjs:172` · 키보드, 화면 너비 네 가지·모션 감소 |
| <a id="src-air"></a>AIR | `A4/public/candidate.mjs:40`<br>`A8/domain.mjs:68`<br>`A8/public/assets/air-premia-logo.png` | 별도 브랜드 제안 UI 및 합성 자료. 회사 로고와 절차는 재사용 권리/현장 증빙 미확인. | `A4/qa/browser.mjs:1`<br>`A8/README.md:1` · 원본 QA·브랜드 출처. 이번 실행은 별도 4포털/합성 제안 검사 |


## 검토 및 승인 기준

팀은 NEW·REWRITE의 수용 경계, TBD의 결정 주체, 재사용 후보의 권한·저장·디자인 의존성을 대조한다. 파일럿 데이터와 후속 검수 결과를 해당 Issue에 연결한 뒤 팀 판단을 기록한다.
