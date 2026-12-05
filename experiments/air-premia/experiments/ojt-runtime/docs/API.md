# 관리 API와 연동 계약

관리 API는 같은 출처의 관리자 세션과 변경 요청의 `Origin` 헤더를 요구합니다. 비밀 키는 서버 환경변수에서만 읽습니다. 브라우저에 토큰 값은 반환하지 않습니다. 회사 ID는 서버 설정으로 고정합니다. 입사자 제출·업로드 API는 없습니다.

| 경로 | 동작 |
|---|---|
| `POST /api/login` | `{password}` → HttpOnly 세션 쿠키 |
| `GET /api/session` | 로그인 상태 |
| `GET /api/overview` | 카탈로그·프로젝트·과제·보완·배정·작업·연결 상태 |
| `POST /api/connections` | 앱 연결과 승인 범위 등록 |
| `POST /api/connections/:id/probe` | `{verifyPosting:true/false}`. true일 때만 지정된 교육 위치에 표시된 실제 테스트 메시지 게시 |
| `POST /api/connections/:id/verify-handoff` | Slack 실제 이벤트 확인용 10분 일회용 문구 발급 |
| `POST /api/connections/:id` | `{trainingResourceId,slackTeamId,approved}` 수정. 동작 재검증 필요 |
| `POST /api/connections/:id/revoke` | 승인 철회 |
| `POST /api/projects` | 완료 프로젝트 등록. 자동 수집→생성 작업 예약 |
| `POST /api/projects`의 `autoAssign` | `{approved:true,learnerId,slackUserId}`를 함께 보내면 생성 성공 후 발행 검증과 28개 조건을 검사하고 정식 과정 배정을 시도한다. 자동 발행 및 해당 입사자 배정에 대한 사전 동의가 있어야 한다. |
| `GET /api/projects/:id` | 출처 메타데이터·초안·보완·발행 차단 사유 |
| `POST /api/projects/:id/collect` | 재수집. 성공 자료 보존 |
| `POST /api/projects/:id/generate` | 현재 근거로 생성 재시도 |
| `POST /api/projects/:id/gaps/:gapId` | `{text,confirmedBy,educationApproved:true}` 보완 확인 기록. 원본 산출물 대체 불가 |
| `POST /api/projects/:id/publish` | 관리자 최종 확인·버전 고정·일괄 발행 |
| `POST /api/tasks/:id/revoke` | `{reason}` 발행 중지 |
| `POST /api/assignments` | 유효한 28개 과제 일괄 배정 |
| `POST /api/test-assignments` | `OJT_TEST_SLACK_CHANNEL`을 설정한 서버에서만 `{taskId,learnerId,slackUserId}`로 발행된 OJT-10 한 건을 배정한다. `taskId`는 제작 서버가 발행한 버전 레코드의 ID다. 테스트 채널과 실제 참여자, 게시·읽기·이벤트 권한을 동일하게 검사한다. |
| `POST /api/assignments/:id/retry` | 미발송 카드 재시도. 이미 발송된 카드 재발송 안 함 |
| `POST /api/events/:id/retry` | 현재 보류 인계의 원문 재검토. 과거 보류 이력 보존 |
| `POST /api/jobs/:id/retry` | 실패한 백엔드 작업 재시도 |
| `GET /api/audit` | 최근 감사 기록 |
| `POST /api/webhooks/slack` | Slack 서명·타임스탬프 검증 후 영속 큐 등록. 관리자 쿠키 불필요 |

## 연결

Google Drive, Gmail, Google Calendar는 각각 별도 읽기 권한을 요청합니다. 로컬 데모에서 사용할 Google 데스크톱 OAuth 등록 파일은 `.local/google-oauth-client.json`에 둡니다. Google Cloud 프로젝트에서 사용할 제품의 API를 활성화하고 테스트 계정을 허용해야 합니다. 관리자는 화면에서 해당 Google 앱을 선택하고 승인한 뒤 교육용 자료를 지정합니다. Gmail은 일반 텍스트 메일 스레드, Calendar는 기본 캘린더의 선택한 일정, Drive는 파일 또는 폴더를 읽습니다. 게시와 인계는 별도로 확인하며, 이 Google 경로는 읽기만 지원합니다.

