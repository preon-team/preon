# 기술 스택의 월 운영비 비교

**Draft · USD/월 · 2026-11-28 공식 공개 가격 확인.** [기술 조합과 순위](TECH_STACK.md) · [채택 ADR](../06-decisions/ADR-001-core-stack.md). 아래 값은 같은 합성 부하를 세 배포 방식에 적용한 예산 시나리오다. 세금·환율·개발자 인건비·도메인 구매·기업별 지원 계약과 실제 청구액은 별도다. 초기 상용화 열의 기업·인원은 계산 가정이다.

| 월 사용량 가정 | 개발 | 파일럿 | 초기 상용화 |
|---|---:|---:|---:|
| 환경·대상 | 개발자 4명, 로컬 합성 데이터 | 기업 3개·입사자 100명, 운영+별도 스테이징 | 기업 20개·입사자 1,000명, 운영+별도 스테이징 |
| 운영+스테이징 합산 DB / 객체 원본 GB | 0.2 / 0.5 | 1 / 10 | 4 / 100 |
| 외부로 나가는 트래픽 GB | 1 | 20 | 100 |
| 월 API 요청 / 큐 작업 | 5천 / 100 | 10만 / 2천 | 100만 / 2만 |
| 승인 교육자료 AI 시도 / 이메일 통수 | 20 / 100 | 200 / 1천 | 2천 / 1만 |
| AI + 메일 | 0.18 + 0.01 | 1.80 + 0.10 | 18 + 1 |

