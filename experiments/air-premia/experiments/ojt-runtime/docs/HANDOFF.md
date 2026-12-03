# 독립 OJT SaaS 개발 인계

독립 GCS9 OJT 앱의 검토용 스냅샷이다. 앱 원본 커밋은 `a2ca771226f730c390e7ef2db7a068d9f21a386f`다. 이 앱의 코드는 별도 저장소에서 관리한다. `preon-team/preon`의 프리보딩 코드·권한·배포·공용 파일은 OJT 변경 범위 밖이다. 팀의 업무 추적에는 [Project #2](https://github.com/orgs/preon-team/projects/2)를 사용한다.

## 처음 받아서 실행하기

1. Draft PR의 작업 브랜치 `ojt/import`를 체크아웃한다. 가져온 초기 코드가 리뷰 대상이며 기준 `main`은 첫 PR 비교용이다.
2. Node.js 24와 Python 3.12 이상을 준비한다. `npm run check`와 `npm test`로 로컬 상태를 확인한다. Windows에서 `python`이 Microsoft Store 별칭이면 실제 설치된 파일을 `PYTHON_BIN`으로 지정한다. [Windows 실행 안내](../README.md#윈도우에서-실행)
3. `npm start`로 관리자 화면, `/authoring` 과제 제작, `/mentor` OJT-10 사수 데모를 확인한다. 독립 Windows 창은 저장소 루트의 `Start GCS9.cmd`로 연다. 처음에는 합성 자료와 테스트 계정만 사용한다.
4. [공통 OJT 교육자료](GCS9-공통-OJT-교육자료.md)와 [OJT-10 제작자료](OJT-10-제작자료.json)로 무키 데모를 재현한다. 실행에 필요한 실제 Slack·Notion·AI 자격 증명, DB와 기존 테스트 계정의 승인·인계 상태는 팀의 승인된 환경에서 별도로 구성한다.

## 기준과 개발 경계

- [실행 PRD v0.7](prd/PRD-GCS9-공통-OJT-v0.7.md)과 [제작·발행 PRD v0.5](prd/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md)를 독립 OJT 기능 기준으로 사용한다. PreOn Core의 28개 카탈로그와 OJT-01·16·27 내부 시뮬레이션의 승인 범위는 독립 앱의 28개 실제 업무앱 실습 목표와 다르다. [팀 착수 판정](https://github.com/preon-team/preon/issues/34) · [회의 및 최신 인계](https://github.com/preon-team/preon/issues/36)
- 관리자 동선은 자료 연결·준비 → 검수·발행 → 배정·교육 현황이다. 입사자는 승인된 업무앱에서 카드·실습·보고·인계를 이어간다. 운영자는 고정 HTTPS와 앱 자격 증명을 관리하고 고객 관리자는 승인 화면과 교육 리소스 선택만 사용한다.
- 제작과 실행은 승인·발행 버전을 계약으로 넘긴다. `src/authoring-bridge.mjs`와 `vendor/authoring/contracts/ojt-assignment.schema.json`부터 확인한다. 읽기·게시·인계·권한 검증을 따로 기록한다. [API](API.md) · [PRD 대조](PRD-구현-검수.md) · [운영 체크리스트](운영-담당자-체크리스트.md)
- 현재 실행 환경은 Vanilla JS·Node.js `node:http`·SQLite다. React/Vite·Fastify·PostgreSQL·Supabase/ELI 전환은 별도 승인과 기능 회귀가 필요한 후속 작업이다. Core 리소스를 OJT 실행 환경에 공유하지 않는다.

## 바로 이어갈 일

1. 승인된 실험 계정에서 Slack OAuth·교육 채널의 읽기/게시/최종 인계와 Notion OAuth·선택 페이지 본문 읽기를 각각 재검증한다. 이전 링크 수용 테스트, 실제 카드 발송, 실제 인계 판정을 증거에서 구분한다.
2. OJT-10의 제작→테스트 발행→배정→인계→수동 검토를 재현한 뒤 합성 28개 경로를 확인한다. 회사별 정식 발행 근거와 읽기·게시·인계 준비 여부를 과제마다 추적한다. 대체 응답 자동 테스트의 통과를 실제 계정이나 정식 파일럿 승인으로 기록하지 않는다.
3. 새 작업은 전용 이슈와 브랜치에서 진행한다. 파일·경로, 수용 기준, 작성자·독립 검토자와 기준 SHA를 기록한다. 종료 전 테스트, 미검증 사항과 다음 작업을 Issue·Draft PR에 남긴다. 인증값, 회사 원문, 직원 정보는 커밋·댓글·AI 세션에 넣지 않는다.
