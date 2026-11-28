# GitHub 워크플로

## 문서 관리
- 목적: 아래 항목을 작성하고 근거와 결정을 공유한다.
- 작성 책임자: 미정
- 검토자: 미정
- 상태: Draft (Draft / In Review / Approved / Deprecated)
- 연결 Issue 및 문서: 미정

## 필수 작성 항목
- Issue 생성 및 요구사항 연결
- Projects Status와 착수 조건
- GitHub Flow: main에서 docs/번호-이름, design/번호-이름, feat/번호-이름, fix/번호-이름, refactor/번호-이름, test/번호-이름 브랜치 생성
- Conventional Commits: docs: add initial PRD
- PR 작성, 리뷰 및 승인 후 사용자 승인에 따라 병합
- QA가 필요한 Issue는 PR 본문에 `Refs #이슈번호`를 사용한다. `Closes`, `Fixes`, `Resolves` 등 자동 종료 키워드를 사용하지 않는다.
- PR 병합만으로 Done 처리하지 않는다. QA를 마치고 완료 기준과 승인을 확인한 뒤 Issue를 정상 완료로 종료한다.
- Private 저장소 Free 플랜에서 보호 기능 지원 여부 확인 전까지 직접 main 변경 금지와 리뷰를 팀 규칙으로 적용

## 작성 예시
> 예시는 형식만 설명한다. 실제 내용과 요구사항은 조사 및 팀 승인 후 기록한다.

## 완료 및 승인 기준
- 필수 항목과 근거, 연결 문서를 작성하고 미확정 사항을 표시한다.
- 지정된 검토자가 검토하고 팀이 승인 여부를 기록한다.

## Codex·Antigravity 협업 프로토콜

### 작업 등록과 시작

Issue는 작업 범위와 담당의 기준이다. Issue 본문 또는 최신 승인된 배정 댓글에 아래 항목을 한 블록으로 기록한다. 한 작업에는 작성 에이전트 한 명과 독립 검토 에이전트 한 명을 둔다. 도구 이름을 기록하고, GitHub Assignees와 Reviewers는 실제 권한과 확인된 사람에게만 사용한다.

```text
작업 / 수용 기준
작성 에이전트 / 독립 검토 에이전트
허용 파일·경로 / 범위 밖 파일
선행 Issue·PR / 시작 조건
기준 main SHA / 현재 PR·브랜치 / 검토 head SHA(있을 때)
```

1. 수정 전 최신 Issue 본문과 댓글, 관련 PR 본문·Review·댓글, `origin/main`과 PR의 base/head를 읽는다. 다른 진행 중인 Issue·PR의 허용 및 변경 경로와 겹치는지 확인한다.
2. 해당 작성 에이전트가 Issue에 착수 상태·작업 범위·브랜치를 기록한 뒤 다시 조회한다. 기존 담당 또는 겹치는 작업이 있으면 이어받기 합의나 파일 범위 조정 전까지 대기한다. 댓글과 보드는 동시 수정 잠금이 아니므로, 배정이 모호하거나 두 에이전트가 동시에 착수했다면 파일 수정 전에 단일 담당을 정한다.
3. 새 작업은 확인한 main SHA에서 Issue별 브랜치와 전용 worktree로 시작한다. 기존 PR의 보완은 최신 원격 head를 확인하고 같은 PR 브랜치를 전용 worktree에서 이어간다. 검토자는 별도 worktree에 지정 head를 detached 상태로 체크아웃해 읽기·검증만 수행한다. 다른 작성자의 checkout이나 브랜치를 강제 갱신하지 않는다.

### Project 상태와 작업 완료

