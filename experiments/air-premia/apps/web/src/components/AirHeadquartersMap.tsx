import { useEffect, useRef, useState } from "react";
import { Map, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";

const headquarters: [number, number] = [126.8348939, 37.5584039];
const planView = { center: headquarters, zoom: 16.35, pitch: 0, bearing: 0 };
const perspectiveView = { ...planView, pitch: 55, bearing: -25 };
const buildingsLayer = "air-neighborhood-buildings";
const mapStyle = "https://tiles.openfreemap.org/styles/bright";
const fallbackMap = "https://www.openstreetmap.org/export/embed.html?bbox=126.8303%2C37.5564%2C126.8391%2C37.5608&layer=mapnik&marker=37.5584039%2C126.8348939";

export default function AirHeadquartersMap() {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const [fallback, setFallback] = useState(false);
  const [ready, setReady] = useState(false);
  const [perspective, setPerspective] = useState(false);

  function changeView(next: boolean) {
    const map = mapRef.current;
    if (!map) return;
    if (map.getLayer(buildingsLayer)) map.setLayoutProperty(buildingsLayer, "visibility", next ? "visible" : "none");
    if (map.getLayer("building-top")) map.setLayoutProperty("building-top", "visibility", next ? "none" : "visible");
    map.jumpTo(next ? perspectiveView : planView);
    setPerspective(next);
  }

  useEffect(() => {
    if (!container.current || fallback) return;
    let map: Map | undefined;
    let timeout: number | undefined;
    try {
      setWorkerUrl(workerUrl);
      map = new Map({
        container: container.current,
        ...planView,
        style: mapStyle,
        cooperativeGestures: true,
        dragRotate: false,
        pitchWithRotate: false,
        localIdeographFontFamily: "sans-serif",
      });
      mapRef.current = map;
      map.addControl(new NavigationControl({ visualizePitch: true }), "top-right");
      const pin = document.createElement("div");
      const label = document.createElement("b");
      const floor = document.createElement("span");
      pin.className = "air-map-pin";
      label.textContent = "에어프레미아 본사";
      floor.textContent = "대방빌딩 4층";
      pin.append(label, floor);
      new Marker({ element: pin, anchor: "bottom" }).setLngLat(headquarters).addTo(map);
      const activeMap = map;
      activeMap.once("load", () => {
        if (activeMap.getSource("openmaptiles")) {
          const firstLabel = activeMap.getStyle().layers.find((layer) => layer.type === "symbol")?.id;
          activeMap.addLayer({
            id: buildingsLayer,
            type: "fill-extrusion",
            source: "openmaptiles",
            "source-layer": "building",
            minzoom: 14.5,
            layout: { visibility: "none" },
            paint: {
              "fill-extrusion-color": [
                "interpolate", ["linear"], ["coalesce", ["to-number", ["get", "render_height"], 8], 8],
                0, "#ded6cc", 32, "#b9cad9", 70, "#8ea9c1",
              ],
              "fill-extrusion-height": ["max", 3, ["to-number", ["get", "render_height"], 8]],
              "fill-extrusion-base": ["max", 0, ["to-number", ["get", "render_min_height"], 0]],
              "fill-extrusion-opacity": 0.9,
            },
          }, firstLabel);
          activeMap.addLayer({
            id: "air-underground-transit",
            type: "line",
            source: "openmaptiles",
            "source-layer": "transportation",
            minzoom: 13,
            filter: ["all", ["==", ["get", "brunnel"], "tunnel"], ["any", ["==", ["get", "subclass"], "subway"], ["==", ["get", "class"], "transit"]]],
            layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": "#9858a4", "line-width": 2.3, "line-opacity": 0.8 },
          }, firstLabel);
        }
        const surfaceColors = {
          building: "#eae5df",
          "building-top": "#f0ebe5",
          "landuse-school": "#e4edf6",
          park: "#e0ead4",
          "landcover-grass": "#e2eed9",
          water: "#bcd9ee",
        };
        for (const [id, color] of Object.entries(surfaceColors)) {
          if (activeMap.getLayer(id)) activeMap.setPaintProperty(id, "fill-color", color);
        }
        if (activeMap.getLayer("building-top")) {
          activeMap.setPaintProperty("building-top", "fill-translate", [0, 0]);
          activeMap.setPaintProperty("building-top", "fill-outline-color", "#d9d3cc");
        }
        for (const layer of activeMap.getStyle().layers) {
          if (layer.type === "symbol" && Array.isArray(layer.layout?.["text-field"]) && layer.layout["text-field"][0] === "case") {
            activeMap.setLayoutProperty(layer.id, "text-field", ["coalesce", ["get", "name:ko"], ["get", "name:nonlatin"], ["get", "name"], ["get", "name_en"], ""]);
          }
        }
        for (const id of ["railway-transit", "tunnel-railway"]) {
          if (activeMap.getLayer(id)) {
            activeMap.setPaintProperty(id, "line-color", "#8865ad");
            activeMap.setPaintProperty(id, "line-width", 2);
          }
        }
        window.clearTimeout(timeout);
        setReady(true);
      });
      timeout = window.setTimeout(() => setFallback(true), 12000);
    } catch {
      setFallback(true);
    }
    return () => {
      window.clearTimeout(timeout);
      mapRef.current = null;
      map?.remove();
    };
  }, [fallback]);

  return fallback ? (
    <iframe className="air-arrival-map" src={fallbackMap} title="대방빌딩 주변 대체 지도 (OpenStreetMap)" />
  ) : (
    <div className="air-map-frame">
      <div ref={container} className="air-arrival-map" role="region" aria-label="에어프레미아 본사 주변 지도" />
      {!ready && <p className="air-map-loading" role="status">주변 지도 불러오는 중</p>}
      {ready && (
        <div className="air-map-views" role="group" aria-label="지도 보기 방식">
          <button type="button" className="air-map-reset" aria-pressed={!perspective} onClick={() => changeView(false)}>지도</button>
          <button type="button" className="air-map-reset" aria-pressed={perspective} onClick={() => changeView(true)}>3D</button>
        </div>
      )}
    </div>
  );
}
