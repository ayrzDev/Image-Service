# Image Processing API

Express.js ve Sharp kullanılarak geliştirilmiş resim işleme API'si.

## Özellikler

- 📤 Resim yükleme (JPG, PNG, WebP)
- 🔄 Resim boyutlandırma (orantıyı koruyarak)
- 🖼️ Thumbnail oluşturma (kare, kırparak)
- 💾 Akıllı cache sistemi
- 🚫 Dosya boyutu ve tip kontrolü (max 5MB)

## Kurulum

```bash
npm install
```

## Çalıştırma

```bash
npm start
```

API `http://localhost:3000` adresinde çalışacaktır.

## API Endpoints

### GET /
Ana endpoint - mevcut endpoint'leri listeler.

**Yanıt:**
```json
{
  "success": true,
  "message": "Image Processing API",
  "endpoints": { ... }
}
```

### POST /upload
Resim yükler ve benzersiz bir ID döndürür.

**İstek:**
- Method: POST
- Content-Type: multipart/form-data
- Field: `image` (dosya)

**Yanıt:**
```json
{
  "success": true,
  "message": "Dosya başarıyla yüklendi",
  "data": {
    "id": "abc-123-def",
    "originalName": "photo.jpg",
    "filename": "abc-123-def.jpg",
    "size": 1024000,
    "mimetype": "image/jpeg"
  }
}
```

### GET /resize
Resmi belirtilen boyutlara yeniden boyutlandırır (orantıyı koruyarak).

**Parametreler:**
- `id`: Dosya ID'si (gerekli)
- `width`: Hedef genişlik (gerekli)
- `height`: Hedef yükseklik (gerekli)

**Örnek:**
```
GET /resize?id=abc-123-def&width=800&height=600
```

**Yanıt:** İşlenmiş resim dosyası

### GET /thumbnail
Kare thumbnail oluşturur (gerekirse kırparak).

**Parametreler:**
- `id`: Dosya ID'si (gerekli)
- `size`: Thumbnail boyutu (piksel, kare) (gerekli)

**Örnek:**
```
GET /thumbnail?id=abc-123-def&size=300
```

**Yanıt:** Thumbnail resim dosyası

## Klasör Yapısı

```
image-api/
├─ uploads/          # Yüklenen orijinal dosyalar
├─ cache/           # İşlenmiş resim cache'i
├─ index.js         # Ana uygulama
├─ package.json     # Proje bağımlılıkları
└─ README.md        # Bu dosya
```

## Cache Sistemi

- İşlenmiş resimler `cache/` klasöründe saklanır
- Aynı parametrelerle tekrar istek geldiğinde cache'den döndürülür
- Cache dosya adları: `{original_name}_{operation}_{params}.{ext}`

## Hata Kodları

- `400`: Geçersiz parametreler veya dosya tipi
- `404`: Dosya bulunamadı
- `500`: Sunucu hatası

## Desteklenen Dosya Formatları

- JPEG (.jpg, .jpeg)
- PNG (.png)
- WebP (.webp)

## Sınırlar

- Maksimum dosya boyutu: 5MB
- Sadece görsel dosyalar kabul edilir

## Örnek Kullanım

### 1. Resim Yükleme
```bash
curl -X POST -F "image=@photo.jpg" http://localhost:3000/upload
```

### 2. Resim Boyutlandırma
```bash
curl "http://localhost:3000/resize?id=abc-123-def&width=800&height=600" --output resized.jpg
```

### 3. Thumbnail Oluşturma
```bash
curl "http://localhost:3000/thumbnail?id=abc-123-def&size=300" --output thumb.jpg
```

## Teknolojiler

- **Express.js**: Web framework
- **Multer**: Dosya yükleme
- **Sharp**: Resim işleme
- **UUID**: Benzersiz ID oluşturma
