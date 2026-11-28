# PreOn Core 기술 스택 선정안

**Draft · 2026-11-28 · 1순위 B, 차선 A · 팀 승인 대기.** 기술 담당자와 검토자는 팀에서 지정한다. 기존 디자인을 이어 쓸 수 있고 기업별 인가와 경합 처리를 한 서버·한 트랜잭션 경계에서 검증할 수 있는 **Vite + Fastify + 관리형 PostgreSQL**을 먼저 시험한다. 패치와 장애 대응을 맡을 사람이 없고 싱가포르 처리가 허용된다면 관리형 배포 A를 먼저 재평가한다. 실제 숙련도, 파일럿 기업의 계약 조건과 월 예산은 확인 전이다. [Issue #30](https://github.com/preon-team/preon/issues/30) · [비용 산식](TECH_STACK_COSTS.md) · [아키텍처](ARCHITECTURE.md) · [ADR-001](../06-decisions/ADR-001-core-stack.md)

## 기준과 증거

#47 `ec86ab5a5fb6b8ac75d4a6a78599b3757f71ad67`의 PD 102, FR 48, NFR 8, BR 14, 논리 화면 53, UF 13을 기준으로 했다. 세 역할의 행정·여정·공간·교육 제작과 카탈로그 28개, 기업이 승인·게시하면 실행할 수 있는 내부 활동 OJT-01·16·27까지가 Phase 1이다. 이 기준은 제품 출시나 고객 검증 결과를 의미하지 않는다. [PRD](../02-product/PRD.md) · [범위](../02-product/SCOPE.md) · [기능](../02-product/FEATURE_SPEC.md) · [규칙](../02-product/BUSINESS_RULES.md) · [추적표](../02-product/REQUIREMENTS_MATRIX.md) · [OJT 콘텐츠](../02-product/OJT_INITIAL_CONTENT.md) · [화면](../03-design/SCREEN_SPEC.md) · [디자인](../03-design/DESIGN_SYSTEM.md) · [결정 원장](../06-decisions/PRODUCT_DECISIONS.md)

GitHub에서 확인한 열린 Draft 관계는 main ← #38·#40·#41, #41 ← #42 ← #43, #41 ← #44 ← #45 ← #46 ← #47이다. Git 조상 검사에서 #42·43의 head는 #47에 포함되지 않았다. #38의 협업 원칙과 #40의 고객 근거 상태는 유지하고 자산 근거는 각 고정 커밋에서 읽었다.

| 증거 수준 | 비교에 반영한 사실 | 적용 한계 |
|---|---|---|
| #42 원본 분석 및 재현 | P3의 URL·색상 유틸, 여정 규칙과 테스트, A4/A8의 제안·서류 UX를 골라 쓸 수 있다. 옛 FR 46개 중 완결 기능 단위 무수정 재사용 0, 구조 변경 29. | P3의 데모 세션·워크스페이스 JSON·IndexedDB 및 R2 접근 경계는 재설계한다. 신규 FR-047/048은 당시 감사 분모 밖이다. 출처 미확인 브랜드 자산과 3D 이동은 제품으로 가져오지 않는다. [인벤토리](https://github.com/preon-team/preon/blob/67fe055ed2d44b79c5071eb7a65a4ded9eac9e3b/docs/04-engineering/LEGACY_ASSET_INVENTORY.md) · [재사용표](https://github.com/preon-team/preon/blob/67fe055ed2d44b79c5071eb7a65a4ded9eac9e3b/docs/04-engineering/REUSE_MATRIX.md) |
| #43 기존 실행 | ELI 입력·모달·탐색·상태·진행률, 기업 테마 변경, 6×6 SVG의 4방향 경로·장애물 회피·NPC·동행 동의/중단·일반 학습 대안. 33×36 경로 검사, Chrome 390/1280px, 한 실행의 90프레임 간격 p95 16.9ms. | 작은 합성 장면과 브라우저 저장소 결과다. 서버 격리·현업 에셋 프레임 예산·다기기 이수는 별도 시험 대상이다. [ELI](https://github.com/preon-team/preon/blob/75d41754134ff29ea0a85f84f96a68311fee711f/docs/04-engineering/ELI_FEASIBILITY_REPORT.md) · [공간](https://github.com/preon-team/preon/blob/75d41754134ff29ea0a85f84f96a68311fee711f/docs/04-engineering/VIRTUAL_SPACE_FEASIBILITY_REPORT.md) · [경로·테스트·잠금 파일](https://github.com/preon-team/preon/tree/75d41754134ff29ea0a85f84f96a68311fee711f/experiments/interaction) |
| #44 갤러리 | React/Vite 잠금 파일과 복사 설치한 ELI 소스, 10개 대표 화면, 키보드와 작은 화면 검증 기록이 있다. | 업무 상태·역할 전환은 합성 데이터다. 검증 도구와 하네스는 격리된 디자인 작업에서만 사용한다. [갤러리](../../experiments/design-system) · [검증 기록](../../experiments/design-system/VERIFICATION.md) |
| 공급자 공식 자료 | 아래 링크의 공개 기능·요금·이용조건과 npm 배포 메타데이터를 2026-11-28 확인했다. | 새 클라우드 계정의 제공 이미지·쿼터, 실제 한국 지연, 기업별 계약, 보안 게이트의 운영 결과는 미확인이다. |

## 함께 배포할 세 조합

| 구성 | B · 한국 리전의 독립 API | A · 관리형 풀스택 | C · 기존 Workers 배포 방식 활용 |
|---|---|---|---|
| 웹·API | Lightsail 서울 Linux VM, Caddy TLS·정적 Vite 번들·동일 출처 /api, Fastify 모듈러 모놀리스 | Render Singapore의 Node 컨테이너에서 Next.js 16.4.6 App Router·Route Handlers. ELI는 client component, 민감 응답은 동적 처리. | Workers Static Assets의 Vite 번들 + Hono 4.13.23 Worker. 기존 worker·D1·R2 바인딩 패턴 활용 |
| DB·인증 | Supabase 서울 PostgreSQL, Auth 이메일 OTP와 전용 SMTP | Supabase Singapore PostgreSQL·Auth. 서버 모듈에서 명령·권한·트랜잭션을 처리 | Cloudflare D1(SQLite), Cognito Essentials 이메일 OTP, SQLite 조건부 쓰기와 원자적 batch |
| 파일·작업 | Supabase private Storage, DB 작업표와 전용 Node 프로세스. 서울 별도 검사 VM의 ClamAV | Supabase private Storage, 동일 DB 작업표, Render 별도 Node background worker. 별도 검사 VM | R2 비공개, Queues 소비자, D1 작업 상태·중복 키. 별도 검사 VM |
| 이메일·AI | SES SMTP(초대·OTP), SES 발송 작업, OpenAI Responses API | 같은 SES와 OpenAI 어댑터 | SES와 OpenAI HTTPS 어댑터. OTP는 Cognito와 SES 연동 |
| 운영·복구 | 동일 OCI 이미지의 API·작업 명령을 분리. 개발 로컬, 스테이징/운영 VM·BaaS 프로젝트·키 분리. OS·TLS·복구는 팀 책임 | 동일 Node 이미지, Render가 배포·TLS·재시작 담당. 환경별 서비스·프로젝트 분리, 동적 응답 캐시 유출과 국외처리 검토 | 로컬 workerd, 환경별 Worker·D1·R2·Queue·user pool. DB Time Travel 및 별도 객체 백업. D1/R2와 Git SQL 내보내기부터 이전 리허설 |
| 위치·이전 | API·주 DB의 서울 배치로 국내 왕복을 줄일 후보. 해외 AI·메일·제어 계층·백업 위치 별도 확인. SQL 덤프·객체 export·인증 신원 재연결 시험 | KR→SG 실제 왕복과 업로드 체감 측정. Docker·Postgres 이식 가능하나 Next 캐시·인증 콜백 검증 필요 | 엣지 응답과 D1 쓰기 위치는 별개. APAC hint는 한국 고정 보장이 없다. 국내 한정 계약이면 해당 조건 충족 전 보류 |

세 조합 모두 인증 이후의 서버 인가, 비공개 서류 중계, 출처가 승인된 교육자료만 송신하는 작업자가 필요하다. A/B의 BaaS를 브라우저에서 업무 테이블에 직접 연결하면 초대 전 제한 세션, 최신본 검수 및 감사를 별도로 강제해야 한다. Phase 1은 한 업무 서버가 보호 요청을 받는 설계를 권한다. [Supabase 리전](https://supabase.com/docs/guides/platform/regions) · [Lightsail](https://aws.amazon.com/lightsail/faq/) · [Render 리전](https://render.com/docs/regions) · [D1 위치](https://developers.cloudflare.com/d1/configuration/data-location/) · [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/) · [Cognito 이메일 OTP](https://docs.aws.amazon.com/cognito/latest/developerguide/authentication-flows-selection-sdk.html)

## 가중 평가와 순위

각 행의 점수는 **해당 배점 중 확보한 설계 근거**에 대한 판단이다. 보안 시험 통과율이 아니다. 팀이 TS/SQL에 비슷하게 익숙하고 공개 SSR 필요성이 낮다는 가정이다.

| 기준·배점 | B | A | C |
|---|---|---|---|
| 보안·격리 25 | 18 · 국내 주 경로와 PG RLS, 서비스 인가 이중화. VM 패치 책임 | 17 · 같은 RLS, 관리형 런타임. SSR 캐시와 국외 경로 확인 필요 | 13 · 비공개 R2·서버 인가 가능, D1에 PG RLS가 없어 쿼리 누락 방어 별도 |
| 요구 적합성 20 | 17 · 배정·이수·제안 한 DB 트랜잭션, 검증 UI 유지 | 16 · 같은 DB, 서버 기능과 화면 결합·ELI SSR 재검증 | 13 · 조건부 batch·고유키 가능, 복합 경합·백업 입증 부담 |
| 생산성 20 | 16 · 기존 Vite 잠금, 프런트·서버 TS, 인증 위임 | 16 · 관리형 배포와 단일 웹 프로젝트, 기존 Vite의 경계 변경 | 13 · Workers 경험 자산, 인증·큐·D1 규약 재작성 |
| 유지보수 15 | 11 · API·잡 동일 모듈, 팀이 OS·무중단 복구 담당 | 12 · 서비스 재시작 위임, 워커·서버 렌더링·캐시 운영 | 9 · 배포는 경량, 세 공급자 사건 상관관계·D1 방언 관리 |
| 비용 10 | 8 · 고정 서버비와 2개 DB 환경, 패치 인건비 별도 | 6 · 팀 플랜·서비스별 상시 과금 | 9 · 호출량이 적으면 저렴, 위치 제한 별도 견적 |
| 확장 5 | 4 · 잡 분리·SQL 이력 유지, 복제 전 용량 시험 | 4 · 서비스별 확장 가능, 지역 간 이전 점검 | 3 · 큐 확장 가능, 단일 DB 쓰기 직렬화 검토 |
| 종속성 5 | 4 · Node·SQL 이식, Auth·Storage 이관 필요 | 3 · Next 런타임과 BaaS·배포 설정 이동 | 2 · 바인딩·큐·D1 동시성 재설계 가능성 |
| **총점 / 100** | **78** | **74** | **62** |

6개 필수 조건(기업 격리, 민감 객체 인가, 회수, 경합 무결성, AI 전송 통제, 이력 보존)은 **세 조합 모두 조건부**다. B/A는 PostgreSQL 정책·제약을 사용할 수 있고 C는 객체 인가와 SQL 조건의 독립 검증 부담이 크다. 어떤 조합도 점수로 미통과 항목을 상쇄할 수 없다. 아래 시험 2/6, 6, 6, 4/5/8, 9/10, 7에서 각각 판정한다.

## 영역별 선정 근거와 버전

| 영역 | B안의 정확한 비교 기준 | 선택 근거·대안 |
|---|---|---|
| 프런트 빌드·시각 | Node.js 24.22.3, npm 11.6.1, React·React DOM 19.3.0, TypeScript 5.9.3, Vite 8.1.7, Pretendard 1.3.9. ELI CLI 0.6.0·UI registry 0.3.0·하네스 0.6.0 | Vite를 정적 배포하고 모바일 재배치·포커스는 앱 CSS에서 관리. ELI CLI의 engines는 24.21 이상 25 미만 또는 26 이상, 이 UI는 React ^19.3.0. 과거 19.2.6 조합은 설치 실패. 소스 MIT 고지와 상표 조건, 하네스 신뢰 범위 유지. SSR이 필요해지면 A의 초기 HTML·수화·권한별 캐시를 다시 비교한다. [ELI 공식 소스](https://github.com/ELI-team/ELI/tree/2a5d8face8ddaf570ed1671b7f66179f24917004) |
| 탐색·데이터·폼 | react-router-dom 7.18.7, @tanstack/react-query 5.108.4, Zod 4.6.7 | 역할·기업 전환 시 쿼리 캐시 제거 및 기업별 키. 서버 상태는 Query, 편집·모달·이동은 React 지역 상태, 폼은 HTML 입력+Zod 양측 검증. 지속 캐시에 HR 원문을 넣지 않는다. [Router](https://reactrouter.com/) · [Query](https://tanstack.com/query/latest) · [Zod](https://zod.dev/) |
| 업무 서버 | Fastify 5.12.8, Node 동일. 보호 리소스별 서버 라우트와 도메인 명령. API·잡은 같은 저장소·이미지 | 풀스택 내부 서버 A는 CRUD에 간결하나 UI 데이터 캐시와 인가를 함께 검토해야 한다. Edge Functions 중심 BaaS는 짧은 요청에 적합하나 장시간 검사·재시도와 권한·트랜잭션을 여러 함수로 나눌 운영비가 든다. 기존 P3 worker 함수와 테스트 사례를 참고한다. [Fastify 테스트](https://fastify.dev/docs/latest/Guides/Testing/) · [Supabase 함수 제한](https://supabase.com/docs/guides/functions/limits) |
| 관계형 DB | PostgreSQL 17.12를 로컬 비교 기준으로 제안. 호스팅 실제 패치·확장·리전 이미지 확인 후 개발/CI를 일치시킨다. pg 8.23.1 + Kysely 0.28.20, Kysely Migrator로 순서 관리한 SQL/TS 마이그레이션 | 복합 FK·고유 제약·조건부 쓰기·트랜잭션·행 잠금·RLS를 활용한다. 연결 풀은 세션/트랜잭션 모드를 확인하고 인가 문맥은 트랜잭션에 한정. D1은 FK/고유키와 원자적 batch가 있으나 차례로 읽고 쓰는 로직을 같은 방식으로 이식하기 어렵다. MySQL/InnoDB도 트랜잭션·행 잠금 가능하나 이 설계의 PG 행 정책을 서버/뷰 등으로 재작성해야 한다. 전체 ORM보다 SQL·잠금·행 수 검사를 검토하기 쉬운 Query Builder를 추천. [PG 릴리스](https://www.postgresql.org/docs/17/release-17-12.html) · [행 정책](https://www.postgresql.org/docs/17/ddl-rowsecurity.html) · [연결](https://supabase.com/docs/guides/database/connecting-to-postgres) · [Kysely](https://kysely.dev/) |
| 인증·인가 | Supabase Auth, @supabase/supabase-js 2.119.2 서버 어댑터, 이메일 OTP·초대·SES custom SMTP | 신규 계정 자동 생성 차단·공개 가입 제한, 초대 근거와 활성화를 따로 확인. 제안 세션은 수신자·기업·제안·버전·만료만 허용. 이메일 변경에도 내부 ID와 이력 유지. JWT 신원 확인 뒤 현재 멤버십·세션·객체를 조회한다. Cognito Essentials의 관리자 생성·OTP도 가능. 자체 인증은 재발급·메일 스캐너·만료·남용·세션 무효화·SSO 운영을 팀이 떠안는다. SAML은 후속 기업 요구와 별도 요금 확인. [Passwordless](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [SSO](https://supabase.com/docs/guides/auth/enterprise-sso/auth-sso-saml) |
| 파일 | Supabase private Storage + 서버 스트리밍. R2와 S3 private도 같은 프록시 계약으로 교체 후보 | 업로드 전 인가·크기 제한, 본문 형식·서명 검사와 격리, ClamAV 통과 전 열람 차단. 제출본마다 불변 키, 검수는 최신 DB 버전만 처리. HR·교육 버킷과 작업자 접근을 분리. 다운로드·Range·재개 요청마다 재인가, 캐시 금지·민감 접근 감사. 보존 만료 시 객체·버전·백업 수명 및 파기 증빙 확인. R2는 전송료, S3는 IAM·지역·계층/요청료, Supabase는 RLS·통합 운영이 차이. 외부로 발급한 signed URL은 세션 회수 후에도 유효할 수 있고 키 폐기는 여러 객체와 CDN에 영향. 민감 객체에는 사용자용 signed URL 발급과 직접 원본 읽기를 차단한다. 이미 전달된 바이트, 기존 다운로드 파일 및 진행 중 스트림의 중단 경계는 따로 다룬다. [Storage 접근](https://supabase.com/docs/guides/storage/security/access-control) · [서명 키·캐시](https://supabase.com/docs/guides/storage/security/signing-keys) · [R2](https://developers.cloudflare.com/r2/pricing/) · [S3](https://aws.amazon.com/s3/pricing/) |
| 공간·Guide | SVG 배경·독립 스프라이트·DOM/CSS·일반 HTML 활동. 결정적 상태 기반 Guide | #43의 4방향 이동·동행·중단과 대체 버튼을 재사용 후보로 둔다. Canvas는 다수 개체에 유리할 수 있으나 좌표 판정·포커스 동기화 필요. PixiJS는 텍스처·애니메이션 관리가 편하지만 자원 해제와 접근성 레이어 필요. 실제 안드로이드/iOS에서 동일 자산·동선으로 프레임 p95·메모리·축소 모션·낭독기 과제 완료를 비교해 전환한다. [PixiJS 접근성](https://pixijs.com/8.x/guides/components/accessibility) |
| 비동기·이메일 | PostgreSQL 작업표/transactional outbox, 별도 Node 프로세스, SES. 계정 OTP는 Auth의 SMTP 경로 | 업무 전이와 잡 등록을 같은 트랜잭션에 기록. 논리 키·임대·만료·시도 횟수·다음 시각·실패 원인, 상한 도달 시 운영자 재처리. SES 반송/민원, 도메인 검증·sandbox 해제와 지역별 쿼터 확인. 초대 재시도는 같은 초대/배정을 사용. AI 작업자는 승인된 교육자료, 검사 작업자는 격리 파일만 접근. C의 Queues도 중복 소비를 고려한다. Redis·외부 OJT 이벤트 버스는 독립 부하나 실제 연결 요구가 생기면 검토. [SES](https://aws.amazon.com/ses/pricing/) · [Queues](https://developers.cloudflare.com/queues/platform/pricing/) |

### 교육 콘텐츠 생성

1순위 모델 실험은 OpenAI Responses API의 **gpt-5.4-mini-2026-03-17**, 비교군은 Google 유료 Gemini API **gemini-3.5-flash-lite**다. 한국어 자료에서 출처별 근거·선택지·피드백을 구조화하기 위한 후보이며 현장 품질이나 지연 순위는 미확인이다. 표준 100만 토큰당 입력/출력은 각각 $0.75/$4.50, $0.30/$2.50이다. 과금 출력에는 모델별 추론 토큰을 포함해 산정한다. [OpenAI 모델](https://developers.openai.com/api/docs/models/gpt-5.4-mini) · [Gemini 요금](https://ai.google.dev/gemini-api/docs/pricing) · [Gemini 구조화 출력](https://ai.google.dev/gemini-api/docs/structured-output)

교육자료 ID·버전·허용 범위·작업 키를 받는 서버 어댑터에서 승인된 최소 발췌문과 출처 ID만 구성한다. 업로드 원문 보관형 API, 외부 도구·웹 검색은 기본 경로 밖이다. 스키마·출처 대조가 실패하면 초안 검토 대기로 되돌리고 관리자 수정·승인·별도 게시를 거친다. 소수의 지정 자료를 처리하므로 초기에는 명시적 발췌와 버전 참조로 충분한지 시험하고 RAG·임베딩·벡터 DB는 검색 품질 문제가 측정될 때 검토한다. Guide 이동과 OJT 이수 판정은 승인 규칙으로 수행한다.

OpenAI API는 기본적으로 학습에 사용하지 않으며 abuse monitoring은 통상 최대 30일이다. Responses는 store=false를 사용하고 ZDR 자격·기능 예외·처리국을 계약에서 검토한다. Google 유료 API는 제품 개선 사용 여부와 남용 방지 보존 조건을 별도로 확인한다. 동일한 합성 한국어 문서 20종으로 출처 정확성·근거 없는 문장·편집 시간·p95 지연·재시도 포함 실제 비용을 비교한다. 정답/출처 오류가 관리자 검수 없이 게시되는 건수 0이 필수다. 실제 공급자 송신은 별도 승인 대상이다. [OpenAI 데이터 통제](https://developers.openai.com/api/docs/guides/your-data) · [Google API 조건](https://ai.google.dev/gemini-api/terms)

## 개발·QA와 운영

- npm 잠금 파일과 Node 이미지 digest를 고정하고 개발·CI·스테이징에서 동일 빌드를 승격한다. TypeScript strict, noUncheckedIndexedAccess, 브라우저/서버 설정 분리. Prettier 3.10.1, ESLint 10.15.0, typescript-eslint 8.74.0을 후보로 둔다. 단위는 Node 내장 test, API는 Fastify inject, DB는 CI의 실제 PostgreSQL 서비스에서 비소유자 역할·독립 연결 2개 이상으로 마이그레이션부터 시험한다. SQLite 대체 실행으로 PostgreSQL 행 정책을 승인하지 않는다.
- Playwright 1.65.1로 합성 데이터 3개 역할·2개 기업·직접 접근·키보드·320/390/1280px를 확인한다. GitHub Actions에서 잠금 설치 → lint/타입 → 단위/DB → 빌드·E2E → 의존성 감사·컨테이너 이미지 검사(Trivy) → 스테이징 후보를 생성한다. Dependabot npm·Actions 갱신과 리뷰, 환경별 승인 후 배포를 제안한다. 코드 릴리스 전 npm audit 결과의 실제 사용 경로와 수정 버전을 검토한다. [GitHub 의존성 검토](https://docs.github.com/en/code-security/supply-chain-security) · [Trivy](https://trivy.dev/)
- B는 Fastify 구조화 로그와 CloudWatch Logs/알람, A는 Render 로그·메트릭, C는 Workers Observability를 우선 사용한다. trace/request/job ID로 오류를 연결하고 이메일·서류·모델 입력·토큰을 제거한다. 업무 감사는 별도 접근통제 DB에 보존한다. 지연 p95, 큐 적체·재시도, 발송 실패율, 용량, 백업 경과시간을 측정한다. 개발용 합성 비밀·스테이징·운영 키, DB·버킷·메일 주소 허용목록을 분리한다. 배포 비밀은 환경별 비밀 저장소에서 주입하고 교체를 시험한다.
- 실패 시 이전 앱 이미지로 복귀한다. DB는 하위 호환 컬럼 추가 → 이관 확인 → 이후 제거 순서로 변경한다. DB 복원본과 객체 백업을 별도 환경에 복원해 제출 버전·권한·객체 해시·파기 대상을 대조한다. RPO/RTO, 보존 기간 및 고가용성 비용은 파일럿 승인 전 확정한다.

## 채택 전 시험과 판정

**이번 실행.** Windows x64 임시 디렉터리에서 #47의 갤러리와 잠금 파일만 추출했다. 최초 설치에서는 Windows npm 실행기가 시스템 Node 24.11.0을 선택해 engines 경고가 났다. 새 사본에서 24.22.3의 node.exe로 npm-cli.js 11.6.1을 직접 실행했다. engines 엄격 모드로 npm ci 후 위 B 후보 패키지를 정확한 버전으로 함께 설치하고, tsc --noEmit 및 Vite production build를 통과했다. Fastify inject의 200 응답·Zod 검증과 pg/Kysely·Supabase SDK·Router·Query의 모듈 로딩을 확인했다. 해당 임시 잠금 파일의 npm audit 결과는 전체 심각도 0건이었다. 이 결과는 조회일의 패키지 자문 DB 범위다. 원래 실험 소스·잠금 파일, 훅 설정과 제품 의존성에는 변경이 없다. 실제 공급자 연결·Linux 배포·보안 시험은 다음 단계다. [갤러리 잠금 파일](../../experiments/design-system/package-lock.json) · [npm 공개 레지스트리](https://registry.npmjs.org/) · [ELI UI 설치 정보](../../experiments/design-system/.eli/config.json)

아래 번호는 이 문서 안의 시험 순서다. 합성 기업 두 곳·세 역할·회수 전후 세션, 독립 DB 연결 두 개와 기록 가능한 모의 메일/AI 수신기를 사용한다. 경쟁 시험은 동시 시작과 두 처리 순서를 모두 재현하고 결과·DB 행·감사 사건을 함께 보관한다. 공급자별 실제 자격·메일 도착·복원·처리국 검토는 승인 후 격리 스테이징에서 확인한다.

| 순서·대상 | 시험과 통과 기준 | 현재 근거 |
|---|---|---|
| 1. React/ELI | 고정 버전에서 타입·빌드 성공. 배포 후보 Linux 이미지에서 같은 잠금으로 재현하고 기존 모달 포커스·기업 테마·모바일 동선을 확인 | Windows 빌드 직접 통과. 기존 #43·44 브라우저 증거 재사용. Linux 및 실기기 대기 |
| 2. 기업 격리 | A/B에 같은 역할·비슷한 키의 합성 객체를 배치. 목록·개별 조회·쓰기·내보내기와 DB 비소유자 역할에서 기업 밖 반환/변경 0건. 테넌트 문맥 없는 연결 및 풀 재사용도 기본 거절 | PostgreSQL RLS 문서 근거. 실측 대기 |
| 3. 초대·제안 세션 | 미초대 활성화·사용한 초대 재실행·기한 만료 제안 및 제한 세션의 일반 포털 접근 차단. 정상 제안 회신과 활성화는 독립 기록. 이메일 변경 시 기업 내 ID·이수 유지, 동일 요청의 중복 계정·배정 0 | Auth 이메일 OTP 문서 근거. SES 실제 발송·제한 세션 통합 대기 |
| 4. 제안 경합 | 하나의 미수락 버전에 수락·철회 및 버전 교체 동시 요청. 정책이 허용하는 전이 한 번, 패자는 충돌 후 최신 상태 확인, 중복 회신 0. 기존 수락본과 이력 유지 | PD-089/100. DB 시험 대기 |
| 5. 서류 최신본 | v1 검수 도중 v2 재제출. v2 저장이 먼저면 v1 승인 거부, 승인이 먼저면 v2를 새 검수 대기로 표시. 다른 기업·다른 대상 수정 0, 두 이력과 최종 포인터 일치 | PD-090/102. DB·객체 시험 대기 |
| 6. 회수와 파일 | 같은 기업의 타 입사자·기본 PreOn Admin·회수된 멤버의 기존 쿠키/직접 API/이전 다운로드 주소/새 Range 요청 모두 보호 바이트 0. 인가된 사용자만 자신의 검사 통과 최신/허용 버전 접근. 객체 URL·캐시에서 우회 반환 0, 허용·거절 감사. 진행 중 스트림 범위도 기록 | Signed URL 독립성 문서 확인. Storage 원본·프록시·CDN 조합 실측 대기 |
| 7. 게시·배정 버전 | v1 배정 후 v2 게시, v1의 분모·이수·출처 불변. 재이수만 별도 추가. 28개 표시 중 유효하게 게시한 3개만 배정 후보, 나머지 25개·미승인·철회 버전 배정 0 | FR-047/048, BR-12/14, PD-101. 서버 시험 대기 |
| 8. 같은 활동 이수 | 공간과 일반 UI에서 동일 배정·활동을 동시에 완료하고 응답 유실 후 재시도. 완료 행·분자 증가는 각각 1, 미리보기 0. 저장 실패 시 마지막 성공 지점으로 재개 | #43 단일 브라우저 공유 진도만 실측. DB 동시성 대기 |
| 9. AI 송신 차단 | 자료 대기 중 승인 철회, 미승인·교차 기업·HR 원문·개인정보 입력은 모의 수신 0회. 허용 발췌만 수신, 송신 버전/승인 근거가 일치하며 로그에 원문 없음 | PD-094/102, BR-13. 어댑터·작업자 시험 대기 |
| 10. AI 실패·중복 | 429·시간 초과·응답 유실·작업자 재시작 및 이중 소비 시 재시도 상한과 오류 이력 확인. 동일 논리 작업의 저장 초안 1개 이하, 자동 게시 0. 외부 수신 여부 불명 건은 대사/승인 전 맹목적으로 재송신하지 않음 | PG 작업 임대와 멱등 키 설계. 실행·과금 중복 대기 |

시험 2~10에는 제품 동작을 보장하는 결과가 아직 없다. 채택 리뷰에는 시험 결과와 실패 건, Linux 재현, 실제 서울/싱가포르 왕복 지연, 한국어 생성 품질·비용, 백업 복구 리허설, 기업의 처리국·보존·파기 승인 여부를 첨부한다. 팀은 허용 월 예산, VM 패치·당직 가능 인원, 복구 목표, 세션·재발급 정책, 파일 크기·허용 형식, 자료 송신 동의와 공급자 계약을 정한다. 통과 실패 원인이 제품 정책이면 [결정 원장](../06-decisions/PRODUCT_DECISIONS.md)에 변경 제안을 올린다.

### 버전 인계와 팀 검토 순서

B의 TLS/정적 파일 서버는 Caddy **2.11.9**, 검사기는 ClamAV **1.5.5**를 격리 Linux 이미지의 시험 기준으로 둔다. 릴리스 공개 여부는 확인했고 컨테이너 조합·정의 DB 갱신·대용량 파일 부하는 미실행이다. 관리형 Auth·Storage·메일·런타임 서비스는 공급자가 패치하므로 승인 시점의 리전, 서비스 플랜, PostgreSQL 실제 server_version, SDK 잠금 파일, 배포 이미지 digest를 함께 기록한다. [Caddy 릴리스](https://github.com/caddyserver/caddy/releases/tag/v2.11.9) · [ClamAV 릴리스](https://github.com/Cisco-Talos/clamav/releases/tag/clamav-1.5.5)

1. 팀은 먼저 SQL/TypeScript와 VM 패치·복구 경험, 담당 가능 시간, 월 예산, 허용 처리국을 확인한다. #30의 선행 조건은 M2 UX 산출물의 팀 검토·승인이다.
2. 시험 2/3/6/9로 기업·자료 경계를 먼저 검증하고, 4/5/7/8/10으로 저장·재시도 계약을 입증한다. 자료에는 합성 식별자·판정·건수만 보관한다.
3. 같은 빌드로 Linux·서울 실기기 접속과 복구 연습을 마친 뒤 A와 B의 실제 월 운영 시간·비용을 다시 계산한다. 의사결정 증빙은 ADR에 연결하고 ERD/API는 해당 경계와 수용 기준을 사용한다.
