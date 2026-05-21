# Opacus Hospitality OS — Personel Telegram Botu
# Komut Referansı (Tam Liste)

Bot Adı: @OpacusStaffBot  
Erişim: Yalnızca kayıtlı personel (DID doğrulamalı)  
Roller: Housekeeping / Maintenance / Concierge / Security / Manager / Receptionist  
Dil: TR / EN  
Opacus: Her eylem telemetri + reputation'a yansır

---

## /start

Tetikleyici: İlk giriş veya oturum süresi dolunca.

Akış:
1. Telegram ID ile personel kaydı sorgula
2. Kayıt yoksa → yöneticiye yönlendir
3. Kayıt varsa:
   - Hoş geldin mesajı: "Merhaba Ayşe, bugün 3. katta görevlisiniz."
   - Opacus DID doğrulama (sessiz — arka planda)
   - Günlük özet göster:
     * Aktif görev sayısı
     * Bekleyen görevler
     * Kendi SLA durumu
     * Reputation puanı
4. Rol bazlı ana menü:

Housekeeping Menüsü:
[📋 Görevlerim] [🏨 Oda Durumu]
[✅ Görevi Tamamla] [📸 Kanıt Yükle]
[🚨 Acil Bildir]  [👤 Profilim]

Maintenance Menüsü:
[🔧 Bakım Görevleri] [🆕 Arıza Bildir]
[📦 Stok Sorgula]   [✅ İş Tamamla]
[🚨 Acil]           [👤 Profilim]

Manager Menüsü:
[📊 Dashboard] [👥 Personel Durumu]
[🏨 Oda Haritası] [📋 Tüm Görevler]
[⚠️ Eskalasyonlar] [📈 Raporlar]

---

## /tasks

Tetikleyici: Tüm bekleyen görevleri listele.

Gösterilir:
- Görev ID
- Oda numarası
- Görev tipi (Temizlik / Servis / Bakım)
- Öncelik: 🔴 Acil / 🟡 Yüksek / 🟢 Normal
- Tahmini süre
- SLA kalan süre (dakika)
- Atanan kişi (boşsa "Atanmadı")

Her görev için butonlar:
[Kabul Et] [Detay]

Filtreler:
  /tasks all       → tüm açık görevler
  /tasks mine      → sadece bana atananlar
  /tasks urgent    → sadece acil görevler
  /tasks floor 3   → 3. kattaki görevler
  /tasks unassigned → atanmamış görevler (manager)

---

## /mytasks

Tetikleyici: Bana atanmış görevleri listele.

Gösterilir:
- Aktif görevlerim (öncelik sırasıyla)
- SLA saatine göre renk kodu
- H3 tabanlı optimal rota önerisi: "Önce 304'e git, sonra 308"
- Her görev: [Başladım] [Tamamlandı] [Sorun Var]

---

## /accept

Tetikleyici: Görevi kabul et ve üstlen.

Kullanım:
  /accept TASK-001

Akış:
1. Görev ID doğrula
2. Görev hâlâ açık mı?
3. Personel müsait mi? (aktif görev sayısı kontrol)
4. Opacus'a kabul eventi yaz
5. SLA timer başlar
6. Oda konumu + H3 navigasyon linki gönder
7. Diğer personele "Görev üstlenildi" bildirimi

---

## /complete

Tetikleyici: Görevi tamamlandı olarak işaretle.

Kullanım:
  /complete TASK-001

Akış:
1. "Kanıt fotoğrafı yükleyin" mesajı
2. Personel fotoğraf gönderir → bot alır
3. AI görsel doğrulama (oda temiz mi? arıza giderildi mi?)
4. Onaylanırsa:
   - 0G Storage'a fotoğraf yükle
   - Opacus'a completion proof yaz (hash)
   - SLA süresi hesapla → reputation güncelle
   - Misafire bildirim gönder (ilgiliyse)
5. Reddedilirse: "Lütfen tekrar deneyin — oda hâlâ dağınık görünüyor"

---

## /proof

Tetikleyici: Görev kanıtı yükle (fotoğraf/video).

Kullanım:
  /proof TASK-001

Akış:
1. Kamera açılır (veya galeriden seç)
2. Fotoğraf gönderilir
3. AI ön analiz: içerik uygun mu?
4. 0G Storage'a yükle → hash al
5. Opacus task kaydına hash bağla
6. "Kanıt kaydedildi: #abc123" onayı

---

## /start_task

Tetikleyici: Göreve başladığımı bildir.

Kullanım:
  /start_task TASK-001

Akış:
1. Başlangıç zamanı logla (Opacus telemetri)
2. SLA saati başlar
3. Konum check-in (H3 hücre doğrulama)
4. Görevi "In Progress" durumuna al
5. Manager'a bildirim (opsiyonel, öncelik yüksekse)

---

## /room

Tetikleyici: Oda bilgisi ve durumu sorgula.

Kullanım:
  /room 307

