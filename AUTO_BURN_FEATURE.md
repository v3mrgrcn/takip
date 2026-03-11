# 🔥 Otomatik Ders Yakma Özelliği - Test Senaryosu

## Özellik Açıklaması

Paket tarihi geçtiğinde sistem otomatik olarak:
1. ✅ Paketi "aktif" durumundan "tamamlanmış" durumuna alır
2. ✅ Ders adeti bazlı paketlerde kullanılmayan dersleri "yakılan" olarak işaretler

## Nasıl Çalışır?

### Kod Mantığı

```javascript
if (new Date() > new Date(sub.endDate) && sub.active) {
    sub.active = false;
    statusChanged = true;
    
    // Ders adeti bazlı paketlerde kullanılmayan dersleri yakılan olarak işaretle
    if (sub.type === 'count' && sub.totalLessons > 0) {
        const usedLessons = sub.lessons.filter(l => 
            l.status === 'completed' || l.status === 'burned'
        ).length;
        
        const remainingLessons = sub.totalLessons - usedLessons;
        
        // Kalan dersleri yakılan olarak ekle
        if (remainingLessons > 0) {
            const expireDate = sub.endDate;
            for (let i = 0; i < remainingLessons; i++) {
                sub.lessons.push({
                    date: expireDate,
                    startTime: '00:00',
                    endTime: '00:00',
                    status: 'burned',
                    note: 'Paket süresi doldu - Kullanılmadı'
                });
            }
        }
    }
}
```

## Test Senaryosu

### Senaryo 1: 12 Derslik Paket - 8 Ders Kullanıldı

**Başlangıç:**
- Paket: 12 ders
- Kullanılan: 8 ders (completed)
- Kalan: 4 ders
- Bitiş tarihi: 2026-01-20 (geçmiş)

**Beklenen Sonuç:**
- Paket durumu: `active: false`
- Toplam ders: 12
- Tamamlanan: 8
- Yakılan: 4 (otomatik eklendi)
- Yakılan dersler tarihi: 2026-01-20 (paket bitiş tarihi)
- Not: "Paket süresi doldu - Kullanılmadı"

### Senaryo 2: Süre Bazlı Paket

**Başlangıç:**
- Paket: Süre bazlı (sınırsız ders)
- Bitiş tarihi: 2026-01-20 (geçmiş)

**Beklenen Sonuç:**
- Paket durumu: `active: false`
- Yakılan ders eklenmez (çünkü ders adeti yok)

### Senaryo 3: Tüm Dersler Kullanıldı

**Başlangıç:**
- Paket: 10 ders
- Kullanılan: 10 ders
- Bitiş tarihi: 2026-01-20 (geçmiş)

**Beklenen Sonuç:**
- Paket durumu: `active: false`
- Yakılan ders eklenmez (çünkü kalan ders yok)

## Finansal Etki

Yakılan dersler finansal hesaplamalarda otomatik olarak gösterilir:

```javascript
const unitCost = sub.price / sub.totalLessons;
const burnedCount = sub.lessons.filter(l => l.status === 'burned').length;
const burnedMoney = burnedCount * unitCost;
```

**Örnek:**
- Paket: 1200 TL / 12 ders = 100 TL/ders
- Yakılan: 4 ders
- **Yanan Para: 400 TL** 🔥

## Kullanıcı Deneyimi

1. **Otomatik Tespit:** Kullanıcı herhangi bir sekmeye tıkladığında `renderList()` çalışır
2. **Otomatik İşaretleme:** Süresi geçmiş paketler tespit edilir ve işlenir
3. **Görsel Gösterim:** 
   - Paket "Geçmiş Paketler" sekmesine taşınır
   - Finansal badge'de yanan para gösterilir
   - Takvimde yakılan dersler kırmızı renkte görünür
4. **Ders Listesi:** Yakılan dersler "🔥 Yakıldı" etiketi ile gösterilir

## Avantajlar

✅ **Otomatik:** Kullanıcı manuel işlem yapmaz
✅ **Doğru Finansal Analiz:** Yanan para otomatik hesaplanır
✅ **Şeffaf:** Hangi derslerin neden yakıldığı açıkça belirtilir
✅ **Tarih Bilgisi:** Paket bitiş tarihi kaydedilir
✅ **İstatistiklere Yansır:** Yakılan dersler istatistiklerde görünür

## Notlar

- Sadece **ders adeti bazlı** paketlerde çalışır
- **Süre bazlı** paketlerde ders yakma olmaz (çünkü ders limiti yok)
- Yakılan dersler **düzenlenebilir** (kullanıcı isterse değiştirebilir)
- Yakılan dersler **silinebilir**
- Sistem her `renderList()` çağrısında kontrol yapar (performans etkisi minimal)

## Test Adımları

1. Geçmiş tarihli bir paket oluşturun
2. Birkaç ders ekleyin (paketten az)
3. Sekme değiştirin veya sayfayı yenileyin
4. "Geçmiş Paketler" sekmesini kontrol edin
5. Pakete tıklayın ve ders listesini inceleyin
6. Finansal badge'de yanan parayı kontrol edin
7. İstatistiklerde yakılan ders sayısını kontrol edin

---

**Özellik Durumu:** ✅ Aktif ve Çalışıyor
