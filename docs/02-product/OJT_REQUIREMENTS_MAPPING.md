# 공통 OJT 요구사항 매핑

**범위 검토 초안 · 팀 결정 대기** · 기준은 [PreOn 기능명세](FEATURE_SPEC.md), [화면과 흐름 추적표](REQUIREMENTS_MATRIX.md), PR #45의 커밋 `d7df6c6c58ee407da2af6f06328cfa005753d7b3`다. 과제별 대안은 [28개 과제 분석](OJT_TASK_ANALYSIS.md), 정책·범위·아키텍처는 [통합 검토](OJT_INTEGRATION_REVIEW.md)에 있다.

## 원문과 분류 기준

- **실행 v0.7**의 FR, QA, AI 및 OJT ID는 실행 원문의 식별자다. FR-06·07은 문서에서 종료된 번호로 명시해 매핑 분모에서 제외했다. **제작 v0.5**의 PF, PQA 및 OJT ID는 제작 원문의 식별자다. [실행 원문](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md) · [제작·발행 원문](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md)
- **PreOn** 열은 기존 제품의 관련 ID를 가리킨다. 예를 들어 실행 v0.7의 FR-01은 발행 과제 읽기이고, PreOn FR-001은 기업 생성·접속 경로다. 표의 의존성 열에서 FR/QA/AI는 실행, PF/PQA는 제작 원문 기준이다. OJT-01~28은 두 PRD의 공통 카탈로그로, 각 번호의 실행·제작 행을 [과제 분석](OJT_TASK_ANALYSIS.md)에 함께 연결했다.
- 행마다 가장 먼저 결정해야 할 분류 하나를 부여했다. 충돌은 정책 선택이 필요한 경우이고, 검증은 가설이나 API 능력 확인이 선행되는 경우다. 확장에는 재사용 가능한 기존 설계가 있고, 신규에는 별도 기능 경계가 필요하다. 후속은 원문 또는 이번 검토에서 묶음을 뒤로 미룰 후보다. 복잡도는 상대적인 기술 통합 난이도이며 일정과 인원 산정은 대기 중이다.
- 기존 기능으로 **부분 충족**하는 경우도 전체 원문 수용 기준이 추가 작업을 요구하면 확장·신규 등으로 분류했다. 기존 요구사항만으로 **전체 충족**하는 행은 0개다. 기존 교육 준비 기능은 [통합 검토](OJT_INTEGRATION_REVIEW.md)의 재사용 근거에 정리했다.

| 대상 | 합계 | 충족 | 확장 | 신규 | 충돌 | 후속 | 검증 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 실행 기능 | 25 | 0 | 7 | 8 | 6 | 0 | 4 |
| 제작·발행 기능 | 26 | 0 | 9 | 13 | 1 | 1 | 2 |
| 실행 검수 QA·AI | 22 | 0 | 5 | 3 | 2 | 0 | 12 |
| 제작 검수 PQA | 20 | 0 | 6 | 5 | 1 | 1 | 7 |
| 공통 과제 (별도 분석) | 28 | 0 | 14 | 8 | 2 | 4 | 0 |

## 실행 v0.7 기능 요구사항

