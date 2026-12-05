# 에어프레미아 PreOn 데모

로컬에서 개발한 에어프레미아 프리보딩과 공통 OJT 통합 버전입니다. 기존 PreOn 소스와 독립적으로 이 폴더에서 실행합니다.

## Windows에서 실행

1. Node.js 24와 npm 11을 준비합니다. 문서 파싱이 필요하면 Python 3도 설치합니다.
2. 이 폴더의 `Start OJT Integration.cmd`를 실행합니다. 설치와 빌드가 끝나면 브라우저가 열립니다.
3. [시작 화면](http://127.0.0.1:5481/)에서 이용자 또는 관리자를 선택합니다. 이용자는 프리보딩을 거쳐 공통 OJT로 이어집니다. 관리자는 성과 관리에서 공통 OJT와 업무 앱 설정을 열 수 있습니다.

기본 실행은 합성 교육 데이터를 사용합니다. SAP ERP, e-HR, 그룹웨어는 교육용 실습 화면입니다. Slack, Notion, Google Workspace, Jira Service Management의 실제 API를 호출하려면 별도의 교육용 계정과 환경 설정이 필요합니다. 공유본에는 인증정보나 기존 연결 상태, 로컬 DB가 없습니다.

- [실제 API 연결 설정 안내](experiments/ojt-runtime/docs/AIR-PREMIA-LOCAL.md)
- [통합 실행 구조](experiments/ojt-runtime/PREON-MVP-V4-INTEGRATION.md)

## 팀원이 이어서 수정하기

저장소의 `demo/air-premia` 브랜치를 받은 뒤 `experiments/air-premia` 폴더에서 시작합니다.

- `apps/web/src/views/EmployeeJourneyView.tsx`와 `apps/web/src/ojt/OjtFlightMap.tsx`: 입사 준비·서류 제출·첫 출근·공통 OJT·여정 완료를 연결하는 이용자 항로
- `apps/web/src/views/AdminOjtView.tsx`: 관리자 공통 OJT 화면
- `experiments/ojt-runtime/public/`: 입사자 실습, 배정·연동 화면, SAP ERP·e-HR·그룹웨어 교육 화면
- `experiments/ojt-runtime/src/`: 발행·배정·인계·검토와 업무 앱 연동

기본 데모로 화면과 흐름을 확인할 수 있습니다. 실제 API 연결을 테스트할 때는 교육용 계정과 리소스를 별도로 지정하세요.

## 공통 OJT 확인 범위

- 관리자 화면에서 파일을 올리거나 승인된 앱의 자료를 가져온 뒤, 자료를 선택해 목차와 실습 단원을 작성할 수 있습니다. 읽기 전용 연결은 자료 선택 화면에서 이용할 수 없는 이유를 표시합니다.
- 순차 배정에서는 첫 과제부터 보내고, 담당자가 인계를 확인하면 다음 과제를 보냅니다. 실제 교육 채널에서는 OJT-01 Slack 카드 수신과 별도 실습자의 Google Docs 편집 권한까지 확인했습니다. 실제 채널에서 최종 인계 및 OJT-02 후속 발송은 검증 전입니다.

## 로컬 시안 자산

첫 출근 화면은 OpenFreeMap Bright 스타일과 OpenStreetMap 지리 데이터를 사용합니다.
`apps/web/public/ojt-brand/air-premia-welcome-kit.jpg`는 내장 ImageGen으로 생성한 시연 이미지입니다.

생성 프롬프트

> Photorealistic editorial product photograph for an Air Premia employee welcome kit concept. Open deep navy rigid box on warm ivory paper, neatly arranged navy travel notebook, cream luggage tag, orange lanyard, and a boarding-pass-inspired welcome card, with a small bundle of white flowers beside the box. Restrained deep navy, warm ivory, and tangerine-orange airline accents. Three-quarter overhead view, soft daylight, clean premium Korean airline merchandising. Horizontal 4:3 composition, all objects fully in frame, no legible text, no logos, no watermark.

## 검증 명령

```powershell
npm ci
npm run build
node --test apps/web/tests/*.test.mjs
npm --prefix experiments/ojt-runtime ci
npm --prefix experiments/ojt-runtime run build
# Windows에서 python 실행 경로가 PATH에 없으면 테스트 전에 지정
# $env:PYTHON_BIN = (py -3 -c "import sys; print(sys.executable)")
npm --prefix experiments/ojt-runtime test
```

## 세 공간 미리보기 적용 · 2026-12-04

기준은 `demo/air-premia`의 `611a1617f4df87301cf4f81a0aadb957e4fa7b1d`이며, `feat/air-premia-three-spaces`에서 작업했습니다.

- 기존 가상 오피스 경로 `/employee/space`는 본사로 유지하고 공항 `/employee/space/airport`를 추가했습니다. 세 공간 전환은 모바일과 PC에 공통으로 제공됩니다.
- 본사는 6개 기존 장소/미션 ID를 유지하며 새 배경에 핀·NPC·이동 경로를 맞췄습니다. 공항은 C 구역 시연 배경과 공용 외곽 통로 탐색, 3개 안내 지점 및 목록형 대체 이동을 제공합니다.
- 공항 Guide는 명시적 동의 후 동행하고 중단·직접 이동이 가능합니다. 공항 이동 상태는 일시적인 화면 상태이며 학습 이수나 실제 직원 위치를 기록하지 않습니다. 배정된 활동 확인은 기존 여정으로 연결하며 신규 체크인 판정이나 실제 승객 처리는 구현하지 않았습니다.
- 대강의장은 기존 전체 지도·96석 ID·배정 정책·교육 세션·완료 조건을 유지하고, 착석 배경과 LED 내부 좌표만 새 시안으로 교체했습니다. 생성 시안의 예시 세션 수를 기존 교육 기준으로 덮어쓰지 않았습니다.
- 배경 원본은 `apps/web/public/media/air-spaces/`의 PNG 3개입니다. 사용자 선택 AI 생성 시연 자산으로, 실제 회사 도면이나 공항 카운터 수·직원 동선·운영 절차를 검증한 이미지가 아닙니다. 기존 배경 파일은 보존했습니다.
- 직접 확인: PC의 세 공간 전환·본사 핀·공항 동행 동의/중단/직접 이동·D-07 이동/착석·강의 다음 세션 및 LED 정렬, 390px 공항 메뉴와 가로 스크롤/대체 이동 버튼.
- 자동 확인: Node 24.22.3의 웹 타입 검사·빌드, 기존 회귀 28개와 새 경로 회귀 2개(총 30개), 변경 TS/TSX 대상 ESLint. 저장소 루트 ESLint 의존성이 설치되지 않아 원본 설정을 임시로 이 독립 앱 안에서 해석해 대상 파일을 검사했습니다. 임시 설정은 제거했습니다.
- 미검증: 모든 계정·배정 상태의 브라우저 완주, 실제 단말·스크린 리더, 모바일 본사/강의 전체 흐름, 실제 외부 공급자 및 운영 인가. 독립 검토·팀 승인·main 병합·외부 배포를 완료로 기록하지 않습니다.

현재 로컬 주소(5483):
- 본사: http://127.0.0.1:5483/employee/space
- 공항: http://127.0.0.1:5483/employee/space/airport
- 대강의장: http://127.0.0.1:5483/employee/space/auditorium

README의 기본 명령은 5481을 사용합니다. 이번 포트를 재현하려면 설치·빌드 후 이 폴더에서 `node experiments/ojt-runtime/scripts/start-preon-combined.mjs 5483`을 실행합니다. `--live-ojt`를 지정하지 않아 합성 실행을 유지합니다.

## 관리자 UX 개선 시연

관리자 홈에서 서류·출석을 해당 업무와 연결하고, OJT 검토 대기 목록에서 공통 OJT 운영 화면을 엽니다.
합성 입사자 김서연의 정보보안 서약서를 열어 보완 요청 사유를 넣으면 다음 검수 건으로 이동합니다.
일정 페이지에서는 해당 일정의 출석 대상을 선택해 확인할 수 있습니다. 교육 일정은 연간, 월간, 주간, 목록으로 볼 수 있습니다. 연간에서 월을, 월간에서 날짜를 누르면 해당 기간으로 들어갑니다. 보기 전환 시 날짜와 필터가 유지되며, 일정 항목을 누르면 같은 상세 화면에서 출석을 확인합니다.
프리보딩 설정에서 공통 장소와 소속별 첫 출근 장소를 미리 보고 저장할 수 있습니다.

직접 입력한 온보딩 시간은 브라우저에 저장됩니다.
실제 에어프레미아 운영 앱, 알림 수신, 검토자 연결 및 조직별 권한은 별도 환경에서 확인해야 합니다.

## 관리자 운영 화면 점검

- 운영 홈에서 필터를 저장하거나 변경 안내, 서류, 출석, 보충교육을 확인한다.
- 우측 상단 프로필은 개인 화면과 메뉴 알림을 설정한다. 사이트 설정은 회사 표시 정보, 근무지별 집결 안내와 기본 프로그램을 관리한다.
- 입사자 상세에서 날짜·근무지·담당자를 바꾼 뒤 기존 일정을 유지할 항목을 확인한다. 변경을 저장하고 안내를 게시하면 합성 입사자의 프리보딩에서 확인할 수 있다.
- 교육 일정에서 일반 출석 일정의 담당자·장소를 변경할 수 있다. 출석 기록은 보존하며 변경된 참석자에게는 새 안내를 준비한다.
- 운영 리포트에서 기수, 근무지, 입사 기간으로 조회하고 CSV 항목을 선택한다. 기록되지 않은 시간은 평균 분모에서 제외한다.
- 설정, 초대 요청, 권한 목록과 안내는 합성 데이터 시연이다. 변경 내용은 같은 브라우저의 데모 상태에 저장된다. 실제 계정 초대, 이메일 발송, 운영 서버 권한은 별도로 연동해야 한다.

### 관리자 화면 배치

운영 홈에서 할 일을 기한순으로 확인하고, 출석·서류·배정은 해당 업무 화면에서 처리한다. 출석과 서류는 목록에서 고른 입사자와 항목을 바로 열며, 홈으로 돌아갈 때 기존 검색과 필터를 복원한다.

프로그램 편집에서는 입사일 기준 교육 순서, 운영 담당과 업무를 확인한다. 활동을 열면 편집 초안의 콘텐츠를 보고, 전체 여정 미리보기에서는 입사자 화면 흐름을 확인한다. 교육 일정·출석에서 배정된 실제 날짜와 대상자를 확인한다.

운영 리포트는 기수·부서·근무지·입사일 범위를 유지하며 배정 대기와 출석 미확인 명단을 좁혀 볼 수 있다. 필수 교육 이수율은 완료한 필수 활동 수와 전체 필수 활동 수를 함께 표시한다. 입사 서류 목록에는 최근 제출 시각과 재제출 표시가 나오며, 제출 버전과 보완 사유는 상세에서 확인한다.

에어 챗봇은 상단의 운영 프로그램 버전 왼쪽에서 연다. 버튼이나 대화창 상단을 끌어서 위치를 옮기고, 위치 초기화로 기본 위치를 복원한다. 질문하기는 현재 메뉴, 진행 중인 가이드 단계와 화면의 검수 상태를 확인해 로컬 모델에 전달한다. 사용 가이드는 단계별 안내를 유지하며 관련 메뉴로 이동하고, 화면에서 확인할 필드나 버튼 위치를 표시한다. 모델 연결에 실패하면 등록된 도움말로 안내한다. 대화와 안내 단계는 현재 페이지 세션에서만 유지된다.

로컬 재현은 llama.cpp의 `llama-server`에 한국어 질의가 가능한 GGUF 모델을 올리고, `--host 127.0.0.1 --port 5492 --alias air-guide`로 실행한다. 그다음 `apps/web`에서 `node scripts/admin-guide-ai.mjs`를 실행하면 웹의 `/api/admin-guide` 요청을 받아 5492의 모델에 연결한다. 웹 운영에서는 상태 확인과 질의 응답 경로만 같은 출처로 연결한다. 모델의 원본 포트는 내부에서만 사용한다.

이 미리보기는 합성 데이터로 확인한다. 챗봇이 받는 화면 맥락은 화면 종류, 가이드 단계, 제어 버튼 상태와 검수 가능 여부 같은 값이다. 입사자 식별 정보, 서류 내용, 보완 문구는 화면 맥락에 포함하지 않는다. 챗봇은 관리자 화면을 대신 저장하거나 승인하지 않는다.

관리자 홈에서는 HR이 처리할 업무와 입사자의 제출·재제출을 기다리는 업무를 나눠 본다. 서류 검수에서는 제출본과 연결한 신규 검수 이력이 저장되며, 에어 챗봇은 보고 있던 건의 저장 결과를 확인한다. 운영 리포트는 시작과 완료가 모두 남아 있는 기록만 집계한다.

온보딩 프로그램의 게시 전 시험 실행은 현재 브라우저에 별도 합성 상태를 열어 서류 제출·보완·재제출·승인 및 게시 버전 배정을 확인한다. 시험 기록은 운영 목록에 반영되지 않는다. 교육 일정 변경 전에는 같은 날짜의 장소, 담당자, 참석자가 겹치는지 비교할 수 있다.
