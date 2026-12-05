import { useState, type FormEvent, type ReactNode } from "react";
import {
  AIR_PREMIA_BENEFITS,
  AIR_PREMIA_JOB_PROFILES,
} from "../demo/air-premia-content";
import type { PreboardingConfig, SyntheticHire } from "../demo/contracts";
import { formatKoreanDate } from "../demo/helpers";
import { AirBrand } from "./AirBrand";

type TermsRow = readonly [string, ReactNode];

function resolveJobProfile(hire: SyntheticHire, config: PreboardingConfig) {
  const isHrOps =
    hire.department === "인사팀" &&
    hire.roleTitle.toLowerCase().includes("hr operations");
  if (isHrOps) {
    return {
      intro: AIR_PREMIA_JOB_PROFILES.hrOperations.intro,
      dutyGroups: AIR_PREMIA_JOB_PROFILES.hrOperations.dutyGroups,
      workplace: "서울특별시 강서구 공항대로 248",
    };
  }
  return {
    intro: config.teamIntroSummary,
    dutyGroups: config.teamDuties.map((duty) => ({
      title: duty.title,
      items: [duty.detail],
    })),
    workplace: config.firstDayLocation,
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
  const profile = resolveJobProfile(hire, config);
  const startDateFormatted = `${hire.startDate.slice(0, 4)}년 ${formatKoreanDate(hire.startDate)}`;

  return (
    <article className="gc-offer-paper" aria-labelledby="gc-offer-title">
      <header className="gc-offer-masthead">
        <AirBrand />
        <div>
          <strong>신규 입사자 입사 제안 안내</strong>
          <span>에어프레미아 · {hire.department}</span>
        </div>
      </header>

      <div className="gc-offer-heading">
        <h1 id="gc-offer-title">입사 제안 및 직무 안내</h1>
        <p>{profile.intro}</p>
      </div>

      <dl className="gc-offer-reference">
        <div>
          <dt>수신</dt>
          <dd>{hire.name} 님</dd>
        </div>
        <div>
          <dt>소속 · 직무</dt>
          <dd>
            {hire.department} · {hire.roleTitle}
          </dd>
        </div>
        <div>
          <dt>입사 예정일</dt>
          <dd>{startDateFormatted}</dd>
        </div>
      </dl>

      <section className="gc-offer-terms-section" aria-labelledby="apb-duties-title">
        <h2 id="apb-duties-title">주요 담당 업무</h2>
        <div className="apb-duty-groups">
          {profile.dutyGroups.map((group) => (
            <article key={group.title} className="apb-duty-card">
              <h3>{group.title}</h3>
              <ul>
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <TermsSection
        title="근무조건 안내"
        rows={[
          ["고용형태", "정규직"],
          ["소속", `${hire.department} (${hire.roleTitle})`],
          ["근무지", profile.workplace],
          ["입사일", startDateFormatted],
          ["급여", "입사 제안 시 개별 협의된 조건"],
          ["수습기간", "개별 입사 조건에 따름"],
          ["근무시간", "회사 및 소속 직무의 근무 기준에 따름"],
          ["입사 담당", `에어프레미아 ${hire.hrContactName}`],
        ]}
      />

      <section className="gc-offer-terms-section" aria-labelledby="apb-benefits-title">
        <h2 id="apb-benefits-title">주요 복리후생</h2>
        <div className="apb-benefits-grid">
          {AIR_PREMIA_BENEFITS.items.map((benefit) => (
            <article key={benefit.title} className="apb-benefit-item">
              <strong>{benefit.title}</strong>
              <p>{benefit.description}</p>
            </article>
          ))}
        </div>
        <p className="apb-benefits-note">{AIR_PREMIA_BENEFITS.footnote}</p>
      </section>

      <footer
        className="gc-offer-attestation"
        aria-labelledby="gc-offer-sign-title"
      >
        <p className="gc-offer-legal">
          이 서명은 입사 제안을 수락한다는 확인 절차입니다. 세부 보수 및 근로조건은
          개별 근로계약에서 정하며, 근로계약은 담당자의 안내에 따라 별도로 체결합니다.
        </p>
        <div className="gc-offer-sign-block">
          <div className="gc-offer-sign-head">
            <div>
              <h2 id="gc-offer-sign-title">입사 제안 수락 확인</h2>
              <p>
                수신인 <strong>{hire.name}</strong> ({hire.code})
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
            <SyntheticSignatureForm
              key={hire.id}
              hireName={hire.name}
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

function SyntheticSignatureForm({
  hireName,
  pending,
  error,
  onSave,
}: {
  hireName: string;
  pending: boolean;
  error: string | null;
  onSave: (signature: string) => Promise<void>;
}) {
  const [signed, setSigned] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signed && acknowledged && !pending) void onSave(hireName);
  }

  return (
    <form className="gc-offer-sign-form" onSubmit={submit}>
      <div className="gc-signature apb-synth-sign">
        <div className="gc-signature-heading">
          <strong>입사자 이름 서명 확인</strong>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setSigned((prev) => !prev)}
            disabled={pending}
          >
            {signed ? "초기화" : `${hireName} 서명 적용`}
          </button>
        </div>
        <p className="apb-synth-sign-hint">
          개인정보 보호를 위해 별도 자필 이미지 대신 입사자 이름 확인 서명을 사용합니다.
        </p>
        <button
          type="button"
          className={`gc-signature-paper apb-synth-sign-box${signed ? " is-signed" : ""}`}
          onClick={() => setSigned(true)}
          aria-pressed={signed}
          aria-label={`${hireName} 확인 서명 적용`}
        >
          {signed ? (
            <span className="apb-synth-sign-mark">{hireName}</span>
          ) : (
            <span>여기를 눌러 {hireName} 확인 서명을 적용하세요</span>
          )}
        </button>
        <span className="gc-signature-status" role="status">
          {signed ? `${hireName} 확인 서명이 적용됐어요.` : "서명 확인 대기"}
        </span>
      </div>
      <label className="gc-offer-acknowledge">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(event) => setAcknowledged(event.target.checked)}
        />
        <span>위 입사 제안과 직무·근무조건 안내를 확인했고, 입사 제안을 수락합니다.</span>
      </label>
      {error && (
        <p className="gc-signature-error" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        className="btn btn-primary"
        disabled={!acknowledged || !signed || pending}
      >
        {pending ? "저장 중…" : "서명하고 입사 제안 수락"}
      </button>
    </form>
  );
}
