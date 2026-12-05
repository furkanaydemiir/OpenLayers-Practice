import { useEffect, useRef, useState } from "react";
import "ol/ol.css";
import Map from "ol/Map";
import View from "ol/View";
import Overlay from "ol/Overlay";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import OSM from "ol/source/OSM";
import VectorSource from "ol/source/Vector";
import GeoJSON from "ol/format/GeoJSON";
import Style from "ol/style/Style";
import Fill from "ol/style/Fill";
import Stroke from "ol/style/Stroke";
import { fromLonLat } from "ol/proj";

// Aralıklar tek yerde tutulur: hem stil fonksiyonu hem lejant bunu kullanır.
const classes = [
  { max: 500000, color: "#fee5d9", label: "< 500 bin" },
  { max: 1000000, color: "#fcae91", label: "500 bin - 1 milyon" },
  { max: 2000000, color: "#fb6a4a", label: "1 - 2 milyon" },
  { max: 5000000, color: "#de2d26", label: "2 - 5 milyon" },
  { max: Infinity, color: "#a50f15", label: "> 5 milyon" },
];

// Her aralık için stil bir kez üretilir, 81 il bunları tekrar kullanır.
const makeStyle = (color) =>
  new Style({
    fill: new Fill({ color }),
    stroke: new Stroke({ color: "white", width: 1 }),
  });
const classStyles = classes.map((c) => makeStyle(c.color));
const defaultStyle = makeStyle("#cccccc"); // nüfusu olmayan feature için

// Hover'da nüfus renginin üstüne çizilen kalın kenarlık.
const hoverStyle = new Style({
  stroke: new Stroke({ color: "#222", width: 3 }),
  zIndex: 1, // komşu illerin kenarlığının üstünde çizilsin
});

function App() {
  const mapRef = useRef(null);
  const overlayRef = useRef(null);
  const [selected, setSelected] = useState(null); // tıklanan il (popup)
  const [hoverInfo, setHoverInfo] = useState(null); // üzerine gelinen il (bilgi kutusu)

  useEffect(() => {
    // Üzerine gelinen il. Ekranda gösterilmediği için state değil, normal değişken.
    let hovered = null;

    const osmLayer = new TileLayer({ source: new OSM() });

    const provincesLayer = new VectorLayer({
      source: new VectorSource({
        url: "/turkey-provinces.geojson",
        format: new GeoJSON(),
      }),
      // OpenLayers bu fonksiyonu her il (feature) için çağırır.
      style: (feature) => {
        const pop = feature.get("population");
        const index = classes.findIndex((c) => pop < c.max);
        const base = classStyles[index] ?? defaultStyle;
        return feature === hovered ? [base, hoverStyle] : base;
      },
    });

    const overlay = new Overlay({
      element: overlayRef.current,
      positioning: "bottom-center",
      offset: [0, -10],
    });

    const view = new View({
      center: fromLonLat([35, 39]),
      zoom: 6,
    });

    const map = new Map({
      target: mapRef.current,
      layers: [osmLayer, provincesLayer],
      overlays: [overlay],
      view,
    });

    map.on("singleclick", (e) => {
      const feature = map.forEachFeatureAtPixel(e.pixel, (f) => f);

      if (feature) {
        setSelected({
          name: feature.get("name"),
          population: feature.get("population"),
        });
        overlay.setPosition(e.coordinate);
        view.fit(feature.getGeometry(), {
          duration: 800,
          padding: [50, 50, 50, 50],
          maxZoom: 8,
        });
      } else {
        setSelected(null);
        overlay.setPosition(undefined);
      }
    });

    map.on("pointermove", (e) => {
      const feature = map.forEachFeatureAtPixel(e.pixel, (f) => f) ?? null;
      if (feature === hovered) return; // aynı ildeysen bir şey yapma

      hovered = feature;
      setHoverInfo(
        feature
          ? { name: feature.get("name"), population: feature.get("population") }
          : null,
      );
      map.getTargetElement().style.cursor = feature ? "pointer" : "";
      provincesLayer.changed(); // stil fonksiyonu yeniden çalışsın
    });

    return () => {
      map.setTarget(undefined);
    };
  }, []);

  return (
    <div style={{ position: "relative", width: "100%", height: "100dvh" }}>
      <div ref={mapRef} style={{ width: "100%", height: "100%" }} />

      {/* Popup: Overlay bunu bir koordinata bağlar */}
      <div
        ref={overlayRef}
        style={{
          backgroundColor: "white",
          color: "#111",
          padding: "12px 16px",
          borderRadius: "8px",
          minWidth: "180px",
          boxShadow: "0 2px 10px rgba(0,0,0,0.2)",
        }}
      >
        {selected && (
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <strong>{selected.name}</strong>
            <p style={{ margin: 0, fontSize: "13px" }}>
              {selected.population?.toLocaleString("tr-TR")}
            </p>
          </div>
        )}
      </div>

      {/* Hover bilgi kutusu: üst orta */}
      {hoverInfo && (
        <div
          style={{
            position: "absolute",
            top: 12,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 1000,
            backgroundColor: "white",
            color: "#111",
            padding: "8px 12px",
            borderRadius: 8,
            boxShadow: "0 2px 10px rgba(0,0,0,0.25)",
            fontSize: 13,
          }}
        >
          <strong>{hoverInfo.name}</strong>:{" "}
          {hoverInfo.population?.toLocaleString("tr-TR")}
        </div>
      )}

      {/* Lejant: relative kapsayıcıya göre sol alta sabitlenir */}
      <div
        style={{
          position: "absolute",
          bottom: 200,
          left: 12,
          zIndex: 1000,
          backgroundColor: "white",
          color: "#111",
          padding: "10px 14px",
          borderRadius: 8,
          boxShadow: "0 2px 10px rgba(0,0,0,0.25)",
          fontSize: 13,
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        <strong style={{ marginBottom: 2 }}>Nüfus Dağılımı</strong>
        {classes.map((c) => (
          <div
            key={c.label}
            style={{ display: "flex", alignItems: "center", gap: 8 }}
          >
            <span
              style={{
                width: 16,
                height: 16,
                backgroundColor: c.color,
                border: "1px solid rgba(0,0,0,0.2)",
                display: "inline-block",
                flexShrink: 0,
              }}
            />
            <span>{c.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
