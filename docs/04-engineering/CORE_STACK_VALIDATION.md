# PreOn Core 핵심 기술 검증

**Draft · 2026-11-28 · 조건부 기술 후보 유지.** 운영 기준 [PR #49](https://github.com/preon-team/preon/pull/49) `6fb89b80eda3f716b4f7060fb8eb5e09802609ba`, 비교 기준 [PR #48](https://github.com/preon-team/preon/pull/48), 관련 업무 [#30 기술 스택](https://github.com/preon-team/preon/issues/30) · [#33 보안](https://github.com/preon-team/preon/issues/33). [재현 방법과 실행 코드](../../experiments/core-stack-validation/README.md) · [기술 비교 원문과 시험 1~10](TECH_STACK.md#채택-전-시험과-판정) · [ADR-001](../06-decisions/ADR-001-core-stack.md)

## 실행 환경과 판정

Windows x64, Node **24.22.3**, npm **11.6.1**, Fastify **5.12.8**, pg **8.23.1**을 사용했다. `embedded-postgres@17.12.0-beta.19`로 실제 PostgreSQL **17.12**를 실행해 포트·역할·자료를 매번 분리했다. 요청은 Fastify inject로 실행했고, 서류 회수는 루프백 HTTP에서도 확인했다. `pg_stat_activity`와 `pg_blocking_pids`로 패자 요청이 DB 잠금에 대기하는 것을 확인한 뒤 첫 요청을 커밋했다. Windows 한글 경로에서 PostgreSQL 초기화가 실패하여 ASCII 경로에 실험을 복사했고 재현 문서에 절차를 추가했다.

**17건 통과 · 실패 0 · 제외 0.** 기존 React 19.3.0·Vite 8.1.7·ELI 갤러리도 PR #49의 소스와 잠금 파일로 추출하여 별도로 타입 검사 및 운영 빌드했다. Fastify 검증은 하단의 합성 어댑터를 사용했다. 실제 고객 자료, 유료 인프라, 외부 AI 요청은 사용하지 않았다.

| 실행 항목 | 확인한 결과 | 기준선 |
| --- | --- | --- |
| 01 기업·객체 격리 | 비소유자 API 역할의 RLS가 타사 읽기·변경을 차단했다. 커밋 후 같은 풀 연결에 기업 문맥이 남지 않았다. 같은 ID를 기업 A/B에서 따로 읽었으며, 타 입사자·비지정 기업 관리자·플랫폼 관리자의 파일 접근은 거부됐다. | FR-004/016, NFR-001/003, PD-090/102 |
| 02 초대와 제한 세션 | 초대 만료·합성 인증 증명 만료·제안 기한·이전 제안 버전의 차단을 각각 확인했다. 초대 동시 교환은 1회만 성공했고 제한 토큰은 다른 제안·포털·서류를 열 수 없었다. 수락권과 활성화 요청을 분리했으며 반복 활성화에서 구성원 행은 1개였다. 중복 배정 생성은 이 시험의 범위 밖이다. | FR-002~005/011, PD-089/099/100 |
| 03 회수 이후 파일 접근 | 기존 토큰·기존 URL·Range 요청의 HTTP 403 응답에 보호 파일 바이트가 없었다. 본인과 지정 검수자의 유효 요청을 비교했고 응답은 `private, no-store`였다. 제한 토큰도 회수 뒤 열람·재활성화가 거부됐다. | FR-005/016/046, PD-090/102 |
| 04 제안 수락·철회·연장 | 세 쌍의 양쪽 순서 6개에서 실제 잠금 대기를 관찰했다. 동일 revision에서 앞선 변경 1회, 뒤 요청은 409였다. 연장 후 새 revision의 수락, 수락 재요청의 동일 시각 반환과 원 기한 경과 뒤 수락 보존을 확인했다. 실제 승자 정책은 팀 상세 설계에서 결정한다. | FR-010~012, PD-089/100 |
| 05 서류 재제출·검수 경합 | 재제출 우선은 이전본 승인 409, 승인 우선은 승인 이력을 남기고 새 제출본을 검수 대기로 저장했다. 두 순서 모두 최신 포인터와 v2 파일 바이트를 대조했다. | FR-016/017, PD-090/102 |
| 06 게시·배정·이수 보존 | v2 게시가 기존 v1 배정·완료 시각·필수 진도를 유지했다. 새 입사자의 v2 배정과 기한이 있는 별도 재이수를 확인했다. v1 접근 철회 뒤에도 기존 이수는 남았다. | FR-021/042/045, PD-092/101 |
| 07 공간·일반 학습 이수 | 동일 활동의 양쪽 경로 요청에서 실제 DB 대기 뒤 완료 1행·필수 분자 증가 1을 확인했다. 오답·미리보기는 이수를 기록하지 않았고, 저장 실패를 주입하면 롤백한 뒤 재시도할 수 있었다. | FR-024~026/048, PD-093 |
| 08 미준비 OJT 배정 | 카탈로그 ID 28개와 Phase 1 대상 3개를 확인했다. 배정 가능으로 준비된 과제 1개만 저장됐고, 나머지 27개와 승인만 받은 미게시 버전의 요청은 거부됐다. 미준비·폐기·타사 버전은 필수 분모에 들어가지 않았다. | FR-047/048, BR-14, PD-096/097 |
| 09 AI 승인·작업자 권한 | 미승인·범위 불일치·타사·HR 유형의 대기열 등록을 거부했다. 등록 뒤 승인 철회, 자료 버전 변경, 작업 대상의 파일 없음, 요청자 접근 회수는 송신 시 차단했다. 모의 수신자는 승인된 합성 발췌 1건만 받았다. 작업자 DB 역할의 HR 제출본 조회 권한 거부를 확인했다. | FR-040, NFR-004, BR-13, PD-094/102 |
| 10 AI 실패·중복 재시도 | 동시 요청은 작업 1행, 중복 작업자는 송신 1회·초안 1행이었다. 확정 실패는 최대 3회, 불명 응답과 송신 이후 중단은 대사 상태로 격리하고 자동 재송신을 막았다. 초안에서 게시로 전이된 행은 없다. | FR-040/041, NFR-006 |
| 11 감사 및 민감정보 | 기업·행위자·대상 ID·동작·결과·시각만 저장하고 파일 원문·합성 민감 메시지·AI 발췌·토큰·초대 증명을 저장하지 않았다. API 역할에는 감사 조회 권한이 없었다. | NFR-005, PD-102 |

## 채택 전 남은 검증

아래 표는 PR #50 시점의 인계다. Linux·실제 로컬 Supabase에서 후속 확인한 결과와 현재 호스팅 관문은 [통합 검증](SUPABASE_INTEGRATION_VALIDATION.md)에 기록한다.

| 영역 | 근거 수준과 한계 | 다음 실행과 통과 조건 |
| --- | --- | --- |
| UI·Linux | Windows 타입·빌드 실측. 공간/일반 경로는 동일 API 계약을 합성 요청으로 검증했다. 두 브라우저 UI를 새 서버에 연결한 E2E, 배포용 OCI 이미지, Linux와 실기기는 대기다. | 같은 잠금 파일·Node 버전의 Linux 환경에서 빌드 및 17건을 재현하고 대표 기기의 인증·파일·학습 경로, 키보드·모달·모바일 레이아웃을 확인한다. |
| Supabase Auth·메일 | 합성 증명 교환과 현재 멤버십 인가를 실행했다. Supabase Auth의 실제 OTP·세션 갱신·메일 전달, Cookie·CSRF, 중복 초대 식별, 이메일 변경·배정 활성화는 별도 시험이다. 이 Windows 환경에는 Docker 호환 런타임과 WSL 배포판이 없었다. | 런타임이 있는 격리 환경에서 로컬 Supabase Auth·Mailpit을 사용한다. 만료·재사용·회수 후 직접 접근 및 새 토큰 발급을 확인한다. 호스팅에서 실행할 경우 환경·데이터·계정 및 메일 발신을 분리해 승인한다. [Supabase 로컬 개발](https://supabase.com/docs/guides/local-development) · [Auth 플로 검증](https://supabase.com/docs/guides/auth/testing-auth-flows) |
| Supabase Storage·검사·복구 | 메모리로 고정된 가상 파일과 HTTP 회수 실측. 실제 private bucket·직접 경로·서명 URL·CDN·진행 중 스트림·ClamAV·보존/파기는 대기다. DB 에러 주입은 백업 복원 검증과 별개다. | 실제 로컬 Storage 및 격리된 스테이징에서 원본 직접 접근과 서명 URL 발급 경로를 검사한다. 파일 회수·Range를 재현하고 중간 스트림의 중단 정책을 결정한다. 승인된 형식·크기·검사·버전과 파기 및 DB/객체 복원을 함께 검증한다. [Storage 접근 제어](https://supabase.com/docs/guides/storage/security/access-control) · [서명 키와 캐시](https://supabase.com/docs/guides/storage/security/signing-keys) · [DB와 객체 백업 범위](https://supabase.com/docs/guides/platform/backups) |
| 호스팅 PostgreSQL 및 동시성 | 로컬 PG 17.12에서 실제 트랜잭션·RLS를 재현했다. Supavisor, 관리형 패치, 네트워크 중단, 실제 부하와 테넌트 수는 미검증이다. | 실제 접속·풀 모드에서 트랜잭션별 문맥과 RLS·경합·재접속 시험을 다시 실행한다. 파일/레코드 불일치와 재시도, 데이터 복원 후 인가 결과를 대조한다. [PostgreSQL 연결 방식](https://supabase.com/docs/guides/database/connecting-to-postgres) |
| 실제 AI와 통합 관측 | 모의 수신자에게 보내는 짧은 구간 동안 작업·승인 행을 잠가 순서를 관찰했다. 최종 네트워크 송신, 공급자 보존·처리국·한국어 품질, 프로세스 종료 중복 과금, 운영 로그는 대기다. | 장시간 DB 잠금을 피하면서 철회와 전송 허용의 선후를 보장할 설계를 선택한다. 시험에는 승인된 합성 자료만 사용한다. 모호한 결과는 대사 후 재개하고 공급자가 거부·중복 전송 및 비용을 어떻게 기록하는지 확인한다. 운영 로그·오류 추적·감사 보관과 조회 역할을 함께 검증한다. |

## 서울 배포 방식 비교

두 후보는 React/Vite 정적 산출물, Fastify API·작업자, Supabase 서울 PostgreSQL/Auth/private Storage를 공유한다. 같은 Linux OCI 이미지를 API와 작업 명령으로 실행하는 배포 계약을 권장한다. 아래 비교는 **2026-11-28 공식 문서·리전 단가 확인**이며 실제 리소스·지연·장애 복구는 실행 전이다.

| 항목 | AWS Lightsail 서울 VM | Amazon ECS on AWS Fargate 서울 |
| --- | --- | --- |
| 배포 구조 | API와 작업자를 동일 VM에서 별도 프로세스로 실행하고 Caddy로 동일 출처와 TLS를 제공한다. 파일 검사기는 별도 경계다. | 같은 이미지의 API 서비스와 작업자 서비스를 별도 태스크로 둔다. API는 ALB·ACM을 통해 제공하고 정적 번들은 같은 프런트 출처로 전송한다. 사설 태스크의 Supabase·메일 연결에는 TLS와 아웃바운드 경로가 필요하다. |
| 운영 트레이드오프 | VM 패치·재시작·지표·디스크·백업 복원과 장애 대응을 팀이 맡는다. 운영 API 1대는 단일 장애점이다. | Fargate가 호스트를 운영한다. 팀이 이미지 패치, 서비스·태스크 역할, VPC·NAT·DB 연결·알림을 운영한다. 태스크 헬스 체크·롤링 롤백과 API/작업자의 독립 확장이 가능하다. 가용성을 확보하려면 태스크·네트워크의 장애 영역을 함께 구성한다. |
| 데이터와 권한 | VM에 승인되지 않은 원본 접근 권한을 배치하지 않는다. 팀이 이미지 업데이트와 환경 비밀 회전을 시험해야 한다. | API/작업 실행·태스크 역할 분리, 비밀 주입 후 교체 때 새 태스크 배포, 사설 서브넷과 보안 그룹, 승인된 아웃바운드·TLS를 시험한다. ALB·NAT·로그·백업·Supabase 모두의 위치와 보존 조건을 확인한다. |
| 비교용 비용 | 이전 #48의 파일럿 운영 Node VM 2GB 가정 월 **$12**. 아래와 비교하는 프로세스 호스팅 부분이다. | API 0.5 vCPU/1GB, 작업자 0.25 vCPU/0.5GB를 730시간 실행하고 ALB 1개·1 LCU, NAT 1개, 공인 IPv4 3개를 가정하면 약 **$107.37/월**. NAT 처리 1GB당 $0.059 및 전송·ECR·로그·비밀 추가 과금은 별도다. |
| 채택 조건 | 낮은 고정비가 우선이고 VM 패치·복구 담당을 지정할 수 있을 때 파일럿 우선 후보. 이미지 롤백과 실제 복원 시간을 확인한다. | 호스트 운영 인력이 부족하거나 API·작업자 장애 격리가 필요할 때 관리형 후보. 공개 경로·사설 아웃바운드·태스크 재시작·비밀 교체·자원 단가를 실제 구성에서 검증한다. |

Fargate 비교 산식은 `730 × (0.75×0.04656 + 1.5×0.00511 + 0.0225 + 0.008 + 0.059 + 3×0.005) = 107.37205` USD다. 이는 운영 API·작업자만의 예시이며 스테이징, 두 번째 NAT·태스크, 검사기, DB·스토리지·백업·세금·인건비는 별도다. 한 NAT를 공유한 예시이므로 다중 AZ 장애 대응 견적으로 사용하지 않는다. [서울 Fargate 지원](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Fargate-Regions.html) · [태스크 네트워크](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-task-networking.html) · [롤백](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-circuit-breaker.html) · [태스크 IAM 역할](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task-iam-roles.html) · [Lightsail 가격](https://aws.amazon.com/lightsail/pricing/) · [서울 Fargate 단가](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonECS/current/ap-northeast-2/index.json) · [서울 ALB 단가](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSELB/current/ap-northeast-2/index.json) · [서울 NAT 단가](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/current/ap-northeast-2/index.json) · [서울 IPv4 단가](https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonVPC/current/ap-northeast-2/index.json)

## 채택 권고

**애플리케이션 조합 B는 기술 채택 심사로 이어갈 조건부 1순위다.** 같은 OCI 이미지 계약을 유지하면서 로컬 Supabase Auth·Storage와 Linux 재현을 먼저 진행한다. 팀이 패치·백업 복구 담당과 예산을 확보하면 Lightsail을 1순위 배포 후보로 유지한다. 담당을 확보하기 어렵고 추가 월 비용을 수용할 수 있으면 Fargate를 같은 애플리케이션의 서울 배포 후보로 먼저 검증한다. 문서상 지원과 로컬 시험만으로 파일럿의 보안·처리 계약을 판정할 수 없다.

승인 전 팀이 결정할 항목은 VM 또는 관리형 서비스 운영 책임, 예산 상한, 고객 허용 처리국과 복구 목표, 회수의 진행 중 스트림 적용 시점, 외부 AI 송신 허용 시점과 불명 응답 대사 방식이다. 시험 결과가 실패하면 B를 보완하거나 같은 시험을 다음 배포 후보에 적용한다. #14·#23의 선행 팀 검토와 #30의 기술 승인 여부는 각각 확인하고, 채택 결정과 근거는 ADR-001에 남긴다.
