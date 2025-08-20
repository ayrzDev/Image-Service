const express = require('express');
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;

// Klasörlerin var olduğundan emin olalım
const ensureDirectoryExists = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

ensureDirectoryExists('./uploads');
ensureDirectoryExists('./cache');

// Multer konfigürasyonu
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, './uploads');
  },
  filename: (req, file, cb) => {
    const uniqueId = uuidv4();
    const extension = path.extname(file.originalname);
    cb(null, uniqueId + extension);
  }
});

// Dosya filtreleme
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Sadece JPG, PNG ve WebP dosyaları kabul edilir.'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB
  },
  fileFilter: fileFilter
});

// Middleware
app.use(express.json());

// Cache dosya adı oluşturma fonksiyonu
const generateCacheFileName = (originalName, operation, params) => {
  const baseName = path.parse(originalName).name;
  const extension = path.parse(originalName).ext;
  
  if (operation === 'resize') {
    return `${baseName}_resize_${params.width}x${params.height}${extension}`;
  } else if (operation === 'thumbnail') {
    return `${baseName}_thumb_${params.size}x${params.size}${extension}`;
  }
  
  return originalName;
};

// Ana endpoint - mevcut endpointleri listele
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Image Processing API',
    endpoints: {
      'POST /upload': 'Resim yükle ve ID al',
      'GET /resize': 'Resmi boyutlandır - parametreler: id, width, height',
      'GET /thumbnail': 'Kare thumbnail oluştur - parametreler: id, size'
    },
    usage: {
      upload: 'POST /upload (multipart/form-data ile "image" field)',
      resize: 'GET /resize?id=<file-id>&width=<width>&height=<height>',
      thumbnail: 'GET /thumbnail?id=<file-id>&size=<size>'
    }
  });
});

// Resim yükleme endpoint'i
app.post('/upload', upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Dosya yüklenmedi. "image" field\'ını kullanın.'
      });
    }

    const fileId = path.parse(req.file.filename).name;
    
    res.json({
      success: true,
      message: 'Dosya başarıyla yüklendi',
      data: {
        id: fileId,
        originalName: req.file.originalname,
        filename: req.file.filename,
        size: req.file.size,
        mimetype: req.file.mimetype
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Dosya yükleme sırasında hata oluştu',
      error: error.message
    });
  }
});

// Resim boyutlandırma endpoint'i
app.get('/resize', async (req, res) => {
  try {
    const { id, width, height } = req.query;
    
    if (!id || !width || !height) {
      return res.status(400).json({
        success: false,
        message: 'id, width ve height parametreleri gerekli'
      });
    }

    const widthNum = parseInt(width);
    const heightNum = parseInt(height);
    
    // Güvenlik kontrolü: Maksimum boyut sınırı
    const MAX_DIMENSION = 10000; // 10000 piksel maksimum
    
    if (isNaN(widthNum) || isNaN(heightNum) || widthNum <= 0 || heightNum <= 0) {
      return res.status(400).json({
        success: false,
        message: 'width ve height pozitif sayı olmalı'
      });
    }
    
    if (widthNum > MAX_DIMENSION || heightNum > MAX_DIMENSION) {
      return res.status(400).json({
        success: false,
        message: `Maksimum boyut ${MAX_DIMENSION}px olabilir`
      });
    }

    // Orijinal dosyayı bul
    const uploadsDir = './uploads';
    const files = fs.readdirSync(uploadsDir);
    const originalFile = files.find(file => path.parse(file).name === id);
    
    if (!originalFile) {
      return res.status(404).json({
        success: false,
        message: 'Dosya bulunamadı'
      });
    }

    const originalPath = path.join(uploadsDir, originalFile);
    
    // Cache dosya adını oluştur
    const cacheFileName = generateCacheFileName(originalFile, 'resize', { width: widthNum, height: heightNum });
    const cachePath = path.join('./cache', cacheFileName);

    // Cache'de varsa direkt döndür
    if (fs.existsSync(cachePath)) {
      return res.sendFile(path.resolve(cachePath));
    }

    // Resmi yeniden boyutlandır (orantıyı koruyarak)
    await sharp(originalPath)
      .resize(widthNum, heightNum, {
        fit: 'inside',
        withoutEnlargement: true
      })
      .toFile(cachePath);

    res.sendFile(path.resolve(cachePath));
    
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Resim işleme sırasında hata oluştu',
      error: error.message
    });
  }
});

// Thumbnail oluşturma endpoint'i
app.get('/thumbnail', async (req, res) => {
  try {
    const { id, size } = req.query;
    
    if (!id || !size) {
      return res.status(400).json({
        success: false,
        message: 'id ve size parametreleri gerekli'
      });
    }

    const sizeNum = parseInt(size);
    
    // Güvenlik kontrolü: Maksimum boyut sınırı
    const MAX_DIMENSION = 10000; // 10000 piksel maksimum
    
    if (isNaN(sizeNum) || sizeNum <= 0) {
      return res.status(400).json({
        success: false,
        message: 'size pozitif sayı olmalı'
      });
    }
    
    if (sizeNum > MAX_DIMENSION) {
      return res.status(400).json({
        success: false,
        message: `Maksimum boyut ${MAX_DIMENSION}px olabilir`
      });
    }

    // Orijinal dosyayı bul
    const uploadsDir = './uploads';
    const files = fs.readdirSync(uploadsDir);
    const originalFile = files.find(file => path.parse(file).name === id);
    
    if (!originalFile) {
      return res.status(404).json({
        success: false,
        message: 'Dosya bulunamadı'
      });
    }

    const originalPath = path.join(uploadsDir, originalFile);
    
    // Cache dosya adını oluştur
    const cacheFileName = generateCacheFileName(originalFile, 'thumbnail', { size: sizeNum });
    const cachePath = path.join('./cache', cacheFileName);

    // Cache'de varsa direkt döndür
    if (fs.existsSync(cachePath)) {
      return res.sendFile(path.resolve(cachePath));
    }

    // Kare thumbnail oluştur (gerekirse kırp)
    await sharp(originalPath)
      .resize(sizeNum, sizeNum, {
        fit: 'cover',
        position: 'center'
      })
      .toFile(cachePath);

    res.sendFile(path.resolve(cachePath));
    
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Thumbnail oluşturma sırasında hata oluştu',
      error: error.message
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'Dosya boyutu 5MB\'den büyük olamaz'
      });
    }
  }
  
  res.status(500).json({
    success: false,
    message: error.message || 'Sunucu hatası'
  });
});

// Static dosyalar için (API route'larından sonra)
app.use(express.static('.'));

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint bulunamadı'
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Image Processing API sunucusu ${PORT} portunda çalışıyor`);
  console.log(`📖 API dokümantasyonu için: http://localhost:${PORT}/`);
});
