import { useEffect, useRef, useState } from "react";
import Map from "ol/Map";
import View from "ol/View";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import OSM from "ol/source/OSM";
import VectorSource from "ol/source/Vector";
import Cluster from "ol/source/Cluster";
import Draw from "ol/interaction/Draw";
import Modify from "ol/interaction/Modify";
import Snap from "ol/interaction/Snap";
import GeoJSON from "ol/format/GeoJSON";
import { Style, Fill, Stroke, Text, Circle as CircleStyle } from "ol/style";
import { fromLonLat } from "ol/proj";
import { boundingExtent } from "ol/extent";
import { getLength, getArea } from "ol/sphere";
import { unByKey } from "ol/Observable";
import { getUid } from "ol/util";
import "ol/ol.css";

const format = new GeoJSON();
const projections = {
  dataProjection: "EPSG:4326", // kaydedilen veri
  featureProjection: "EPSG:3857", // haritadaki veri
};
const colors = { park: "#2e7d32", bina: "#c62828", yol: "#616161" };
const box = { background: "#fff", color: "#000", padding: 8, borderRadius: 6 };

// Geometri tipine ve kategoriye göre stil
const getStyle = (feature) => {
  const type = feature.getGeometry().getType();
  const color = colors[feature.get("category")] ?? "#1565c0";

  if (type.endsWith("Point")) {
    return new Style({
      image: new CircleStyle({
        radius: 7,
        fill: new Fill({ color }),
        stroke: new Stroke({ color: "#fff", width: 2 }),
      }),
    });
  }
  if (type.endsWith("LineString")) {
    return new Style({ stroke: new Stroke({ color, width: 4 }) });
  }
  return new Style({
    stroke: new Stroke({ color, width: 2 }),
    fill: new Fill({ color: color + "55" }),
  });
};

// Küme stili: üzerinde içindeki nokta sayısı yazar
const clusterStyle = (cluster) => {
  const count = cluster.get("features").length;
  return new Style({
    image: new CircleStyle({
      radius: count === 1 ? 5 : 11 + Math.log2(count),
      fill: new Fill({ color: "#6a1b9a" }),
      stroke: new Stroke({ color: "#fff", width: 2 }),
    }),
    text:
      count > 1
        ? new Text({
            text: String(count),
            font: "bold 12px sans-serif",
            fill: new Fill({ color: "#fff" }),
          })
        : undefined,
  });
};

const formatMeasure = (geometry) => {
  if (geometry.getType() === "LineString") {
    const metre = getLength(geometry);
    return metre > 1000
      ? `${(metre / 1000).toFixed(2)} km`
      : `${Math.round(metre)} m`;
  }
  if (geometry.getType() === "Polygon") {
    const area = getArea(geometry);
    return area > 1000000
      ? `${(area / 1000000).toFixed(2)} km²`
      : `${Math.round(area)} m²`;
  }
  return "";
};