[Project #2](https://github.com/orgs/preon-team/projects/2)의 기존 Status와 Workstream을 사용한다. 담당·검토·파일 범위·선행 조건은 Issue에, 검토 증거는 PR에 둔다. Projects 쓰기 권한이 없으면 Issue 또는 PR에 필요한 전이를 기록한다.

| Status | 전환 조건 |
| --- | --- |
| Backlog → Ready | 목적·수용 기준·담당·파일 범위가 명확하고 관련 선행 조건 충족 |
| Ready → In Progress | 단일 작성 담당이 착수를 기록하고 파일 범위 충돌을 확인 |
| In Progress → Review | Draft PR과 인계 댓글에 고정 SHA·검증 결과·남은 문제를 기록 |
| Review → In Progress | 검토에 따른 수정 또는 재검증 필요 |
| Review → QA | 독립 검토의 차단 항목을 해소하고 필요한 검수에 진입 |
| 활성 상태 → Blocked | 충돌·승인·권한·환경 등 실제 차단과 재개 조건을 Issue에 기록 |
| QA → Done | 수용 기준·필요한 QA·승인을 확인하고 Issue를 정상 종료한 뒤 보드 상태 확인 |

QA가 필요한 PR에는 `Refs #번호`를 사용한다. PR 생성·리뷰·병합만으로 작업을 종료하지 않는다. [설정 보고서](SETUP_REPORT.md)에 신규 Issue의 Backlog 자동 추가와 정상 종료 후 Done 전환을 시험한 기록이 있다. 자동화의 현재 상세 토글이나 양방향 동기화를 조회할 수 없으면 해당 전이를 검증된 것으로 기록하지 않는다. 신규 필드와 자동화 없이 운영을 시작한다. 실제로 조정이 필요하면 Project 메뉴의 [Workflows](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations)에서 Issue 정상 종료와 PR 연결·병합, Status 동기화의 영향을 확인하고 변경을 별도 제안한다.

### Draft PR 인계 댓글

작성 담당은 PR을 관련 Issue에 연결하고 인계 댓글을 남긴다. 새 커밋이 올라가면 이전 기록을 보존하고 최신 SHA와 재검토 범위를 새 댓글로 알린다.

```text
인계 / Refs #번호
목적·변경사항 / 수정 파일
기준 main SHA / 검토 대상 head SHA
실행한 검증·결과·근거 링크 / 실행하지 않은 검증
미해결 문제·승인·후속 Issue 착수 조건
다음 에이전트 / 요청 작업 / 쓰기 허용 범위
```

### 독립 검토와 처리 기록

검토 에이전트는 지정 SHA에 대해 Review의 Comment 유형 또는 PR 댓글로 기록한다. GitHub 계정이 PR 작성 계정과 같아도 도구 이름과 역할을 명시한다. AI의 검토 결론과 사용자 병합 승인·팀 승인은 각각 기록한다. [GitHub PR 리뷰 방식](https://docs.github.com/en/pull-requests/reference/pull-request-reviews)

```text
검토 에이전트 / 검토 SHA / 범위 / 실행한 검증
지적 ID | 심각도 | 파일·줄 또는 요구사항 | 영향·근거 | 요청 변경
종합 결론 / 병합 차단 항목 / 미검증 항목
```

수정 담당은 같은 PR의 해당 스레드 또는 묶음 댓글에 `지적 ID | 수용·수정 수용·기각·후속 검증 | 이유 | 적용 커밋·파일 또는 후속 Issue | 재검증 결과`를 기록한다. 최신 head에서 해결 여부를 다시 확인할 때까지 관련 차단을 유지한다. 제품·보안 정책, 주요 기술 선택, 비용과 main 병합은 사용자 승인을 받고 필요한 팀 승인도 추적한다. 승인 범위 안의 일반 구현과 문서 수정은 담당 에이전트가 진행한다.

### 짧은 지시로 운영하기

각 도구에서 권한 있는 GitHub 계정과 해당 worktree를 사용한다. 사용자는 작성 세션에 “Issue #번호 진행”, 검토 세션에 “PR #번호 최신 인계 검토”, 수정 세션에 “PR #번호 검토 의견 반영” 정도만 입력한다. 에이전트는 GitHub에서 범위와 SHA를 찾고 결과도 같은 Issue·PR에 게시한다. 이 흐름은 현재 구독의 대화형 세션과 Git/GitHub CLI 또는 웹을 사용한다. 댓글로 상대 세션이 자동 실행된다고 가정하지 않는다. 별도 API·봇·스케줄러 없이 사용자가 해당 세션을 시작하거나 재개한다. GitHub 쓰기 권한이 없으면 준비한 검토 결과와 남은 게시 작업을 알려준다.

비밀정보, 실제 개인정보, 비식별화 대기 자료와 해당 원문은 에이전트 간 전달·PR·댓글·로그에 포함하지 않는다. 현재 세션에서 확인할 수 없는 권한이나 승인 상태는 확인 대기로 남긴다.
