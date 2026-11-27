# PreOn 디자인 시스템

## 문서 관리

- 목적은 제품 기획 v0.3의 화면과 흐름을 역할별 디자인으로 검토하는 것이다.
- 작성 책임자와 검토자는 팀 지정 대기. 문서 상태는 Draft.
- 관련 업무 [#26 디자인 시스템 제작](https://github.com/preon-team/preon/issues/26). [제품 결정](../06-decisions/PRODUCT_DECISIONS.md) · [화면 목록](SCREEN_INVENTORY.md) · [사용자 흐름](USER_FLOW.md)
- 기준은 [#41 eebb5f8](https://github.com/preon-team/preon/commit/eebb5f8724a22f7f9615c3e1eeca89b521c48505)이다. [#42의 서류 보완·여정 게시·콘텐츠 승인 분석](https://github.com/preon-team/preon/blob/67fe055ed2d44b79c5071eb7a65a4ded9eac9e3b/docs/04-engineering/LEGACY_GAP_REPORT.md), [#43의 ELI 검증](https://github.com/preon-team/preon/blob/75d41754134ff29ea0a85f84f96a68311fee711f/docs/04-engineering/ELI_FEASIBILITY_REPORT.md), [공간 검증](https://github.com/preon-team/preon/blob/75d41754134ff29ea0a85f84f96a68311fee711f/docs/04-engineering/VIRTUAL_SPACE_FEASIBILITY_REPORT.md)을 표현과 상태 설계에 참고했다.

## 디자인 기준과 예시

PD-085~088은 사용자 확정·팀 승인 대기다. Employee는 Playful Learning, Company Admin은 Professional + Immersive, PreOn Admin은 Professional SaaS를 사용한다. 기본 브랜드 색은 #3584FB다. 기업별 브랜드와 역할은 독립 축이며, 가상 기업 두 곳에 같은 화면을 적용해 검토한다.

[디자인·토큰 및 반응형 기준](../../experiments/design-system/DESIGN.md) · [문구](../../experiments/design-system/UX-WRITING.md) · [아이콘](../../experiments/design-system/ICON.md) · [실행 방법](../../experiments/design-system/README.md) · [실측 명암비 및 화면 캡처](../../experiments/design-system/VERIFICATION.md)

예를 들어 서류 제출과 승인은 화면과 역할을 건너는 별도 행동이다. 입사자가 가상 확인서를 제출하면 ‘검수 대기’가 표시되고 관리자의 승인 뒤 여정 지도의 필수 완료 수가 증가한다.

## 대표 경험과 추적 관계

화면 열은 대표 화면과 함께 검토하는 인접 화면을 표시한다. 인접 화면의 행동 일부를 대표 화면 안에서 검토할 수 있다.

| 대표 화면 | 함께 확인할 화면 | 기준 흐름 | 검토할 요구사항 | 첫 행동 및 확인점 |
|---|---|---|---|---|
| EM-03 여정 지도 | EM-04, EM-15 | UF-08~11 | FR-022/025/026/027 | 다음 미션 시작 → 완료 수 변경 → 복습 |
| EM-05 가상 회사 | EM-06 | UF-09/11 | FR-030/031/032/034 | 동행 요청 → 동의 → 자료실 도착 → 직접 목적지 선택 |
| EM-13 학습 미션 | EM-04 | UF-09/10 | FR-024/025/026/037 | 객관식 응답 → 오답 피드백·재시도 → 동일 미션 이수 |
| EM-09 서류 제출 | EM-08 | UF-05 | FR-016/017/024 | 샘플 선택 → 검수 대기 → 보완 후 재제출 |
| CA-01 운영 현황 | CA-09 | UF-12 | FR-044/045 | 단계별 분포 확인 → 서류 검수 |
| CA-13 여정 편집 | CA-14 | UF-08 | FR-020/024 | 유일한 필수 미션 해제 → 게시 차단(BR-12) |
| CA-16 콘텐츠 제작 | CA-18 | UF-07 | FR-040/041/042 | 가상 자료로 모의 초안 생성 → 문항 수정 → 승인 |
| CA-02 입사자·서류 | CA-09/10 | UF-05/12 | FR-009/016/017/044 | 식별자 검색 → A의 제출 건 보완 요청 또는 승인 |
| PA-01 기업 현황 | PA-03 | UF-01 | FR-001/043 | 기업별 상태 비교 → 해당 기업 설정 열기 |
| PA-03 브랜드·모듈 | EM-03 | UF-01/08/10 | FR-006/007/043 | 선택 기업 팔레트 및 신규 배정 공간 설정 → 기존 배정 유지(BR-04) |

## 공통 UI와 PreOn 전용 조합

ELI UI 0.3.0의 Button·Badge·TextField·Modal·ProgressIndicator 소스를 직접 사용한다. 색상·간격·상태에 관한 공통 규칙은 [토큰](../../experiments/design-system/src/tokens.css)과 [공용 표현](../../experiments/design-system/src/shared.tsx)에 있다. 검증 예시는 [갤러리](../../experiments/design-system/src/Gallery.tsx)에 있다.

| ELI 설치 세트에 없는 업무 조합 | 조합한 요소 | 검토 범위와 다음 결정 |
|---|---|---|
| 여정 지도·다음 미션 | 단계 목록, 진행률, CTA | 완료 수와 복습. 긴 여정의 단계 접기 검토 |
| 가상 회사·Guide | 자체 SVG, 목적지 버튼, 동의 모달 | 동행·중단. 실제 지형과 이동 성능은 #43 참조 |
| 학습 응답·피드백 | 라디오 그룹, 버튼, 상태 알림 | 재시도 및 이수. 최종 학습 콘텐츠 검토 필요 |
| 서류 제출·검수 큐 | 선택 입력, 검색, 상태 배지, 검수 표 | 가상 서류의 상태 전이. 실제 파일 권한 및 보존 정책 별도 검토 |
| 여정 게시 전 검사 | 필수 미션 토글, 게시 버튼 | 필수 0개 차단. 복잡한 선행 조건 편집은 후속 설계 |
| AI 자료 검수 | 원문, 문항 편집, 승인 | 모의 생성과 사람 승인. 실제 AI 품질·게시 절차 미검증 |
| 기업 설정 | 대상 기업, 팔레트 및 모듈 입력 | 기업 격리·기존 배정 유지 예시. 서버 권한 검증은 별도 |
| 버전별 재이수 기록 | 콘텐츠 버전, 기존 이력, 재배정 사유 | PD-078에 따른 후속 설계 목록. 데모 구현 대기 |

## 완료 및 승인 기준

팀은 두 화면 폭에서 첫 행동, 역할 전환, 테마, 명암비와 키보드 검증 기록을 확인한다. 실제 사용자 체험, 스크린 리더·다른 브라우저·실기기 결과, Figma 연결은 대기 중이다. 이번 검토는 브라우저 재현본을 사용한다. 파일 저장·AI 생성·권한 확인은 실제 서비스와 연결되지 않는다. 새로고침은 가상 데이터를 초기화하며 편집·승인 패널은 화면 단위 샘플이다.

팀이 역할별 밀도·문구·공간 그림의 수준·브랜드 파생색을 검토하고 결과를 #26에 기록하면 승인 여부와 Figma 링크를 갱신한다.
