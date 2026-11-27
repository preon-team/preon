# 협업 환경 구축 보고서

작성일: 2026-11-27 · 상태: Draft / 팀 검토 필요

## 완료
- Organization: preon-team, Free 플랜. 기존 demo-repository 보존.
- 비공개 [preon](https://github.com/preon-team/preon) 및 [preon-prototype](https://github.com/preon-team/preon-prototype) 생성, 각각 main 초기 커밋 게시.
- 조직 소유 비공개 [PreOn Product Development](https://github.com/orgs/preon-team/projects/2) 생성 및 메인 저장소 연결.
- Status 7개와 Priority, Workstream, Product Area, Phase, Start Date, Target Date, Estimate, Requirement ID 필드 생성.
- Overview, Kanban, My Tasks, Research & Product, UX/UI Design, Engineering, QA & Bugs, Roadmap, Blocked View 생성.
- 요청한 13개 업무 유형·특성 레이블과 M0~M6 마일스톤 생성. 마감일 미지정.
- 초기 Issue 37개, 프로젝트 항목 37개. 담당자와 예상 시간은 미지정.
- 문서·Issue Form·PR 양식·AGENTS.md를 초기 커밋에 포함. 제품 요구사항과 기술 스택은 확정하지 않음.
- 기존 프로토타입 실제 파일은 제공되지 않아 보관 디렉터리만 생성.

## 부분 완료
- View는 이름, 레이아웃 및 일부 필터를 설정했다. Status 그룹, 정렬, 표시 필드, Roadmap 날짜 매핑 및 QA 외 bug 포함 필터는 UI에서 검토·완성해야 한다.
- 기존 Projects 기본 워크플로의 활성 상태는 API로 확인했으나 세부 조건과 대상 상태는 확인하지 못했다. 신규 Issue 자동 추가는 설정되지 않았다.
- Issue별 목적·산출물·완료 기준·선행 단계는 작성했으나 세부 내용은 팀 검토 후 구체화가 필요하다.

## 미완료 및 사용자 조치
1. GitHub에 로그인한 브라우저에서 프로젝트 우측 상단 메뉴 → Workflows: Auto-add workflow를 활성화하고 저장소 preon 및 필터 `is:issue`를 선택한다. Free 플랜의 auto-add 한도는 1개다.
2. Item added to project의 기본 Status를 Backlog로, Item closed의 상태를 Done으로 확인하고 필요하면 설정한다. 이미 활성화된 Pull request merged와 Pull request linked to issue의 설정을 확인하여 QA 전 자동 Done이 되지 않게 조정한다. 완료 항목 자동 보관·삭제는 활성화하지 않는다.
3. 프로젝트 필드 설정에서 Iteration을 추가하고 시작일을 팀이 정한 뒤 1주 간격으로 설정한다. 시작일이 미확정이므로 생성하지 않았다.
4. 각 View에서 Status 그룹, Workstream/버그 필터, 필요한 표시 필드와 정렬을 조정하고 Roadmap의 시작일·종료일을 Start Date/Target Date에 연결한다.
5. 팀원 계정·역할 및 권한, Figma 협업 환경, 기존 프로토타입 파일의 안전한 업로드를 팀이 확인한다.
6. GitHub Free 비공개 저장소에는 강제 브랜치 보호와 PR 리뷰 요구가 지원되지 않는다. main 직접 변경 금지 및 리뷰는 팀 규칙으로 운영한다.

## Issue 목록

- [M0 — Project Setup · #1 기존 프로토타입 보관](https://github.com/preon-team/preon/issues/1)
- [M0 — Project Setup · #2 GitHub 협업 환경 구축](https://github.com/preon-team/preon/issues/2)
- [M0 — Project Setup · #3 팀원 역할 및 권한 확정](https://github.com/preon-team/preon/issues/3)
- [M0 — Project Setup · #4 팀 협업 규칙 검토 및 승인](https://github.com/preon-team/preon/issues/4)
- [M0 — Project Setup · #5 Figma 협업 환경 구축](https://github.com/preon-team/preon/issues/5)
- [M1 — Product Discovery & PRD · #6 기존 문제정의 재검토](https://github.com/preon-team/preon/issues/6)
- [M1 — Product Discovery & PRD · #7 기존 고객 인터뷰 및 리서치 근거 정리](https://github.com/preon-team/preon/issues/7)
- [M1 — Product Discovery & PRD · #8 핵심 고객과 사용자 구분](https://github.com/preon-team/preon/issues/8)
- [M1 — Product Discovery & PRD · #9 제품 가치제안 정의](https://github.com/preon-team/preon/issues/9)
- [M1 — Product Discovery & PRD · #10 경쟁 서비스 및 기존 대안 분석](https://github.com/preon-team/preon/issues/10)
- [M1 — Product Discovery & PRD · #11 핵심 가설과 성공 지표 설정](https://github.com/preon-team/preon/issues/11)
- [M1 — Product Discovery & PRD · #12 MVP 포함 및 제외 범위 결정](https://github.com/preon-team/preon/issues/12)
- [M1 — Product Discovery & PRD · #13 PRD 초안 작성](https://github.com/preon-team/preon/issues/13)
- [M1 — Product Discovery & PRD · #14 PRD 팀 검토 및 승인](https://github.com/preon-team/preon/issues/14)
- [M2 — Functional & UX Design · #15 기능명세서 작성](https://github.com/preon-team/preon/issues/15)
- [M2 — Functional & UX Design · #16 비즈니스 규칙 및 상태 정의](https://github.com/preon-team/preon/issues/16)
- [M2 — Functional & UX Design · #17 전체 IA 설계](https://github.com/preon-team/preon/issues/17)
- [M2 — Functional & UX Design · #18 입사자 User Flow 작성](https://github.com/preon-team/preon/issues/18)
- [M2 — Functional & UX Design · #19 관리자 User Flow 작성](https://github.com/preon-team/preon/issues/19)
- [M2 — Functional & UX Design · #20 핵심 화면 와이어프레임 제작](https://github.com/preon-team/preon/issues/20)
- [M2 — Functional & UX Design · #21 Screen Inventory 작성](https://github.com/preon-team/preon/issues/21)
- [M2 — Functional & UX Design · #22 혼합형 가상공간 구현 방식 검토](https://github.com/preon-team/preon/issues/22)
- [M2 — Functional & UX Design · #23 UX 설계 검토 및 승인](https://github.com/preon-team/preon/issues/23)
- [M3 — UI & Technical Design · #24 디자인 레퍼런스 조사](https://github.com/preon-team/preon/issues/24)
- [M3 — UI & Technical Design · #25 디자인 콘셉트 선정](https://github.com/preon-team/preon/issues/25)
- [M3 — UI & Technical Design · #26 디자인 시스템 제작](https://github.com/preon-team/preon/issues/26)
- [M3 — UI & Technical Design · #27 인터랙티브 프로토타입 제작](https://github.com/preon-team/preon/issues/27)
- [M3 — UI & Technical Design · #28 주요 화면 고충실도 디자인](https://github.com/preon-team/preon/issues/28)
- [M3 — UI & Technical Design · #29 기존 코드 재사용 가능성 분석](https://github.com/preon-team/preon/issues/29)
- [M3 — UI & Technical Design · #30 기술 스택 결정](https://github.com/preon-team/preon/issues/30)
- [M3 — UI & Technical Design · #31 ERD 및 API 명세 작성](https://github.com/preon-team/preon/issues/31)
- [M3 — UI & Technical Design · #32 시스템 아키텍처 설계](https://github.com/preon-team/preon/issues/32)
- [M3 — UI & Technical Design · #33 보안 및 개인정보 처리 기준 정의](https://github.com/preon-team/preon/issues/33)
- [M3 — UI & Technical Design · #34 개발 착수 검토](https://github.com/preon-team/preon/issues/34)
- [M5 — QA & Customer Validation · #35 QA 및 고객 검증 계획 수립](https://github.com/preon-team/preon/issues/35)
- [M4 — MVP Implementation · #36 MVP 구현 계획 수립](https://github.com/preon-team/preon/issues/36)
- [M6 — Release · #37 출시 및 다음 버전 계획 수립](https://github.com/preon-team/preon/issues/37)

## 검증 및 한계
- API 재조회 기준 저장소/Project는 Private, 요구된 필드·View·마일스톤·레이블 및 Issue 연결을 확인했다.
- 프로젝트 View 필터 및 내장 자동화의 실제 동작, 개별 문서·Issue의 팀 승인, PR 리뷰 강제는 검증되지 않았다.
- GitHub 문서: [자동 추가](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/adding-items-automatically), [기본 자동화](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations), [브랜치 보호](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/managing-a-branch-protection-rule).