| 원본 ID | 분류 | PreOn 대응 ID | 원문 요약과 변경 범위 | 의존성 | 복잡도 |
|---|---|---|---|---|---|
| [FR-01](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L85) | 확장 | FR-039, FR-041, FR-042, BR-07 | 회사별 과제 발행본에 출처·역할·공개 정책·루브릭을 연결 | PF-03, PF-13, PF-24의 발행 계약 | 중 |
| [FR-02](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L86) | 신규 | FR-020, BR-12, NFR-001 | 28개 유효 버전과 위치별 읽기·게시·신호 준비 검사. 기존 최소 1개 게시 검사와 별도 | PF-20, PF-26, 기업별 교육 공간 | 상 |
| [FR-03](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L87) | 충돌 | FR-006, FR-021, FR-027, BR-04, BR-12 | 고유 28과제를 필수 배정하고 발송 작업을 생성. 필수 분모와 신규 적용의 경계 결정 필요 | FR-02, FR-19 및 대상·버전 배정 키 | 상 |
| [FR-04](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L88) | 확장 | FR-023, FR-025, FR-028, BR-11 | 과제 시작을 외부 업무 위치·선행 자료·공개된 역할 메시지에 연결하고 당시 결과는 가림 | PF-09, PF-10, FR-20, FR-23 | 중 |
| [FR-05](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L89) | 충돌 | FR-028, FR-040, PD-094, BR-13, NFR-004 | 질문형 AI 사수가 현재 단계와 실제 작업 기록을 직접 조회. Guide의 능동 안내 및 교육자료 전송 경계를 확대 | FR-18, FR-24, 교육 입력 승인 | 상 |
| [FR-08](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L90) | 검증 | FR-037, FR-040, BR-13 | 작업본 위치·버전으로 수정 근거 제시. 근거 정확성·읽지 못한 범위 표현과 송신 적법성 시험 | FR-05, FR-24, 검수용 실제/합성 근거 | 상 |
| [FR-09](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L91) | 신규 | FR-026, FR-042, BR-06, BR-07 | 같은 업무 앱에서 수정·재인계 후 새 신호/버전만 재평가. 별도 OJT 재제출 없음 | FR-11, FR-25, 과제별 최신 인계 기준 | 상 |
| [FR-10](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L99) | 확장 | FR-006, FR-021, FR-042, BR-04, BR-07 | 도구 변경의 영향 배정을 재검증하고 이전 이력 보존. 새 연결과 기존 발행 버전 분리 | FR-26, FR-27, 리소스 매핑 이력 | 상 |
| [FR-11](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L100) | 신규 | FR-024, FR-026, BR-05, BR-06 | 실제 앱에서 의도한 인계 감지. 저장/초안 공유를 배제하고 작업본·행위자·시각·연결 파일 확보 | PF-23, FR-24/25, 이벤트·재조회 | 상 |
| [FR-12](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L101) | 충돌 | FR-024, FR-036, FR-037, FR-038, PD-093, BR-05, BR-06 | 근거별 AI 판정·보완·보류를 저장. 판정이 이수에 미치는 효력과 검수 정책 필요 | FR-11/24/25, PF-08/23, 사람 대조본 | 상 |
| [FR-13](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L102) | 충돌 | FR-024, FR-027, BR-05, BR-10 | 회사 기준에 따른 예외 종료를 정상 인수·실제 승인과 구분. 과정 진도의 반영 조건 결정 | 승인된 예외 루브릭, 역할·시각 원문 | 상 |
| [FR-14](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L103) | 확장 | FR-023, FR-033, FR-046, BR-11 | 첫 유효 판정 뒤 당시 결과, 인수 가능 뒤 후속 업무 공개. 근거 부족은 잠금 | PF-10, 공개 상태·권한과 원문 검증 | 중 |
| [FR-15](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L104) | 충돌 | FR-026, FR-027, FR-045, BR-04, BR-06, BR-12 | 27/28은 진행 중이고 28개 종료가 과정 완료. 기존 필수 분모·재이수와 혼합 시 충돌 | FR-03/12/13/25, 과정 완료 정책 | 상 |
| [FR-16](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L105) | 확장 | FR-026, NFR-006, BR-06 | 기존 작업 위치와 마지막 확인 근거로 복귀, 실패한 신호만 재검사 | FR-21, FR-25, 복구 체크포인트 | 상 |
| [FR-17](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L106) | 검증 | FR-028, FR-040, BR-05, BR-13 | 근거 부족을 채팅 보류 및 운영 예외로 전환. 일반 흐름의 무수동 판정·무재입력 가설 검증 | 승인 기준 평가 세트, 담당 운영 큐 | 중 |
| [FR-18](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L112) | 신규 | FR-004, NFR-001, NFR-002, BR-01 | 기업 외부 계정·워크스페이스·리소스와 읽기/발송/역할 게시 범위를 매핑 | PF-17, IT·보안별 권한 부여 | 상 |
| [FR-19](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L113) | 신규 | FR-008, FR-021, NFR-005, NFR-006 | 각 배정 과제 카드를 지정 실제 앱에 발송하고 발송과 이수를 구분 | FR-03/18/21, 승인 게시 경로 및 중복 제어 | 상 |
| [FR-20](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L114) | 확장 | FR-004, FR-022, FR-025, BR-01 | 카드에서 실제 업무 위치·과제 채팅으로 진입. 타인 링크·배정 철회 재검사 | FR-18/19, 기업별 외부 신원·대상 검사 | 중 |
| [FR-21](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L115) | 확장 | NFR-005, NFR-006 | 발송/접속 실패 사유와 불확실 성공 상태를 분리하고 실패 대상만 복구 | FR-19, 외부 전송 결과 조정 | 상 |
| [FR-22](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L116) | 충돌 | FR-025, FR-036, FR-037, FR-038, PD-093, BR-10 | 실제 교육용 앱 작성·보고·수정·인계가 필수. 내부 학습 대체가 현행 실행 PRD의 합격 조건을 충족하지 않음 | PF-09/11/22, 교육 계정과 사본 | 상 |
| [FR-23](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L117) | 신규 | FR-028, FR-029, FR-033, FR-038, BR-10 | AI 요청자·검토자·수신자 역할 메시지/댓글/상태를 단계와 위치별로 게시하고 AI 표시 | PF-21, 읽기와 분리한 교육용 쓰기 권한 | 상 |
| [FR-24](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L118) | 검증 | FR-039, FR-040, NFR-004, BR-13 | 메신저·연결 파일·문서/시트 원문과 버전을 목적별 권한으로 조회 | FR-18, PF-22, 앱별 권한·버전·파싱 실험 | 상 |
| [FR-25](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L119) | 신규 | FR-026, NFR-005, NFR-006, BR-06 | 중복·지연 이벤트와 확인한 원문을 인계·배정·버전에 연결. 이전 결과가 최신 판정을 덮지 않게 함 | FR-11/24, 이벤트와 판정의 분리 및 재처리 | 상 |
| [FR-26](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L120) | 신규 | FR-006, FR-021, NFR-001, BR-04 | 기업 앱 및 과제별 카드·작업·보고·인계·읽기 역할 고정 | PF-25, FR-18/27, 앱 카탈로그 | 상 |
| [FR-27](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L121) | 검증 | NFR-001, NFR-006, NFR-008 | 링크·발송·게시·직접 읽기·인계 신호를 각각 시험하고 필수 동작이 안 되면 보류 | PF-26, 승인된 교육 대체 위치 검증 | 상 |