AI 한 번에 입력 6천, 과금 출력 1천 토큰(추론 포함), 캐시 할인 없이 **$0.009/회**다. 표의 시도 수에 재시도를 포함한다. SES는 첨부 없는 텍스트 메일 $0.10/1,000통. 초대·로그인 코드·재발급을 모두 합산한다. API 개발 크레딧·신규 가입 크레딧은 차감하지 않았다. 개발 표는 물리 장비·GitHub 기본 제공분을 이미 보유하고, 나중에 합성 데이터로 위 횟수만큼 실제 통신한다고 가정한 변동비다. 모의 전송만 쓰는 달에는 해당 금액도 발생하지 않는다. [모델 요금](https://developers.openai.com/api/docs/models/gpt-5.4-mini) · [SES 요금](https://aws.amazon.com/ses/pricing/)

## 단가와 계산

- A/B의 Supabase는 Pro $25에 첫 프로젝트, 추가 Micro 프로젝트 $10으로 **두 환경 $35**를 잡았다. 서울/싱가포르별 실제 프로젝트 이미지와 가용성을 확인한다. Pro의 DB 디스크 프로젝트당 8GB, 객체 100GB, 일반 egress 250GB, MAU 10만 포함 범위를 가정한다. 초과 객체 $0.0213/GB·일반 egress $0.09/GB·디스크 $0.125/GB. 동일 파일의 검사·백업·중계도 전송량에 반영해야 한다. 기본 모형은 호스팅 DB/스토리지에서 발생하는 전체 일반 전송이 250GB 이하일 때다. [Supabase 요금](https://supabase.com/pricing)
- B의 Lightsail Linux IPv4는 월 1GB RAM $7, 2GB $12, 4GB $24. 운영 API·작업은 파일럿 2GB → 상용 4GB, 스테이징 $7. A/B/C에 운영용 ClamAV 격리 VM 4GB $24 한 대씩을 포함했다. 스테이징은 합성 스캔 결과를 이용하고 스캐너 배포 전 검증은 로컬 격리 환경에서 수행한다. 상시 스테이징 실검사가 필요하면 별도 VM $24를 더한다. 검사 프로세스의 메모리·사본 크기·대기열은 미측정이다. [Lightsail 단가](https://aws.amazon.com/lightsail/pricing/) · [ClamAV](https://docs.clamav.net/Introduction.html)
- A는 Render Pro workspace $25와 **웹/작업자를 스테이징·운영에 각각 1개** 둔다. 파일럿 4×$7, 상용 운영 2×$25 + 스테이징 2×$7. 공개 기본 전송 25GB를 넘으면 $0.15/GB. 상용은 (100−25)×0.15=$11.25를 반영했다. 사업체에 필요한 장기 로그·감사·사설 연결은 별도 플랜 견적이 될 수 있다. [Render 공식 상세표](https://render.com/pricing.md)
- C는 Workers Paid 계정 $5에 환경별 바인딩을 분리한다. D1의 유료 포함량인 월 읽기 250억 행·쓰기 5천만 행·저장 5GB 이내, Workers 월 CPU·요청 포함량 이내를 전제한다(상용 예시 평균 CPU 10ms/요청, DB 읽기 50행/쓰기 5행 이하). Queues는 64KB 이하 작업당 기본 쓰기/읽기/삭제 3회면 상용 6만 회로 100만 회 이내다. R2 Standard 무료 저장 10GB 이후 $0.015/GB로 상용 $1.35. A/B 연산 무료 한도 내로 가정한다. R2 인터넷 egress 무료, Cognito Essentials 직접 인증은 계정 합산 1만 MAU 이하 무료 적용 가정이며 SSO는 별도 요율이다. [Workers](https://developers.cloudflare.com/workers/platform/pricing/) · [D1](https://developers.cloudflare.com/d1/platform/pricing/) · [Queues](https://developers.cloudflare.com/queues/platform/pricing/) · [R2](https://developers.cloudflare.com/r2/pricing/) · [Cognito](https://aws.amazon.com/cognito/pricing/)
- 운영 예비비는 세 후보 공통으로 **파일럿 $8 / 상용 $25**를 더했다. 스냅샷 20/40GB × $0.05 = $1/$2, 별도 파일 백업·전송 $2/$8, 로그·알림·비밀 관리 $5/$15로 나눈 **팀 예산 가정**이다. 백업과 로그에 대해 사용량 견적을 받은 가격이 아니다. GitHub Actions 기본 포함 분량 내, 유료 보안 상품·전용 회선·SLA 지원 제외. Supabase Pro DB는 일 단위 7일 복구, Storage 객체는 별도 백업 필요. C도 D1 복원과 R2 객체 복원을 따로 연습한다. [DB 백업 범위](https://supabase.com/docs/guides/platform/backups) · [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) · [CloudWatch](https://aws.amazon.com/cloudwatch/pricing/)

| 조합 | 개발 4명 | 파일럿 3사·100명 | 초기 상용화 20사·1,000명 |
|---|---:|---:|---:|
| **B · Vite/Fastify/Lightsail + Supabase** | **0.19** | 19 서버 + 35 DB/Auth/객체 + 24 검사 + 8 예비 + 1.90 = **87.90** | 31 + 35 + 24 + 25 + 19 = **134.00** |
| **A · Next.js/Render + Supabase** | **0.19** | 53 서버·팀 + 35 DB/Auth/객체 + 24 검사 + 8 예비 + 1.90 = **121.90** | 89 + 11.25 전송 + 35 + 24 + 25 + 19 = **203.25** |
| **C · Workers/D1/R2 + Cognito** | **0.19** | 5 엣지·DB + 0 객체·인증 + 24 검사 + 8 예비 + 1.90 = **38.90** | 5 + 1.35 객체 + 24 + 25 + 19 = **74.35** |

## 예산이 달라지는 조건

- 합성 개발 환경에서 상시 공동 스테이징을 시작하면 해당 서비스의 호스팅 요금을 추가한다. 실제 파일럿은 독립 권한·백업을 갖춘 유료 운영 환경을 가정한다. 메일은 SES production access, 도메인 검증 및 반송 모니터링 후 고객 주소를 허용한다. [SES 운영 접근](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html)
- 상용 생성 시도가 2천→1만 회이면 같은 토큰 길이에서 월 **+$72**. 개인정보 처리 위치가 지정된 모델 엔드포인트를 요구하면 가용 모델·자격·할증을 재확인한다. B에서 단일 API VM·검사 VM의 장애를 허용할 수 없다면 API 4GB $24, 검사기 $24, 로드밸런서·DB HA 및 복원 조건을 별도 재산정한다. RPO가 1일보다 짧으면 Supabase PITR 시작가 약 $100/프로젝트·월과 최소 compute 조건 등도 더한다. [PITR·플랜](https://supabase.com/pricing)
- 싱가포르 처리, 글로벌 엣지 처리 또는 해외 AI 송신이 기업 조건에 맞지 않으면 비용 순위와 무관하게 해당 경로를 보류한다. 각 공급자의 상업 이용 계약, DPA·재위탁·처리국·삭제/반출·로그 보존·요금 한도·지원 수준을 실제 파일럿 사업자 기준으로 승인받는다. 무료 플랜의 휴면·저장·지원 제한을 기업 운영의 근거로 사용하지 않는다. [Supabase 약관](https://supabase.com/terms) · [AWS 서비스 조건](https://aws.amazon.com/service-terms/) · [Render 약관](https://render.com/terms) · [Cloudflare 계약](https://www.cloudflare.com/terms/) · [OpenAI 서비스 계약](https://openai.com/policies/services-agreement/)