function App() {
  const mapRef = useRef(null);
  const mapObjRef = useRef(null);
  const sourceRef = useRef(null); // kullanıcının çizimleri
  const pointSourceRef = useRef(null); // rastgele test noktaları
  const layerRef = useRef(null);
  const clusterLayerRef = useRef(null);
  const undoStack = useRef([]);
  const redoStack = useRef([]);
  const lastEdit = useRef(null); // o an düzenlenen form alanı
  const [activeTool, setActiveTool] = useState(""); // "" = seçme modu
  const [selected, setSelected] = useState(null);
  const [measure, setMeasure] = useState("");

  // ---------- Geri al / ileri al ----------
  const snapshot = () =>
    format.writeFeatures(sourceRef.current.getFeatures(), projections);

  // Değişiklikten HEMEN ÖNCE çağrılır
  const takeSnapshot = () => {
    undoStack.current.push(snapshot());
    redoStack.current = [];
    lastEdit.current = null;
  };

  const restore = (data) => {
    sourceRef.current.clear();
    sourceRef.current.addFeatures(format.readFeatures(data, projections));
    setSelected(null);
    lastEdit.current = null;
  };

  const undo = () => {
    if (!undoStack.current.length) return;
    redoStack.current.push(snapshot());
    restore(undoStack.current.pop());
  };

  const redo = () => {
    if (!redoStack.current.length) return;
    undoStack.current.push(snapshot());
    restore(redoStack.current.pop());
  };

  // ---------- Dışa / içe aktarma ----------
  const exportGeoJSON = () => {
    const blob = new Blob([snapshot()], { type: "application/geo+json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "veri.geojson";
    a.click();
    URL.revokeObjectURL(url);
  };

  const importGeoJSON = async (e) => {
    const input = e.target;
    const file = input.files[0];
    if (!file) return;
    try {
      const features = format
        .readFeatures(await file.text(), projections)
        .filter((f) => f.getGeometry());
      takeSnapshot();
      sourceRef.current.addFeatures(features);
    } catch {
      alert("Geçerli bir GeoJSON dosyası değil.");
    }
    input.value = ""; // aynı dosya tekrar seçilebilsin
  };

  // ---------- Rastgele noktalar ----------
  const addRandomPoints = () => {
    const map = mapObjRef.current;
    const [minX, minY, maxX, maxY] = map.getView().calculateExtent(map.getSize());
    const points = Array.from({ length: 1000 }, () => {
      const x = minX + Math.random() * (maxX - minX);
      const y = minY + Math.random() * (maxY - minY);
      return new Feature(new Point([x, y]));
    });
    pointSourceRef.current.addFeatures(points);
  };

  // ---------- Haritayı kur ----------
  useEffect(() => {
    const source = new VectorSource();
    const pointSource = new VectorSource();

    try {
      const saved = localStorage.getItem("features");
      if (saved) source.addFeatures(format.readFeatures(saved, projections));
    } catch (error) {
      console.error("Kayıtlı veri okunamadı:", error);
    }

    source.on("change", () => {
      localStorage.setItem(
        "features",
        format.writeFeatures(source.getFeatures(), projections),
      );
    });

    const layer = new VectorLayer({ source, style: getStyle });
    const clusterLayer = new VectorLayer({
      source: new Cluster({ distance: 40, source: pointSource }),
      style: clusterStyle,
    });

    const map = new Map({
      target: mapRef.current,
      layers: [new TileLayer({ source: new OSM() }), clusterLayer, layer],
      view: new View({ center: fromLonLat([35, 39]), zoom: 6 }),
    });

    mapObjRef.current = map;
    sourceRef.current = source;
    pointSourceRef.current = pointSource;
    layerRef.current = layer;
    clusterLayerRef.current = clusterLayer;

    return () => map.setTarget(undefined);
  }, []);

  // ---------- Çizim, düzenleme, snap, ölçüm ----------
  useEffect(() => {
    if (!activeTool) return;
    const map = mapObjRef.current;
    const source = sourceRef.current;

    let tool;
    if (activeTool === "Modify") {
      tool = new Modify({ source });
      tool.on("modifystart", takeSnapshot);
    } else {
      tool = new Draw({ source, type: activeTool });
      tool.on("drawstart", (e) => {
        e.feature.getGeometry().on("change", (evt) => {
          setMeasure(formatMeasure(evt.target));
        });
      });
      tool.on("drawend", () => {
        takeSnapshot(); // şekil henüz kaynağa eklenmedi
        setMeasure("");
      });
      tool.on("drawabort", () => setMeasure(""));
    }
    const snap = new Snap({ source });

    map.addInteraction(tool);
    map.addInteraction(snap); // Snap her zaman en son eklenmeli

    return () => {
      map.removeInteraction(tool);
      map.removeInteraction(snap);
      setMeasure("");
    };
  }, [activeTool]);

  // ---------- Seçme ve küme açma ----------
  useEffect(() => {
    if (activeTool) return;
    const map = mapObjRef.current;

    const featureAt = (pixel, layer) =>
      map.forEachFeatureAtPixel(pixel, (f) => f, {
        hitTolerance: 5,
        layerFilter: (l) => l === layer,
      });

    const key = map.on("singleclick", (e) => {
      const feature = featureAt(e.pixel, layerRef.current);
      setSelected(feature ?? null);
      lastEdit.current = null;
      if (feature) return;

      const members = featureAt(e.pixel, clusterLayerRef.current)?.get("features");
      if (members?.length > 1) {
        const extent = boundingExtent(
          members.map((f) => f.getGeometry().getCoordinates()),
        );
        map.getView().fit(extent, {
          padding: [80, 80, 80, 80],
          maxZoom: 18,
          duration: 500,
        });
      }
    });

    return () => unByKey(key);
  }, [activeTool]);

  // ---------- Form işlemleri ----------
  const setAttribute = (name, value) => {
    const id = getUid(selected) + name;
    if (lastEdit.current !== id) takeSnapshot(); // alan başına tek geri alma adımı
    lastEdit.current = id;
    selected.set(name, value);
  };

  const deleteSelected = () => {
    takeSnapshot();
    sourceRef.current.removeFeature(selected);
    setSelected(null);
  };

  const changeTool = (e) => {
    setActiveTool(e.target.value);
    setSelected(null);
  };

  const fieldProps = (name) => ({
    defaultValue: selected.get(name) ?? "",
    onChange: (e) => setAttribute(name, e.target.value),
    onBlur: () => (lastEdit.current = null),
  });

  return (
    <div style={{ width: "100%", height: "100dvh", position: "relative" }}>
      <div ref={mapRef} style={{ width: "100%", height: "100%" }} />

      <div
        style={{
          ...box,
          position: "absolute",
          top: 10,
          left: 45,
          right: 10,
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <select value={activeTool} onChange={changeTool}>
          <option value="">Seç</option>
          <option value="Point">Nokta</option>
          <option value="LineString">Çizgi</option>
          <option value="Polygon">Poligon</option>
          <option value="Modify">Düzenle</option>
        </select>
        <button onClick={undo}>Geri al</button>
        <button onClick={redo}>İleri al</button>
        <button onClick={addRandomPoints}>1000 nokta ekle</button>
        <button onClick={() => pointSourceRef.current.clear()}>
          Test noktalarını temizle
        </button>
        <button onClick={exportGeoJSON}>GeoJSON dışa aktar</button>
        <label>
          İçe aktar:{" "}
          <input type="file" accept=".geojson,.json" onChange={importGeoJSON} />
        </label>
      </div>

      {selected && (
        // key: başka geometri seçilince form yeni değerlerle açılır
        <div
          key={getUid(selected)}
          style={{
            ...box,
            position: "absolute",
            bottom: 30,
            right: 10,
            width: 200,
            display: "grid",
            gap: 6,
          }}
        >
          <input placeholder="İsim" {...fieldProps("name")} />
          <select {...fieldProps("category")}>
            <option value="">Kategori seç</option>
            <option value="park">Park</option>
            <option value="bina">Bina</option>
            <option value="yol">Yol</option>
          </select>
          <textarea placeholder="Not" {...fieldProps("note")} />
          <button onClick={deleteSelected}>Sil</button>
        </div>
      )}

      {measure && (
        <div style={{ ...box, position: "absolute", bottom: 20, left: 20 }}>
          {measure}
        </div>
      )}
    </div>
  );
}

export default App;