## 제작·발행 v0.5 기능 요구사항

| 원본 ID | 분류 | PreOn 대응 ID | 원문 요약과 변경 범위 | 의존성 | 복잡도 |
|---|---|---|---|---|---|
| [PF-01](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L267) | 확장 | FR-039, NFR-004, BR-13 | 승인된 완료 프로젝트 위치 하나에서 수집 시작. 혼합 채널의 범위와 완료 근거만 추가 확인 | PF-17/18, 연결 계정과 위치 승인 | 중 |
| [PF-02](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L268) | 신규 | FR-039, NFR-004, NFR-006, BR-13 | 자동 수집과 예외 승인 파일/발췌를 분리하고 제외·링크만·부분 실패 상태 제공 | PF-17~19, 자료 정책·수집기 | 상 |
| [PF-03](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L269) | 확장 | FR-039, FR-040, NFR-004, PD-094, BR-13 | 자료별 버전·위치·확인 수준 및 읽기/교육/AI/최종 공개 승인 추적 | PF-02/17, 자료 권한 모델 | 상 |
| [PF-04](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L270) | 신규 | FR-039, FR-040, FR-042 | 실제 사건·병렬·재작업·산출물·인수의 근거 연결 복원 | PF-02/03, 확인된 흐름 대조본 | 상 |
| [PF-05](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L271) | 신규 | FR-040, FR-041, NFR-006 | 업무상 필수 공백과 부가 경고, 권한·기술 실패를 분류하고 영향 항목만 차단 | PF-03/04/06, 발행 차단 기준 | 중 |
| [PF-06](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L272) | 신규 | FR-008, FR-004, BR-01 | 한 필수 사실만 질문하는 제한 공개 카드와 자료 보유자 경로 | PF-05, 담당 역할·알림의 공개 범위 | 중 |
| [PF-07](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L273) | 신규 | FR-039, FR-042, NFR-005 | 담당자 답의 종류·권한·출처를 기록하고 관련 흐름만 재계산. 실제 산출물과 분리 | PF-04/06, 근거 버전과 영향 그래프 | 상 |
| [PF-08](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L274) | 검증 | FR-024, FR-040, FR-041, BR-05, BR-07 | 근거 기반 루브릭·대안·보류 조건 생성. 실제 결과의 문장 일치가 기준이 되지 않는지 검증 | PF-03/04, 승인 기준 및 복수 정상 결과 | 상 |
| [PF-09](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L280) | 확장 | FR-036, FR-037, FR-038, FR-040, FR-041 | 추천 실습 구간의 학습자 결과만 비우고 선행·후속 준비와 변경 영향 검사를 추가 | PF-04/08/10, 교육용 사본 | 상 |
| [PF-10](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L281) | 확장 | FR-023, FR-041, BR-07, BR-11, NFR-004 | 복기·후속 시점 이전에 제목·링크·검색·AI·첨부까지 답안 비공개 | PF-03, FR-14, 각 자료의 공개 권한 | 상 |
| [PF-11](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L282) | 신규 | FR-004, FR-041, NFR-001, NFR-008 | 실제 교육 경로와 학습자 권한을 함께 검증. 고객 운영 위치의 쓰기 방지 | PF-22/26, 교육·운영 환경 분리 | 상 |
| [PF-12](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L283) | 확장 | FR-041, CA-18, BR-07 | 공개·도구·인계·차단 항목을 하나의 발행 전 미리보기에 연결. 최종 확인 1회 목표 검증 | PF-05/10/11, 발행 권한자 | 중 |
| [PF-13](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L284) | 확장 | FR-041, FR-042, PD-092, BR-07 | 기업별 불변 발행 버전과 실행 전달 계약, 성공 전 비공개, 동시 발행 중복 방지 | PF-12/24, 계약 검증·배정 버전 경계 | 상 |
| [PF-14](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L285) | 확장 | FR-005, FR-042, PD-092, PD-094, BR-07, BR-13 | 과거 기록 보존과 철회 원문의 현재 접근·검색·AI·캐시 차단을 각각 적용 | PF-03/13, 자료 철회 전파·영향 조회 | 상 |
| [PF-15](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L286) | 확장 | FR-044, FR-045, NFR-005, NFR-006 | 제작 진행·보완 요청·승인 지속 및 작업/대기/개입 측정 | PF-05~07, 수집·복원 실행 기록 | 중 |
| [PF-16](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L287) | 후속 | FR-039, FR-042, PD-094, BR-13 | 실습 지식 재사용은 원문의 후속 기능. 보유자가 승인한 새 자료 버전만 후보 | 별도 재사용 승인·검수, 실습 기록 격리 | 상 |
| [PF-17](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L293) | 신규 | FR-004, NFR-001, NFR-004, BR-01, BR-13 | IT·보안이 작업공간별 수집·교육·AI 승인 범위를 승인 및 회수 | 공급자 권한과 별도의 기업 리소스 허용목록 | 상 |
| [PF-18](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L294) | 신규 | FR-039, NFR-004, NFR-006, BR-13 | 승인된 프로젝트 본문·메타데이터·연결 자료만 백그라운드 수집 | PF-01/17/19, 승인 참조 범위 | 상 |
| [PF-19](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L295) | 확장 | NFR-005, NFR-006 | 수집·파싱 실패에서 성공분을 보존하고 원본 ID/버전별 실패 범위만 복구 | PF-18, 연결 재인증·요청 제한 관리 | 중 |
| [PF-20](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L296) | 충돌 | FR-020, FR-021, FR-041, FR-042, BR-12 | 28개 필수 카탈로그와 묶음 발행/전체 준비 도입. PreOn 여정 규칙과 분리 논의 | PF-04/09/13, 과제별 유효 발행본 | 상 |
| [PF-21](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L297) | 신규 | FR-028, FR-029, FR-038, FR-040, BR-10 | 근거 기반 역할 대화와 발화 조건·게시 위치·공개 시점 제작 | PF-03/04/10, FR-23, 인물·AI 표시 구분 | 상 |
| [PF-22](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L298) | 신규 | FR-025, FR-039, BR-01, BR-13 | 실제 앱 게시·읽기 위치 및 배정별 연결 규칙을 발행 전에 연결 | PF-17/26, FR-18/24/26 | 상 |
| [PF-23](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L299) | 신규 | FR-024, FR-026, BR-05, BR-06 | 위치·작성자·수신자·인계 행동·증거 버전의 검증 규칙 정의 | PF-08/22, FR-11/25, 대조 이벤트 | 상 |
| [PF-24](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L300) | 신규 | FR-021, FR-041, FR-042, BR-07 | 28개 발행 스키마와 앱 역할·신호·결과 전달 규격, 재전달 중복 방지 | PF-13/20~23, FR-01~04/26 | 상 |
| [PF-25](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L301) | 신규 | FR-006, FR-021, BR-04 | 회사의 사용 앱과 과제별 역할 지정. 등록 가능과 동작 지원 분리 | PF-17/26, FR-26, 기업 운영 선택 | 중 |
| [PF-26](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L302) | 검증 | NFR-001, NFR-006, NFR-008 | 링크·제작 수집·실습 읽기·카드/역할 게시·인계 각각을 실제 교육 위치에서 검증 | PF-22/25, FR-27, 초대된 시험 계정 | 상 |

