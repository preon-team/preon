# PreOn Core Linux 및 Supabase 통합 검증

**Draft · 2026-11-28 · ADR-001 검토 근거.** 출발 기준은 PR #50 `d21cd2b4707a9268f4ad1bdc5a765e70220f0c1e`다. React/Vite·Fastify·PostgreSQL·ELI·SVG 조합을 상세 설계의 잠정 기준으로 쓴다. [PR #50](https://github.com/preon-team/preon/pull/50) · [#30 기술 스택](https://github.com/preon-team/preon/issues/30) · [#33 보안](https://github.com/preon-team/preon/issues/33) · [ADR-001](../06-decisions/ADR-001-core-stack.md)

## 실행 환경과 결과

- **Linux 단독 회귀**. GitHub Actions의 표준 Ubuntu 24.04 러너에서 Node 24.22.3, npm 잠금 파일, PostgreSQL 17.12, Fastify 5.12.8로 기존 17개 시험을 실행했다. React 19.3.0·Vite 8.1.7·ELI 갤러리의 타입 검사와 운영 빌드도 통과했다. [Linux 실행](https://github.com/preon-team/preon/actions/runs/46111636336)
- **실제 CLI 통합 22/22 통과**. Ubuntu 러너 안에 CLI 2.108.0으로 Auth, Mailpit, Storage, PostgREST와 PostgreSQL 17.6을 띄웠다. 일반 포털 요청은 Supabase JWT로 인증했고 합성 파일에는 실제 private bucket을 사용했다. 기존 17개와 공급자 통합 5개를 재실행했고 실패·제외는 0건이었다. 로컬의 실제 서비스 동작이며 관리형 고객 환경과는 별도로 판정한다. [통합 실행 Job](https://github.com/preon-team/preon/actions/runs/46112016576/job/140877425358)
- **호스팅**. 팀에서 지정한 격리 PreOn 프로젝트를 확인할 수 없어 호스팅 Supabase, 운영 SMTP 또는 AWS에 접속해 시험하지 않았다. CI 컨테이너에는 합성 자료만 사용했다. [재현 절차](../../experiments/core-stack-validation/README.md#실제-supabase-서비스와-함께-재현) · [CI 설정](../../.github/workflows/core-stack-validation.yml)

첫 통합 실행에서 이메일 제공자가 비활성화돼 인증 단계가 실패했다. 전체 공개 가입은 닫고 이메일 제공자는 활성화한 뒤 통합을 재실행했다. 단독 회귀에서는 한 실행에 17개 성공 뒤 Node 테스트 자식 프로세스가 실패 처리되어 단일 테스트 파일을 동일 프로세스에서 실행하도록 수정했다.

## 시험과 채택 관문

| 시험 | 로컬 통합에서 확인한 결과 | 호스팅에서 확인할 사항 |
| --- | --- | --- |
| 01~11 기존 17개 | 제안·서류·게시·배정·이수·OJT·송신 승인/작업·감사를 같은 시나리오로 재실행해 모두 통과했다. 일반 포털은 실제 Auth JWT, 서류 바이트는 실제 Storage를 사용한다. 기존 제안 경합의 제한 세션과 AI 수신자는 합성 어댑터다. | 연결 끊김·트랜잭션 풀, DB 패치 차이, 푸시/재시도 시 중복 처리와 대량 요청을 합성 환경에서 검증한다. |
| 12 OTP | Mailpit의 6자리 코드, 미초대 가입 제한, 잘못된 코드, 정상 JWT와 동일 코드 재사용 거부를 확인했다. | 실제 SMTP 허용 도메인, 메일 제한, 링크/코드 만료·보안 스캐너 동작, 운영 쿠키/CSRF를 검증한다. |
| 13 초대 | 관리자 초대 메일의 토큰 해시를 교환하고 JWT 주체와 앱 초대 대상이 일치할 때 대상 제안용 제한 세션만 발급했다. 잘못된 주체·기업·재사용·활성화 전 일반 포털 접근은 거부됐다. | 실제 운영 도메인 콜백, 발송 실패 복구와 초대 중복·이메일 변경 정책을 확인한다. |
| 14 파일·회수 | Fastify 제출에서 private bucket에 v3를 올리고 프록시로 다운로드했다. 기업 권한 회수 뒤 기존 JWT가 Auth에서 유효했으나, 같은 앱 URL의 신규 GET·Range 요청은 403이었다. 사용자 JWT로 원본 조회와 서명 URL 발급도 거부됐다. | 운영 경로의 캐시 키·CDN·직접 원본·서명 생성 경로 중 누수 0을 확인한다. 다운로드 도중 회수 정책, 블록 스트리밍과 대용량 파일, 검사기/보존 수명을 확인한다. |
| 15 DB·풀 | 실제 비소유자 역할로 RLS와 역할별 접근 제한을 확인했다. anon 및 인증 JWT의 PostgREST 읽기·쓰기는 PGRST106/HTTP 406, DB 역할의 무권한 Auth·Storage·HR 조회는 42501이었다. 크기 1인 pg 풀의 체크아웃을 반환하고 다시 빌렸다. 같은 서버 PID에서 A 커밋과 B 롤백 뒤 기업 문맥이 각각 비어 있었다. | 실제 Supavisor 주소·연결 모드·장애 시 재접속에서 같은 결과를 검증한다. PostgREST·GraphQL의 스키마 노출과 권한, 서비스 키 분리, DB 역할·감사 보존을 리뷰한다. |
| 16 로그아웃 | Auth 로그아웃 후 refresh 실패와 기존 JWT를 통한 앱·다운로드 거부를 각각 확인했다. | 운영에서 로그아웃·퇴사·권한 조정·키 회전 정책을 나누고 새·기존 세션과 관리 작업자 조회를 검증한다. |

파일 URL에는 권한 모델이 두 가지다. 앱의 다운로드 URL은 요청마다 현재 멤버십과 객체 권한을 판정한다. 특권으로 발급한 대조용 Storage 서명 URL은 앱 권한 회수 뒤에도 HTTP 200과 원본 바이트를 반환했다. 민감 파일에는 사용자에게 직접 서명 URL을 발급하지 않고 Fastify에서 다운로드를 중계한다. CLI의 서비스 키는 합성 버킷 준비와 서버 Storage 어댑터에 사용했다. HTTP 다운로드 제한과 별도로 이 자격증명 자체의 버킷 격리는 호스팅에서 입증해야 한다. 운영의 게이트웨이 자격증명 범위를 별도로 검토한다. [Auth 세션과 로그아웃](https://supabase.com/docs/reference/javascript/auth-signout) · [Storage 서명 키](https://supabase.com/docs/guides/storage/security/signing-keys) · [Storage 권한 정책](https://supabase.com/docs/guides/storage/security/access-control)

## ADR-001 판단과 다음 단계

**핵심 앱 조합은 승인 심의에 올릴 수 있으며 상세 아키텍처 설계에 착수할 수 있다.** 설계 기준은 앱 서버의 현재 인가, private bucket, 업무 스키마의 Data API 비노출, 비소유자 역할, 트랜잭션 범위 기업 문맥이다. ADR-001의 사용자·팀 승인 상태는 Draft / Proposed다. 관리형 Supabase의 실제 프로젝트 설정과 운영용 Storage 접근 자격증명, 외부 연결을 포함한 배포 채택은 격리 스테이징 증거를 확인한 뒤 판단한다. 핵심 조합의 설계 및 표준화와 실제 고객 파일럿 승인은 각각 기록한다.

## 상세 설계와 이후 검증 순서

1. **상세 설계 착수**. 9개 도메인 간 책임, 기업 ID를 포함하는 관계·트랜잭션, JWT 주체와 현재 멤버십의 분리, 제한 초대·다운로드 중계, 업무 DB 역할 경계를 상세화한다. 제품 및 데이터 처리 승인 조건은 ADR과 요구사항 추적표에 연결한다.
2. **호스팅 전 관문**. 지정된 합성 스테이징에서 Auth·Storage·Data API·Supavisor를 같은 권한 모델로 확인한다. 쿠키·CSRF, 서명 URL 차단, 비밀 분리, 처리국과 데이터 수명 및 접근·오류 감사 정책을 기록한다. 유료 서비스 및 실제 자료 이용은 각각 팀·사용자 승인을 받는다.
3. **상세 설계와 병행**. AWS 서울 Lightsail/Fargate의 이미지·부하·실패 복구, 한국어 모델 품질과 허용 자료 범위, DB와 객체 백업 복원·삭제 연습을 후속으로 진행한다. 파일럿 전에는 운영 담당, 월 예산, 허용 처리국과 복구 목표, 운영 SMTP, 파일 검사·보존·파기, 진행 중 다운로드 회수와 AI 송신 대사를 승인받는다. [서울 배포 비교](CORE_STACK_VALIDATION.md#서울-배포-방식-비교) · [Supabase 로컬 개발](https://supabase.com/docs/guides/local-development) · [Auth 및 Mailpit](https://supabase.com/docs/guides/auth/testing-auth-flows) · [DB 연결](https://supabase.com/docs/guides/database/connecting-to-postgres)
