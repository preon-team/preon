# PreOn Core 로컬 개발 환경 및 Worktree 가이드 (`W0` 1단계)

- **적용 기준**: [ADR-001](../06-decisions/ADR-001-core-stack.md) (`Accepted · 로컬·CI 코어 기준 한정`), [DEV_READINESS_REVIEW.md](DEV_READINESS_REVIEW.md), [Issue #34 로컬/CI `GO`](https://github.com/preon-team/preon/issues/34#issuecomment-7250591124)
- **범위**: 루트 npm workspaces(`packages/shared`, `apps/api`, `apps/web`) 초기화, 로컬 빌드·타입체크·린트·단위 테스트 재현 및 루트 제품 Linux CI([`product-ci.yml`](../../.github/workflows/product-ci.yml)) 실행 기준.
- **범위 외(후속 단계)**: PostgreSQL 초기 마이그레이션·비소유자 역할·RLS(`W0` 2단계), 합성 시드 및 DB/RLS Linux CI 잡 통합(`W0` 3단계 2부 `W0-3B`), 격리 호스팅 스테이징·유료 인프라·외부 AI 실자료 송신·파일럿(별도 승인 필요), 기존 `experiments/` 격리 실험 일괄 전환 금지.

---

## 1. 런타임 및 사전 요구 사항

- **Node.js**: `24.22.3` (`.nvmrc` 및 루트 `package.json` `engines` 고정)
- **npm**: `11.6.1`
- **설치 원칙**: 공식 검증 환경(Linux CI 및 Node `24.22.3` 로컬)에서는 `npm ci --engine-strict`로 잠금 파일과 엔진 일치를 강제합니다.
- **Windows 참고**:
  - PowerShell 실행 정책으로 `npm` 스크립트가 차단되는 경우 `npm.cmd`를 사용합니다.
  - 비ASCII(한글) 경로에서 일부 네이티브 도구·임베디드 DB가 오류를 일으킬 수 있으며, 공식 회귀 판정은 Linux `ubuntu-24.04` + Node `24.22.3` CI 기준을 따릅니다.

---

## 2. 워크스페이스 구조

```text
.
├── package.json              # 루트 npm workspaces · 공통 스크립트 · Node 24.22.3 고정
├── package-lock.json         # 잠금 파일 (단일 공유 PR 관리)
├── tsconfig.base.json        # strict / noUncheckedIndexedAccess / exactOptionalPropertyTypes
├── eslint.config.mjs         # ESLint 10 + typescript-eslint 8 공통 규칙
├── .prettierrc.json          # Prettier 3 포맷 규칙
├── .nvmrc                    # 24.22.3
├── .env.example              # 로컬 합성 자리표시자 전용 (실 비밀값 커밋 금지)
├── packages/shared/          # @preon/shared — Zod 스키마·공통 API 오류/헬스 계약
├── apps/api/                 # @preon/api — Fastify 모듈러 모놀리스 부트스트랩 및 inject 테스트
├── apps/web/                 # @preon/web — React 19 + Vite 8 + Router + Query 셸
└── experiments/              # 기존 격리 실험 (독립 유지, 본 워크스페이스에 포함하지 않음)
```

---

## 3. 독립 Worktree 생성 및 검증 명령

모든 새 작업은 `main`에 직접 커밋하지 않고 독립 브랜치·worktree에서 진행합니다.

```bash
git fetch origin main
git worktree add -b feat/<issue-no>-<short-name> ../preon-<short-name> origin/main
cd ../preon-<short-name>
cp .env.example .env
```

> **비밀·데이터 규칙**: `.env`는 `.gitignore`로 제외됩니다. 로컬·CI에서는 100% 합성 데이터와 자리표시자만 사용하며, 실제 개인정보·운영 키·`service_role` 키·`PR #40`은 절대 투입하지 않습니다.

### 루트 검증 명령

```bash
# Node 24.22.3 환경
npm ci --engine-strict
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
npm audit --audit-level=moderate
```

### 로컬 개발 서버 실행

```bash
# 터미널 1: API 서버 (기본 http://127.0.0.1:4000, GET /api/v1/health)
npm run dev:api

# 터미널 2: Web 개발 서버 (기본 http://127.0.0.1:5173, /api -> 127.0.0.1:4000 프록시)
npm run dev:web
```

---

## 4. 기존 격리 실험(`experiments/`)과의 관계

- `experiments/design-system/`과 `experiments/core-stack-validation/`은 각 디렉터리의 자체 `package.json`·`package-lock.json`을 유지하며 루트 `workspaces`에 포함하지 않습니다.
- 기존 `experiments/` 회귀 검증은 각 디렉터리에서 기존 절차대로 독립 실행합니다.

---

## 5. 루트 제품 Linux CI (`.github/workflows/product-ci.yml`)

- **실행 환경 및 트리거**: GitHub Actions `ubuntu-24.04`, `permissions: contents: read`, `persist-credentials: false`, Actions SHA 고정. `pull_request` 및 `push(main)`에 경로 필터를 두지 않고 항상 실행하여 `.env` 계열 단독 PR 우회와 향후 `required_status_checks` 지정 시 path-filter로 인한 `skipped`/`pending` 문제를 방지합니다.
- **고정 도구체인 검증**: `root-workspace-linux`와 `dependency-audit` 두 잡 모두 `.nvmrc`(`24.22.3`)와 루트 `package.json` `packageManager`(`npm@11.6.1`)를 읽어 `npm@11.6.1`을 명시 설치하고, `node -v`와 `npm -v`가 일치하지 않으면 즉시 실패 처리합니다.
- **검증 잡**:
  - `env-filename-guard`: `git ls-files` 기준 추적된 `.env` 계열 파일명 차단 가드(`.env.example`만 예외 허용). 이 가드는 **파일명 검사**이며 `.env.example`이나 다른 소스·문서 내부의 비밀값 문자열을 스캔하지 않습니다.
  - `root-workspace-linux`: 도구체인 고정 검증(`v24.22.3` / `11.6.1`) → `npm ci --engine-strict` → `npm run typecheck` → `npm run lint` → `npm run format:check` → `npm test` → `npm run build`
  - `dependency-audit`: 도구체인 고정 검증(`v24.22.3` / `11.6.1`) → `npm audit --audit-level=moderate`
- **격리 및 순차 확장**: 기존 실험용 [`.github/workflows/core-stack-validation.yml`](../../.github/workflows/core-stack-validation.yml)과 분리해 운영하며, `W0` 2단계(`db/migrations/**`) 병합 후 `W0-3B`에서 합성 시드 및 DB/RLS/로컬 Supabase CI 잡을 순차 연결합니다.
