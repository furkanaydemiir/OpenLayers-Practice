Görev 3: Mini CBS Editörü (Zor)

Amaç: Kullanıcının harita üzerinde veri çizip düzenleyebildiği, ölçüm yapabildiği ve veriyi dışarı aktarabildiği küçük bir CBS uygulaması.

Gereksinimler:

Araç çubuğundan nokta, çizgi ve poligon çizme (Draw), çizilenleri düzenleme (Modify) ve köşelere yapışma (Snap).
Bir geometri seçilince yan panelde öznitelik formu açılsın (isim, kategori, not). Değişiklikler feature özelliklerine yazılsın. Seçili geometriyi silme butonu da olsun.
Geometri tipine ve kategoriye göre dinamik stil uygula.
Ölçüm aracı: çizgi çizerken canlı uzunluğu, poligon çizerken canlı alanı göstersin. ol/sphere'deki getLength ve getArea ile jeodezik hesap yap, değeri km veya m² olarak formatla.
Veriyi localStorage'a kaydet, sayfa yenilenince geri yükle.
GeoJSON olarak dışa aktarma (indir) ve dosya seçip içe aktarma.
Çok sayıda nokta eklendiğinde (örneğin 1000 rastgele nokta üreten bir buton) Cluster ile kümelenme. Kümenin üzerinde nokta sayısı yazsın, tıklayınca küme genişlesin.
Undo/redo (en azından son çizimi geri alma).