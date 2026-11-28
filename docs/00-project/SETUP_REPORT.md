# 협업 환경 구축 및 검수 보고서

검수일: 2026-11-27 · 상태: Draft / 팀 검토 필요

## 구축 완료 항목
- [preon](https://github.com/preon-team/preon), [preon-prototype](https://github.com/preon-team/preon-prototype): 조직 소유 Private 저장소. 기존 demo-repository는 변경하지 않음. 프로토타입 실제 원본은 미업로드.
- [PreOn Product Development #2](https://github.com/orgs/preon-team/projects/2): Private, Status 7개 및 Priority, Workstream, Product Area, Phase, Start Date, Target Date, Estimate, Requirement ID 구성.
- M0~M6 마일스톤, 요청된 13개 레이블, 기존 실제 업무 Issue 37개와 Project 연결을 확인했다. 담당자·기한·예상 시간은 지정하지 않았다.
- 9개 View 및 문서/양식 구성. 제품 요구사항과 스택은 미확정이다.
- PR 연결 및 병합 워크플로는 API에서 각각 비활성으로 확인했다. 자동 보관 워크플로는 API 목록에 나타나지 않았으나 이를 비활성의 확증으로 간주하지 않는다.

## 직접 테스트한 항목
- [테스트 Issue #39](https://github.com/preon-team/preon/issues/39): 생성 후 자동으로 이 Project에 추가되고 Status Backlog인 것을 확인.
- 테스트 Issue를 completed로 종료한 뒤 Status Done 확인. 재개방, not planned 종료, 반복 동기화, PR 병합은 시험하지 않았다. 실제 업무 37개의 상태는 변경하지 않았다.
- API 기준 Auto-add to project, Item added to project, Item closed, Auto-close issue는 활성화; Pull request linked to issue, Pull request merged는 비활성화다. API만으로 활성 워크플로의 조건과 대상 값을 확인할 수 없다.

## 프로젝트 설정 검수 및 미검증
- Auto-add: 테스트 Issue로 preon 신규 Issue 한 건이 자동 추가되는 것을 확인했지만 필터가 정확히 `is:issue`인지 또는 다른 저장소·조건도 포함하는지 API로 확인할 수 없다.
- 정상 종료→Done과 신규 항목→Backlog는 테스트 Issue 한 건에서 확인. Issue 상태와 Project Status의 양방향 동기화 전체는 미검증. Auto-close issue 활성 설정의 범위도 확인 필요.
- Iteration 필드 없음. 시작일 미정으로 임의 생성하지 않았다.
- Overview, Kanban, My Tasks, Research & Product, UX/UI Design, Engineering, QA & Bugs, Roadmap, Blocked 생성 확인. My Tasks `assignee:@me`, Research & Product `Workstream:"Research","Product"`, UX/UI `Workstream:Design`, Engineering `Workstream:Engineering`, QA `Workstream:QA`, Blocked `status:Blocked`가 API에 저장되어 있다. 필터의 실제 결과 정확성은 별도 UI 확인이 필요하다.
- QA & Bugs는 QA Workstream만 필터링하므로 다른 Workstream의 버그를 놓칠 수 있다. 8개 일반 View의 표시 필드는 Title, Assignees, Status, Linked pull requests, Sub-issues progress이고 Roadmap 표시 필드는 비어 있다. 그룹 및 정렬 API 결과는 모두 빈 목록; Kanban의 실제 열 기준은 UI 확인 필요.
- Roadmap의 Start Date/Target Date 연결은 API로 확인되지 않았다. 자동 보관 설정도 UI에서 확인해야 한다.

## 사용자 조치 필요
1. 프로젝트 메뉴 → Workflows → Auto-add to project에서 저장소가 `preon-team/preon`, 필터가 `is:issue`인지 확인한다. Item added→Backlog, Item closed→Done 및 Auto-close issue의 적용 범위도 확인한다. PR 관련 두 워크플로를 비활성으로 유지하고 자동 보관이 꺼져 있는지 확인한다.
2. 각 View 메뉴에서 필터와 표시 필드, 그룹 및 정렬을 확인한다. Kanban은 Status로 그룹화한다. QA & Bugs에는 QA 업무와 모든 type:bug를 모두 볼 수 있는 방법을 UI에서 확인하고, OR 조건을 지원하지 않으면 별도 Bugs View나 합의된 운영 필터를 사용한다.
3. Roadmap 레이아웃 설정에서 시작과 종료에 Start Date와 Target Date를 선택하고 저장한다. 실제 UI 동작을 확인한다.
4. PR #38에서 변경 내용을 검토한다. 사용자 승인 전 병합하지 않는다.

## 팀 의사결정 필요
- Iteration 시작일, 1주 주기 운영 및 생성 여부.
- 팀원 계정·역할·필요 권한, 문서 작성·검토·승인 방식, Figma 협업 공간.
- 기존 v0.1~v0.3 원본의 위치·공유 가능 범위와 비밀정보/개인정보 점검 후 보관.
- 템플릿 부담: 여섯 Issue Form이 같은 필드 8개를 반복하므로 공통 항목은 유지하되 선택 항목은 해당될 때만 작성하고, 버그는 재현 절차·기대/실제 결과를 유형별로 보완하는 방안을 팀에서 결정한다. 문서의 반복 메타데이터도 간소화하되 승인 상태·책임자·링크는 유지하는 것을 권장한다.

## 문서 및 템플릿 품질 검수
- README 링크 대상과 PRD/기능명세/IA/User Flow/추적표의 구조 및 ID 연결을 점검했다. 템플릿은 작성 항목 위주로 구체적인 예시가 부족하므로 팀 사용 과정에서 보강이 필요하다.
- AGENTS와 CONTRIBUTING은 승인된 명세, Issue 중심, 사용자 승인 전 병합 금지를 일관되게 안내한다. TEAM_RULES는 승인자가 정해지지 않은 Draft이므로 실제 승인 절차는 팀 결정이 필요하다.
- 각 Issue Form은 동일한 필수 목적·배경·범위·수용 기준을 포함한다. 버그 재현 절차, 환경, 기대/실제 결과는 별도 입력란이 없어 현 배경란에 기록하거나 양식 개선이 필요하다.
- QA가 필요한 작업은 PR 본문에 `Refs #번호`를 사용하고 자동 종료 키워드를 사용하지 않도록 워크플로, 기여 가이드 및 PR 템플릿을 보완했다.

## M0 및 M1 권장 순서
- M0에서 지금 수행 가능: #2 자동화/UI 검증 및 보고서 검토, #3 계정·역할 논의, #4 협업 규칙 검토. #1은 원본 확보와 비밀정보 확인 후 보관, #5는 Figma 계정·접근 방식 확인 후 구성한다.
- M1 우선: #7 기존 근거 정리와 #10 기존 대안 분석을 시작하고 #8 고객·사용자 구분 및 #6 문제 재검토를 병행한다. 그 결과로 #9 가치제안과 #11 가설·지표를 검토하고 #12 범위를 결정한 다음 #13 PRD 초안, #14 검토·승인 순으로 진행한다. 순서는 권고이며 실제 선행조건과 승인자는 팀이 결정한다.

## M1 착수 조건
- 근거 자료에 접근할 수 있고, 팀의 기록 위치와 임시 검토 방식이 합의되어 있어야 한다. 계정/권한 문제로 자료가 막혀 있으면 해당 조사부터 해결한다.
- 기존 v0.3의 기능과 과거 논의는 가설이며 승인된 요구사항이 아님을 공유한다. 각 업무는 근거와 미확인 사항을 남기고 담당·승인은 팀이 정한다.

## 초기 업무 37개 검수
공통: 각 Issue에 목적·산출물·완료 기준·선행 업무 섹션은 있으나, 목적과 완료 기준이 대부분 제목을 반복하는 포괄 문구다. M1 이후 선행조건도 이전 마일스톤 일괄 승인만 적혀 있어 개별 의존성과 검증 가능한 결과 기준을 팀이 구체화해야 한다. 아래는 Issue 본문을 변경하지 않은 검수 제안이다.

| Issue | 검수 제안: 산출물·선행 관계 |
|---|---|
| [#1 기존 프로토타입 보관](https://github.com/preon-team/preon/issues/1) | 버전별 원본·출처·비밀정보 점검; 파일 확보가 선행 |
| [#2 GitHub 협업 환경 구축](https://github.com/preon-team/preon/issues/2) | 자동화와 View 검증 및 보고서 검토; 테스트 결과가 선행 |
| [#3 팀원 역할 및 권한 확정](https://github.com/preon-team/preon/issues/3) | 팀원 계정 확인 후 역할·필요 권한 기록; 계정 확인이 선행 |
| [#4 팀 협업 규칙 검토 및 승인](https://github.com/preon-team/preon/issues/4) | 협업 규칙과 승인 절차를 팀이 검토; 역할 논의와 병행 |
| [#5 Figma 협업 환경 구축](https://github.com/preon-team/preon/issues/5) | Figma 소유권·접근 방식 확인 후 연결; 계정과 권한 논의가 선행 |
| [#6 기존 문제정의 재검토](https://github.com/preon-team/preon/issues/6) | 기존 문제 진술을 근거·반례와 대조; #7의 근거 정리가 유용 |
| [#7 기존 고객 인터뷰 및 리서치 근거 정리](https://github.com/preon-team/preon/issues/7) | 인터뷰 출처·관찰·한계를 정리; 기존 자료 접근이 선행 |
| [#8 핵심 고객과 사용자 구분](https://github.com/preon-team/preon/issues/8) | 고객·사용자·구매자 구분과 근거 기록; #7 조사와 병행 |
| [#9 제품 가치제안 정의](https://github.com/preon-team/preon/issues/9) | 대상 문제와 대안에 근거한 가치제안 후보; #6·#8 결과 활용 |
| [#10 경쟁 서비스 및 기존 대안 분석](https://github.com/preon-team/preon/issues/10) | 경쟁 대안과 선택 이유·출처 비교; #7·#8과 병행 가능 |
| [#11 핵심 가설과 성공 지표 설정](https://github.com/preon-team/preon/issues/11) | 반증 가능한 가설·지표·측정 방법 정의; #6·#8 결과 활용 |
| [#12 MVP 포함 및 제외 범위 결정](https://github.com/preon-team/preon/issues/12) | 포함·제외와 근거를 팀이 결정; #9·#10·#11 검토 후 |
| [#13 PRD 초안 작성](https://github.com/preon-team/preon/issues/13) | PRD 템플릿에 근거·가설·범위 기록; #6~#12의 결과 활용 |
| [#14 PRD 팀 검토 및 승인](https://github.com/preon-team/preon/issues/14) | PRD 검토 의견과 승인 여부 기록; #13 초안이 선행 |
| [#15 기능명세서 작성](https://github.com/preon-team/preon/issues/15) | 기능별 정상·예외·수용 기준과 REQ 추적; 승인된 PRD 선행 |
| [#16 비즈니스 규칙 및 상태 정의](https://github.com/preon-team/preon/issues/16) | 조건·권한·상태 전이 및 예외 정의; 승인 PRD와 #15 연계 |
| [#17 전체 IA 설계](https://github.com/preon-team/preon/issues/17) | 역할별 정보 계층과 화면 ID; 승인 PRD 기반 #15와 연계 |
| [#18 입사자 User Flow 작성](https://github.com/preon-team/preon/issues/18) | 입사자 정상·예외 흐름과 화면 ID; #17 연계 |
| [#19 관리자 User Flow 작성](https://github.com/preon-team/preon/issues/19) | 관리자 정상·예외 흐름과 화면 ID; #17 연계 |
| [#20 핵심 화면 와이어프레임 제작](https://github.com/preon-team/preon/issues/20) | 핵심 화면 상태·반응형 초안과 Figma; #17~#19 및 #21 연계 |
| [#21 Screen Inventory 작성](https://github.com/preon-team/preon/issues/21) | 화면 ID·목적·진입 경로 목록; #17~#19와 연계 |
| [#22 혼합형 가상공간 구현 방식 검토](https://github.com/preon-team/preon/issues/22) | 방식 후보·제약·비교 근거; 관련 범위가 승인된 경우 검토 |
| [#23 UX 설계 검토 및 승인](https://github.com/preon-team/preon/issues/23) | UX 산출물 검토 의견과 승인 여부; #15~#21 결과 선행 |
| [#24 디자인 레퍼런스 조사](https://github.com/preon-team/preon/issues/24) | 레퍼런스와 선택 근거; UX 산출물 활용 |
| [#25 디자인 콘셉트 선정](https://github.com/preon-team/preon/issues/25) | 콘셉트 후보 비교·팀 결정; #24 선행 |
| [#26 디자인 시스템 제작](https://github.com/preon-team/preon/issues/26) | 컴포넌트·상태·접근성 기준; #25 후 설계 |
| [#27 인터랙티브 프로토타입 제작](https://github.com/preon-team/preon/issues/27) | 핵심 흐름을 연결한 프로토타입; #28 화면과 연계 |
| [#28 주요 화면 고충실도 디자인](https://github.com/preon-team/preon/issues/28) | 승인된 흐름 기반 주요 화면; #25·#26 활용 |
| [#29 기존 코드 재사용 가능성 분석](https://github.com/preon-team/preon/issues/29) | 기존 코드 출처·재사용 위험과 적합성; #1 자료 확보 필요 |
| [#30 기술 스택 결정](https://github.com/preon-team/preon/issues/30) | 후보·평가 기준·ADR; 승인된 범위와 제약을 바탕으로 결정 |
| [#31 ERD 및 API 명세 작성](https://github.com/preon-team/preon/issues/31) | 데이터 관계·API 입력·오류와 추적성; #32와 반복 설계 |
| [#32 시스템 아키텍처 설계](https://github.com/preon-team/preon/issues/32) | 구성요소·경계·대안과 ADR; 승인 범위 및 #30과 연계 |
| [#33 보안 및 개인정보 처리 기준 정의](https://github.com/preon-team/preon/issues/33) | 개인정보·위협·권한 및 미결 사항; #31·#32와 연계 |
| [#34 개발 착수 검토](https://github.com/preon-team/preon/issues/34) | 설계·보안·범위와 미결정 사항 검토; #26~#33 산출물 확인 |
| [#35 QA 및 고객 검증 계획 수립](https://github.com/preon-team/preon/issues/35) | 테스트 범위·데이터·판정 및 고객 검증 계획; 승인 범위와 구현 상태 반영 |
| [#36 MVP 구현 계획 수립](https://github.com/preon-team/preon/issues/36) | 승인 기능별 구현 단위·의존성·검증 계획; #34 착수 검토 선행 |
| [#37 출시 및 다음 버전 계획 수립](https://github.com/preon-team/preon/issues/37) | 출시 조건·롤백·미해결 위험·후속 계획; #35 검증 결과 선행 |

## 승인과 적용 상태
- 이 보고서 및 QA 연결 규칙은 기존 PR #38에서 검토 중이며 main에 병합되지 않았다.
- GitHub Free의 비공개 저장소는 강제 브랜치 보호 및 필수 리뷰가 지원되지 않아 팀 규칙으로 운영한다. [GitHub 문서](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/managing-a-branch-protection-rule)
