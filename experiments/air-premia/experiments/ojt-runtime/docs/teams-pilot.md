# OJT-10 Microsoft Teams 파일럿 검증

OJT-10 `사내 공지 작성`의 시작 카드, 팀 채널 답글, 인계 감지와 운영자 검토를 교육용 환경에서 확인한다. 과제 내용은 [OJT-10 제작 인계](OJT-10-제작개발자-인계.md)를 따른다. Teams 파일럿에서는 교육 채널의 배정 스레드를 작성·보고·인계 위치로 사용한다.

## 필요한 권한

| Microsoft Graph v1.0 작업 | 회사·학교 계정의 위임 권한 |
|---|---|
| `GET /me/joinedTeams`에서 계정이 직접 가입한 팀 확인 | `Team.ReadBasic.All` · [가입 팀 목록](https://learn.microsoft.com/en-us/graph/api/user-list-joinedteams?view=graph-rest-1.0) |
| `GET /teams/{team-id}/channels`에서 채널 선택 | `Channel.ReadBasic.All` · [채널 목록](https://learn.microsoft.com/en-us/graph/api/channel-list?view=graph-rest-1.0) |
| 채널 원문과 지정 스레드 답글 조회 | `ChannelMessage.Read.All` · [원문 목록](https://learn.microsoft.com/en-us/graph/api/channel-list-messages?view=graph-rest-1.0) · [답글 목록](https://learn.microsoft.com/en-us/graph/api/chatmessage-list-replies?view=graph-rest-1.0) |
| 교육용 비공개 채널의 `/allMembers`에서 구성원 확인 | `ChannelMember.Read.All` · [전체 채널 구성원 목록](https://learn.microsoft.com/en-us/graph/api/channel-list-allmembers?view=graph-rest-1.0) |
| `GET /me`에서 로그인한 전용 발송 계정의 사용자 ID 확인 | `User.Read` · [사용자 조회](https://learn.microsoft.com/en-us/graph/api/user-get?view=graph-rest-1.0) |
| 채널 시작 카드와 스레드 답글 게시 | `ChannelMessage.Send` · [채널 게시](https://learn.microsoft.com/en-us/graph/api/channel-post-messages?view=graph-rest-1.0) · [답글 게시](https://learn.microsoft.com/en-us/graph/api/chatmessage-post-replies?view=graph-rest-1.0) |
| 서버에서 위임 연결 갱신 | `offline_access` · [위임 액세스와 토큰 갱신](https://learn.microsoft.com/en-us/graph/auth-v2-user) |

`ChannelMessage.Read.All`과 `ChannelMember.Read.All` 위임 권한에는 테넌트 관리자 동의가 필요하다. `ChannelMessage.Send`의 동의 가능 여부는 테넌트 정책에서도 확인한다. Graph가 게시한 시작 카드와 역할 답글에는 로그인한 교육 전용 계정이 작성자로 표시된다. 요청자·검토자·게시 담당 역할은 답글 본문에서 구분한다. [권한 참조](https://learn.microsoft.com/en-us/graph/permissions-reference#channelmessagereadall) · [관리자 동의](https://learn.microsoft.com/en-us/entra/identity-platform/v2-admin-consent)

Outlook 메일 `Mail.Read`, Outlook 일정 `Calendars.Read`, OneDrive `Files.Read.All`, Planner `Tasks.Read`는 [Microsoft 업무 앱 읽기 연결](microsoft-connectors.md)의 별도 연결을 사용한다. 파일럿용 표본은 교육용 메일 한 건, 교육 일정 한 건, 서버에 저장된 OneDrive 문서 한 건, 계정에 배정된 Planner 업무 한 건이면 된다. [메일](https://learn.microsoft.com/en-us/graph/api/message-get?view=graph-rest-1.0) · [일정](https://learn.microsoft.com/en-us/graph/api/event-get?view=graph-rest-1.0) · [OneDrive 항목](https://learn.microsoft.com/en-us/graph/api/driveitem-list-children?view=graph-rest-1.0) · [Planner 업무](https://learn.microsoft.com/en-us/graph/api/planneruser-list-tasks?view=graph-rest-1.0)

## 역할과 설정

| 담당 | 준비와 검증 |
|---|---|
| Microsoft Entra 관리자 | 테스트용 앱을 등록하고 필요한 위임 권한에 동의한다. 앱에 서버의 Teams OAuth HTTPS 콜백을 Web 리디렉션 URI로 정확히 등록한다. 계정의 MFA·조건부 액세스 및 Teams 게시 정책을 적용한다. |
| 교육 환경 소유자 | 교육 전용 팀에 비공개 채널을 만들고, Graph에서 확인되는 채널 구성원을 전용 발송 계정과 검증 학습자 두 명으로 제한한다. 두 계정의 Teams 접근과 게시 권한을 확인한다. 접근 권한이 없는 검증 계정을 따로 준비한다. |
| 실행 서버 운영자 | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `OAUTH_TOKEN_ENCRYPTION_KEY`와 HTTPS `PUBLIC_URL`을 테스트 배포에 구성하고 `OJT_TEAMS_PILOT=true`를 설정한다. 전용 발송 계정으로 로그인해 Teams 쓰기 연결을 승인하고, 지정된 채널 및 학습자의 Microsoft Entra 사용자 개체 ID를 배정에 연결한다. |
| 에이전트 및 검증 담당 | 로컬 자동 테스트와 지정 테스트 환경의 실행 결과를 검증하고, 승인된 교육 채널에서만 테스트 게시를 진행한다. 관리자 동의와 대화형 로그인은 권한을 가진 담당자가 수행한다. |
| 학습자 | 전용 발송 계정과 다른 자신의 회사·학교 계정으로 시작 카드를 열고 배정된 스레드에 답글을 남긴다. |

앱 등록의 Web 리디렉션 URI를 `https://YOUR_HOST/api/document-oauth/teams/callback`으로 등록한다. 연결 승인은 전용 발송 계정의 브라우저 세션에서 시작해 같은 세션의 콜백으로 마친다. `OJT_TEAMS_PILOT=true`일 때 Teams OAuth는 기존 읽기 권한에 `ChannelMessage.Send`, `ChannelMember.Read.All`, `User.Read`를 추가한다. 기존 읽기 전용 연결은 전용 발송 계정으로 다시 동의한 후 실제 채널 게시로 확인한다. [OAuth 인증 코드 흐름](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow)

## 검증 순서

1. 실제 Microsoft 자격 증명 없이 저장소에서 `npm test`, `npm run check`, `npm run build`를 실행한다. 기존 Microsoft 읽기 경로는 `node --test tests/microsoft-workspace.test.mjs tests/microsoft-routes.test.mjs tests/oauth.test.mjs tests/connectors.test.mjs`로 따로 확인할 수 있다. 실제 Microsoft 검증과 모의 HTTP 검증 결과를 각각 남긴다.
2. 테스트용 서버 배포, 교육 계정, 전용 채널, 앱 동의, 리디렉션 및 배정 연결을 확인한다. 계정별 Teams 화면에서 학습자와 전용 발송 계정이 채널에 들어갈 수 있는지 확인하고, 비인가 계정의 접근 거절도 확인한다. Outlook·OneDrive·Planner에서 각각 승인한 교육용 표본을 열어 근거 내용과 버전이 수집되는지 확인한다.
3. 관리자 화면에서 승인된 Microsoft Teams 연결을 열고, 교육 채널·입사자 식별자·Microsoft Entra 사용자 개체 ID를 입력한 뒤 발송을 승인하고 테스트 카드를 배정한다. API로 실행할 경우에는 관리자 세션에서 `POST /api/teams/pilot`에 `connectionId`, `resourceId`, `learnerId`, `teamsUserId`, `approved: true`를 보낸다. 양의 정수 `version`을 지정하면 로컬에서 발행된 해당 버전을 고정하며, 비워두면 저장소의 데모 과제를 사용한다. Teams 채널에 Adaptive Card가 표시되고 카드 링크가 해당 메시지를 여는지 확인한다. 카드 발송과 실제 인계가 별개 상태로 표시되고, 카드에 업무 요청과 빈 작업본이 있는지 확인한다. 초기 화면과 Teams 스레드에서 복기 자료와 후속 자료의 노출 여부도 확인한다. [Adaptive Card 포함 게시 예시](https://learn.microsoft.com/en-us/graph/api/chatmessage-post?view=graph-rest-1.0)
4. 지정 학습자가 카드 아래에 `중간 보고`를 남긴다. 배정 스레드는 15초 간격으로 폴링된다. 과제에 검토자 역할 문구가 있으면 같은 스레드에 검토자 답글이 나타나는지 확인한다. 이 시점의 배정 상태는 진행 중이다. Teams에 보이는 작성자는 전용 발송 계정이다.
5. 다른 스레드에서 `최종 인계 게시 담당`으로 시작하는 답글을 남기고 대상 배정의 상태와 판정 기록에 변화가 없는지 확인한다. 다른 작성자의 답글과 채널 구성원 추가는 모의 응답으로 확인한다. 지정 학습자의 대상 스레드에서 시행일·문의처를 뺀 인계를 보낸다. 운영 화면에서 원문과 확인 항목을 검토하고 `보완 요청`을 보낸다. 같은 답글을 다시 폴링해도 판정과 후속 답글이 추가되지 않는지 확인한다.
6. 지정 학습자가 새 답글을 `최종 인계 게시 담당`으로 시작하고, 공지 대상·시행일·변경 내용·다음 행동·문의처·근거 번호를 담은 본문을 게시한다. 서버에서 해당 답글 원문을 다시 읽어 인계 수신을 기록하는지 확인한다. 운영 화면에서 확인 항목을 체크하고 피드백을 입력해 `완료 처리`를 누른다. 같은 스레드의 게시 담당 답글, OJT-10 완료, 승인된 후속 공개를 확인한다. 기존 답글 편집이나 삭제가 인계 판정에 미치는 영향과 최초 유효 판정 이후 복기 공개 시점도 확인한다.
7. 모의 응답 환경에서 401·403, 429의 `Retry-After`, 일시 장애, 답글 페이지 이동, 재시작 후 재처리를 확인한다. 실제 환경에서 권한이 철회되거나 연결을 갱신할 수 없으면 운영자에게 재동의가 필요한 상태가 표시되고, 영향을 받은 배정은 검증된 결과를 받기까지 보류된다. [Microsoft Graph 호출 제한](https://learn.microsoft.com/en-us/graph/throttling) · [페이지 처리](https://learn.microsoft.com/en-us/graph/paging)

## 개인정보와 결과 기록

- 교육 채널에는 가상 업무 내용과 공개 근거 번호를 사용한다. 채널 구성원은 같은 채널의 게시물과 답글을 볼 수 있다. 각 학습자에게 전용 발송 계정과 해당 학습자만 참여하는 비공개 채널을 사용한다.
- 답글은 승인한 채널의 배정 스레드에서 확인한다. 최종 인계 본문은 실행 서버의 검토 기록에 저장되어 지정 운영자의 검토 화면에도 표시된다. 검증 보고에는 테스트 사례, 실행 시각과 과제 버전, 결과 상태, 승인된 내부 스레드 링크만 남긴다. 스크린샷을 공유할 때는 참여자의 이름과 이메일, 관계없는 채널명과 답글을 가린다.
- 클라이언트 암호와 암호화 키는 테스트 배포의 비밀 설정에 보관한다. OAuth 인증 코드, access token과 refresh token은 서버의 비밀 취급 범위에 둔다. 검증 로그에는 HTTP 상태와 요청 식별자만 남긴다.

## Windows 로컬에서 실계정으로 연결

별도 HTTPS 서버가 없으면 예약된 로컬 포트를 사용한다. Entra 앱 등록의 **Authentication → Web** 리디렉션에 `http://localhost:5189/api/document-oauth/teams/callback`을 등록하고, OJT 서버에 `MICROSOFT_LOCAL_ORIGIN=http://localhost:5189`를 설정한다. 관리자 로그인과 연결 시작은 `http://localhost:5189/`에서 진행한다. 포트를 바꾸면 설정과 Entra 리디렉션도 함께 맞춘다. 공개 서버에서는 등록한 HTTPS 콜백을 사용한다. [Microsoft Entra 리디렉션 문서](https://learn.microsoft.com/en-us/entra/identity-platform/reply-url)

## 실제 환경 검증 상태

검토한 작업 환경에는 저장소 루트의 `.env.example`만 있고 `.env`나 로컬 데이터 폴더가 없었다. 현재 프로세스와 Windows 사용자·시스템 환경 변수에서 Microsoft OAuth 또는 Graph 테스트 설정의 존재도 확인되지 않았다. 이 환경에서 승인된 전용 발송 계정, 테스트 테넌트·채널, 학습자 계정과 관리자 동의를 확인할 수 없어서 실제 Teams 게시·답글 폴링·토큰 갱신 및 Microsoft 업무 앱 표본 읽기는 미검증이다. 위 역할에 해당하는 담당자가 설정을 완료하면 테스트 배포에서 2번부터 진행한다.
