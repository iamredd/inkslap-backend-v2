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
const memberRouter = require('./routes/members');
const orderRouter = require('./routes/orders');
const dashboardRouter = require('./routes/dashboard');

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
app.use('/api/work-orders', vendorRouter);
app.use('/api/logistics', vendorRouter);
app.use('/api/members', memberRouter);
app.use('/api/orders', orderRouter);
app.use('/api/dashboard', dashboardRouter);

app.get('/api/exchange-rates', (req, res) => {
    const fallbackRates = [
        { currency: 'USD', buy: '31.52', sell: '31.62' },
        { currency: 'CNY', buy: '4.43', sell: '4.53' },
        { currency: 'HKD', buy: '4.01', sell: '4.06' },
        { currency: 'JPY', buy: '0.21', sell: '0.22' },
        { currency: 'EUR', buy: '34.20', sell: '34.60' }
    ];

    const request = require('https').get('https://rate.bot.com.tw/xrt?Lang=zh-TW', (response) => {
        let html = '';
        response.on('data', (chunk) => html += chunk);
        response.on('end', () => {
            try {
                const rates = [];
                const targets = ['USD', 'CNY', 'HKD', 'JPY', 'EUR'];

                targets.forEach(currency => {
                    const idx = html.indexOf(currency);
                    if (idx === -1) return;

                    const chunk = html.substring(idx, idx + 1500);
                    let sell = '-';
                    let buy = '-';

                    const spotSellMatch = chunk.match(/data-table="本行即期賣出"[^>]*>([^<]+)</);
                    const spotBuyMatch = chunk.match(/data-table="本行即期買入"[^>]*>([^<]+)</);

                    if (spotSellMatch && spotSellMatch[1].trim() !== '-') {
                        sell = spotSellMatch[1].trim();
                        buy = spotBuyMatch ? spotBuyMatch[1].trim() : '-';
                    } else {
                        const cashSellMatch = chunk.match(/data-table="本行現金賣出"[^>]*>([^<]+)</);
                        const cashBuyMatch = chunk.match(/data-table="本行現金買入"[^>]*>([^<]+)</);
                        if (cashSellMatch && cashSellMatch[1].trim() !== '-') {
                            sell = cashSellMatch[1].trim();
                            buy = cashBuyMatch ? cashBuyMatch[1].trim() : '-';
                        }
                    }

                    if (sell !== '-') {
                        rates.push({ currency, buy, sell });
                    }
                });

                if (rates.length === 0) throw new Error('No rates parsed');
                res.json({ rates, lastUpdate: new Date().toISOString() });
            } catch (e) {
                console.error('Rate parse error:', e.message);
                res.json({ rates: fallbackRates, lastUpdate: new Date().toISOString() });
            }
        });
    });

    request.on('error', (e) => {
        console.error('Rate fetch failed:', e.message);
        res.json({ rates: fallbackRates, lastUpdate: new Date().toISOString() });
    });
});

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
