import { useState, type FormEvent } from "react";
import type { WelcomeKitChoice } from "../demo/contracts";
import { useDemo } from "../demo/store";
import "./air-welcome-kit.css";

type DeliveryAddress = { postcode: string; street: string; details: string };

const noAddress: DeliveryAddress = { postcode: "", street: "", details: "" };
const sampleDeliveryAddress: DeliveryAddress = {
  postcode: "07631",
  street: "서울특별시 강서구 공항대로 248 (본사 수령 참고 주소)",
  details: "4층 인사팀",
};

export const welcomeGiftPhoto = "/ojt-brand/air-premia-welcome-kit.jpg";
export const welcomeGiftAlt =
  "네이비 상자에 담긴 노트, 러기지 태그, 오렌지 사원증 스트랩과 탑승권형 환영 카드";

const kitItems = [
  "노트",
  "러기지 태그",
  "사원증 스트랩",
  "환영 카드",
] as const;

function loadAddress(key: string): DeliveryAddress | null {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as Partial<DeliveryAddress> | null;
    return entry &&
      typeof entry.postcode === "string" &&
      typeof entry.street === "string" &&
      typeof entry.details === "string"
      ? {
          postcode: entry.postcode,
          street: entry.street,
          details: entry.details,
        }
      : null;
  } catch {
    return null;
  }
}

