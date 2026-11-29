# ADR-001 · PreOn Core 기술 조합의 우선 검증 순서

## 현재 채택 상태 · 2026-11-29

[회의 확정 근거](https://github.com/preon-team/preon/issues/36#issuecomment-7250323968). 직전 권장안에 따라 React/Vite·Fastify·PostgreSQL·Supabase Auth/Storage·ELI·SVG+DOM·모듈러 모놀리스·GitHub Actions를 로컬/CI 개발 기준으로 채택한다. 배정호가 기술 인수·후속 검증을 담당한다. 기존 검증 자산을 보존하고 변경 필요 시 Decision Request를 제출한다.

이 채택은 Lightsail·관리형 컨테이너·SES·AI 공급자 등 전체 후보 구성의 일괄 채택이 아니다. 운영 책임·비용·처리국·호스팅·실 AI 품질·복구 및 파일럿은 미검증/별도 승인 대상이다. #34 실제 착수 조건 확인과 새 PR의 병합 승인은 별개다. 아래 Draft/Proposed 문구는 과거 시점의 시험·판단 이력으로 보존한다.

**Accepted (로컬·CI 코어 기준 한정) · 2026-11-29.** 승인 근거는 위 사용자 회의안 확정 기록이다. 개별 승인자 서명·전자 승인을 추정하지 않는다. 기존 검증 책임은 배정호가 인수하며 이 ADR의 호스팅·운영 후보는 별도 결정 대상으로 유지한다. 제품 원장의 PD-001~102 및 팀 승인 상태는 [기존 원장](PRODUCT_DECISIONS.md)을 따른다. Refs [#30](https://github.com/preon-team/preon/issues/30), [#32](https://github.com/preon-team/preon/issues/32), [#33](https://github.com/preon-team/preon/issues/33).

## 배경과 결정 제안

네 명이 기업별 초대·서류·여정·AI 교육 초안을 운영해야 한다. 비용에 앞서 두 기업의 격리, 민감 객체 통제, 기존 세션 회수, 동시 요청 무결성, 승인된 자료만 송신, 과거 버전·이수 보존을 입증해야 한다. 사내 앱의 SSR 필요성, 팀의 인프라 운영 경험, 실제 고객의 처리국 조건은 미확인이다.

**B를 먼저 검증한다.** Vite 갤러리와 ELI를 유지하고 Fastify 모듈러 모놀리스에서 업무 쓰기와 인가를 담당한다. 관리형 PostgreSQL·Auth·비공개 Storage, 독립 파일 검사, PostgreSQL 작업자와 SES, 교체 가능한 생성 모델 어댑터를 조합한다. 서울 Lightsail의 단일 VM으로 시작할 때 낮은 고정비를 얻는 대신 팀에 패치·백업·장애 대응 책임이 생긴다.

**A를 차선으로 둔다.** 관리형 Render/Next.js + Supabase는 OS 운영 부담을 줄이고 스테이징 승격을 단순화한다. 싱가포르 처리 허용, ELI의 서버 렌더링 및 개인화 캐시 격리 시험, 예산 증가를 받아들일 수 있어야 한다. **C**는 Workers/D1/R2 + Cognito로 기존 배포 패턴과 낮은 사용량 비용을 활용하되, 한국 데이터 위치와 SQL 경합·정책의 입증 부담이 크다. [영역별 근거·점수](../04-engineering/TECH_STACK.md) · [월별 산식](../04-engineering/TECH_STACK_COSTS.md)

## 승인·재검토 조건

1. 시험 1~10의 환경·버전·관찰값·실패를 첨부하고 기업 격리, 회수 후 다운로드, 승인되지 않은 AI 전송, 이력·경합 조건을 모두 통과시킨다. Windows에서 확인한 UI 빌드와 SDK 로딩은 부분 근거다.
2. 기업의 허용 처리국·AI 자료 범위, OTP 운영 메일, 백업 복원과 삭제, 최초 보안 담당·장애 대응 및 월 예산을 팀이 검토한다. 공급자의 계약·유료 옵션이 필요한 사항은 파일럿 전 별도로 승인한다.
3. B의 보안 조건이 충족돼도 VM 운영 담당을 정할 수 없으면 A에 같은 시험을 적용한다. 국내 처리 의무가 있다면 A·C도 위치 근거부터 재평가한다. ELI 접근성 또는 공간 성능 미달은 해당 UI/렌더러만 재비교한다.
4. 팀이 채택 시 선택 조합·승인자·일자·잠금 버전·테스트 및 운영 근거를 이 ADR에 기록한다. 고객의 데이터 사용 승인과 기술 채택 승인은 각각 남긴다.

[아키텍처 책임과 실패 처리](../04-engineering/ARCHITECTURE.md) · [기능·비기능 수용 기준](../02-product/FEATURE_SPEC.md)


## 2026-11-28 검증 근거

합성 데이터의 Fastify·PostgreSQL 로컬 시험 17건과 Windows React/Vite 빌드를 통과했다. Auth·Storage의 실제 서비스와 Linux 배포는 추가 검증이 필요하다. 서울 Lightsail과 같은 애플리케이션을 사용하는 서울 ECS/Fargate를 배포 하위 선택지로 문서 비교했다. VM 운영 담당, 월 비용, 복구 목표 및 서비스 실측 결과를 채택 검토에 첨부한다. **상태는 Draft / Proposed다.** [시험 결과·재현 방법·배포 비교](../04-engineering/CORE_STACK_VALIDATION.md)

## Linux와 로컬 Supabase 통합 이후의 판단

Linux 단독 17개와 실제 로컬 Supabase 통합 22개를 통과했다. React/Vite·Fastify·PostgreSQL·ELI·SVG는 승인 심의와 상세 설계의 잠정 기준으로 사용할 수 있다. 서버는 요청 시점의 기업·객체 인가를 확인하며 HR 파일의 직접 서명 URL 발급은 채택 기준에서 제외한다. 관리형 Supabase의 조직·프로젝트 설정과 Supavisor·CDN·파일 회수, 운영 자격증명은 전용 스테이징에서 재현한다. AWS 배포, 모델 품질, 운영 복구는 상세 설계와 병행 가능하며 파일럿 이전에 승인한다. **상태는 Draft / Proposed다.** [통합 실행 증거와 단계별 관문](../04-engineering/SUPABASE_INTEGRATION_VALIDATION.md)
