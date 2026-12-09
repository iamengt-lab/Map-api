import { useEffect, useRef, useState } from "react";

type Place = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  category: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    country?: string;
  };
};

type Route = {
  distanceMeters: number;
  durationSeconds: number;
};

type PlaceFieldProps = {
  label: string;
  icon: "start" | "end";
  value: string;
  selected: Place | null;
  onChange(value: string): void;
  onSelect(place: Place): void;
  onClear(): void;
};

let searchQueue = Promise.resolve();
let lastSearchStartedAt = 0;

function searchPlaces(query: string, signal: AbortSignal): Promise<Place[]> {
  const request = searchQueue.then(async () => {
    const delay = Math.max(0, 1000 - (Date.now() - lastSearchStartedAt));
    if (delay > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, delay));
    }
    if (signal.aborted) return [];

    lastSearchStartedAt = Date.now();
    const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal });
    const result = (await response.json()) as Place[] | { error?: string };
    if (!response.ok) {
      throw new Error("error" in result ? result.error : "장소를 검색하지 못했습니다.");
    }
    return result as Place[];
  });
  searchQueue = request.then(
    () => undefined,
    () => undefined,
  );
  return request;
}

function placeSubtitle(place: Place) {
  const area = [
    place.address?.city ?? place.address?.town ?? place.address?.village,
    place.address?.state ?? place.address?.county,
    place.address?.country,
  ].filter(Boolean);
  return area.length > 0 ? area.join(" · ") : place.name;
}

function PlaceField({
  label,
  icon,
  value,
  selected,
  onChange,
  onSelect,
  onClear,
}: PlaceFieldProps) {
  const [results, setResults] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    controller.current?.abort();
    if (selected || value.trim().length < 2) {
      setResults([]);
      setLoading(false);
      setError("");
      return;
    }

    const abortController = new AbortController();
    controller.current = abortController;
    setLoading(true);
    setError("");
    const timer = window.setTimeout(() => {
      searchPlaces(value.trim(), abortController.signal)
        .then((places) => {
          setResults(places);
          setOpen(true);
        })
        .catch((cause: unknown) => {
          if (!abortController.signal.aborted) {
            setError(cause instanceof Error ? cause.message : "장소를 검색하지 못했습니다.");
            setResults([]);
            setOpen(true);
          }
        })
        .finally(() => {
          if (!abortController.signal.aborted) setLoading(false);
        });
    }, 850);

    return () => {
      window.clearTimeout(timer);
      abortController.abort();
    };
  }, [value, selected]);

  return (
    <div className={`place-field ${open && !selected ? "place-field-open" : ""}`}>
      <label className="field-label" htmlFor={icon}>
        {label}
      </label>
      <div className="input-wrap">
        <span className={`place-dot ${icon}`} aria-hidden="true" />
        <input
          id={icon}
          autoComplete="off"
          placeholder={icon === "start" ? "예: 서울역, 부산광역시" : "예: 경복궁, 제주공항"}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            setOpen(true);
          }}
          onFocus={() => results.length > 0 && setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          aria-autocomplete="list"
          aria-expanded={open && results.length > 0}
          aria-controls={`${icon}-suggestions`}
        />
        {selected ? (
          <button className="clear-button" type="button" aria-label={`${label} 지우기`} onClick={onClear}>
            ×
          </button>
        ) : loading ? (
          <span className="input-spinner" aria-label="검색 중" />
        ) : null}
      </div>
      {open && !selected && (results.length > 0 || error || (value.trim().length >= 2 && !loading)) && (
        <div className="suggestions" id={`${icon}-suggestions`} role="listbox">
          {error ? (
            <p className="suggestion-message">{error}</p>
          ) : results.length > 0 ? (
            results.map((place) => (
              <button
                className="suggestion"
                key={place.id}
                type="button"
                role="option"
                aria-selected="false"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onSelect(place);
                  setResults([]);
                  setOpen(false);
                }}
              >
                <span className="suggestion-pin" aria-hidden="true">
                  <PinIcon />
                </span>
                <span className="suggestion-copy">
                  <span className="suggestion-name">{place.name.split(",")[0]}</span>
                  <span className="suggestion-address">{placeSubtitle(place)}</span>
                </span>
                <span className="suggestion-arrow" aria-hidden="true">↗</span>
              </button>
            ))
          ) : (
            <p className="suggestion-message">검색 결과가 없습니다. 장소 이름을 확인해 주세요.</p>
          )}
        </div>
      )}
    </div>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M19 10.1c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0Z" />
      <circle cx="12" cy="10" r="2.2" />
    </svg>
  );
}

