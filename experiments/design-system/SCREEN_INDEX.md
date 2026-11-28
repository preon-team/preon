# PreOn 디자인 리뷰 v0.2

[PR #44](https://github.com/preon-team/preon/pull/44) · 비교 기준 59023ca394be8b67142bcf48a16ca804a98e3e60 · 가상 데이터

| 화면 | 역할 | 주요 검토 항목 | 이전 PC | 현재 PC | 이전 모바일 | 현재 모바일 |
|---|---|---|---|---|---|---|
| EM-03 · 나의 온보딩 여정 | Employee | 다음 행동·여정 지도·목록·잠금과 복습 | [EM-03-1280.png](screenshots/v0.1/EM-03-1280.png) | [EM-03-1280.png](screenshots/EM-03-1280.png) | [EM-03-390.png](screenshots/v0.1/EM-03-390.png) | [EM-03-390.png](screenshots/EM-03-390.png) |
| EM-05 · 오피스 탐험 | Employee | 안내도·실내 목적지·Guide 동행 | [EM-05-1280.png](screenshots/v0.1/EM-05-1280.png) | [EM-05-1280.png](screenshots/EM-05-1280.png) | [EM-05-390.png](screenshots/v0.1/EM-05-390.png) | [EM-05-390.png](screenshots/EM-05-390.png) |
| EM-13 · 팀의 협업 방식 | Employee | 협업 상황·선택·재시도·피드백 | [EM-13-1280.png](screenshots/v0.1/EM-13-1280.png) | [EM-13-1280.png](screenshots/EM-13-1280.png) | [EM-13-390.png](screenshots/v0.1/EM-13-390.png) | [EM-13-390.png](screenshots/EM-13-390.png) |
| EM-09 · 입사 서류 제출 | Employee | 서류별 기한·샘플 제출·보완 | [EM-09-1280.png](screenshots/v0.1/EM-09-1280.png) | [EM-09-1280.png](screenshots/EM-09-1280.png) | [EM-09-390.png](screenshots/v0.1/EM-09-390.png) | [EM-09-390.png](screenshots/EM-09-390.png) |
| CA-01 · 온보딩 현황 | Company Admin | 검수 대기 건과 우선 조치 | [CA-01-1280.png](screenshots/v0.1/CA-01-1280.png) | [CA-01-1280.png](screenshots/CA-01-1280.png) | [CA-01-390.png](screenshots/v0.1/CA-01-390.png) | [CA-01-390.png](screenshots/CA-01-390.png) |
| CA-13 · 여정 및 미션 편집 | Company Admin | 미션 선택·조건·필수 수·배정 버전 | [CA-13-1280.png](screenshots/v0.1/CA-13-1280.png) | [CA-13-1280.png](screenshots/CA-13-1280.png) | [CA-13-390.png](screenshots/v0.1/CA-13-390.png) | [CA-13-390.png](screenshots/CA-13-390.png) |
| CA-16 · 교육 콘텐츠 제작실 | Company Admin | 자료에서 초안 편집·승인·게시 | [CA-16-1280.png](screenshots/v0.1/CA-16-1280.png) | [CA-16-1280.png](screenshots/CA-16-1280.png) | [CA-16-390.png](screenshots/v0.1/CA-16-390.png) | [CA-16-390.png](screenshots/CA-16-390.png) |
| CA-02 · 입사자 및 서류 관리 | Company Admin | 입사자별 서류·검수 상세·보완·승인 | [CA-02-1280.png](screenshots/v0.1/CA-02-1280.png) | [CA-02-1280.png](screenshots/CA-02-1280.png) | [CA-02-390.png](screenshots/v0.1/CA-02-390.png) | [CA-02-390.png](screenshots/CA-02-390.png) |
| PA-01 · 기업 관리 대시보드 | PreOn Admin | 전체 기업 상태와 설정 진입 | [PA-01-1280.png](screenshots/v0.1/PA-01-1280.png) | [PA-01-1280.png](screenshots/PA-01-1280.png) | [PA-01-390.png](screenshots/v0.1/PA-01-390.png) | [PA-01-390.png](screenshots/PA-01-390.png) |
| PA-03 · 브랜드 및 모듈 설정 | PreOn Admin | 선택 기업의 브랜드·모듈과 적용 범위 | [PA-03-1280.png](screenshots/v0.1/PA-03-1280.png) | [PA-03-1280.png](screenshots/PA-03-1280.png) | [PA-03-390.png](screenshots/v0.1/PA-03-390.png) | [PA-03-390.png](screenshots/PA-03-390.png) |
| gallery · 디자인 시스템 갤러리 | 공통 | 세 역할 축소 화면·공통 및 전용 컴포넌트 | [gallery-1280.png](screenshots/v0.1/gallery-1280.png) | [gallery-1280.png](screenshots/gallery-1280.png) | [gallery-390.png](screenshots/v0.1/gallery-390.png) | [gallery-390.png](screenshots/gallery-390.png) |

## 주요 상태

- [필수 미션 완료](screenshots/states/EM-03-completed.png)
- [잠긴 선택 미션](screenshots/states/EM-03-locked.png)
- [동의 후 동행](screenshots/states/EM-05-guided.png)
- [동행 중단](screenshots/states/EM-05-stopped.png)
- [서류 보완과 재제출](screenshots/states/EM-09-correction.png)
- [오답 피드백](screenshots/states/EM-13-retry.png)
- [서류 검수 상세](screenshots/states/CA-02-review.png)
- [필수 0개 게시 차단](screenshots/states/CA-13-blocked.png)
- [승인 후 게시 대기](screenshots/states/CA-16-approved.png)
- [버튼 키보드 포커스](screenshots/states/gallery-focus.png)
- [버튼 호버](screenshots/states/gallery-hover.png)

[검증 결과](VERIFICATION.md) · [디자인 방향](DESIGN.md) · [문구](UX-WRITING.md) · [아이콘](ICON.md) · [구현·예시 구분 및 요구사항](../../docs/03-design/DESIGN_SYSTEM.md)
