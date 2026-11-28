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