function formatDistance(meters: number) {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toLocaleString("ko-KR", {
    minimumFractionDigits: meters < 10000 ? 1 : 0,
    maximumFractionDigits: 1,
  })} km`;
}

function formatDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `약 ${minutes}분`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining === 0 ? `약 ${hours}시간` : `약 ${hours}시간 ${remaining}분`;
}

export default function App() {
  const [fromText, setFromText] = useState("");
  const [toText, setToText] = useState("");
  const [from, setFrom] = useState<Place | null>(null);
  const [to, setTo] = useState<Place | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState("");

  const canMeasure = Boolean(from && to && !routeLoading);

  async function measureDistance() {
    if (!from || !to) return;
    setRouteLoading(true);
    setRouteError("");
    setRoute(null);
    try {
      const params = new URLSearchParams({
        fromLat: String(from.latitude),
        fromLon: String(from.longitude),
        toLat: String(to.latitude),
        toLon: String(to.longitude),
      });
      const response = await fetch(`/api/route?${params}`);
      const result = (await response.json()) as Route | { error?: string };
      if (!response.ok) {
        throw new Error("error" in result ? result.error : "경로를 계산하지 못했습니다.");
      }
      setRoute(result as Route);
    } catch (cause) {
      setRouteError(cause instanceof Error ? cause.message : "경로를 계산하지 못했습니다.");
    } finally {
      setRouteLoading(false);
    }
  }

  function setFromPlace(place: Place) {
    setFrom(place);
    setFromText(place.name.split(",")[0]);
    setRoute(null);
    setRouteError("");
  }

  function setToPlace(place: Place) {
    setTo(place);
    setToText(place.name.split(",")[0]);
    setRoute(null);
    setRouteError("");
  }

  const mapUrl =
    from && to
      ? `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${encodeURIComponent(
          `${from.latitude},${from.longitude};${to.latitude},${to.longitude}`,
        )}`
      : "";

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="어디까지 홈">
          <span className="brand-mark"><PinIcon /></span>
          <span>어디까지<span className="brand-period">.</span></span>
        </a>
        <div className="topbar-note"><span className="online-dot" /> 무료로 간편하게</div>
      </header>

      <section className="hero">
        <div className="eyebrow"><span className="eyebrow-line" /> PLACE TO PLACE</div>
        <h1>어디서 어디까지,<br /><span>얼마나 멀까요?</span></h1>
        <p>장소를 입력하면 실제 자동차 경로와 거리를 알려드려요.</p>
      </section>

      <section className="route-card" aria-label="거리 측정">
        <div className="fields">
          <PlaceField
            label="출발지"
            icon="start"
            value={fromText}
            selected={from}
            onChange={(value) => {
              setFromText(value);
              setFrom(null);
              setRoute(null);
              setRouteError("");
            }}
            onSelect={setFromPlace}
            onClear={() => {
              setFrom(null);
              setFromText("");
              setRoute(null);
            }}
          />
          <div className="field-connector" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <PlaceField
            label="도착지"
            icon="end"
            value={toText}
            selected={to}
            onChange={(value) => {
              setToText(value);
              setTo(null);
              setRoute(null);
              setRouteError("");
            }}
            onSelect={setToPlace}
            onClear={() => {
              setTo(null);
              setToText("");
              setRoute(null);
            }}
          />
        </div>
        <button className="measure-button" type="button" disabled={!canMeasure} onClick={measureDistance}>
          {routeLoading ? (
            <><span className="button-spinner" /> 경로를 찾고 있어요</>
          ) : (
            <>거리 확인하기 <span aria-hidden="true">→</span></>
          )}
        </button>

        {routeError && <p className="route-error" role="alert">{routeError}</p>}

        {route && from && to && (
          <div className="result" aria-live="polite">
            <div className="result-divider" />
            <div className="result-label"><span /> 자동차 경로 기준</div>
            <div className="result-distance">{formatDistance(route.distanceMeters)}</div>
            <div className="result-duration">예상 소요 시간 <strong>{formatDuration(route.durationSeconds)}</strong></div>
            <a className="map-link" href={mapUrl} target="_blank" rel="noreferrer">
              <span className="map-link-icon"><PinIcon /></span>
              <span>지도에서 보기</span>
              <span className="map-link-arrow" aria-hidden="true">↗</span>
            </a>
          </div>
        )}
      </section>

      <div className="service-note">
        <span className="note-icon">i</span>
        실제 도로 경로를 기준으로 계산해요. 교통 상황에 따라 소요 시간은 달라질 수 있어요.
      </div>

      <footer className="footer">
        <span>지도 데이터 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> 기여자</span>
        <span className="footer-separator">·</span>
        <span>경로 제공 <a href="https://project-osrm.org/" target="_blank" rel="noreferrer">OSRM</a></span>
      </footer>
    </main>
  );
}
