import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "../tokens.css";
import "../preview.css";
import "../concept.css";
import { ReviewDeskPreview } from "./ReviewDeskPreview";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ReviewDeskPreview />
  </StrictMode>,
);
