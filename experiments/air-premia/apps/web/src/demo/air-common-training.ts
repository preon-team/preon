import type { LearningContent } from "./contracts";

type PracticeStep = LearningContent["steps"][number];

export const commonTrainingSources = {
  checkin: { title: "에어프레미아 탑승 수속", url: "https://www.airpremia.com/kr/ko/support/checkin/info" },
  airport: { title: "에어프레미아 인천공항 안내", url: "https://www.airpremia.com/a/ko/support/airport/webview/ICN" },
  changes: { title: "에어프레미아 항공교통이용자 서비스계획", url: "https://www.airpremia.com/kr/ko/airtrafic-user" },
  baggage: { title: "에어프레미아 피해구제 안내", url: "https://www.airpremia.com/a/ko/terms/damage-redress" },
  assistance: { title: "인천공항 셀프백드랍 이용 안내", url: "https://www.airport.kr/ap_ko/891/subview.do" },
} as const;

type TrainingCase = {
  title: string;
  context: string;
  source: keyof typeof commonTrainingSources;
  related: string;
  example: string;
  step: PracticeStep;
};

export const commonTrainingCases: readonly TrainingCase[] = [
  {
    title: "모바일 탑승권과 수하물 위탁",
    context: "출발층 안내 데스크입니다. 모바일 탑승권을 받은 고객이 위탁할 가방을 들고 “이미 체크인했는데 바로 탑승구로 가면 되나요?”라고 묻습니다.",
    source: "checkin",
    related: "OJT-01 · 요청 확인",
    example: "“탑승권은 발급되었지만 가방 위탁은 별도입니다. 오늘 운영 중인 위탁 위치와 마감 시간을 확인해 안내해 드리겠습니다.”",
    step: {
      id: "air-common-checkin",
      prompt: "고객에게 어떤 순서로 안내할까요?",
      contextCard: "모바일 탑승권 발급 완료 · 위탁할 가방 있음 · 당일 카운터 위치 확인 전",
      choices: [
        { id: "gate-direct", label: "탑승권이 있으니 가방을 들고 바로 탑승구로 가도록 안내한다.", correct: false, feedback: "탑승권 발급과 수하물 위탁은 별도예요. 가방을 위탁할지 확인한 뒤 동선을 안내하세요." },
        { id: "confirm-bag-drop", label: "탑승권 발급과 위탁은 별도임을 설명하고, 당일 위탁 위치와 마감 시간을 확인한다.", correct: true, feedback: "맞아요. 당일 위치를 확인하면 변경된 카운터로 잘못 안내하는 일을 줄일 수 있어요." },
        { id: "old-counter", label: "지난번에 이용한 카운터가 있으니 오늘도 그곳이라고 안내한다.", correct: false, feedback: "카운터는 바뀔 수 있어요. 항공사나 공항의 최신 안내를 먼저 확인하세요." },
      ],
    },
  },
  {
    title: "탑승구 변경 고객 안내",
    context: "가상 항공편 DEMO-701. 고객 탑승권에는 24번 탑승구가 적혀 있지만 15:20에 운영 담당이 30번 변경을 확인했습니다. 새 출발 시각은 아직 미정입니다.",
    source: "changes",
    related: "공유·보안 OJT · 변경 정보 기록",
    example: "내부 공유 예시: “DEMO-701 / 15:20 확인 / 탑승구 24 → 30 확정 / 출발 시각 미정 / 안내 데스크와 탑승구 담당자에 전달.”",
    step: {
      id: "air-common-gate",
      prompt: "공유할 내용으로 가장 알맞은 것은 무엇인가요?",
      contextCard: "확정: 탑승구 30번 · 미확정: 새 출발 시각",
      choices: [
        { id: "infer-time", label: "변경된 탑승구와 함께 예상 출발 시각을 확정된 것처럼 공지한다.", correct: false, feedback: "출발 시각은 아직 미정이에요. 탑승구와 시각의 확정 여부를 구분하세요." },
        { id: "wait-until-all", label: "출발 시각도 나오기 전까지 현재 탑승구 정보를 공유하지 않는다.", correct: false, feedback: "탑승구는 확인됐어요. 확정된 장소를 먼저 알리고 시간은 확인 중으로 남기세요." },
        { id: "share-confirmed", label: "편명·확인 시각·새 탑승구를 공유하고, 출발 시각은 확인 중이라고 구분한다.", correct: true, feedback: "맞아요. 안내 데스크와 탑승구가 같은 내용을 말할 수 있게 확정 정보와 미확정 정보를 나눠 기록하세요." },
      ],
    },
  },
  {
    title: "도움이 필요한 고객 연결",
    context: "휠체어 도움을 요청한 고객이 가방 위탁도 해야 한다고 합니다. 어느 쪽 창구로 안내해야 할지 확신이 없는 상황입니다.",
    source: "assistance",
    related: "요청·연락 OJT · 지원 요청 전달",
    example: "“이동과 수하물 위탁 중 어느 도움부터 필요하신가요? 이용 가능한 창구를 확인하고 담당 직원에게 연결해 드리겠습니다.”",
    step: {
      id: "air-common-assistance",
      prompt: "신입 직원이 먼저 할 일은 무엇인가요?",
      contextCard: "이동 지원 요청 있음 · 수하물 위탁 필요 · 셀프백드랍 이용 가능 여부 미확인",
      choices: [
        { id: "assist-handoff", label: "고객이 원하는 도움을 확인하고, 이용 가능한 창구와 지원 담당자에게 연결한다.", correct: true, feedback: "맞아요. 셀프백드랍에는 이용 제한이 있어요. 고객 요청을 먼저 듣고 지원 가능한 경로를 확인하세요." },
        { id: "assist-kiosk", label: "줄이 짧으니 먼저 셀프백드랍에 보내고 안 되면 돌아오라고 한다.", correct: false, feedback: "이용 가능 여부를 확인하기 전에 보내면 이동 부담이 커질 수 있어요." },
        { id: "assist-guess", label: "고객에게 필요한 지원을 묻지 않고 동행인에게 대신 결정하도록 한다.", correct: false, feedback: "고객 본인에게 필요한 지원을 먼저 확인하고 동행인 도움은 고객 요청에 따라 받아요." },
      ],
    },
  },
  {
    title: "수하물 미도착 문의 인계",
    context: "도착 고객이 가방을 받지 못했다고 문의합니다. 수하물표를 갖고 있지만 가방의 위치와 도착 시점은 확인되지 않았습니다.",
    source: "baggage",
    related: "OJT-27 · 업무 인계와 수신 확인",
    example: "내부 인계 예시: “가상 접수번호 B-04 / 수하물 미도착 / 담당 창구 연결 / 도착 시점 미확인 / 다음 담당자 응답 확인 요청.”",
    step: {
      id: "air-common-baggage",
      prompt: "고객에게 안내하고 인계할 때 어떻게 할까요?",
      contextCard: "수하물표 있음 · 수하물 위치 미확인 · 고객은 오늘 중 배송 가능 여부 문의",
      choices: [
        { id: "promise-delivery", label: "고객을 안심시키기 위해 오늘 중 배송된다고 약속한다.", correct: false, feedback: "위치와 배송 시점은 확인 전이에요. 확인되지 않은 처리 결과를 약속하지 마세요." },
        { id: "report-baggage", label: "수하물표를 준비하도록 안내해 공식 접수처로 연결하고, 확인된 사실과 남은 조치를 인계한다.", correct: true, feedback: "맞아요. 내부 기록에는 업무에 필요한 항목만 남기고, 후속 담당자가 접수했는지 확인하세요." },
        { id: "share-personal", label: "고객 정보와 수하물표 사진을 개인 단체 채팅에 올려 대신 확인해 달라고 한다.", correct: false, feedback: "고객 정보는 업무상 승인된 경로로만 다루세요. 공개 채팅에 수하물표나 연락처를 올리지 않아요." },
      ],
    },
  },
];
