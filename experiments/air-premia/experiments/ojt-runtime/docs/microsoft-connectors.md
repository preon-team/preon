# Microsoft 업무 앱 읽기 연결

실행 PRD v0.7 §14.1의 요청·연락, 회의·일정, 협조·종료 업무를 위해 네 가지 독립적인 읽기 연결을 추가했다. 기존 `graph` 연결은 OneDrive·SharePoint 파일 읽기 전용으로 유지된다.

| provider ID | OAuth delegated scope (별도 동의) | 실제로 읽는 내용 | 목록에서 선택하는 단위 |
|---|---|---|---|
| `outlook-mail` | `offline_access Mail.Read` | 선택한 발송 메일 본문·발신자·수신자·시각·changeKey | 최근 메일 50개 중 초안을 제외한 항목 |
| `outlook-calendar` | `offline_access Calendars.Read` | 제목·본문·시작/종료·주최자·참석자/응답·changeKey | 전후 90일 범위의 일정 100개 |
| `teams` | `offline_access Team.ReadBasic.All Channel.ReadBasic.All ChannelMessage.Read.All` | 선택한 채널의 원문과 모든 페이지의 회신·작성자·수정/삭제 시각 | 직접 가입한 팀의 채널 |
| `planner` | `offline_access Tasks.Read` | 업무 제목·담당·완료율·기한·완료자·설명·체크리스트, 업무와 상세 각각의 ETag | 로그인한 사용자에게 배정된 업무 |

연결은 Microsoft 회사·학교 계정용이다. 테넌트 정책에 따라 관리자 동의가 필요할 수 있다. 각 버튼은 해당 앱의 범위만 요청하며, 기존 파일 읽기 토큰을 메일·대화 읽기에 재사용하지 않는다. 승인 결과가 필요한 앱 읽기 범위를 포함하지 않으면 설치를 거절한다.

## 운영자 설정

기존 서버의 `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `OAUTH_TOKEN_ENCRYPTION_KEY`, HTTPS `PUBLIC_URL`을 사용한다. 앱 등록의 Web Redirect URI에 사용할 연결을 추가한다.

```
https://YOUR_HOST/api/document-oauth/outlook-mail/callback
https://YOUR_HOST/api/document-oauth/outlook-calendar/callback
https://YOUR_HOST/api/document-oauth/teams/callback
https://YOUR_HOST/api/document-oauth/planner/callback
```

서버에 자격 증명이 없으면 `setup.documentOAuth[provider]`는 false이고 연결을 시작할 수 없다. 사용자에게 토큰을 직접 붙여넣게 하지 않는다. 토큰은 기존 OAuth 저장소에 암호화하며 PKCE·시작 세션·만료·일회성 state 검증과 갱신을 공통으로 사용한다.

## 관리자 UI 연결 계약

기존 문서 연결 흐름에 위 provider ID와 이름을 추가하면 된다. 프런트엔드 파일은 이 작업에서 수정하지 않았다.

1. `POST /api/document-oauth/{provider}/start` → `{url}`로 이동한다.
2. callback의 `#document-install=...&provider=...`를 기존 로직으로 처리한다.
3. `GET /api/document-oauth/installations/{id}/resource` → `{files:[{id,name}]}`에서 실제 교육용 자료를 선택한다.
4. `POST` 같은 경로에 `{location: 선택한id, approved:true}`를 보내면 원문을 실제로 읽어 검증한 뒤 연결을 만든다.

선택값은 `message:<메일ID>`, `event:<일정ID>`, `task:<업무ID>`, `channel:<팀UUID>:<base64url채널ID>` 형식이다. Teams 공식 채널 링크도 `documentResource`에서 같은 값으로 정규화한다. 임의 사이트 링크나 경로 이동은 허용하지 않는다.

## 현재 제공 범위와 보류 조건

- 실제 조회에 성공하면 `sourceRead=true`, `practiceRead=true`다. 네 연결 모두 **`post=false`, `handoff=false`**로 유지한다. 메시지 발송·일정 초대·Planner 상태 변경·Teams 인계 이벤트 감지·학습자 공개 범위 검증은 구현됐다고 표시하지 않는다. 현재 자동 실행·AI 대화·인계 위치에는 검증된 Slack 경로가 필요하다.
- 메일은 선택한 메일 한 건이며 전체 스레드나 첨부파일을 읽었다고 하지 않는다. 메일 첨부·Teams 첨부·Planner 참조·본문의 외부 링크는 추가 조회하지 않는다. 필요한 파일은 별도로 승인한 저장소 연결이 있어야 한다.
- 취소된 일정, 메일 초안, 원문 ID 불일치, 접근 거절, 호출 제한은 보류한다. Planner는 본문과 상세를 각각 재조회하여 읽는 도중 변경되면 보류한다. 명시한 expectedVersion과 현재 버전이 다르면 연결 계층에서 거절한다.
- Teams는 승인된 프로젝트 전용 채널 단위로 읽는다. 여러 프로젝트가 섞인 채널의 기간·스레드 필터는 아직 제공하지 않는다. 원문 200개, 전체 메시지 1,000개, 조회당 회신 500개 등의 한도를 넘으면 성공으로 잘라 저장하지 않고 범위를 줄이도록 안내한다. Teams 반환 버전은 조회한 기록의 내용 해시이며 원자적 서버 스냅샷이나 이벤트 당시 버전이라는 보장은 없다.
- 목록·페이지 이동은 Microsoft Graph v1.0의 같은 리소스 경로로 제한한다. 임의 URL 이동·첨부나 이미지 자동 다운로드·쓰기 API 호출은 하지 않는다.
- 이번 검증은 주입한 HTTP 응답과 로컬 서버 테스트다. 실제 회사 계정의 앱 승인·테넌트 정책·API 응답과 필수 과제별 경로는 자격 증명이 준비된 뒤 별도 검증해야 한다.

## 검증 명령

```
node --test tests/microsoft-workspace.test.mjs tests/microsoft-routes.test.mjs tests/oauth.test.mjs tests/connectors.test.mjs
npm test
npm run check
```

테스트는 외부 서비스에 접속하거나 메시지를 보내지 않는다. OAuth 세션·PKCE·앱별 범위, 원문·버전·참석자·상태 읽기, Planner 변경 경쟁, Teams 회신 페이지, 승인 범위 밖 조회, 외부 페이지 이동 거절, 읽기와 게시/인계 상태 분리, 인증된 HTTP 경로를 확인한다.

## 공식 API 근거

- [Microsoft Graph 메일 읽기](https://learn.microsoft.com/en-us/graph/api/message-get?view=graph-rest-1.0)
- [Microsoft Graph 일정 읽기](https://learn.microsoft.com/en-us/graph/api/event-get?view=graph-rest-1.0)
- [Teams 가입 팀](https://learn.microsoft.com/en-us/graph/api/user-list-joinedteams?view=graph-rest-1.0), [채널 메시지](https://learn.microsoft.com/en-us/graph/api/channel-list-messages?view=graph-rest-1.0), [회신](https://learn.microsoft.com/en-us/graph/api/chatmessage-list-replies?view=graph-rest-1.0)
- [Planner 내 업무 목록](https://learn.microsoft.com/en-us/graph/api/planneruser-list-tasks?view=graph-rest-1.0), [업무 상세](https://learn.microsoft.com/en-us/graph/api/plannertaskdetails-get?view=graph-rest-1.0)