```json
{
  "provider": "slack",
  "name": "회사 교육 Slack",
  "credentialEnv": "SLACK_BOT_TOKEN",
  "readCredentialEnv": "SLACK_READ_TOKEN",
  "resourceIds": ["CSOURCE", "CTRAIN"],
  "trainingResourceId": "CTRAIN",
  "slackTeamId": "TWORKSPACE",
  "observerIds": ["UAPPROVED_OPERATOR"],
  "approved": {"read":true,"transform":true,"ai":true,"disclose":true}
}
```

리소스 ID 형식은 Slack `CHANNEL_ID` 또는 `CHANNEL_ID:THREAD_TS`, Notion 페이지 UUID, Microsoft Graph `DRIVE_ID:ITEM_ID`입니다. Slack 부모 채널 승인은 그 채널의 스레드만 포함합니다. Graph 폴더는 어댑터가 실제 해당 폴더 안에서 찾은 하위 파일만 부모 근거에 연결합니다. 미승인 링크나 다른 저장소로 범위를 확장하지 않습니다.

## 프로젝트와 별도 교육 공간

```json
{
  "connectionId":"원본 자료 연결 ID",
  "location":"승인된 원본 리소스 ID 또는 지원하는 업무앱 URL",
  "runtime":{
    "connectionId":"교육용 Slack 연결 ID",
    "resourceId":"CTRAIN",
    "workResources":[{"connectionId":"저장소 연결 ID","resourceId":"DRIVE:FILE"}]
  }
}
```

정상 입력은 프로젝트 위치 한 곳입니다. 회사의 기본 교육 연결이 설정되어 있으면 이를 재사용합니다. 원본 연결과 교육 연결이 다를 때 관리자 상세 설정에서 따로 지정합니다. Graph 공유 URL의 임의 해석은 아직 지원하지 않으므로 정식 DRIVE/ITEM ID를 사용합니다.

## 배정과 실제 파일 읽기

```json
{
  "learnerId":"사번 또는 이메일",
  "slackUserId":"UUSER",
  "channelId":"CTRAIN",
  "idempotencyKey":"선택적인 배정 요청 키",
  "bindings":{
    "OJT-01":{
      "connectionId":"Slack 연결 ID",
      "resourceId":"CTRAIN",
      "workResources":[{"connectionId":"Graph 연결 ID","resourceId":"DRIVE:FILE"}]
    }
  }
}
```

채널을 지정하면 카드마다 실제 Slack 스레드를 만들어 배정에 고정합니다. 이미 다른 과제·입사자에게 연결한 스레드를 재사용하지 않습니다. 실제 채널이 비공개 또는 DM인지, 참여자가 입사자·봇·명시된 `observerIds`뿐인지 확인합니다. 공개 채널이나 다른 입사자에게 배정한 채널은 사용할 수 없습니다. 인계는 과제에 고정된 문구와 수신 대상을 모두 확인하며 일반 저장·초안 공유는 제외합니다. 인계 당시 파일 버전을 확인할 수 없거나 링크만 있고 읽기 매핑이 없으면 보류합니다.

현재 Slack 웹훅은 서버가 조회한 파일 수정 시각과 인계 시각을 비교합니다. 별도 회사 어댑터가 검증한 인계 당시 버전이 있으면 서비스 이벤트의 `workVersions`로 정확한 버전을 전달할 수 있습니다. 브라우저가 임의로 학습자 신호를 만들어 보내는 API는 제공하지 않습니다.

## 복구와 운영 범위

서명된 Slack 이벤트는 먼저 영속 큐에 넣어 빠르게 응답하고, 외부 조회·AI 호출은 워커에서 처리합니다. 재전송 이벤트는 중복 판정을 만들지 않습니다. 전송 결과가 불확실한 카드는 무조건 재전송하지 않고 확인 대상으로 남깁니다. 공급자에서 이미 보냈는지 확인하는 운영 절차는 필요하며, 임의로 성공 처리하지 않습니다.
