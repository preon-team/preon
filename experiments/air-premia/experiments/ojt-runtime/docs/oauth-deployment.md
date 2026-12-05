# OJT 업무앱 OAuth 배포

서비스 운영자가 배포 주소와 공급자 등록을 준비합니다. 이후 회사 관리자는 OJT의 **연결 및 설정 → 업무앱 추가 → 연결**을 누르면 됩니다. 기존 승인을 사용할 수 있으면 OJT에서 바로 완료되고, 승인이 필요하면 공급자 승인 화면으로 이동합니다.

## 1. HTTPS 주소와 서버

OJT 전용 도메인을 정하고 DNS를 배포 호스트에 연결합니다. 주소 예시에는 아래와 같이 `https://ojt.example.com`을 사용합니다. 실제 도메인으로 바꿔 사용하세요.

- 서버에는 `PUBLIC_URL=https://ojt.example.com`을 설정합니다. 경로, 쿼리, 프래그먼트가 없는 HTTPS 주소를 사용합니다.
- 기존 HTTPS 프록시가 있다면 요청의 원래 `Host`를 보존한 채 OJT 포트로 전달합니다. 프록시와 서버가 같은 머신이면 `HOST=127.0.0.1`, `PORT=5189`를 사용할 수 있습니다.
- Caddy를 사용하는 경우 Caddy 서비스 환경에 `OJT_PUBLIC_HOST=ojt.example.com`을 설정하고 [Caddyfile](../deploy/Caddyfile)을 적용합니다. 공개 DNS와 인증서 발급에 필요한 포트가 준비돼야 합니다. [Caddy HTTPS 설정](https://caddyserver.com/docs/automatic-https)
- 관리자 세션과 승인 요청은 서버 프로세스에서 유지합니다. 승인 시작과 콜백이 같은 인스턴스에 도착하도록 구성합니다.

## 2. 공급자에 콜백 등록

서비스 운영자가 배포할 앱을 골라 서버의 콜백 주소와 요청 권한을 출력합니다. `--apps`를 생략하면 현재 지원하는 OAuth 연결을 모두 출력합니다.

```shell
node --env-file-if-exists=.env scripts/check-oauth-deployment.mjs --origin https://ojt.example.com --apps slack,notion,google,gmail,google-calendar
```

| 공급자 | 등록할 내용 |
|---|---|
| Slack | 앱의 OAuth Redirect URL에 출력된 주소를 등록합니다. 서명된 인계 이벤트는 출력된 Slack 이벤트 URL로 보내고 `message.groups`를 구독합니다. 봇 권한과 사용자 권한을 각각 해당 항목에 넣습니다. [Slack OAuth 문서](https://docs.slack.dev/authentication/installing-with-oauth/) |
| Notion | 외부 워크스페이스에서 설치할 공개 연결에 콜백을 등록하고 콘텐츠 읽기를 허용합니다. 설치 관리자가 교육에 사용할 페이지를 선택할 수 있습니다. [Notion 승인 문서](https://developers.notion.com/docs/authorization) |
| Google | 웹 애플리케이션 OAuth 클라이언트에 앱별 콜백을 등록하고 Drive·Gmail·Calendar 중 제공할 API를 사용 설정합니다. 외부 배포 시 사용 범위에 맞는 OAuth 검증을 확인합니다. [Google 서버용 OAuth](https://developers.google.com/identity/protocols/oauth2/web-server) · [Gmail 읽기 권한](https://developers.google.com/workspace/gmail/api/auth/scopes) |
| Microsoft | Entra에서 웹 플랫폼을 선택하고 해당 콜백과 Microsoft Graph 위임 권한을 등록합니다. 한 조직 전용 앱이면 `MICROSOFT_TENANT_ID`를 설정합니다. 여러 조직에 제공할 때는 조직 계정용 다중 테넌트 앱을 등록하고 대상 회사의 동의 정책을 확인합니다. [Microsoft 앱 등록](https://learn.microsoft.com/en-us/graph/auth-register-app-v2) |
| Dropbox·Box·Typeform | 각 앱 개발 콘솔에서 정확한 콜백을 등록하고 사용할 읽기 권한을 승인 요청에 포함합니다. [Dropbox OAuth](https://developers.dropbox.com/oauth-guide) · [Box OAuth](https://developer.box.com/guides/authentication/oauth2/) · [Typeform OAuth](https://www.typeform.com/developers/get-started/applications/) |
| Jira·Jira Service Management·Confluence | 제품마다 별도 3LO 앱을 등록합니다. 각각 같은 `/api/document-oauth/atlassian/callback` 주소를 등록하고 해당 제품에 출력된 읽기 권한을 넣습니다. [Atlassian OAuth](https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/) |
| Asana·네이버웍스 | Asana 업무·활동 읽기 권한, 네이버웍스 경영지원의 결재·근태 읽기 권한을 해당 회사 및 제품에 맞게 등록합니다. [Asana OAuth](https://developers.asana.com/docs/oauth) · [네이버웍스 권한 승인](https://developers.worksmobile.com/kr/docs/auth-oauth) |

공급자별 Client ID와 Secret은 [서버 환경변수 예시](../.env.example)의 이름을 사용해 서버 비밀 저장소에 입력합니다. Slack에는 Signing Secret과 별도 토큰 암호화 키도 설정합니다. OAuth 암호화 키는 무작위 32자 이상으로 만들고 배포가 바뀌어도 유지합니다. 콜백 요청의 전체 쿼리나 승인 코드는 액세스 로그에 남기지 않습니다.

하이웍스 전자결재·지출결의와 두레이 프로젝트는 서비스 운영자가 교육용 Office/API 토큰을 서버에 설정합니다. 회사 관리자가 원본 위치를 지정하면 조회에 성공한 위치에서 자료를 수집하고 업무 상태를 보여줍니다. 입사자와 배정 이후 처리 시각, 과제에 필요한 재상신 이력까지 확인할 수 있을 때 자동 인계 검토를 시작합니다. 진행 중인 과제에서 업무 연결을 해제하면 입사자는 원래 배정받은 교육 스레드에 다시 최종 인계를 남길 수 있습니다. [하이웍스 개발자 문서](https://developers.hiworks.com/docs) · [두레이 API 안내](https://doorayhelp.oc.nhncloud.com/dooray/hc/notice/140/?lang=ko)

**연결 및 설정 → 업무앱 추가**에서 설정된 OAuth 앱은 공급자의 승인 화면을 엽니다. 서버 자격 증명으로 연결하는 앱은 교육 위치를 바로 선택할 수 있습니다. 설정을 시작해야 하는 앱은 공급자 공식 등록 페이지나 설정 안내를 새 탭에서 엽니다. **전체 연결 해제**는 현재 회사에서 OJT에 저장한 계정 승인과 교육 위치를 해제합니다. 공급자 측에서 앱 설치나 계정 권한을 철회하려면 해당 공급자의 관리 화면을 사용합니다.

## 3. 회사 계정 승인 전에 검사

```shell
node --env-file-if-exists=.env scripts/check-oauth-deployment.mjs --apps slack,notion,google --check
node --env-file-if-exists=.env scripts/check-oauth-deployment.mjs --apps slack,notion,google --probe
```

`--check`는 서버의 주소와 필수 설정을 확인하고 빠진 변수 이름만 출력합니다. `--probe`는 배포 주소의 TLS를 확인하고, 미승인 상태에서 콜백이 OJT로 돌아오는지 검사합니다. 공급자 콘솔의 등록 상태와 회사 관리자의 실제 승인은 배포 후 확인합니다.

## 4. 입사자 실습 화면

전용 Supabase 프로젝트에서 이메일 OTP를 설정하고 입사자의 보호된 `app_metadata`에 `ojt_role: learner`, `ojt_company_id`, `ojt_slack_user_id` 또는 `ojt_teams_user_id`를 등록합니다. 회사와 업무앱 사용자 ID가 모두 배정과 일치할 때 해당 실습과 사수 대화가 열립니다. HTTPS 배포에서 새 실습 카드에 `/learner` 바로가기가 함께 표시됩니다.
