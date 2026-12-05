import { useState, type FormEvent } from "react";
import type { WelcomeKitChoice } from "../demo/contracts";
import { giftDescription } from "../demo/preboarding";
import { useDemo } from "../demo/store";
import "./air-welcome-kit.css";

type DeliveryAddress = { postcode: string; street: string; details: string };

const noAddress: DeliveryAddress = { postcode: "", street: "", details: "" };
export const welcomeGiftPhoto = "/ojt-brand/air-premia-welcome-kit.jpg";
export const welcomeGiftAlt =
  "네이비 상자에 담긴 노트, 러기지 태그, 오렌지 사원증 스트랩과 탑승권형 환영 카드";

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
    <section className="gc-gift-panel air-welcome-kit" aria-labelledby="gc-gift-title">
      <figure>
        <img src={welcomeGiftPhoto} alt={welcomeGiftAlt} />
        <figcaption>노트 · 러기지 태그 · 사원증 스트랩 · 환영 카드 </figcaption>
      </figure>
      <div className="gc-gift-content">
        <img className="air-welcome-kit-brand" src="/ojt-brand/air-premia-logo.png" alt="에어프레미아" />
        <h2 id="gc-gift-title">
          {state.preboardingConfig.welcomeKitTitle ||
            "웰컴 키트를 준비했어요"}
        </h2>
        <p>
          {giftDescription(state.preboardingConfig.welcomeKitDescription) ||
            "첫 출근 때 직접 받거나, 원하는 주소로 배송을 신청할 수 있어요."}
        </p>
        <form onSubmit={(event) => void save(event)}>
          <fieldset className="gc-gift-choice">
            <legend>받는 방법</legend>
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
                <small>입력한 주소로 받기</small>
              </span>
            </label>
          </fieldset>
          {delivery && (
            <fieldset className="gc-gift-address" disabled={saving}>
              <legend>배송지</legend>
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
                배송 주소는 이 탭에만 보관됩니다. 수령 정보 저장은 실물 발송을
                확정하지 않습니다.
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
                ? "배송 정보를 저장했어요."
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
