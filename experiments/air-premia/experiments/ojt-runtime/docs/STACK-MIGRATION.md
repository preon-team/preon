# OJT 기술 스택 전환

OJT 전용 저장소에서 인수 PR을 기준으로 전환한다. Fastify가 기존 API와 발행 계약을 제공한다. Slack 서명 확인에 필요한 원본 본문을 보존한다. 관리자 업무앱 연결·교육 현황과 입사자 사수 AI는 React·Vite·ELI를 사용한다. 과제 제작기 소스와 배포는 제작팀이 담당한다. 제작팀이 먼저 올린 `/authoring` 빌드·서빙은 유지한다. OJT와 제작기는 전달 규격을 공유한다. 준비·검수·프로젝트 상세의 기존 화면은 유지한다. [Issue #3](https://github.com/preon-team/preon-ojt/issues/3) · [Issue #4](https://github.com/preon-team/preon-ojt/issues/4)

## 독립 OJT 런타임 설정

- `OJT_DATABASE_URL`은 독립 OJT PostgreSQL의 직접 또는 세션 풀러 주소다. 스토어의 연결은 한 런타임 프로세스에 고정하며 자문 잠금으로 두 번째 프로세스를 막는다. 앱의 기존 동기 트랜잭션 계약을 유지하는 워커 브리지가 짧은 SQL 요청 동안 대기하므로 다중 인스턴스로 운영하려면 비동기 저장소 전환이 필요하다. `OJT_DATABASE_URL`을 생략한 로컬 데모는 SQLite로 유지된다.
- `OJT_SUPABASE_URL`과 `OJT_SUPABASE_PUBLISHABLE_KEY`가 있으면 관리자 이메일 OTP를 사용한다. 공급자에서 승인된 관리자를 사전 등록하고 해당 프로젝트 OTP 메일 템플릿에 코드를 넣는다. 서버에서만 설정할 수 있는 사용자 `app_metadata`의 `ojt_role`은 `company_admin`, `ojt_company_id`는 해당 인스턴스의 `COMPANY_ID`로 맞춘다. 사용자 가입은 OTP 경로에서 열지 않는다. API와 OAuth 콜백은 서버 세션과 현재 회사 권한을 검증한다. 기존 로컬 시연용 비밀번호는 Supabase를 설정하지 않은 환경의 호환 경로다.
- `OJT_SUPABASE_BUCKET`과 서버용 `OJT_SUPABASE_STORAGE_KEY`를 설정한다. OJT 전용 **비공개** 버킷을 만들고 서비스 역할 JWT는 공급자 비밀 저장소에 둔다. 연결 및 설정의 비공개 교육 파일은 최대 700KB의 승인 자료를 관리자 세션을 거쳐 저장하고 내려받는다. 브라우저에는 버킷 키와 공개 URL을 전달하지 않는다.
- SQLite 상태를 가져오려면 정지된 앱의 승인된 일관된 백업을 확보한다. 비어 있는 **독립 OJT** 대상에만 `node --env-file-if-exists=.env scripts/import-ojt-sqlite.mjs <backup-path>`를 실행한다. 원본은 읽기 전용이고 대상 데이터와 행 수 검사까지 한 트랜잭션이다. 암호화된 연결 레코드를 이관해도 대응 복호화 키·앱 등록을 승인된 환경에서 재설정하거나 공급자에서 재승인해야 한다.

## 검증과 실행

`npm ci`, `npm run build`, `npm run check`, `npm test`, `node --test vendor/authoring/authoring.test.mjs`를 실행한다. 자동 테스트의 Slack·Notion·Gemini 응답은 대체 응답이다. 기존 Windows 서버와 병행할 경우 별도 포트, 별도 구성 및 합성 SQLite 파일을 사용한다. 기존 SQLite 파일에서 실행하려는 경우에는 이관 전에 서버를 중지하고 승인된 저장소에 일관된 백업을 만든다.

## 운영 상태 전달

- GitHub에서 실행 방법, 테스트 근거와 비밀값 자리표시자를 공유한다. `.env`, SQLite 파일과 WAL, 복호화 키, 실제 메시지·페이지 내용은 승인된 비밀 저장소 및 승인된 암호화 백업 경로에서 다룬다.
- Slack·Notion 토큰을 다른 개발 환경으로 옮길 필요가 있으면 서비스 관리자가 별도 권한을 검토한다. 연결을 개인에게 복사하기보다 대상 환경에서 설치·권한 승인·교육 리소스 선택을 다시 수행한다. 실제 계정 검증에는 확인 일시, 게시·읽기·인계별 결과와 실패 원인만 기록한다.
- 새 환경의 승인된 HTTPS 콜백, 비공개 Slack 교육 위치, Notion 승인 페이지에서 실제 동작을 순차 확인한다. 실계정 재연결과 백업 이관은 이 브랜치에서 수행하지 않았다.

## 후속 전환

1. 승인된 OJT PostgreSQL·Supabase 프로젝트에서 초기화, 사용자 사전 등록, OTP 메일, 비공개 버킷 정책, 암호화 백업과 복구를 검증한다. CI는 합성 Postgres 서비스와 공급자 대체 응답을 사용한다.
2. 발행팀과 전달 계약의 실환경 버전을 확인하고 Slack 비공개 채널에서 카드·인계를, Notion 승인 페이지에서 본문 읽기를 확인한다. Notion의 기존 역할은 승인 자료 읽기이며 현재 인계 이벤트는 Slack에서 받는다.