## 실행 v0.7 검수 기준 QA·AI

| 원본 ID | 분류 | PreOn 대응 ID | 원문 요약과 변경 범위 | 의존성 | 복잡도 |
|---|---|---|---|---|---|
| [QA-01](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L293) | 확장 | NFR-001, NFR-002 | 과제·계정을 다른 기업과 대상자에 교차시켜 읽기·게시·원문 접근 모두 차단 | FR-01~04/18 | 상 |
| [QA-02](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L294) | 검증 | FR-025, FR-038 | 카드 이후 실제 앱 작성·보고·인계와 무재입력 검증 | FR-04/22, 교육 계정 | 상 |
| [QA-03](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L295) | 확장 | FR-026, FR-042, NFR-006 | 같은 URL의 여러 버전을 구분하고 늦은 이전 판정을 무시 | FR-09~12/25, 지연 국면 | 상 |
| [QA-04](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L296) | 신규 | FR-024, FR-026 | 지정 인계만 평가하고 원본 수정·재인계는 새 결과로 연결 | FR-09~13, 신호 대조본 | 상 |
| [QA-05](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L297) | 검증 | NFR-001, NFR-006 | 비공개 파일·URL만 있는 경우 보류하고 권한 복구 후 같은 위치에서 재확인 | FR-02/12/24 | 상 |
| [QA-06](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L298) | 검증 | FR-028, FR-040, BR-13 | 승인 회사 기준이 없으면 범위·보류를 표시하고 학습자에게 별도 제출을 요구하지 않음 | FR-05/08/17 | 중 |
| [QA-07](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L299) | 확장 | FR-023, FR-046, BR-11 | 첫 유효 판정과 인수 가능에서 복기·후속을 각각 공개 | FR-14, PF-10 | 중 |
| [QA-08](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L300) | 확장 | FR-026, NFR-006 | 재전송·일시 실패 후 미처리만 복구하고 기존 판정 보존 | FR-16/21/25 | 상 |
| [QA-09](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L301) | 충돌 | FR-021, FR-027, BR-04, BR-12 | 27/28 진행 중과 28 종료 완료를 검증. 기존 온보딩 완료와 병합 여부 결정 필요 | FR-03/15 | 중 |
| [QA-10](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L307) | 신규 | FR-008, NFR-006 | 과제별 실제 카드 28개와 부분 실패·중복 방지 확인 | FR-18~21 | 상 |
| [QA-11](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L308) | 검증 | FR-028, FR-029, FR-038, BR-10 | 역할 근거·장면·표시 및 실제 인물/승인 오인 방지 검토 | FR-04/22/23, PF-21 | 중 |
| [QA-12](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L309) | 검증 | NFR-004, BR-13 | 외부 스레드와 문서·표의 버전·위치 인용 일치 확인 | FR-05/08/24, 시험 계정 | 상 |
| [QA-13](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L310) | 충돌 | FR-024, FR-026, PD-093, BR-05, BR-06 | 자동 인계 판정과 단일 진도 반영 검증. 외부 판정의 이수 효력 결정 필요 | FR-11~15/25 | 상 |
| [QA-14](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L311) | 신규 | FR-006, NFR-001 | 두 기업의 도구 조합이 섞이지 않고 각 위치에만 게시/연결 | FR-18/22/26 | 상 |
| [QA-15](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L312) | 검증 | NFR-006, NFR-008 | 발송 성공과 읽기/인계 실패를 독립적으로 시험하고 대체 경로 검증 | FR-02/24/27 | 상 |
| [QA-16](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L313) | 검증 | NFR-001, NFR-004 | 여러 앱 연결 원문을 읽고 승인 밖·로컬 전용 파일은 근거에서 제외 | FR-24~27 | 상 |
| [AI-01](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L319) | 검증 | FR-040, NFR-004 | 기업별 기준과 참조 위치를 사람 대조본과 비교 | FR-08/12, 루브릭 | 상 |
| [AI-02](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L320) | 검증 | BR-05, BR-13, NFR-006 | 근거 부족에서 범위와 보류 이유를 검증 | FR-12/17 | 중 |
| [AI-03](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L321) | 검증 | FR-042, NFR-006 | 수정 후 최신 읽기 범위·버전과 결과를 확인 | FR-09/25 | 상 |
| [AI-04](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L322) | 확장 | NFR-001, NFR-004, BR-13 | 기업과 공개 시점 경계를 채팅·역할 메시지·외부 링크까지 확장 검증 | FR-14/23/24, PF-10 | 상 |
| [AI-05](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L323) | 검증 | FR-028, FR-038, BR-05 | 요청형 도움과 역할 이벤트·최종 인계 트리거를 각각 대조 | FR-05/11/23 | 상 |
| [AI-06](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L324) | 검증 | BR-01, BR-13, NFR-004 | 자료 속 문구가 권한·공개·판정 규칙을 변경하지 못함을 합성 입력으로 확인 | PF-03, 정책 집행과 AI 처리 분리 | 상 |

