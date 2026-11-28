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

정상 종료 시 임시 PostgreSQL 클러스터를 정리한다. 경합 테스트의 실패 메시지 `No observable PostgreSQL lock wait`는 요청의 선후 관계를 데이터베이스에서 관찰하지 못했음을 뜻한다. 해당 테스트는 HTTP 판정값만으로 통과하지 않는다. Node 테스트 이름 01~11 중 제안 04는 여섯 순서, 서류 05는 두 순서를 실행하므로 정상 결과는 **17 tests, 17 pass, 0 fail**이다.

| 파일 | 검증 역할 |
| --- | --- |
| `database.mjs`, `schema.sql` | 실제 PostgreSQL, 트랜잭션별 기업 문맥, RLS, 역할 권한, 합성 감사 |
| `api.mjs`, `fixtures.mjs` | Fastify의 제한 세션·인가·업무 상태 처리와 메모리 파일·활동·초대 자료 |
| `worker.mjs` | 교육자료 승인 재검증, PostgreSQL의 작업 소유권·재시도, 모의 송신 |
| `validation.test.mjs` | 정상·차단·실패 후 복구와 실제 DB 잠금·행 결과를 검증 |

이 실행은 로컬 애플리케이션의 권한·트랜잭션 설계 증거다. 초대 증명과 파일 접근은 합성 어댑터이고, React 갤러리는 독립 빌드로 확인했다. Supabase Auth·Storage, 메일, Linux 이미지 및 AWS 배포 재현은 [후속 시험 표](../../docs/04-engineering/CORE_STACK_VALIDATION.md#채택-전-남은-검증)에서 추적한다.
