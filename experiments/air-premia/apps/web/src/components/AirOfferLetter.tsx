import { useState, type FormEvent, type ReactNode } from "react";
import type { PreboardingConfig, SyntheticHire } from "../demo/contracts";
import { formatKoreanDate } from "../demo/helpers";
import { AirBrand } from "./AirBrand";
import { OfferSignaturePad } from "./OfferSignaturePad";

type TermsRow = readonly [string, ReactNode];

function resolveDepartmentProfile(hire: SyntheticHire, config: PreboardingConfig) {
  return {
    workplace: `${hire.department} · ${config.firstDayLocation}`,
    duties: hire.department === "공항 여객서비스"
      ? "체크인·탑승 지원, 출발 시각과 탑승구 변경 안내, 고객 요청 확인 및 유관 부서 인계"
      : `${hire.department} ${hire.roleTitle} · 상세 업무는 소속팀에서 안내합니다.`,
  };
}

function TermsSection({
  title,
  rows,
}: {
  title: string;
  rows: readonly TermsRow[];
}) {
  return (
    <section className="gc-offer-terms-section">
      <h2>{title}</h2>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function AirOfferLetter({
  hire,
  config,
  pending,
  error,
  onSave,
}: {
  hire: SyntheticHire;
  config: PreboardingConfig;
  pending: boolean;
  error: string | null;
  onSave: (signature: string) => Promise<void>;
}) {
  const deptProfile = resolveDepartmentProfile(hire, config);
  return (
    <article className="gc-offer-paper" aria-labelledby="gc-offer-title">
      <header className="gc-offer-masthead">
        <AirBrand />
        <div>
          <strong>신규 입사자 채용 안내</strong>
          <span>에어프레미아 · 피플팀</span>
        </div>
      </header>

      <div className="gc-offer-heading">
        <h1 id="gc-offer-title">입사 제안 및 근로조건 안내서</h1>
        <p>입사 예정 직무와 주요 근로조건을 다음과 같이 안내합니다.</p>
      </div>
      <dl className="gc-offer-reference">
        <div>
          <dt>수신</dt>
          <dd>{hire.name} 님</dd>
        </div>
        <div>
          <dt>지원자 번호</dt>
          <dd>{hire.code}</dd>
        </div>
        <div>
          <dt>입사 예정일</dt>
          <dd>
            {hire.startDate.slice(0, 4)}년 {formatKoreanDate(hire.startDate)}
          </dd>
        </div>
      </dl>

      <TermsSection
        title="제1항 입사 및 담당 직무"
        rows={[
          ["입사 형태", hire.offerSummary],
          ["소속·근무지", deptProfile.workplace],
          ["주요 담당 업무", deptProfile.duties],
        ]}
      />
      <TermsSection
        title="제2항 근로시간 및 복무"
        rows={[
          [
            "소정근로일·시간",
            "배정 근무표 및 개별 근로계약에 따릅니다. 공항 현장 직무는 출근 전 근무조를 확인합니다.",
          ],
          ["휴게시간", "근무조 운영 기준과 개별 근로계약에 따라 안내합니다."],
          [
            "휴무 및 휴일",
            "배정 근무표와 회사 복무 기준에 따라 안내합니다.",
          ],
          [
            "연차유급휴가",
            "부여 기준과 신청 절차는 입사 시 피플팀에서 안내합니다.",
          ],
        ]}
      />
      <TermsSection
        title="제3항 보수 및 지급"
        rows={[
          ["기본급", "개별 입사 제안 및 근로계약에서 확인합니다."],
          [
            "산정 기준",
            "개별 채용 제안과 근로계약에 명시된 보수 기준을 확인합니다.",
          ],
          [
            "지급일·지급 방법",
            "지급일은 개별 근로계약에서 확인하며 급여 계좌 등록은 피플팀이 안내합니다.",
          ],
          [
            "공제·수당",
            "세금 및 적용되는 법정 부담금을 공제합니다. 연장근로 등 수당의 적용과 산정은 관계 법령 및 보수 규정에 따릅니다.",
          ],
        ]}
      />
      <TermsSection
        title="제4항 입사 절차 및 문의"
        rows={[
          [
            "첫 출근 등록",
            `입사 예정일 ${config.firstDayTime} · ${config.firstDayLocation}`,
          ],
          [
            "후속 절차",
            "입사 서류 확인 후 별도 계약 절차를 안내합니다. 첫 출근 때 사원증 발급, 출입 절차, 업무 계정과 근무표 확인 방법을 안내받습니다.",
          ],
          ["담당 안내", `에어프레미아 ${hire.hrContactName}`],
        ]}
      />

      <footer
        className="gc-offer-attestation"
        aria-labelledby="gc-offer-sign-title"
      >
        <p className="gc-offer-legal">
          이 서명은 입사 제안을 수락한다는 확인이에요. 구체적인 보수와 근무
          조건은 개별 근로계약에서 정하며, 근로계약은 피플팀 안내에 따라
          별도로 체결해요.
        </p>
        <div className="gc-offer-sign-block">
          <div className="gc-offer-sign-head">
            <div>
              <h2 id="gc-offer-sign-title">입사 제안 수락 서명</h2>
              <p>
                수신인 <strong>{hire.name}</strong>
              </p>
            </div>
            {hire.offerAccepted && (
              <span className="pill pill-success">수락 완료</span>
            )}
          </div>
          {hire.offerAccepted ? (
            <div className="gc-offer-saved" role="status">
              <p>
                {hire.offerSignatureName ?? hire.name}님이{" "}
                <strong>{hire.offerAcceptedAt}</strong>에 입사 제안을 수락했어요.
                이 안내서는 언제든 다시 열어 볼 수 있어요.
              </p>
            </div>
          ) : (
            <SignatureForm
              key={hire.id}
              pending={pending}
              error={error}
              onSave={onSave}
            />
          )}
        </div>
      </footer>
    </article>
  );
}

function SignatureForm({
  pending,
  error,
  onSave,
}: {
  pending: boolean;
  error: string | null;
  onSave: (signature: string) => Promise<void>;
}) {
  const [signature, setSignature] = useState<string | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signature && acknowledged && !pending) void onSave(signature);
  }

  return (
    <form className="gc-offer-sign-form" onSubmit={submit}>
      <OfferSignaturePad onChange={setSignature} />
      <label className="gc-offer-acknowledge">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(event) => setAcknowledged(event.target.checked)}
        />
        <span>위 입사 제안과 근로조건 안내를 확인했고, 입사 제안을 수락합니다.</span>
      </label>
      {error && (
        <p className="gc-signature-error" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        className="btn btn-primary"
        disabled={!acknowledged || !signature || pending}
      >
        {pending ? "저장 중…" : "서명하고 입사 제안 수락"}
      </button>
    </form>
  );
}
