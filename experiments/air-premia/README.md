# 에어프레미아 PreOn 데모

로컬에서 개발한 에어프레미아 프리보딩과 공통 OJT 통합 버전입니다. 기존 PreOn 소스와 독립적으로 이 폴더에서 실행합니다.

## Windows에서 실행

1. Node.js 24와 npm 11을 준비합니다. 문서 파싱이 필요하면 Python 3도 설치합니다.
2. 이 폴더의 `Start OJT Integration.cmd`를 실행합니다. 설치와 빌드가 끝나면 브라우저가 열립니다.
3. [시작 화면](http://127.0.0.1:5481/)에서 이용자 또는 관리자를 선택합니다. 이용자는 프리보딩을 거쳐 공통 OJT로 이어집니다. 관리자는 성과 관리에서 공통 OJT와 업무 앱 설정을 열 수 있습니다.

기본 실행은 합성 교육 데이터를 사용합니다. SAP ERP, e-HR, 그룹웨어는 교육용 실습 화면입니다. Slack, Notion, Google Workspace, Jira Service Management의 실제 API를 호출하려면 별도의 교육용 계정과 환경 설정이 필요합니다. 공유본에는 인증정보나 기존 연결 상태, 로컬 DB가 없습니다.

- [실제 API 연결 설정 안내](experiments/ojt-runtime/docs/AIR-PREMIA-LOCAL.md)
- [통합 실행 구조](experiments/ojt-runtime/PREON-MVP-V4-INTEGRATION.md)

## 검증 명령

```powershell
npm ci
npm run build
node --test apps/web/tests/*.test.mjs
npm --prefix experiments/ojt-runtime ci
npm --prefix experiments/ojt-runtime run build
npm --prefix experiments/ojt-runtime test
```