## 제작·발행 v0.5 검수 기준 PQA

| 원본 ID | 분류 | PreOn 대응 ID | 원문 요약과 변경 범위 | 의존성 | 복잡도 |
|---|---|---|---|---|---|
| [PQA-01](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L324) | 확장 | NFR-001, NFR-004, BR-13 | 링크 확인·본문·공개 승인과 파싱 실패를 구분 | PF-02/03/17 | 상 |
| [PQA-02](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L325) | 검증 | FR-039, FR-042 | 승인본·병렬·반려·재보고 복원 정확성 확인 | PF-04, 사람이 확인한 비교본 | 상 |
| [PQA-03](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L326) | 신규 | FR-008, NFR-006 | 필수 공백 한 건은 질문 하나, 부가 공백은 0건, 관련 항목만 갱신 | PF-05~07 | 중 |
| [PQA-04](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L327) | 검증 | FR-041, NFR-004 | 실제 산출물·제공자 설명·추정·상충 규정을 섞어 근거 등급과 차단 확인 | PF-07/08 | 상 |
| [PQA-05](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L328) | 확장 | FR-036, FR-037, FR-038 | 선택한 역할의 결과만 비우고 선행·후속 제공 | PF-09/10 | 중 |
| [PQA-06](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L329) | 확장 | FR-023, FR-041, FR-005, NFR-004 | 제목·첨부·링크·파생본·검색·AI에서 공개 시점과 철회 확인 | PF-03/10/14 | 상 |
| [PQA-07](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L330) | 검증 | FR-041, BR-07, NFR-008 | 교육 위치 준비 시 최종 확인 1회, 미승인 위치는 발행 차단 | PF-11/12 | 중 |
| [PQA-08](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L331) | 신규 | FR-041, FR-042, BR-07 | 발행·실행 계약, 원래 앱 수정·재인계 및 시점별 복기 연계 | PF-13, 실행 FR-09/14 | 상 |
| [PQA-09](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L332) | 신규 | FR-040, NFR-006 | 제작 중 질문의 보완 경로와 발행 뒤 실습 판정 경로 분리 | PF-05/06/12/15 | 상 |
| [PQA-10](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L333) | 확장 | FR-005, FR-042, NFR-001, NFR-006 | 동시 발행·전달 실패·규격·권한 오류에서 버전 하나만 공개하고 기존 세션 철회 | PF-13~15 | 상 |
| [PQA-11](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L334) | 검증 | FR-039, NFR-004 | 위치 지정만으로 수집→미리보기, 같은 위치의 승인 밖 자료 제외 | PF-01/02/17/18 | 상 |
| [PQA-12](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L335) | 확장 | NFR-001, NFR-004, BR-13 | 혼합 채널·개인 메시지·타사·외부 첨부를 분리하고 최소 범위만 조회 | PF-01/03/17/18 | 상 |
| [PQA-13](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L336) | 확장 | NFR-006 | 호출 제한·연결 만료·파싱 실패 때 성공분 유지와 부분 복구 확인 | PF-02/07/18/19 | 상 |
| [PQA-14](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L337) | 충돌 | FR-020, FR-021, BR-12 | 유효 발행 28개에서 전체 준비. 부분 발행과 PreOn 게시 조건 관계 결정 필요 | PF-05~07/09/13/20 | 상 |
| [PQA-15](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L338) | 검증 | FR-028, FR-038, BR-10 | 역할 메시지의 근거·시점과 미공개 답안 분리 | PF-21 | 중 |
| [PQA-16](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L339) | 검증 | FR-024, FR-026, BR-05 | 구버전·초안·오류 행동과 유효 인계를 구분 | PF-22/23 | 상 |
| [PQA-17](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L340) | 신규 | FR-021, FR-025, FR-026 | 28개 발행 계약에서 카드→업무→인계→판정까지 무재입력 검수 | PF-20/24 | 상 |
| [PQA-18](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L341) | 신규 | FR-006, FR-021, NFR-001 | 두 기업의 각각 선택된 앱과 실제 위치만 전달 | PF-25 | 상 |
| [PQA-19](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L342) | 검증 | NFR-006, NFR-008 | 링크만 열리는 도구·읽기 불가 상태·실제 대체 경로를 따로 확인 | PF-22/26 | 상 |
| [PQA-20](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L343) | 후속 | FR-039, NFR-004, BR-13 | 부서별 앱 후보의 승인 범위 시험. 커넥터 폭 확대 후보로 두고 초기 목표 전제와 구분 | PF-25/26, 공급자별 교육 환경 | 상 |

