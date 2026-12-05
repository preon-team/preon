import { useId, useState } from "react";
import {
  AIR_PREMIA_PRIVACY_NOTICE,
  AIR_PREMIA_SYNTHETIC_DOC_PRESETS,
} from "../demo/air-premia-content";
import type { HireDocument } from "../demo/contracts";
import { useDemo } from "../demo/store";
import { usePresenterTools } from "./presenterTools";

function resolvePresets(doc: HireDocument) {
  const mapped = AIR_PREMIA_SYNTHETIC_DOC_PRESETS[doc.id];
  if (mapped && mapped.length > 0) return mapped;
  const clean = doc.title.replace(/\s+/g, "");
  return [
    {
      id: `${doc.id}-std`,
      label: `${doc.title} (표준 서식)`,
      fileName: `${clean}_표준서식.pdf`,
      detail: "개인정보가 포함되지 않은 표준 확인 서식",
    },
  ];
}

export function AirDocumentSubmission({
  doc,
  showScanExample = false,
}: {
  doc: HireDocument;
  showScanExample?: boolean;
}) {
  const groupId = useId();
  const presenter = usePresenterTools();
  const { submitSyntheticDocument } = useDemo();
  const presets = resolvePresets(doc);
  const [selectedId, setSelectedId] = useState<string>(presets[0]!.id);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const submitted = doc.latestReceivedVersion > 0;
  const chosenPreset =
    presets.find((item) => item.id === selectedId) ?? presets[0]!;

  async function submit(mode: "preset" | "scan-failure") {
    if (pending) return;
    setPending(true);
    setError("");
    const title = doc.title.replace(/\s+/g, "");
    const nextVersion = doc.latestReceivedVersion + 1;
    const fileName =
      mode === "scan-failure"
        ? `${title}_열람불가_v${nextVersion}.bin`
        : chosenPreset.fileName.replace(/\.pdf$/i, `_v${nextVersion}.pdf`);

    try {
      const result = await submitSyntheticDocument(
        doc.id,
        fileName,
        mode === "scan-failure",
      );
      if (!result.ok) {
        setError(result.message);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="apb-submit">
      <p className="apb-privacy-note" role="note">
        {AIR_PREMIA_PRIVACY_NOTICE}
      </p>
      <fieldset className="apb-synth-picker" disabled={pending}>
        <legend>
          {submitted ? "다시 제출할 서식 선택" : "제출할 확인 서식 선택"}
        </legend>
        {presets.map((preset) => (
          <label
            key={preset.id}
            className={`apb-synth-option${selectedId === preset.id ? " is-selected" : ""}`}
          >
            <input
              type="radio"
              name={`${groupId}-preset`}
              value={preset.id}
              checked={selectedId === preset.id}
              onChange={() => {
                setSelectedId(preset.id);
                setError("");
              }}
            />
            <span>
              <strong>{preset.label}</strong>
              <small>{preset.detail}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {error && (
        <p className="apb-submit-error" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        className="apb-btn apb-btn-primary apb-btn-sm"
        disabled={pending}
        onClick={() => void submit("preset")}
      >
        {pending ? "제출 중…" : submitted ? "다시 제출하기" : "제출하기"}
      </button>
      {presenter && showScanExample && (
        <div className="apb-presenter" aria-label="발표자 도구">
          <span>발표자 도구</span>
          <button
            type="button"
            className="apb-btn apb-btn-secondary apb-btn-sm"
            disabled={pending}
            onClick={() => void submit("scan-failure")}
          >
            열 수 없는 파일 사례
          </button>
        </div>
      )}
    </div>
  );
}
