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
