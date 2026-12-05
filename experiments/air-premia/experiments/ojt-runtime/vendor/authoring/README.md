# GCS9 공통 OJT 과제 제작기 백엔드

개선판을 독립 실행하는 HTTP JSON API입니다. 과제 카탈로그, 근거 편집·공개 범위 검수, 테스트 발행과 인계 JSON, OJT-10 검수 세션을 제공합니다.

## 실행

Node.js 24 이상에서 `npm start`를 실행합니다. Windows에서는 `Start Backend.cmd`를 실행할 수 있습니다. 별도 패키지 설치가 필요하지 않습니다.

- 기본 주소는 `http://127.0.0.1:4379`입니다.
- `GET /api/health`로 응답을 확인합니다.
- `npm test`로 임시 저장소에서 테스트를 실행합니다.
- 기본 저장 파일은 `.data/authoring.json`입니다. 필요하면 `GCS9_OJT_PORT`와 `GCS9_OJT_DATA`로 각각 포트와 데이터 디렉터리를 정합니다.

## API

| 메서드와 경로 | 동작 |
|---|---|
| `GET /api/catalog` | 과제 28개, 초안 수정 번호, 테스트 발행 상태 |
| `GET /api/contract` | 발행 데이터 JSON 스키마 |
| `GET /api/examples/OJT-10` | 프로젝트 URL과 누락·오류·정상 초안 |
| `GET /api/tasks/:code` | 초안, 검사 결과, 발행 목록 |
| `PUT /api/tasks/:code` | 프로젝트 URL, 근거, 실습 구성, 교육 설정 저장 |
| `POST /api/tasks/:code/collect` | OJT-10 공개 GitHub PR의 지원 기록 수집 |
| `POST /api/tasks/:code/publish` | 승인 근거와 교육 설정 검수 후 테스트 버전 발행 |
| `GET /api/tasks/:code/versions/:version` | 해당 발행 버전의 인계 JSON 조회 |
| `POST /api/tasks/:code/revoke` | 자료 버전의 승인 철회와 관련 발행본·검수 세션 접근 제한 |
| `POST /api/test-sessions` | 발행한 OJT-10 예제의 검수 세션 생성 |
| `GET /api/test-sessions/:id` | 현재 검수 결과와 공개 가능한 자료 조회 |
| `POST /api/test-sessions/:id/report` | 초안 검수. 요청에 `body`를 포함합니다. |
| `POST /api/test-sessions/:id/hint` | 다음 단계 도움 |
| `POST /api/test-sessions/:id/handoff` | 인계 검수. 요청에 `message`를 포함합니다. 작성자·스레드 오류는 `actor`·`thread`, 읽기 실패는 `simulateUnreadable: true`로 시험합니다. |
| `POST /api/test-sessions/:id/transfer` | 재실습 검수. 요청에 `body`를 포함합니다. |
| `POST /api/test-sessions/:id/exception` | 설정된 업무 중단 조건 검수. `reason`·`owner`·`revisit`를 포함합니다. |
| `GET /api/metrics`, `PUT /api/metrics` | 첫 실무까지 걸린 기간, 선임 투입시간, 최초 과제 제작시간 비교 기록 |

쓰기 요청은 `Content-Type: application/json`을 사용합니다. 초안과 검수 세션을 바꿀 때는 최신 응답의 `revision`을 보냅니다. 신규 초안의 값은 `0`입니다. 초안에서 바뀐 내용이 있으면 최신 응답에 있는 나머지 값도 함께 보냅니다. 발행과 승인 철회에는 `confirm: true`가 필요합니다. 오래된 수정 번호는 `409`, 발행할 수 없는 초안은 `422`, 승인 철회로 제한된 발행본은 `410`을 반환합니다.

## OJT-10 시작 예시

서버를 켠 뒤 별도 PowerShell 창에서 실행합니다. 아래 예시는 새 저장소에서 시작합니다.

```powershell
$api = 'http://127.0.0.1:4379/api'
function Send-Ojt($Method, $Path, $Data) {
  $json = $Data | ConvertTo-Json -Depth 20
  Invoke-RestMethod -Method $Method -Uri "$api$Path" -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($json))
}
$example = Invoke-RestMethod -Uri "$api/examples/OJT-10"
$saved = Send-Ojt PUT '/tasks/OJT-10' @{ revision = 0; projectUrl = $example.projectUrl; loadSample = $true }
$published = Send-Ojt POST '/tasks/OJT-10/publish' @{ revision = $saved.draft.revision; confirm = $true }
$session = Send-Ojt POST '/test-sessions' @{ code = 'OJT-10'; version = $published.assignment.version }
$path = "/test-sessions/$($session.id)"
$report = Send-Ojt POST "$path/report" @{ revision = $session.revision; body = $example.draftBodies.missing }
$report.lastReport.checks
$final = Send-Ojt POST "$path/handoff" @{ revision = $report.revision; message = "$($session.identity.signal)`n$($example.draftBodies.ready)" }
$final.state
$final.transferBrief
```

`GET /api/tasks/OJT-10/versions/1`은 제작자용 인계 JSON을 돌려줍니다. 학습 흐름에서 보이는 자료만 확인할 때는 검수 세션 API를 사용합니다. 실제 결과는 첫 유효 판정 뒤에, 후속은 인수 가능 판정 뒤에 열립니다.

## 구현 범위

샘플은 OJT-10 한 건입니다. 나머지 27개는 카탈로그에서 회사가 승인한 근거와 실습 설정을 입력할 수 있습니다. 공개 PR 수집은 지정된 예제에 한하며, 예제에 동봉한 근거는 외부 연결 없이 불러올 수 있습니다. 검수 세션의 피드백과 판정은 OJT-10 규칙으로 처리합니다. 실제 회사 앱 인증·권한, Slack 이벤트와 읽기, AI 모델, 정식 학습자 배정은 연결 검증이 필요합니다.