Gösterilir:
- Oda durumu: Temiz / Kirli / Serviste / Arızalı
- Misafir var mı?
- Aktif görevler
- Son temizlik zamanı
- IoT durum: Klima / Işıklar / Kilit
- Check-out saati (varsa)
- Minibar son açılış

---

## /report

Tetikleyici: Arıza veya sorun bildir.

Akış:
1. Kategori seç:
   [🔌 Elektrik] [❄️ Klima] [🚿 Su/Tesisat]
   [🔒 Kilit] [📺 TV/Teknoloji] [🪑 Mobilya]
   [🧹 Temizlik Sorunu] [🚨 Güvenlik]
2. Oda numarası gir
3. Açıklama yaz
4. Fotoğraf ekle (opsiyonel)
5. Aciliyet seç: [Acil] [Bugün] [Planlanabilir]
6. Maintenance Agent ticket oluşturur
7. En yakın teknisyene atanır (H3)
8. Ticket ID ver: "BK-2024-0892"

---

## /maintenance

Tetikleyici: Bakım görevleri (maintenance rolü için).

Alt komutlar:
  /maintenance list        → açık bakım ticketları
  /maintenance TICKET-001  → detay gör
  /maintenance parts       → gerekli parça listesi
  /maintenance order       → parça sipariş et
  /maintenance close       → ticket kapat

---

## /inventory

Tetikleyici: Stok ve malzeme yönetimi.

Gösterilir:
- Temizlik malzemeleri stoku
- Minibar dolum ihtiyaçları
- Havlu/çarşaf sayımı
- "Kritik stok" uyarıları

Akış:
  /inventory check      → stok durumu
  /inventory request    → malzeme talep et
  /inventory minibar 307 → 307 minibar sayımı

---

## /emergency

Tetikleyici: Acil durum bildirimi (her rol için).

Akış:
1. Acil tip seç:
   [🔥 Yangın] [🩺 Sağlık] [🔒 Güvenlik]
   [💧 Su Baskını] [⚡ Elektrik Kesintisi]
2. Konum: oda no veya alan adı
3. Kısa açıklama (opsiyonel)
4. ANINDA:
   - Security Agent tetiklenir
   - Manager'a push bildirimi
   - En yakın personel H3 ile bulunur
   - Acil protokol başlatılır
   - Gerekirse dış servis (112/110) yönlendirmesi

---

## /navigate

Tetikleyici: H3 tabanlı görev navigasyonu.

Kullanım:
  /navigate TASK-001

Akış:
1. Personelin mevcut konumu (H3 hücresi)
2. Görev konumu (oda H3 hücresi)
3. Optimal rota: "Asansör A → 3. kat → koridor sol → 307"
4. Tahmini yürüyüş süresi: "~2 dakika"
5. Aynı rotada başka görev varsa: "Yolda 305'i de temizleyebilirsiniz"

---

## /schedule

Tetikleyici: Günlük/haftalık program.

Gösterilir:
- Vardiya başlangıcı/bitişi
- Planlanmış görevler (saat sırasıyla)
- Atanmış odalar
- Mola saatleri
- Haftalık özet

---

## /status

Tetikleyici: Kendi durumunu güncelle.

  /status available    → Müsait
  /status busy         → Meşgul (aktif görev)
  /status break        → Mola
  /status offline      → Çevrimdışı (vardiya sonu)

Durum Opacus telemetrisine yazılır.
Housekeeping Agent, atama yaparken bu durumu kullanır.

---

## /profile

Tetikleyici: Kişisel profil ve istatistikler.

Gösterilir:
- Ad / Rol / Departman
- Opacus DID
- Reputation puanı (0-100)
- Tamamlanan görevler (bu ay / toplam)
- Ortalama yanıt süresi
- SLA uyum oranı
- Kalite skoru
- Rozet ve başarımlar
- Bu ayki prim tahmini

---

## /feedback

Tetikleyici: Misafir veya yönetici geri bildirimi al.

Gösterilir:
- Son 7 gündeki misafir yorumları
- Yönetici notları
- Performans trendleri

---

## /handover

Tetikleyici: Vardiya devri.

Akış:
1. Açık görevlerin listesi
2. Notlar yaz: "307'nin kliması ses çıkarıyor, bakım çağırdım"
3. Bir sonraki vardiyaya gönder
4. Opacus'a handover eventi kaydet

---

## /help

Her zaman erişilebilir.

İçerik:
- Tüm komutlar listesi (role göre filtrelenmiş)
- Acil protokol hatırlatması
- IT destek linki
- Manager iletişim butonu

---

## Komut Dışı Mesaj İşleme

Personel komut yazmadan metin gönderirse:

"307 bitti"                → /complete en son aktif görev
"Bozuk dolap var 212'de"   → /report otomatik başlatılır
"Bugün kaç görevim var"    → /mytasks özeti
"Mola veriyorum"           → /status break

Intent Parsing devrede — Concierge Agent personel mesajlarını da yorumlar.
