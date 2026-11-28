# PreOn

AI 기반 프리보딩·온보딩 서비스의 제품 개발 협업 저장소입니다. 기존 v0.3은 실험 프로토타입입니다. 현재 통합 요구사항과 MVP 범위는 [PR #47](https://github.com/preon-team/preon/pull/47)에 기록되어 있으며 팀 승인 대기입니다.

## 작업 시작

[AGENTS.md](AGENTS.md)의 공통 작업 규칙을 읽고, [프로젝트 현황과 인계](docs/00-project/PROJECT_OVERVIEW.md)에서 기준 브랜치·커밋과 진행 중인 Issue·PR을 확인합니다. 사용하는 계정이나 AI 도구를 바꾸는 경우 [도구별 시작 방법](docs/00-project/PROJECT_OVERVIEW.md#다른-계정이나-ai-도구에서-이어가기)을 참고합니다.

[워크플로](docs/00-project/GITHUB_WORKFLOW.md) · [로드맵](docs/00-project/ROADMAP.md) · [PRD](docs/02-product/PRD.md) · [GitHub Project](https://github.com/orgs/preon-team/projects/2)

## 실험 코드와 재현 방법

| 실험 | 실행 및 자료 |
| --- | --- |
| [핵심 스택 검증](experiments/core-stack-validation/README.md) | 해당 폴더에서 `npm version`으로 npm이 사용하는 Node.js 24.22.3 및 npm 11.6.1을 확인하고, `npm ci --engine-strict`, `npm test`를 실행합니다. Windows의 비ASCII 경로에서는 실험 README의 별도 절차를 따릅니다. 실제 로컬 Supabase 통합은 Docker 호환 런타임과 Supabase CLI 2.108.0이 필요합니다. [통합 실행 절차](experiments/core-stack-validation/README.md#실제-supabase-서비스와-함께-재현) · [CI 워크플로](.github/workflows/core-stack-validation.yml) |
| [디자인 시스템 갤러리](experiments/design-system/README.md) | 해당 폴더에서 `npm ci`, `npm run dev`로 미리보기를 엽니다. 브라우저 검증 절차는 실험 README를 따릅니다. [디자인 문서](docs/03-design/DESIGN_SYSTEM.md) · [리뷰 스크린샷](experiments/design-system/screenshots/) |
| [ELI 및 2.5D 인터랙션](experiments/interaction/README.md) | 해당 폴더의 README에서 빌드·Chrome 테스트와 공간 데모 실행 방법을 확인합니다. [공간 검증 보고서](docs/04-engineering/VIRTUAL_SPACE_FEASIBILITY_REPORT.md) |

현재 실행 가능한 개발 환경은 위 표의 실험별 환경입니다. 실험은 합성 데이터로 재현합니다. 배포·호스팅 검증 상태는 [기술 검증 보고서](docs/04-engineering/SUPABASE_INTEGRATION_VALIDATION.md)에 기록합니다. 기존 프로토타입의 출처와 재사용 범위는 [자산 인벤토리](docs/04-engineering/LEGACY_ASSET_INVENTORY.md)와 [비공개 프로토타입 저장소](https://github.com/preon-team/preon-prototype)를 확인합니다.
