import View from "ol/View";
import TileLayer from "ol/layer/Tile";
import Map from "ol/Map";
import { OSM } from "ol/source";
import React, { useEffect, useState } from "react";
import { useRef } from "react";
import "ol/ol.css";
import { fromLonLat } from "ol/proj";
import VectorTile from "ol/VectorTile";
import VectorSource from "ol/source/Vector";
import VectorLayer from "ol/layer/Vector";
import Style from "ol/style/Style";
import Stroke from "ol/style/Stroke";
import { Feature, Overlay } from "ol";
import { Point } from "ol/geom";
import Fill from "ol/style/Fill";
import CircleStyle from "ol/style/Circle";
const places = [ // Koordinat açıklama ve isim bilgilerini içeren veri
  {
    name: "Anıtkabir",
    description:
      "Mustafa Kemal Atatürk'ün anıt mezarı ve Türkiye'nin en çok ziyaret edilen yerlerinden biri.",
    coords: [32.8369, 39.9256],
  },
  {
    name: "Kızılay Meydanı",
    description: "Ankara'nın kalbi sayılan, ulaşım ve alışveriş merkezi.",
    coords: [32.8541, 39.9208],
  },
  {
    name: "Atakule",
    description: "Çankaya'da şehri yukarıdan gören kule ve alışveriş merkezi.",
    coords: [32.8564, 39.8864],
  },
  {
    name: "Ankara Kalesi",
    description: "Ulus'ta, şehrin tarihi merkezine hâkim bir kale.",
    coords: [32.8644, 39.9406],
  },
  {
    name: "ODTÜ",
    description: "Orta Doğu Teknik Üniversitesi ana kampüsü.",
    coords: [32.7847, 39.8914],
  },
  {
    name: "Kocatepe Camii",
    description: "Kızılay yakınındaki, Ankara'nın en büyük camilerinden biri.",
    coords: [32.8606, 39.9189],
  },
];
const features = places.map((p) => {
  const feature = new Feature({ // Feature bir geometri ile o geometriye ait bilgileri bir pakette tutan nesnedir.
    geometry: new Point(fromLonLat(p.coords)),
    name: p.name,
    description: p.description,
  });
  return feature;
});

function App() {
  const [selected, setSelected] = useState(null);
  const mapRef = useRef(null);
  const overlayRef = useRef(null);
  const popupRef = useRef(null);
  useEffect(() => {
    const osmLayer = new TileLayer({
      source: new OSM(),
    });

    const vectorSource = new VectorSource({ // VectorSource VectorLayerların depolandığı kutudur.
      features: features, // features propsu ile elimdeki features'ları bu depoya koydum
    });

    const vectorTileLayer = new VectorLayer({ // Yeni bir vektör layerı oluşturdum kaynağının vektorSource oldugunu belirttim bu vektorSource ayrıca
        // Benim featurelarımı da içeriyor. stil tanımlamalarını da yaptım.
      source: vectorSource,
      style: new Style({
        image: new CircleStyle({
          radius: 8,
          fill: new Fill({ color: "red" }),
          stroke: new Stroke({ color: "white", width: 2 }),
        }),
      }),
    });

    const mapView = new View({ // Map için View objesi oluşturdum
      center: fromLonLat([32.8561, 39.9264]),
      zoom: 12,
    });
    
    // Bunu bilmiyorum bana anlatman gerekiyor 
    const overlay = new Overlay({
      element: popupRef.current,
      positioning: "bottom-center",
      offset: [0, -10],
      autoPan: true,
    });
    // haritamı oluşturdum hedef divi layerları ve görünümümü verdim
    const map = new Map({
      target: "map",
      layers: [osmLayer, vectorTileLayer],
      overlays: [overlay],
      view: mapView,
    });
    // Haritaya tıkladığımda pikselde feature bilgisi var mı diye kontrol ettim varsa setSelected'ı feature'ın içinden get ile name ve decsriptionu alıp verdim.
    map.on("singleclick", (e) => {
      const feature = map.forEachFeatureAtPixel(e.pixel, (f) => f);
      if (feature) {
        setSelected({
          name: feature.get("name"),
          description: feature.get("description"),
        });
        overlay.setPosition(feature.getGeometry().getCoordinates()); // overlayı bana anlatman laızm.
      } else {
        overlay.setPosition(undefined);
      }
    });
    map.on("pointermove", (e) => {
      map.getTargetElement().style.cursor = map.hasFeatureAtPixel(e.pixel)
        ? "pointer"
        : "";
    }); // bunu da anlatman gerekiyor ama düşündüğüm şey haritada gezerken pixelde feature varsa pointer yapıyor.

    return () => {
      map.setTarget(undefined); // kurtarma fonksiyonu
    };
  }, []);

  return (
    <>
      <div style={{ position: "relative", width: "100%", height: "100dvh" }}>
        <div id="map" ref={mapRef} style={{ width: "100%", height: "100%" }} />

        <div
          ref={popupRef}
          style={{
            backgroundColor: "white",
            padding: "12px 16px",
            borderRadius: "8px",
            minWidth: "200px",
            boxShadow: "0 2px 10px rgba(0,0,0,0.2)",
          }}
        >
          {selected && (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "4px" }}
            >
              <strong>{selected.name}</strong>
              <p style={{ margin: 0, fontSize: "13px" }}>
                {selected.description}
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default App;
