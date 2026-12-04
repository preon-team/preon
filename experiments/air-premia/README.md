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
