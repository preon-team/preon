import { useEffect, useId, useRef, useState } from "react";
import type { HireDocument } from "../demo/contracts";
import { useDemo } from "../demo/store";
import { usePresenterTools } from "./presenterTools";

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
  const presenter = usePresenterTools();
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
    <div className="apb-submit">
      <label htmlFor={inputId} className="apb-submit-file">
        <span className="apb-submit-label">
          {submitted ? "새 파일로 다시 제출" : "파일 첨부"}
        </span>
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
      {photo && <img src={photo} alt={`${doc.title} 미리보기`} />}
      {error && (
        <p className="apb-submit-error" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        className="apb-btn apb-btn-primary apb-btn-sm"
        disabled={!file || pending}
        onClick={() => void submit("attached")}
      >
        {pending ? "제출 중…" : submitted ? "다시 제출하기" : "제출하기"}
      </button>
      {presenter && (
        <div className="apb-presenter" aria-label="발표자 도구">
          <span>발표자 도구</span>
          <button
            type="button"
            className="apb-btn apb-btn-secondary apb-btn-sm"
            disabled={pending}
            onClick={() => void submit("sample")}
          >
            샘플 파일로 제출
          </button>
          {showScanExample && (
            <button
              type="button"
              className="apb-btn apb-btn-secondary apb-btn-sm"
              disabled={pending}
              onClick={() => void submit("scan-failure")}
            >
              열 수 없는 파일 사례
            </button>
          )}
        </div>
      )}
    </div>
  );
}
