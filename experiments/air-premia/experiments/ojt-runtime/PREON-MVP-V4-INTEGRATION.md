# PreOn MVP v4 OJT 통합

PreOn PR #71의 head `fbe17ad7081700938f2c6c65d038e70b251e6491`에서 만든 로컬 통합 사본입니다.

## Windows에서 시작하기

1. Node.js 24와 npm이 설치된 PC에서 압축을 풀고 `Start OJT Integration.cmd`를 더블클릭합니다. 처음에는 필요한 패키지를 설치한 뒤 브라우저에 [이용자·관리자 선택 화면](http://127.0.0.1:5481/)이 열립니다. Word·Excel 자료 읽기에는 Python 3.12 이상이 필요합니다. 설치 경로를 자동으로 찾지 못하면 `PYTHON_BIN`에 해당 실행 파일 경로를 지정합니다.
2. [관리자 OJT](http://127.0.0.1:5481/admin/ojt)를 열면 인증 입력 없이 관리자 미리보기가 시작됩니다. **업무앱 연결 및 설정**에서 앱을 선택하거나 교육 위치를 설정합니다. 데모에서는 Notion 모의 승인과 합성 교육 페이지 선택을 직접 진행할 수 있습니다.
3. 첫 화면에서 **이용자**를 선택하면 내 교육과 실습이 열립니다. 온보딩 여정에서 실습 시작 시각을 확인하려면 첫 화면의 **데모 설정 및 초기화**에서 김서연을 선택하세요. 시작 시각부터 입력 없이 사수 안내, 교육, 최종 인계 및 검토 결과를 확인합니다.
4. 관리자 화면의 **교육 현황**에서 OJT-01 예시 인계를 직접 검토할 수 있습니다. 완료 처리 후 입사자 실습을 다시 열면 검토 결과가 반영됩니다.

## 운영 연동

PreOn은 입사 상태, 배정된 활동과 한국시간 시작 시각에 따라 실습 진입을 엽니다. 내장된 OJT 화면은 로그인한 입사자에게 실제로 배정된 해당 코드를 OJT 서버에서 확인합니다. 회사별 권한, 교육 자료, 업무앱 연결, 실습 진도 및 수동 검토는 OJT에 저장합니다. 현재 프리보딩 데모 저장소와 OJT 인증·데이터를 각각 사용합니다.

업무앱 과제 카드에 포함된 실습 링크는 PreOn의 `/employee/ojt`로 연결합니다. 해당 화면에서도 OJT 서버가 로그인한 입사자의 배정 및 실습 시작 조건을 확인합니다.

배포 환경에서 PreOn 빌드에는 `VITE_PREON_EMBEDDED_OJT=true`를, OJT 서버에는 `OJT_PREON_EMBEDDED=true`와 PreOn의 HTTPS 주소를 `PUBLIC_URL`로 설정합니다. 같은 HTTPS 호스트의 `/ojt-runtime/assets/*` 및 `/ojt-runtime/api/*`를 OJT 서버로 전달하면서 `/ojt-runtime` 접두사만 제거하고 원래 Host와 Origin을 보존합니다. 업무앱에 `/ojt-runtime/api/document-oauth/<공급자>/callback` 또는 `/ojt-runtime/api/slack/oauth/callback`을 등록합니다. Slack Events는 `/ojt-runtime/api/webhooks/slack`을 사용합니다. 콜백은 같은 관리자 화면으로 돌아오고, 기존 `/api/v1/*`는 Core API로 연결합니다.

이메일 입력 없는 자동 진입과 Notion 모의 승인은 로컬 실행 스크립트의 합성 데이터 전용입니다. 운영에는 실제 업무앱 OAuth 등록, Supabase Auth 및 PostgreSQL 연결 설정이 필요합니다. 학습 자료의 실제 연결 지원과 실행 방식은 업무앱 및 권한에 따라 달라집니다.
