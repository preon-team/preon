# PreOn Core 로컬 기술 검증

[검증 결과와 남은 채택 조건](../../docs/04-engineering/CORE_STACK_VALIDATION.md)

Node.js **24.22.3**, npm **11.6.1**과 잠금 파일을 사용한다. 시험이 파일시스템의 임시 폴더에 PostgreSQL **17.12** 인스턴스를 생성하고 루프백의 임시 포트에 바인딩한다. 실행 시 역할 비밀번호와 합성 세션 토큰을 생성하며 DB 연결 문자열이나 공급자 키가 필요 없다. 관리자 역할은 스키마·합성 자료 준비 및 관찰용이며 API와 작업자는 각각 별도 비소유자 역할이다.

저장소 루트에서 실행한다.

```sh
cd experiments/core-stack-validation
node --version
npm --version
npm ci --engine-strict
npm test
```

Windows에서는 PostgreSQL 실행 파일·데이터 디렉터리의 상위 경로에 비ASCII 문자가 있으면 PostgreSQL 초기화가 실패할 수 있다. 이 경우 이 실험의 **소스와 잠금 파일만** ASCII 경로에 복사해 그 폴더에서 다시 설치한다. `PREON_PG_TEMP`에는 기존 ASCII 쓰기 가능 폴더를 지정한다. 저장소 루트에서 시작하는 PowerShell 예시는 다음과 같다. Node 24.22.3과 npm 11.6.1이 PATH에서 선택되어야 한다.

```powershell
$labPath = Join-Path $env:PUBLIC ('preon-replay-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $labPath | Out-Null
Copy-Item -Path 'experiments/core-stack-validation/*.mjs','experiments/core-stack-validation/schema.sql','experiments/core-stack-validation/package*.json' -Destination $labPath
Set-Location -LiteralPath $labPath
$env:PREON_PG_TEMP = $labPath
npm ci --engine-strict
if ($LASTEXITCODE -eq 0) { npm test }
```

정상 종료 시 임시 PostgreSQL 클러스터를 정리한다. 경합 테스트의 실패 메시지 `No observable PostgreSQL lock wait`는 요청의 선후 관계를 데이터베이스에서 관찰하지 못했음을 뜻한다. 해당 테스트는 HTTP 판정값만으로 통과하지 않는다. Node 테스트 이름 01~11 중 제안 04는 여섯 순서, 서류 05는 두 순서를 실행하므로 기존 17건과 풀 종료 회귀 1건을 더해 정상 결과는 **18 tests, 18 pass, 0 fail**이다.

| 파일 | 검증 역할 |
| --- | --- |
| `database.mjs`, `schema.sql` | 실제 PostgreSQL, 트랜잭션별 기업 문맥, RLS, 역할 권한, 합성 감사 |
| `api.mjs`, `fixtures.mjs` | Fastify의 제한 세션·인가·업무 상태 처리와 메모리 파일·활동·초대 자료 |
| `worker.mjs` | 교육자료 승인 재검증, PostgreSQL의 작업 소유권·재시도, 모의 송신 |
| `validation.test.mjs` | 정상·차단·실패 후 복구와 실제 DB 잠금·행 결과를 검증 |

이 실행은 로컬 애플리케이션의 권한·트랜잭션 설계 증거다. 초대 증명과 파일 접근은 합성 어댑터이고, React 갤러리는 독립 빌드로 확인했다. Supabase Auth·Storage, 메일, Linux 이미지 및 AWS 배포 재현은 [후속 시험 표](../../docs/04-engineering/CORE_STACK_VALIDATION.md#채택-전-남은-검증)에서 추적한다.

## 실제 Supabase 서비스와 함께 재현

CI의 `linux-regression`은 기존 17개, 풀 종료 회귀 1개와 갤러리 빌드를 실행한다. `local-supabase`는 전용 Ubuntu 러너에서 CLI **2.108.0**을 실행한다. 같은 17개를 CLI의 PostgreSQL, 실제 Auth JWT로 인증한 일반 사용자, 실제 private Storage에 연결해 다시 실행하고 풀 종료 회귀 1개와 공급자 통합 5개까지 총 23개를 실행한다. 제안 경합 회귀의 제한 세션과 AI 수신자는 기존 합성 fixture이며, 실제 초대 메일과 제한 세션 교환은 추가 시험에서 확인한다.

Docker 호환 런타임이 있는 **별도 일회용 체크아웃**에서 아래 Bash 명령을 실행한다. 프로젝트 ID는 `preon-core-integration`, 포트는 API 55321, DB 55322, Mailpit 55324다. 시험은 해당 루프백 주소만 받으며 실험 스키마가 아직 없는 새 인스턴스를 요구한다. 메일은 Mailpit으로 전달하고 계정은 예약된 `example.test` 주소만 사용한다.

```bash
cd experiments/core-stack-validation
npm ci --engine-strict
npx --yes supabase@2.108.0 start \
  --exclude studio,realtime,edge-runtime,logflare,vector,postgres-meta,supavisor > /dev/null
set -o pipefail
npx --yes supabase@2.108.0 status --output json | node run-supabase.mjs
```

전용 실험 스택만 종료할 때 `npx --yes supabase@2.108.0 stop --no-backup`을 실행한다. 이 명령은 해당 실험 DB 데이터를 폐기한다. 다음 실행에는 새 스택이 필요하다. 상태 JSON에는 로컬 테스트 키가 있으므로 그대로 출력·공유하지 않는다. 검증 스택의 Mailpit 템플릿과 서비스 키는 합성 데이터 검증용이다. [현재 채택 판단과 남은 시험](../../docs/04-engineering/SUPABASE_INTEGRATION_VALIDATION.md)

## 연결 정리 순서

테스트 본문이 요청·작업을 기다리고 트랜잭션은 클라이언트를 반환한다. 각 테스트의 Fastify를 닫은 뒤 전역 정리에서 연결 풀을 종료하고, 등록된 모든 연결의 `remove`를 기다린 다음 PostgreSQL을 끝낸다. 잠금 파일의 `pg-pool`은 내부 클라이언트 목록이 비면 `pool.end()`를 완료할 수 있다. 실제 `client.end()` 콜백이 뒤늦게 실행되면 이전 방식에서는 서버 종료 신호가 아직 닫히지 않은 소켓에 도착할 수 있었다. 회귀 시험은 `pool.end()`가 먼저 완료되고 두 연결이 따로 제거되는 경우를 확인한다. 정리 시간 초과와 예기치 않은 연결 오류는 CI 실패로 기록한다. [누적 병합 전 실패 로그](https://github.com/preon-team/preon/actions/runs/46114587093/job/140885444599) · [pg 풀 이벤트](https://node-postgres.com/apis/pool#events)
