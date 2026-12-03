# 에어프레미아 공통 OJT 로컬 실행과 교육 계정 준비

에어프레미아를 참고해 만든 합성 교육 환경입니다. 에어프레미아의 실제 계정, 사내망, 결재 양식, 운영 데이터는 사용하지 않습니다.

## 1. 설정하기 전에 준비할 것

1. **Supabase 교육용 프로젝트**를 하나 만듭니다. Auth에 관리자와 입사자 계정을 각각 미리 등록하고 이메일 OTP 템플릿에 `{{ .Token }}`을 넣습니다. 관리자 앱 메타데이터는 `{"ojt_role":"company_admin","ojt_company_id":"air-premia-training"}`입니다. 입사자는 `{"ojt_role":"learner","ojt_company_id":"air-premia-training","ojt_slack_user_id":"교육용 Slack 사용자 ID"}`를 사용합니다. 입사자 Auth 이메일과 Google 실습자 이메일을 같게 두면 확인이 쉽습니다.
2. **교육용 Google 운영 계정과 실습자 계정**을 별도로 준비합니다. Google Cloud의 해당 프로젝트에서 Drive API, Docs API, Sheets API를 켭니다. Gmail·Calendar에서 별도 자료를 읽을 경우 해당 API도 켭니다. OAuth 웹 애플리케이션 클라이언트를 만들고, 테스트 앱이면 운영 계정을 테스트 사용자에 추가합니다.
3. **교육용 Slack 워크스페이스와 비공개 채널**을 만듭니다. 교육 운영자와 테스트 입사자만 초대하고 앱 연결 후 봇을 추가합니다. 팀 ID, 채널 ID, 입사자 ID를 준비합니다. 운영자도 채널에 남을 경우 앱에서 교육 감독자로 승인합니다. Slack 앱에는 봇 스코프 `groups:read`, `groups:history`, `chat:write`와 사용자 스코프 `groups:read`, `groups:write.invites`가 필요합니다. 봇 이벤트 `message.groups`를 구독합니다.
4. **교육용 Notion 작업공간**에 빈 상위 페이지를 만들고 읽기·삽입이 허용된 퍼블릭 연동 앱을 그 페이지에만 승인합니다. 상위 페이지 ID를 저장합니다. Jira Service Management가 필요하면 별도 테스트 사이트와 3LO 앱도 준비합니다.

## 2. 콜백 주소를 한 번에 등록하기

Google 단독 테스트에서는 `http://127.0.0.1:5481`을, Slack·Notion도 연결할 때는 PC의 5481 포트에 연결한 HTTPS 주소를 아래 `ORIGIN` 자리에 사용합니다. HTTPS를 설정했다면 관리자와 입사자 화면에도 같은 HTTPS 주소로 접속합니다. HTTPS 프록시는 원래 Host와 Origin을 보존하도록 설정합니다.

| 등록할 곳 | 경로 |
|---|---|
| Google 교육 자료 작성 | `ORIGIN/ojt-runtime/api/document-oauth/google-training/callback` |
| Google 교육 메일·일정 | `ORIGIN/ojt-runtime/api/document-oauth/google-training-comms/callback` |
| Google Drive 기존 자료 읽기 | `ORIGIN/ojt-runtime/api/document-oauth/google/callback` |
| Gmail 기존 메일 읽기 | `ORIGIN/ojt-runtime/api/document-oauth/gmail/callback` |
| Google Calendar 기존 일정 읽기 | `ORIGIN/ojt-runtime/api/document-oauth/google-calendar/callback` |
| Slack OAuth | `ORIGIN/ojt-runtime/api/slack/oauth/callback` |
| Slack Events API | `ORIGIN/ojt-runtime/api/webhooks/slack` |
| Notion OAuth | `ORIGIN/ojt-runtime/api/document-oauth/notion/callback` |
| Jira Service Management 선택 연동 | `ORIGIN/ojt-runtime/api/document-oauth/atlassian/callback` |

