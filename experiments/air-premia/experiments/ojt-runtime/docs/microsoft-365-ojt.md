# Microsoft 365 OJT 연결

관리자는 **연결 및 설정 → 업무앱 추가**에서 앱을 고르고 승인된 교육 자료를 선택한다. 배정 카드가 발송되면 **교육 현황 → 배정 상세 → Outlook·Planner 인계 연결**에서 승인된 기록을 한 과제에 연결한다. 입사자는 Outlook 또는 Planner에서 인계하고, 서버는 연결된 기록을 주기적으로 읽어 기존 과제 검토를 시작한다. 검토를 통과하면 OJT 진도가 자동 반영된다. 수동 검토 과제는 관리자 승인 후 반영된다.

| 앱 | 구현과 사용 범위 |
|---|---|
| Teams | 승인한 비공개 교육 채널에 OJT-10 과제 카드를 게시하고 지정 입사자의 답글을 검토한다. [Teams 파일럿](teams-pilot.md) |
| Outlook 메일 | 승인한 원본의 발신자·발송 기록·변경 버전을 확인한다. 테스트 회신 설정이 활성화되면 승인 메일의 검증된 수신자 한 사람에게만 회신할 수 있다. 응답 `202`는 Microsoft가 요청을 접수했다는 의미다. [메일 회신 API](https://learn.microsoft.com/en-us/graph/api/message-reply?view=graph-rest-1.0) |
| Outlook 일정 | 지정 교육 계정의 참석 수락 및 응답 시각을 확인한다. 일정의 생성·수정은 범위 밖이다. [원본 일정 API](https://learn.microsoft.com/en-us/graph/api/event-get?view=graph-rest-1.0) |
| OneDrive·SharePoint | 기존 OneDrive 읽기와 Word·Excel 파서를 사용한다. SharePoint는 지정한 사이트에서 문서 라이브러리와 바로 아래 자료를 표시하고, 사용자가 승인한 파일 또는 폴더에 접근한다. [사이트 읽기 API](https://learn.microsoft.com/en-us/graph/api/site-get?view=graph-rest-1.0) |
| Planner | 승인 업무의 담당자, 완료한 사용자, 완료 시각과 체크리스트를 확인한다. 미완료·다른 사용자·근거 부족을 구분한다. [Planner task](https://learn.microsoft.com/en-us/graph/api/resources/plannertask?view=graph-rest-1.0) |
| Microsoft Lists | 지정 SharePoint 사이트의 일반 목록에서 교육 항목을 선택한다. 제목·표준 `Status` 필드와 버전을 확인한다. 사용자 정의 상태 필드는 목록에서 별도 매핑이 필요하다. [목록 항목 API](https://learn.microsoft.com/en-us/graph/api/listitem-list?view=graph-rest-1.0) |
| Microsoft Forms | Forms 응답을 Excel로 열고 OneDrive 첫 화면의 승인 `.xlsx`를 선택한다. 그룹 Forms가 SharePoint에 저장한 Excel은 SharePoint 연결로 읽는다. Forms에서 직접 제출·응답 이벤트를 가져오는 경로는 포함하지 않는다. [Microsoft Forms 응답을 Excel로 열기](https://support.microsoft.com/en-us/forms/check-and-share-your-form-results) |

Outlook 메일은 입사자가 지정 수신자에게 보낸 승인된 메일 한 건을 확인한다. Outlook 일정은 지정 입사자의 참석 수락 시각을 확인한다. Planner는 지정 입사자가 본인 업무를 완료하고 체크리스트를 마쳤는지 확인한다. 배정 전에 이미 이뤄진 행동은 제외한다. 승인된 기록만 개별 조회하며 검증된 동일 버전은 중복 검토하지 않는다. Planner 업무가 다시 열리거나 일정 응답이 철회되면 해당 기록을 근거로 한 진도가 보류된다.

## Microsoft Entra 설정

서비스 운영자는 해당 앱의 `/api/document-oauth/{provider}/callback`을 Entra Web 리디렉션에 등록한다. 공급자 식별자는 `outlook-mail`, `outlook-calendar`, `graph`, `sharepoint`, `planner`, `microsoft-lists`, `forms-workbook`이다. 운영 주소는 HTTPS, 로컬 테스트는 등록한 `http://localhost:<port>`를 사용한다. SharePoint·Lists는 `Sites.Read.All`, OneDrive·Forms 통합 문서는 `Files.Read.All`, Planner는 `Tasks.Read`, Outlook 일정은 `Calendars.Read`, 기본 Outlook 메일은 `Mail.Read` 위임 권한으로 구성한다. 기존 연결에 새 권한이 필요할 때는 해당 앱만 다시 승인한다.

Outlook 테스트 회신을 켤 때는 `OJT_OUTLOOK_PILOT=true`와 서로 다른 교육용 `OJT_OUTLOOK_TRAINING_MAILBOX`, `OJT_OUTLOOK_TRAINING_RECIPIENT`를 서버에 설정한다. Outlook 메일 재연결 시 `Mail.Send`와 `User.Read`가 추가된다. 원본을 보내는 사람이 지정 수신자와 같아야 하며 다른 회신 주소가 있으면 거부한다. 동일 원본에는 한 번만 발송한다. 요청 결과가 불확실하면 보낸 편지함에서 확인한다.

## 검증 범위

공급자 응답을 대체해 읽기·권한 범위·버전·실패·중복 방지를 검증한다. 학교/회사 계정 승인과 실제 메일·일정·파일·업무 조회는 별도이며 이 브랜치에서 수행하지 않는다. 테스트 기록에는 상태와 비식별 근거만 남긴다.
