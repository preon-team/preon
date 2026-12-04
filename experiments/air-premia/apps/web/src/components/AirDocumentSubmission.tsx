import { useEffect, useId, useRef, useState } from "react";
import type { HireDocument } from "../demo/contracts";
import { useDemo } from "../demo/store";

const maxSize = 10 * 1024 * 1024;
const imageExtensions = [".jpg", ".jpeg", ".png", ".webp"];

export function AirDocumentSubmission({
  doc,
  showScanExample = false,
}: {
  doc: HireDocument;
  showScanExample?: boolean;
}) {
  const inputId = useId();
  const { submitSyntheticDocument } = useDemo();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [photo, setPhoto] = useState<string | undefined>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const isPhoto = doc.title.includes("사진");
  const extensions = isPhoto ? imageExtensions : [".pdf", ...imageExtensions];
  const submitted = doc.latestReceivedVersion > 0;

  useEffect(() => {
    if (!isPhoto || !file) return;
    const url = URL.createObjectURL(file);
    setPhoto(url);
    return () => {
      URL.revokeObjectURL(url);
      setPhoto(undefined);
    };
  }, [file, isPhoto]);

  function chooseFile(chosen: File | undefined) {
    setFile(null);
    setError("");
    if (!chosen) return;
    if (
      !extensions.some((extension) =>
        chosen.name.toLowerCase().endsWith(extension),
      ) ||
      chosen.size === 0 ||
      chosen.size > maxSize
    ) {
      setError(
        `10MB 이하의 ${isPhoto ? "JPG·PNG·WEBP 이미지" : "PDF 또는 JPG·PNG·WEBP 파일"}을 선택해 주세요.`,
      );
      if (input.current) input.current.value = "";
      return;
    }
    setFile(chosen);
  }

  async function submit(mode: "attached" | "sample" | "scan-failure") {
    if (pending || (mode === "attached" && !file)) return;
    setPending(true);
    setError("");
    const title = doc.title.replace(/\s+/g, "");
    const extension =
      mode === "scan-failure"
        ? "bin"
        : mode === "attached"
          ? file!.name.split(".").at(-1)!.toLowerCase()
          : isPhoto
            ? "jpg"
            : "pdf";
    const label =
      mode === "attached"
        ? "첨부"
        : mode === "sample"
          ? "예시"
          : "검사실패예시";
    try {
      const result = await submitSyntheticDocument(
        doc.id,
        `${title}_${label}_v${doc.latestReceivedVersion + 1}.${extension}`,
        mode === "scan-failure",
      );
      if (result.ok) {
        setFile(null);
        if (input.current) input.current.value = "";
      } else {
        setError(result.message);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="pb-doc-actions gc-doc-submit">
      <label htmlFor={inputId}>
        <span>{doc.title} 파일 첨부</span>
        <input
          type="file"
          id={inputId}
          ref={input}
          accept={extensions.join(",")}
          disabled={pending}
          aria-describedby={`${inputId}-help`}
          onChange={(event) => chooseFile(event.currentTarget.files?.[0])}
        />
      </label>
      <small id={`${inputId}-help`}>
        {isPhoto ? "JPG·PNG·WEBP" : "PDF·JPG·PNG·WEBP"} · 10MB 이하
      </small>
      {photo && <img src={photo} alt="첨부한 사원증 사진 미리보기" />}
      {error && (
        <p className="gc-doc-submit-error" role="alert">
          {error}
        </p>
      )}
      <div className="gc-doc-submit-buttons">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={!file || pending}
          onClick={() => void submit("attached")}
        >
          {submitted ? "첨부 다시 제출" : "첨부 파일 제출"}
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={pending}
          onClick={() => void submit("sample")}
        >
          예시로 제출
        </button>
      </div>
      {showScanExample && (
        <details className="pb-scan-test">
          <summary>보안 검사 예외 확인</summary>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={pending}
            onClick={() => void submit("scan-failure")}
          >
            보안 검사 실패 예시 제출
          </button>
        </details>
      )}
    </div>
  );
}