승인 설정과 API 제약은 [Google OAuth](https://developers.google.com/identity/protocols/oauth2/web-server), [Slack OAuth](https://docs.slack.dev/authentication/installing-with-oauth/), [Notion 인증](https://developers.notion.com/docs/authorization)을 참고합니다.

## 3. 로컬 파일에 저장하고 실행하기

1. OJT 폴더의 `air-premia.env.example`을 같은 폴더에 `.env.air-premia.local`로 복사합니다. 위 프로젝트 정보와 OAuth Client ID·Secret을 넣습니다. Slack에는 Signing Secret과 별도의 토큰 암호화 키를 넣습니다. Google과 Notion OAuth에도 토큰 암호화 키를 넣습니다. 암호화 키는 각각 안전한 랜덤 값으로 생성하며 재실행할 때 유지합니다.
2. 실행 중인 5481 미리보기를 종료하고, 통합본 루트의 PowerShell에서 `& '.\Start OJT Integration.cmd' --live-ojt`를 실행합니다. 기본 실행은 기존 합성 데모를 열고, `--live-ojt`로 실행하면 실제 공급자 API를 호출하는 로컬 모드가 열립니다. 로컬 교육 데이터는 별도의 `.local/air-premia-training.sqlite`에 저장됩니다. PostgreSQL을 사용할 경우 OJT 전용 DB 연결 주소를 설정합니다.
3. **관리자 → 공통교육 설정**에서 쓸 프로그램을 선택합니다. **Google 교육 계정 승인 → Drive·Docs·Sheets 실습 자료 준비**를 실행합니다. **공통 OJT 업무앱 연결**에서 Slack 비공개 교육 채널과 Notion 상위 페이지를 승인하고, Slack의 읽기·게시·인계 테스트를 통과시킵니다. Notion 연결 시 교육자료 활용도 승인한 뒤 **Notion 보고 가이드 준비**를 실행합니다.
4. **교육용 입사자에게 과제 배정**에서 마감 시각을 지정합니다. 입사자는 **이용자 → 내 교육**에서 과제를 열고 실제 Docs·Sheets와 Slack에서 중간보고 및 최종 인계를 합니다. 관리자 **교육 현황 → 배정 상세 → Google 작업본 확인**에서 폴더·공유 범위·보고서 변경·수식 유무를 확인하고, 인계 내용을 별도로 검토합니다.
5. Gmail과 Calendar를 실습에 쓸 때는 **메일·일정 권한 승인** 후 배정 상세에서 **교육 메일·일정 준비**를 누릅니다. 승인한 교육용 계정끼리만 메일을 보내고, 교육 운영자 계정에 일정 예시를 기록합니다. 입사자는 배정에 표시된 실습 번호를 회신과 일정 제목에 넣습니다. 사례별로 메일의 수신자·보고서 링크와 회의의 주최자·참석자·시간을 확인합니다.

## 현재 제공 범위

- Google은 허용된 운영 계정으로 앱이 생성한 폴더와 자료에 접근합니다. 입사자 작업본 폴더는 지정된 교육 계정에만 공유합니다.
- Slack은 기존의 비공개 승인·발송·인계 기능을 사용합니다. 채널을 자동으로 만들려면 `AIR_PREMIA_SLACK_AUTO_CHANNEL=true`를 설정하고 채널 ID를 비운 다음, 사용자 스코프 `groups:write`를 추가해 Slack을 다시 승인합니다. **Slack 비공개 교육 채널 준비**에서 등록된 교육용 테스트 입사자와 봇을 추가할 수 있습니다.
- Notion 초안은 환경 설정에 고정된 교육용 상위 페이지에 생성합니다. Slack 채널과 Notion 페이지에는 실습자 계정의 열람 권한이 필요합니다.
- Jira Service Management는 승인된 테스트 요청의 연결 및 기록 조회까지 사용합니다. 테스트 서비스 프로젝트·티켓의 자동 생성은 후속 범위입니다.
- SAP ERP·e-HR·그룹웨어는 동일한 앱에서 열리는 합성 실습 화면입니다. 제출 결과가 실제 행정·회계·결재 시스템에 전달되지 않습니다.
- 사진이나 파일 업로드를 제외한 해당 기능의 실습 기록은 선택한 도구에서 확인합니다. 교육이 끝나면 관리자 계정에서 교육용 Drive 폴더·Notion 페이지·Slack 채널을 정리합니다.