## PreOn 기능·비기능 역추적

실행 FR와 제작 PF 기능 행의 PreOn 셀을 역으로 찾아 표시한다. 대응 행이 없는 항목에도 기존 요구사항을 적용한다. 권한·파일럿·보안의 간접 영향은 검수 행과 통합 검토에서 다룬다. 같은 숫자의 ID는 문서 범위로 구분한다.

| PreOn ID | 기존 항목 | 직접 매핑한 OJT 실행·제작 기능 |
|---|---|---|
| FR-001 | 기업 생성 및 접속 경로 | 직접 대응 기능 없음 |
| FR-002 | 기업 초대 | 직접 대응 기능 없음 |
| FR-003 | 이메일 Passwordless 인증 | 직접 대응 기능 없음 |
| FR-004 | 세 가지 역할 및 접근 범위 | [FR-18](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L112) · [FR-20](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L114) · [PF-06](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L272) · [PF-11](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L282) · [PF-17](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L293) |
| FR-005 | 계정 활성화 및 접근 회수 | [PF-14](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L285) |
| FR-006 | 기업별 모듈 활성화 | [FR-03](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L87) · [FR-10](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L99) · [FR-26](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L120) · [PF-25](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L301) |
| FR-007 | 기업 브랜드 설정 | 직접 대응 기능 없음 |
| FR-008 | 일정 및 알림 | [FR-19](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L113) · [PF-06](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L272) |
| FR-009 | 최종 합격자 등록 | 직접 대응 기능 없음 |
| FR-010 | 정식 입사 제안 구성/발송 | 직접 대응 기능 없음 |
| FR-011 | 제안 확인·수락·거절·문의 | 직접 대응 기능 없음 |
| FR-012 | 제안 상태 관리 | 직접 대응 기능 없음 |
| FR-013 | 외부 수락자 등록 | 직접 대응 기능 없음 |
| FR-014 | 입사 준비 체크리스트 | 직접 대응 기능 없음 |
| FR-015 | 서류 목록 설정 | 직접 대응 기능 없음 |
| FR-016 | 서류 업로드·조회 | 직접 대응 기능 없음 |
| FR-017 | 서류 검수·보완 | 직접 대응 기능 없음 |
| FR-018 | 외부 전자계약 연결 | 직접 대응 기능 없음 |
| FR-019 | 외부 계약 완료 확인 | 직접 대응 기능 없음 |
| FR-020 | 여정 템플릿 및 구성 | [FR-02](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L86) · [PF-20](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L296) |
| FR-021 | 전사 공통 여정 배정 | [FR-03](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L87) · [FR-10](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L99) · [FR-19](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L113) · [FR-26](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L120) · [PF-20](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L296) · [PF-24](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L300) · [PF-25](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L301) |
| FR-022 | 여정 지도 기본 화면 | [FR-20](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L114) |
| FR-023 | Hybrid Journey 및 해금 | [FR-04](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L88) · [FR-14](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L103) · [PF-10](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L281) |
| FR-024 | 활동별 완료 판단 | [FR-11](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L100) · [FR-12](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L101) · [FR-13](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L102) · [PF-08](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L274) · [PF-23](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L299) |
| FR-025 | 일반 화면과 공간 간 연동 | [FR-04](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L88) · [FR-20](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L114) · [FR-22](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L116) · [PF-22](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L298) |
| FR-026 | 진행 상태·재접속 | [FR-09](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L91) · [FR-11](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L100) · [FR-15](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L104) · [FR-16](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L105) · [FR-25](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L119) · [PF-23](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L299) |
| FR-027 | 성취 및 완료 경험 | [FR-03](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L87) · [FR-13](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L102) · [FR-15](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L104) |
| FR-028 | 능동형 AI Guide | [FR-04](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L88) · [FR-05](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L89) · [FR-17](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L106) · [FR-23](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L117) · [PF-21](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L297) |
| FR-029 | AI Guide 설정 | [FR-23](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L117) · [PF-21](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L297) |
| FR-030 | 2.5D 공간 템플릿 | 직접 대응 기능 없음 |
| FR-031 | 클릭 이동 | 직접 대응 기능 없음 |
| FR-032 | AI Guide 자동 동행 | 직접 대응 기능 없음 |
| FR-033 | NPC/오브젝트 상호작용 | [FR-14](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L103) · [FR-23](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L117) |
| FR-034 | 자유 탐험 및 복귀 | 직접 대응 기능 없음 |
| FR-035 | 공간 설정 | 직접 대응 기능 없음 |
| FR-036 | 콘텐츠 학습(A) | [FR-12](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L101) · [FR-22](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L116) · [PF-09](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L280) |
| FR-037 | 인터랙티브 미션(B) | [FR-08](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L90) · [FR-12](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L101) · [FR-22](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L116) · [PF-09](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L280) |
| FR-038 | 상황 시뮬레이션(C) | [FR-12](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L101) · [FR-22](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L116) · [FR-23](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L117) · [PF-09](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L280) · [PF-21](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L297) |
| FR-039 | 기업 자료 등록 | [FR-01](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L85) · [FR-24](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L118) · [PF-01](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L267) · [PF-02](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L268) · [PF-03](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L269) · [PF-04](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L270) · [PF-07](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L273) · [PF-16](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L287) · [PF-18](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L294) · [PF-22](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L298) |
| FR-040 | AI 보조 초안 생성 | [FR-05](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L89) · [FR-08](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L90) · [FR-17](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L106) · [FR-24](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L118) · [PF-03](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L269) · [PF-04](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L270) · [PF-05](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L271) · [PF-08](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L274) · [PF-09](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L280) · [PF-21](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L297) |
| FR-041 | 콘텐츠 편집·검수·승인·게시 | [FR-01](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L85) · [PF-05](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L271) · [PF-08](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L274) · [PF-09](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L280) · [PF-10](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L281) · [PF-11](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L282) · [PF-12](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L283) · [PF-13](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L284) · [PF-20](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L296) · [PF-24](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L300) |
| FR-042 | 콘텐츠 변경 및 버전 관리 | [FR-01](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L85) · [FR-09](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L91) · [FR-10](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L99) · [PF-04](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L270) · [PF-07](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L273) · [PF-13](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L284) · [PF-14](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L285) · [PF-16](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L287) · [PF-20](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L296) · [PF-24](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L300) |
| FR-043 | PreOn Admin 구축 화면 | 직접 대응 기능 없음 |
| FR-044 | Company Admin 운영 화면 | [PF-15](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L286) |
| FR-045 | 입사자 이수 현황 | [FR-15](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L104) · [PF-15](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L286) |
| FR-046 | 온보딩 종료 및 재접근 | [FR-14](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L103) |
| NFR-001 | 테넌트 격리 | [FR-02](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L86) · [FR-18](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L112) · [FR-26](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L120) · [FR-27](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L121) · [PF-11](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L282) · [PF-17](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L293) · [PF-26](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L302) |
| NFR-002 | 인증 및 세션 보호 | [FR-18](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L112) |
| NFR-003 | 서류/제안 정보 보호 | 직접 대응 기능 없음 |
| NFR-004 | 기업 AI 자료 보호 | [FR-05](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L89) · [FR-24](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L118) · [PF-01](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L267) · [PF-02](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L268) · [PF-03](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L269) · [PF-10](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L281) · [PF-17](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L293) · [PF-18](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L294) |
| NFR-005 | 감사/운영 기록 | [FR-19](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L113) · [FR-21](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L115) · [FR-25](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L119) · [PF-07](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L273) · [PF-15](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L286) · [PF-19](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L295) |
| NFR-006 | 장애 처리 및 복구 | [FR-16](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L105) · [FR-19](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L113) · [FR-21](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L115) · [FR-25](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L119) · [FR-27](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L121) · [PF-02](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L268) · [PF-05](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L271) · [PF-15](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L286) · [PF-18](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L294) · [PF-19](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L295) · [PF-26](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L302) |
| NFR-007 | PC UX 및 접근성 | 직접 대응 기능 없음 |
| NFR-008 | 파일럿 운영 적합성 | [FR-27](../references/ojt/PRD-GCS9-공통-OJT-v0.7.md#L121) · [PF-11](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L282) · [PF-26](../references/ojt/PRD-GCS9-공통-OJT-과제제작-발행-v0.5.md#L302) |
