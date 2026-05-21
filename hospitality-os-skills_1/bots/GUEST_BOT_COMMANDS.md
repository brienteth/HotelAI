# Opacus Hospitality OS — Misafir Telegram Bot
# Komut Referansı (Tam Liste)

Bot Adı: @OpacusHotelBot  
Dil: Çok dilli (otomatik algılama — TR/EN/DE/AR/RU)  
AI Motoru: 0G Compute + Concierge Agent  
Kimlik: Opacus DID + ZK Identity

---

## /start

Tetikleyici: İlk açılış veya bot sıfırlandığında.

Akış:
1. Dil algıla (Telegram locale'den)
2. Karşılama mesajı + görsel gönder
3. "Hesabınız var mı?" → [Giriş Yap] [Yeni Kayıt]
4. Yeni kayıt:
   - Ad / Soyad iste
   - Telefon numarası iste (Telegram'dan otomatik al)
   - E-posta iste
   - Opacus DID oluştur
   - Loyalty hesabı aç
5. Giriş:
   - Telegram ID ile eşleştir
   - Aktif rezervasyon varsa → direkt ana menüye
6. Ana menü inline keyboard'u göster

Inline Keyboard (Ana Menü):
[🏨 Rezervasyonlarım] [🔑 Oda Anahtarım]
[🛎 Concierge]       [🍽 Servisler]
[⭐ Sadakatim]       [💳 Faturalarım]
[🌍 Keşfet]          [⚙️ Ayarlar]

---

## /reserve

Tetikleyici: Otel rezervasyonu yapmak.

Akış:
1. "Hangi şehir/bölge?" → metin girişi
2. Booking Agent → H3 hücre sorgusu → yakın oteller listelenir
3. Tarih seçimi (takvim widget)
4. Misafir sayısı
5. Filtreler: [Spa] [Deniz Manzarası] [Evcil Hayvan] [Bütçe]
6. Otel listesi (fotoğraf + fiyat + puan)
7. Oda tipi seçimi
8. Özet ekranı
9. Ödeme: [Kredi Kartı] [Apple Pay] [USDC] [Stripe]
10. Onay → rezervasyon ID + QR kod gönder
11. Pre-arrival akışı başlatılır (Check-in Agent tetiklenir)

Komutlar:
  /reserve istanbul     → İstanbul'da otel ara
  /reserve              → Sihirbaz başlar

---

## /checkin

Tetikleyici: Check-in başlatmak (varış günü aktif).

Akış:
1. Aktif rezervasyon kontrol et
2. Check-in Agent devreye girer
3. "Kimlik doğrulama gerekiyor" → [Pasaport Tara] [ID Tara]
4. Mini App açılır → kamera → OCR + ZK Proof üretimi
5. Yüz doğrulama (liveness check)
6. Başarılıysa → dijital anahtar oluştur
7. Oda numarası + QR kod + NFC talimatları gönder
8. "Odanız hazır! Kat: 3, Oda: 307"
9. Otel haritası linki
10. Asansör kodu (varsa)

Komutlar:
  /checkin              → aktif rezervasyona göre başlar
  /checkin RES-2024-001 → rezervasyon ID ile

---

## /checkout

Tetikleyici: Check-out işlemi.

Akış:
1. Aktif konaklama kontrol et
2. Geç çıkış mevcut mu? → Occupancy Agent kontrol
3. Fatura özeti göster (ekstralar dahil)
4. "İtiraz var mı?" → [Evet] [Hayır, Onayla]
5. Fatura onaylanır → ödeme alınır
6. Dijital anahtar iptal
7. Sadakat puanları güncellenir
8. "Teşekkürler! Tekrar görüşmek üzere."
9. NPS anketi (1-5 yıldız)
10. Sonraki seyahat önerisi (Loyalty Agent)

---

## /key

Tetikleyici: Dijital oda anahtarı görüntüle.

Akış:
1. Aktif konaklama kontrol et
2. Token geçerlilik süresi kontrol et
3. QR kod göster (60 saniye yenilenir)
4. [NFC ile Aç] [QR ile Aç] seçenekleri
5. Misafir QR'ı okutunca kapı açılır
6. Ekstra erişim: [Minibar Kilidi] [Kasa] [Ortak Alan]

Komutlar:
  /key          → mevcut oda anahtarı
  /key refresh  → yeni token üret

---

## /room

Tetikleyici: Oda kontrollerini aç.

Mini App Açılır — Oda Kontrol Paneli:
- Klima: sıcaklık ayarı (slider)
- Işıklar: açık/kapalı + yoğunluk
- Perdeler: aç/kapat
- TV: açık/kapalı + kanal
- Rahatsız etme modu: toggle
- Temizlik talebi: düğme
- Yatak: ekstra yastık/yorgan iste

Komutlar:
  /room         → Mini App aç
  /room dnd     → Rahatsız etme modunu aç/kapat
  /room temp 22 → Klima 22°C'ye ayarla
  /room clean   → Temizlik talebi oluştur

---

## /concierge

Tetikleyici: AI Concierge ile konuş.

Akış:
1. Sohbet modu başlar
2. Concierge Agent Intent Parser devreye girer
3. Misafir her şeyi yazabilir:
   - "Sabah kahvaltısı nerede?"
   - "Spa randevusu almak istiyorum"
   - "En yakın eczane nerede?"
   - "Yarın için sürpriz romantik akşam planla"
   - "Arabamı park ettirdim, anahtarı alabilir miyim?"
4. Agent niyeti parse eder → göreve çevirir
5. Gerekirse personele iletir, gerekirse bilgi verir
6. Çözüm sonrası geri bildirim ister

Özel Sohbet Niyetleri:
- Yemek isteği    → Room Service Agent
- Yer önerisi     → H3 Concierge + 0G Compute
- Servis talebi   → Task oluştur → personele ilet
- Plan isteği     → Travel Planner Agent
- Şikayet         → CRM Agent + yöneticiye eskalasyon

---

## /service

Tetikleyici: Oda servisi siparişi.

Akış:
1. Menü kategorileri: [Yiyecek] [İçecek] [Minibar] [Temizlik Malzemesi]
2. Ürün listesi (fiyatlı)
3. Sepet → ödeme (odaya yansıt veya anlık ödeme)
4. Tahmini süre: "~25 dakika"
5. Gerçek zamanlı takip: "Siparişiniz hazırlanıyor..."
6. Teslimat onayı → misafir "Teslim Aldım" basar
7. SLA loglanır

Komutlar:
  /service          → menü aç
  /service towel    → havlu talep et
  /service water    → su getirt
  /service minibar  → minibar yenile

---

## /spa

Tetikleyici: Spa ve wellness rezervasyonu.

Akış:
1. Mevcut spa hizmetleri listele
2. Tarih/saat seçimi
3. Terapist tercihi (varsa)
4. Özel notlar (alerji, tercih)
5. Ödeme
6. Hatırlatma 30 dk önce gelir

Komutlar:
  /spa              → spa menüsü
  /spa book         → rezervasyon sihirbazı
  /spa cancel       → iptal

---

## /restaurant

Tetikleyici: Restoran ve yemek önerileri.

Akış:
1. "Otel restoranı mı yoksa dışarıda mı?"
2. Dışarıda → H3 cluster → yakın restoranlar (mesafe + puan + mutfak)
3. Filtre: [Türk] [Deniz Ürünleri] [Vejetaryen] [Bütçe]
4. Seçilen restoran → rezervasyon yap (entegrasyon varsa)
5. Konum linki (Google Maps)
6. Taksi/transfer iste → Transfer Agent

---

## /activities

Tetikleyici: Aktivite ve tur keşfi.

Akış:
1. Kategoriler: [Turlar] [Plaj] [Macera] [Kültür] [Gece Hayatı]
2. H3 yakın aktiviteler
3. Fiyat + süre + puan
4. Rezervasyon → ödeme
5. E-bilet Telegram'a gönderilir
6. Aktivite günü hatırlatma

---

## /transfer

Tetikleyici: Havalimanı/şehir içi transfer.

Akış:
1. Nereden → Nereye
2. Tarih + saat
3. Yolcu sayısı + bagaj
4. Araç tipi: [Standart] [Premium] [Van]
5. Fiyat teklifi
6. Onay → Transfer Agent → sürücü atar
7. Sürücü bilgisi + araç plakası + ETA gönderilir
8. Gerçek zamanlı konum takibi

Komutlar:
  /transfer airport → havalimanına transfer
  /transfer hotel   → havalimanından otele

---

## /invoice

Tetikleyici: Fatura ve harcamalar.

Akış:
1. Aktif/geçmiş faturalar
2. Harcama detayı (her kalem ayrı)
3. [PDF İndir] [E-posta Gönder] [İtiraz Et]
4. İtiraz → CRM Agent → yönetici bilgilendirilir

Komutlar:
  /invoice         → mevcut fatura
  /invoice history → geçmiş faturalar
  /invoice pdf     → PDF indir

---

## /loyalty

Tetikleyici: Sadakat programı.

Gösterilir:
- Puan bakiyesi
- Tier seviyesi (Silver / Gold / Platinum)
- Sonraki tier'a kaç puan
- Kullanılabilir avantajlar
- AI tarafından üretilen kişisel teklifler
- Puan geçmişi

Komutlar:
  /loyalty         → genel durum
  /loyalty redeem  → puan kullan
  /loyalty offers  → aktif teklifler
  /loyalty history → işlem geçmişi

---

## /upgrade

Tetikleyici: Oda yükseltme talebi.

Akış:
1. Mevcut oda tipi
2. Müsait üst oda tipleri + fiyat farkı
3. [Ücretsiz Yükselt] (puan varsa) [Fiyat Fark Öde]
4. Occupancy Agent onaylar
5. Yeni oda anahtarı gönderilir

---

## /lateout

Tetikleyici: Geç çıkış talebi.

Akış:
1. Geç çıkış müsaitlik: Occupancy Agent kontrol
2. Müsait saatler + ek ücret
3. Onay → fatura güncellenir
4. Oda anahtarı TTL uzatılır

---

## /plan

Tetikleyici: AI seyahat planlayıcı.

Akış:
1. "Bugün ne yapmak istersiniz?"
2. Travel Planner Agent → profil + hava durumu + H3 cluster
3. Tam gün programı önerisi:
   - Sabah: kahvaltı → plaj
   - Öğlen: restoran
   - Akşam: tur + akşam yemeği
4. Her aktivite için rezervasyon linki
5. Toplam maliyet özeti

---

## /help

Her zaman erişilebilir yardım komutu.

İçerik:
- Komut listesi
- Sık sorulan sorular
- Acil durum: otel telefonu
- Canlı destek: [Personele Bağlan]
- Bot sıfırlama: /start

---

## /settings

Tetikleyici: Tercih ve ayarlar.

Ayarlar:
- Dil değiştir
- Bildirim tercihleri
- Oda ısı/ışık varsayılanları
- Gizlilik: kimlik verilerini sil
- Ödeme yöntemi güncelle
- Hesabı kapat

---

## Özel Mesaj İşleme (Komut Dışı)

Misafir komut yazmadan düz metin gönderirse:

"Havlu getirin"         → /service towel tetiklenir
"Yarın 6'da kalk"       → Wake-up alarm oluştur
"Klima çok gürültülü"   → Maintenance ticket aç
"Wifi şifresi nedir?"   → Otomatik yanıt
"Teşekkürler"          → NPS sorusu + Loyalty puan

Her girdi Concierge Agent'a gönderilir, agent intent sınıflandırır.
