require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

// DB and Routers
const { db } = require('./database');
const authRouter = require('./routes/auth');
const productRouter = require('./routes/products');
const rulesetRouter = require('./routes/rulesets');
const procurementRouter = require('./routes/procurement');
const importRouter = require('./routes/import');
const statsRouter = require('./routes/stats');
const vendorRouter = require('./routes/vendors');

const app = express();
const PORT = process.env.PORT || 8080;

// Multer config
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
const upload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => cb(null, uploadsDir),
        filename: (req, file, cb) => cb(null, `${Date.now()}-${uuidv4().slice(0, 8)}${path.extname(file.originalname)}`)
    })
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadsDir));

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/products', productRouter);
app.use('/api/rulesets', rulesetRouter);
app.use('/api/procurement-products', procurementRouter);
app.use('/api/import', importRouter);
app.use('/api/stats', statsRouter);
app.use('/api/supply-chain', vendorRouter);

// Legacy / Assets Uploads (Keep in main for specialized multer needs if any)
app.post('/api/design/upload-asset', upload.fields([{ name: 'logo', maxCount: 1 }, { name: 'logo_text', maxCount: 1 }]), (req, res) => {
    res.json({ success: true, files: req.files });
});

// Global Error Handler
app.use((err, req, res, next) => {
    console.error(`[Error] ${req.method} ${req.url}:`, err.stack);
    res.status(err.status || 500).json({ error: process.env.NODE_ENV === 'production' ? '伺服器內部錯誤' : err.message });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on port ${PORT}`);
});
