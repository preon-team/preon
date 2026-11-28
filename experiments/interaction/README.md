# PreOn 상호작용 기술 검증

가상 기업 솔숲과 물결의 독립적인 브랜드와 환영 교육을 확인하는 로컬 실험이다. 설치 위치는 이 디렉터리다.

## 실행

Node 24.22.3과 npm, 자동 브라우저 검사에는 데스크톱 Chrome이 필요하다. 다른 Chromium 실행 파일은 환경 변수 `CHROMIUM_PATH`로 지정할 수 있다.

```sh
npm ci
npm run build
npm test
npm run dev
```

브라우저에서 [로컬 데모](http://127.0.0.1:4179)를 연다. 종료는 Ctrl+C다. 진행 기록은 현재 브라우저의 가상 기업별 localStorage에만 저장한다.

1. 지도에서 바닥을 누르거나 ‘동료 NPC 이동’을 선택하고 도착 후 대화한다.
2. ‘Guide 동행 요청’에서 취소하거나 동의한다. 이동 중에는 중단하거나 다른 목적지를 클릭할 수 있다.
3. 게시판 도착 후 교육을 열어 ‘학습 확인’을 누르고 여정 지도의 완료 표시를 확인한다.
4. 가상 기업을 바꿔 로고·색상과 독립적인 초기 진도를 확인한다. 공간 사용을 끄고 일반 화면에서 같은 교육을 열어 완료한다.

[ELI 검증](../../docs/04-engineering/ELI_FEASIBILITY_REPORT.md) · [공간 검증](../../docs/04-engineering/VIRTUAL_SPACE_FEASIBILITY_REPORT.md)