export function AirWelcomeGift() {
  const { state, activeHire, selectWelcomeKit } = useDemo();
  const savedChoice = activeHire.welcomeKitChoice;
  const storageKey = `air-premia:welcome-delivery:${state.resetEpoch}:${activeHire.id}`;
  const [choice, setChoice] = useState<WelcomeKitChoice>(savedChoice);
  const [address, setAddress] = useState<DeliveryAddress>(() =>
    savedChoice === "sample_delivery"
      ? (loadAddress(storageKey) ?? noAddress)
      : noAddress,
  );
  const [savedAddress, setSavedAddress] = useState<DeliveryAddress | null>(
    () => (savedChoice === "sample_delivery" ? loadAddress(storageKey) : null),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const delivery = choice === "sample_delivery";
  const isSaved =
    choice !== "none" &&
    (delivery
      ? savedChoice === choice &&
        savedAddress !== null &&
        address.postcode.trim() === savedAddress.postcode &&
        address.street.trim() === savedAddress.street &&
        address.details.trim() === savedAddress.details
      : savedChoice === choice);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (choice === "none" || saving || isSaved) return;
    const next = delivery
      ? {
          postcode: address.postcode.trim(),
          street: address.street.trim(),
          details: address.details.trim(),
        }
      : null;
    if (next && (!/^\d{5}$/.test(next.postcode) || !next.street)) {
      setError("우편번호 5자리와 기본 주소를 입력해 주세요.");
      return;
    }
    setSaving(true);
    setError("");

    const previous = loadAddress(storageKey);
    function writeAddress(value: DeliveryAddress | null) {
      if (value)
        window.sessionStorage.setItem(storageKey, JSON.stringify(value));
      else window.sessionStorage.removeItem(storageKey);
    }

    try {
      if (next || previous) writeAddress(next);
      if (choice !== savedChoice) {
        const result = await selectWelcomeKit(activeHire.id, choice);
        if (!result.ok) {
          if (next || previous) writeAddress(previous);
          setError(result.message);
          return;
        }
      }
      setSavedAddress(next);
      if (!next) setAddress(noAddress);
    } catch {
      setError(
        "수령 정보를 저장할 수 없었어요. 입력 내용을 확인하고 다시 저장해 주세요.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      className="gc-gift-panel air-welcome-kit"
      aria-labelledby="gc-gift-title"
    >
      <figure>
        <img src={welcomeGiftPhoto} alt={welcomeGiftAlt} />
        <figcaption>
          노트 · 러기지 태그 · 사원증 스트랩 · 환영 카드 <span>구성 안내</span>
        </figcaption>
      </figure>
      <div className="gc-gift-content">
        <h2 id="gc-gift-title">
          {state.preboardingConfig.welcomeKitTitle ||
            "새로운 여정을 위한 웰컴 키트"}
        </h2>
        <p>
          {state.preboardingConfig.welcomeKitDescription ||
            "에어프레미아에서의 새로운 시작을 환영합니다. 앞으로 함께할 여정의 첫 순간을 기념하고, 소속팀과 함께 새로운 경험을 만들어가세요."}
        </p>
        <ul className="apb-kit-items" aria-label="웰컴 키트 구성품">
          {kitItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <form onSubmit={(event) => void save(event)}>
          <fieldset className="gc-gift-choice">
            <legend>수령 방법</legend>
            <label>
              <input
                type="radio"
                name="welcome-gift"
                value="office_pickup"
                checked={choice === "office_pickup"}
                disabled={saving}
                onChange={() => {
                  setChoice("office_pickup");
                  setError("");
                }}
              />
              <span>
                <strong>직접 수령</strong>
                <small>{state.preboardingConfig.firstDayLocation}</small>
              </span>
            </label>
            <label>
              <input
                type="radio"
                name="welcome-gift"
                value="sample_delivery"
                checked={delivery}
                disabled={saving}
                onChange={() => {
                  setChoice("sample_delivery");
                  setError("");
                }}
              />
              <span>
                <strong>배송 받기</strong>
                <small>지정한 주소로 수령 요청</small>
              </span>
            </label>
          </fieldset>
          {delivery && (
            <fieldset className="gc-gift-address" disabled={saving}>
              <legend>배송지 입력</legend>
              <div className="apb-address-privacy-row">
                <p>
                  개인정보 보호를 위해 실제 자택 주소 대신 아래 예시 주소를 적용해
                  확인할 수 있습니다.
                </p>
                <button
                  type="button"
                  className="apb-btn apb-btn-ghost apb-btn-sm"
                  onClick={() => {
                    setAddress(sampleDeliveryAddress);
                    setError("");
                  }}
                >
                  예시 주소 채우기
                </button>
              </div>
              <label>
                <span>우편번호</span>
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  autoComplete="section-gift shipping postal-code"
                  placeholder="5자리"
                  maxLength={5}
                  pattern="[0-9]{5}"
                  value={address.postcode}
                  onChange={(event) =>
                    setAddress({ ...address, postcode: event.target.value })
                  }
                />
              </label>
              <label>
                <span>기본 주소</span>
                <input
                  required
                  type="text"
                  autoComplete="section-gift shipping address-line1"
                  placeholder="도로명과 건물번호"
                  maxLength={160}
                  value={address.street}
                  onChange={(event) =>
                    setAddress({ ...address, street: event.target.value })
                  }
                />
              </label>
              <label>
                <span>
                  상세 주소 <small>선택</small>
                </span>
                <input
                  type="text"
                  autoComplete="section-gift shipping address-line2"
                  placeholder="동·호수 등"
                  maxLength={100}
                  value={address.details}
                  onChange={(event) =>
                    setAddress({ ...address, details: event.target.value })
                  }
                />
              </label>
              <p>
                입력한 주소는 이 브라우저 탭에만 임시로 보관되며 외부로 전송되지
                않습니다. 실제 수령 방식과 일정은 인사팀 안내를 확인해 주세요.
              </p>
            </fieldset>
          )}
          {error && (
            <p className="gc-gift-error" role="alert">
              {error}
            </p>
          )}
          {isSaved ? (
            <p className="gc-gift-saved" role="status">
              {delivery
                ? "배송 수령 요청을 저장했어요."
                : "직접 수령으로 저장했어요."}
            </p>
          ) : (
            <button
              className="btn btn-primary"
              type="submit"
              disabled={choice === "none" || saving}
            >
              {saving
                ? "저장 중…"
                : delivery
                  ? "배송 요청 저장"
                  : "수령 방법 저장"}
            </button>
          )}
        </form>
      </div>
    </section>
  );
}
