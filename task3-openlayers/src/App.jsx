import { useEffect, useRef, useState } from "react";
import { Style, Fill, Stroke, Circle as CircleStyle } from "ol/style";

import Map from "ol/Map";
import View from "ol/View";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import OSM from "ol/source/OSM";
import VectorSource from "ol/source/Vector";
import Draw from "ol/interaction/Draw";
import Modify from "ol/interaction/Modify";
import Snap from "ol/interaction/Snap";
import GeoJSON from "ol/format/GeoJSON";
import { fromLonLat } from "ol/proj";
import { unByKey } from "ol/Observable";
import { getUid } from "ol/util";

import "ol/ol.css";

const format = new GeoJSON();
const projections = {
  dataProjection: "EPSG:4326", // kaydedilen veri
  featureProjection: "EPSG:3857", // haritadaki veri
};
const colors = {
  park: "#2e7d32",
  bina: "#c62828",
  yol: "#616161",
};

const getStyle = (feature) => {
  const type = feature.getGeometry().getType();
  const color = colors[feature.get("category")] ?? "#1565c0";

  if (type == "Point") {
    return new Style({
      image: new CircleStyle({
        radius: 7,
        fill: new Fill({ color }),
        stroke: new Stroke({ color: "#fff", width: 2 }),
      }),
    });
  }
  if (type == "LineString") {
    return new Style({
      stroke: new Stroke({ color, width: 4 }),
    });
  }
  return new Style({
    stroke: new Stroke({ color, width: 2 }),
    fill: new Fill({ color: color + "55" }),
  });
};

function App() {
  const mapRef = useRef(null);
  const mapObjRef = useRef(null); // Map nesnesi
  const sourceRef = useRef(null); // VectorSource
  const [activeTool, setActiveTool] = useState(""); // "" = seçme modu
  const [selected, setSelected] = useState(null); // seçili feature
  const [href,setHref] = useState(null);
  const exportGeoJSON = () => {
    const geoJSON = format.writeFeatures(
      sourceRef.current.getFeatures(),
      projections,
    );
    const blob = new Blob([geoJSON], { type: "application/geo+json" });
    setHref(URL.createObjectURL(blob));
  };
   

   const importGeoJSON = async(e) =>{
    const file = e.target.files[0];
    if(!file) return
    const metin = await file.text();

    sourceRef.current.addFeatures(format.readFeatures(metin,projections));

    e.target.value("")

   }
  // 1) Haritayı kur, kayıtlı veriyi yükle
  useEffect(() => {
    const source = new VectorSource();

    const saved = localStorage.getItem("features");
    if (saved) source.addFeatures(format.readFeatures(saved, projections));

    const save = () => {
      localStorage.setItem(
        "features",
        format.writeFeatures(source.getFeatures(), projections),
      );
    };

    source.on("addfeature", save);
    source.on("changefeature", save);
    source.on("removefeature", save);

    const map = new Map({
      target: mapRef.current,
      layers: [
        new TileLayer({ source: new OSM() }),
        new VectorLayer({ source, style: getStyle }),
      ],
      view: new View({ center: fromLonLat([35, 39]), zoom: 6 }),
    });

    mapObjRef.current = map;
    sourceRef.current = source;

    return () => map.setTarget(undefined);
  }, []);

  // 2) Çizim ve düzenleme: araç seçiliyken
  useEffect(() => {
    if (!activeTool) return;
    const map = mapObjRef.current;
    const source = sourceRef.current;

    const tool =
      activeTool === "Modify"
        ? new Modify({ source })
        : new Draw({ source, type: activeTool });
    const snap = new Snap({ source }); // Çizim veya düzenleme yaparken ilecin yakınındaki bir feature'ın köşesinee veya kenarına yapışmasını sağlayan etkileşim.

    map.addInteraction(tool);
    map.addInteraction(snap);

    return () => {
      map.removeInteraction(tool);
      map.removeInteraction(snap);
    };
  }, [activeTool]);

  // 3) Seçme: araç seçili değilken
  useEffect(() => {
    if (activeTool) return;
    const map = mapObjRef.current;

    const key = map.on("singleclick", (e) => {
      const feature = map.forEachFeatureAtPixel(e.pixel, (f) => f, {
        hitTolerance: 5,
      });
      setSelected(feature ?? null);
    });

    return () => unByKey(key);
  }, [activeTool]);

  const changeTool = (e) => {
    setActiveTool(e.target.value);
    setSelected(null);
  };

  const deleteSelected = () => {
    sourceRef.current.removeFeature(selected);
    setSelected(null);
  };

  return (
    <div style={{ width: "100%", height: "100dvh", position: "relative" }}>
      <div ref={mapRef} style={{ width: "100%", height: "100%" }} />

      <div style={{ position: "absolute", top: 10, right: 10 }}>
        <select value={activeTool} onChange={changeTool}>
          <option value="">Seç</option>
          <option value="Point">Nokta</option>
          <option value="LineString">Çizgi</option>
          <option value="Polygon">Poligon</option>
          <option value="Modify">Düzenle</option>
        </select>
      </div>
      <div style={{ position: "absolute", top: 10, left: 45 }}>
        <button
          onClick={exportGeoJSON}
        >
          <a href={href} download={"veri.geojson"}>GeoJSON dışarı aktar</a>
        </button>
      
          <input onChange={(e)=>importGeoJSON(e)} style={{marginLeft:"12px"}} accept=".geojson,.json" type="file" />
      </div>
      {selected && (
        // key: başka geometri seçilince form yeni değerlerle açılır
        <div
          key={getUid(selected)}
          style={{
            position: "absolute",
            top: 50,
            right: 10,
            width: 200,
            display: "grid",
            gap: 6,
            padding: 10,
            background: "#fff",
            color: "#000",
          }}
        >
          <input
            placeholder="İsim"
            defaultValue={selected.get("name") ?? ""}
            onChange={(e) => selected.set("name", e.target.value)}
          />
          <select
            defaultValue={selected.get("category") ?? ""}
            onChange={(e) => selected.set("category", e.target.value)}
          >
            <option value="">Kategori seç</option>
            <option value="park">Park</option>
            <option value="bina">Bina</option>
            <option value="yol">Yol</option>
          </select>
          <textarea
            placeholder="Not"
            defaultValue={selected.get("note") ?? ""}
            onChange={(e) => selected.set("note", e.target.value)}
          />
          <button onClick={deleteSelected}>Sil</button>
        </div>
      )}
    </div>
  );
}

export default App;
