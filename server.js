const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const xlsx = require('xlsx');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 8080;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Multer configuration for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `${Date.now()}-${uuidv4().slice(0, 8)}${ext}`);
    }
});
const upload = multer({ storage });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadsDir));

// =====================
// Products API
// =====================

// Get all products with filters and sorting
app.get('/api/products', (req, res) => {
    const {
        sort_by = 'created_at',
        order = 'DESC',
        category_id,
        date_start,
        date_end,
        keyword,
        color,
        spec
    } = req.query;

    let query = `SELECT * FROM products WHERE 1=1`;
    const params = [];

    if (category_id) {
        query += ` AND category_id = ?`;
        params.push(category_id);
    }

    if (date_start) {
        query += ` AND created_at >= ?`;
        params.push(date_start + ' 00:00:00');
    }

    if (date_end) {
        query += ` AND created_at <= ?`;
        params.push(date_end + ' 23:59:59');
    }

    if (keyword) {
        query += ` AND (title LIKE ? OR id LIKE ? OR description LIKE ?)`;
        params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }

    // Filter by variant specs (if ANY variant matches)
    if (color || spec) {
        query += ` AND id IN (SELECT product_id FROM product_variants WHERE 1=1`;
        if (color) {
            query += ` AND json_extract(metadata, '$.color') LIKE ?`;
            params.push(`%${color}%`);
        }
        if (spec) {
            query += ` AND json_extract(metadata, '$.spec') LIKE ?`;
            params.push(`%${spec}%`);
        }
        query += `)`;
    }

    // Sorting
    const allowedSortFields = ['created_at', 'updated_at', 'title', 'id'];
    const finalSortBy = allowedSortFields.includes(sort_by) ? sort_by : 'created_at';
    const finalOrder = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    query += ` ORDER BY ${finalSortBy} ${finalOrder}`;

    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Get single product with all details
app.get('/api/products/:id', (req, res) => {
    const productId = req.params.id;
    const result = {};

    db.get(`SELECT * FROM products WHERE id = ?`, [productId], (err, product) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!product) return res.status(404).json({ error: 'Product not found' });

        result.info = product;

        db.all(`SELECT * FROM product_variants WHERE product_id = ?`, [productId], (err, variants) => {
            result.variants = variants || [];

            db.all(`SELECT * FROM product_scenarios WHERE product_id = ?`, [productId], (err, scenarios) => {
                result.scenarios = scenarios || [];

                db.all(`SELECT * FROM product_editor_areas WHERE product_id = ?`, [productId], (err, areas) => {
                    result.editor_areas = areas || [];

                    db.all(`SELECT * FROM product_printing_methods WHERE product_id = ?`, [productId], (err, methods) => {
                        result.printing_methods = methods || [];

                        db.all(`SELECT * FROM product_assets WHERE product_id = ? ORDER BY sort_order`, [productId], (err, assets) => {
                            result.assets = assets || [];
                            res.json(result);
                        });
                    });
                });
            });
        });
    });
});

// Update product basic info
app.post('/api/products/:id', (req, res) => {
    const productId = req.params.id;
    const { title, status, subtitle, description, category_id, enable_editor, template_id, design_guidelines } = req.body;

    db.run(`UPDATE products SET title = ?, status = ?, subtitle = ?, description = ?, category_id = ?, 
            enable_editor = ?, template_id = ?, design_guidelines = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [title, status, subtitle, description, category_id, enable_editor ? 1 : 0, template_id, design_guidelines, productId],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, changes: this.changes });
        }
    );
});

// Create product
app.post('/api/products', (req, res) => {
    const { id, title, status } = req.body;
    const productId = id || `PRD-${uuidv4().slice(0, 8).toUpperCase()}`;

    db.run(`INSERT INTO products (id, title, status) VALUES (?, ?, ?)`,
        [productId, title, status || 'draft'],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, id: productId });
        }
    );
});

// Delete product
app.delete('/api/products/:id', (req, res) => {
    const productId = req.params.id;
    db.run(`DELETE FROM products WHERE id = ?`, [productId], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, changes: this.changes });
    });
});

// =====================
// Variants API
// =====================

app.get('/api/products/:id/variants', (req, res) => {
    const productId = req.params.id;
    db.all(`SELECT * FROM product_variants WHERE product_id = ? ORDER BY id`, [productId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.post('/api/products/:id/variants', (req, res) => {
    const productId = req.params.id;
    const { sku, name, is_active, metadata } = req.body;

    db.run(`INSERT INTO product_variants (product_id, sku, name, is_active, metadata) VALUES (?, ?, ?, ?, ?)`,
        [productId, sku, name, is_active !== false ? 1 : 0, JSON.stringify(metadata || {})],
        function (err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(400).json({ error: 'SKU 已存在' });
                }
                return res.status(500).json({ error: err.message });
            }
            res.json({ success: true, id: this.lastID });
        }
    );
});

app.put('/api/products/:id/variants/:vid', (req, res) => {
    const { vid } = req.params;
    const { sku, name, is_active, metadata } = req.body;

    db.run(`UPDATE product_variants SET sku = ?, name = ?, is_active = ?, metadata = ? WHERE id = ?`,
        [sku, name, is_active ? 1 : 0, JSON.stringify(metadata || {}), vid],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, changes: this.changes });
        }
    );
});

app.delete('/api/products/:id/variants/:vid', (req, res) => {
    const { vid } = req.params;
    db.run(`DELETE FROM product_variants WHERE id = ?`, [vid], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, changes: this.changes });
    });
});

// =====================
// Scenarios API
// =====================

app.get('/api/products/:id/scenarios', (req, res) => {
    const productId = req.params.id;
    db.all(`SELECT * FROM product_scenarios WHERE product_id = ? ORDER BY type`, [productId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.post('/api/products/:id/scenarios', (req, res) => {
    const productId = req.params.id;
    const { type, is_enabled, pricing_model, moq, unit_price, tiers, sampling_fee, setup_fee, delivery_days, quote_instruction } = req.body;

    db.get(`SELECT id FROM product_scenarios WHERE product_id = ? AND type = ?`, [productId, type], (err, existing) => {
        if (err) return res.status(500).json({ error: err.message });

        if (existing) {
            db.run(`UPDATE product_scenarios SET 
                is_enabled = ?, pricing_model = ?, moq = ?, unit_price = ?, tiers = ?, 
                sampling_fee = ?, setup_fee = ?, delivery_days = ?, quote_instruction = ?
                WHERE id = ?`,
                [is_enabled ? 1 : 0, pricing_model, moq, unit_price, JSON.stringify(tiers || []),
                    sampling_fee, setup_fee, delivery_days, quote_instruction, existing.id],
                function (err) {
                    if (err) return res.status(500).json({ error: err.message });
                    res.json({ success: true, id: existing.id, action: 'updated' });
                }
            );
        } else {
            db.run(`INSERT INTO product_scenarios 
                (product_id, type, is_enabled, pricing_model, moq, unit_price, tiers, sampling_fee, setup_fee, delivery_days, quote_instruction) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [productId, type, is_enabled ? 1 : 0, pricing_model, moq, unit_price, JSON.stringify(tiers || []),
                    sampling_fee, setup_fee, delivery_days, quote_instruction],
                function (err) {
                    if (err) return res.status(500).json({ error: err.message });
                    res.json({ success: true, id: this.lastID, action: 'created' });
                }
            );
        }
    });
});

app.post('/api/products/:id/scenarios/batch', (req, res) => {
    const productId = req.params.id;
    const { scenarios } = req.body;

    if (!Array.isArray(scenarios)) {
        return res.status(400).json({ error: 'scenarios must be an array' });
    }

    const results = [];
    let completed = 0;

    if (scenarios.length === 0) {
        return res.json({ success: true, results: [] });
    }

    scenarios.forEach(scenario => {
        const { type, is_enabled, pricing_model, moq, unit_price, tiers, sampling_fee, setup_fee, delivery_days, quote_instruction } = scenario;

        db.get(`SELECT id FROM product_scenarios WHERE product_id = ? AND type = ?`, [productId, type], (err, existing) => {
            if (existing) {
                db.run(`UPDATE product_scenarios SET 
                    is_enabled = ?, pricing_model = ?, moq = ?, unit_price = ?, tiers = ?, 
                    sampling_fee = ?, setup_fee = ?, delivery_days = ?, quote_instruction = ?
                    WHERE id = ?`,
                    [is_enabled ? 1 : 0, pricing_model, moq, unit_price, JSON.stringify(tiers || []),
                        sampling_fee, setup_fee, delivery_days, quote_instruction, existing.id],
                    function () {
                        results.push({ type, action: 'updated', id: existing.id });
                        completed++;
                        if (completed === scenarios.length) res.json({ success: true, results });
                    }
                );
            } else {
                db.run(`INSERT INTO product_scenarios 
                    (product_id, type, is_enabled, pricing_model, moq, unit_price, tiers, sampling_fee, setup_fee, delivery_days, quote_instruction) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [productId, type, is_enabled ? 1 : 0, pricing_model, moq, unit_price, JSON.stringify(tiers || []),
                        sampling_fee, setup_fee, delivery_days, quote_instruction],
                    function () {
                        results.push({ type, action: 'created', id: this.lastID });
                        completed++;
                        if (completed === scenarios.length) res.json({ success: true, results });
                    }
                );
            }
        });
    });
});

// =====================
// Validation API
// =====================

app.get('/api/products/:id/validate', (req, res) => {
    const productId = req.params.id;
    const validationResult = {
        valid: true,
        errors: [],
        warnings: []
    };

    db.get(`SELECT * FROM products WHERE id = ?`, [productId], (err, product) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!product) return res.status(404).json({ error: 'Product not found' });

        if (!product.title || product.title.trim() === '') {
            validationResult.errors.push({ code: 'MISSING_TITLE', message: '商品名稱為必填' });
            validationResult.valid = false;
        }

        db.get(`SELECT COUNT(*) as count FROM product_variants WHERE product_id = ? AND is_active = 1`, [productId], (err, variantCount) => {
            if (variantCount.count === 0) {
                validationResult.errors.push({ code: 'NO_ACTIVE_VARIANTS', message: '至少需要一個啟用的變體 (Variant)' });
                validationResult.valid = false;
            }

            db.get(`SELECT COUNT(*) as count FROM product_scenarios WHERE product_id = ? AND is_enabled = 1`, [productId], (err, scenarioCount) => {
                if (scenarioCount.count === 0) {
                    validationResult.errors.push({ code: 'NO_ENABLED_SCENARIOS', message: '至少需要啟用一個訂購情境 (Scenario)' });
                    validationResult.valid = false;
                }

                db.all(`SELECT * FROM product_scenarios WHERE product_id = ? AND is_enabled = 1`, [productId], (err, scenarios) => {
                    scenarios.forEach(s => {
                        if (s.pricing_model === 'fixed' && (!s.unit_price || s.unit_price <= 0)) {
                            validationResult.errors.push({
                                code: 'INVALID_FIXED_PRICE',
                                message: `${s.type} 情境使用固定價格但未設定單價`
                            });
                            validationResult.valid = false;
                        }
                        if (s.pricing_model === 'tiered') {
                            try {
                                const tiers = JSON.parse(s.tiers || '[]');
                                if (tiers.length === 0) {
                                    validationResult.warnings.push({
                                        code: 'EMPTY_TIERS',
                                        message: `${s.type} 情境使用階梯價格但未設定價格階梯`
                                    });
                                }
                            } catch (e) {
                                validationResult.errors.push({
                                    code: 'INVALID_TIERS_JSON',
                                    message: `${s.type} 情境價格階梯 JSON 格式錯誤`
                                });
                                validationResult.valid = false;
                            }
                        }
                        if (s.pricing_model === 'quote_only' && !s.quote_instruction) {
                            validationResult.warnings.push({
                                code: 'MISSING_QUOTE_INSTRUCTION',
                                message: `${s.type} 情境為詢價模式但未提供詢價說明`
                            });
                        }
                    });

                    res.json(validationResult);
                });
            });
        });
    });
});

// =====================
// Editor Areas API
// =====================

app.get('/api/products/:id/editor-areas', (req, res) => {
    const productId = req.params.id;
    db.all(`SELECT * FROM product_editor_areas WHERE product_id = ? ORDER BY id`, [productId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.post('/api/products/:id/editor-areas', (req, res) => {
    const productId = req.params.id;
    const { area_key, display_name, is_required, ruleset_id, geometry, mask_asset_id } = req.body;

    db.run(`INSERT INTO product_editor_areas (product_id, area_key, display_name, is_required, ruleset_id, geometry, mask_asset_id) 
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [productId, area_key, display_name, is_required ? 1 : 0, ruleset_id, JSON.stringify(geometry || {}), mask_asset_id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, id: this.lastID });
        }
    );
});

app.put('/api/products/:id/editor-areas/:aid', (req, res) => {
    const { aid } = req.params;
    const { area_key, display_name, is_required, ruleset_id, geometry, mask_asset_id } = req.body;

    db.run(`UPDATE product_editor_areas SET area_key = ?, display_name = ?, is_required = ?, ruleset_id = ?, geometry = ?, mask_asset_id = ? WHERE id = ?`,
        [area_key, display_name, is_required ? 1 : 0, ruleset_id, JSON.stringify(geometry || {}), mask_asset_id, aid],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, changes: this.changes });
        }
    );
});

app.delete('/api/products/:id/editor-areas/:aid', (req, res) => {
    const { aid } = req.params;
    db.run(`DELETE FROM product_editor_areas WHERE id = ?`, [aid], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, changes: this.changes });
    });
});

// =====================
// Printing Methods API
// =====================

app.get('/api/products/:id/printing-methods', (req, res) => {
    const productId = req.params.id;
    db.all(`SELECT * FROM product_printing_methods WHERE product_id = ? ORDER BY id`, [productId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows || []);
    });
});

app.post('/api/products/:id/printing-methods', (req, res) => {
    const productId = req.params.id;
    const { method_name, is_default } = req.body;

    if (is_default) {
        db.run(`UPDATE product_printing_methods SET is_default = 0 WHERE product_id = ?`, [productId]);
    }

    db.run(`INSERT INTO product_printing_methods (product_id, method_name, is_default) VALUES (?, ?, ?)`,
        [productId, method_name, is_default ? 1 : 0],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, id: this.lastID });
        }
    );
});

app.delete('/api/products/:id/printing-methods/:mid', (req, res) => {
    const { mid } = req.params;
    db.run(`DELETE FROM product_printing_methods WHERE id = ?`, [mid], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, changes: this.changes });
    });
});

// =====================
// File Upload API
// =====================

app.post('/api/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }
    res.json({
        success: true,
        file: {
            filename: req.file.filename,
            originalname: req.file.originalname,
            size: req.file.size,
            url: `/uploads/${req.file.filename}`
        }
    });
});

app.post('/api/upload/multiple', upload.array('files', 10), (req, res) => {
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'No files uploaded' });
    }
    res.json({
        success: true,
        files: req.files.map(f => ({
            filename: f.filename,
            originalname: f.originalname,
            size: f.size,
            url: `/uploads/${f.filename}`
        }))
    });
});

// =====================
// Members API (Phase 3)
// =====================

app.get('/api/members', (req, res) => {
    const { status, search } = req.query;
    let sql = `SELECT * FROM members`;
    const params = [];
    const conditions = [];

    if (status) {
        conditions.push(`status = ?`);
        params.push(status);
    }
    if (search) {
        conditions.push(`(company_name LIKE ? OR contact_name LIKE ? OR email LIKE ?)`);
        params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (conditions.length > 0) {
        sql += ` WHERE ` + conditions.join(' AND ');
    }
    sql += ` ORDER BY created_at DESC`;

    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/members/:id', (req, res) => {
    const memberId = req.params.id;

    db.get(`SELECT * FROM members WHERE id = ?`, [memberId], (err, member) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!member) return res.status(404).json({ error: 'Member not found' });

        db.all(`SELECT * FROM member_logos WHERE member_id = ?`, [memberId], (err, logos) => {
            db.all(`SELECT * FROM orders WHERE member_id = ? ORDER BY created_at DESC LIMIT 10`, [memberId], (err, orders) => {
                res.json({ ...member, logos: logos || [], recent_orders: orders || [] });
            });
        });
    });
});

app.post('/api/members', (req, res) => {
    const { company_name, contact_name, email, phone, address, tax_id, notes, status } = req.body;
    const id = `MBR-${uuidv4().slice(0, 8).toUpperCase()}`;

    db.run(`INSERT INTO members (id, company_name, contact_name, email, phone, address, tax_id, notes, status) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, company_name, contact_name, email, phone, address, tax_id, notes, status || 'active'],
        function (err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(400).json({ error: 'Email 已存在' });
                }
                return res.status(500).json({ error: err.message });
            }
            res.json({ success: true, id });
        }
    );
});

app.put('/api/members/:id', (req, res) => {
    const memberId = req.params.id;
    const { company_name, contact_name, email, phone, address, tax_id, notes, status } = req.body;

    db.run(`UPDATE members SET company_name = ?, contact_name = ?, email = ?, phone = ?, address = ?, 
            tax_id = ?, notes = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [company_name, contact_name, email, phone, address, tax_id, notes, status, memberId],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, changes: this.changes });
        }
    );
});

app.delete('/api/members/:id', (req, res) => {
    const memberId = req.params.id;
    db.run(`DELETE FROM members WHERE id = ?`, [memberId], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, changes: this.changes });
    });
});

// =====================
// Orders API (Phase 3)
// =====================

app.get('/api/orders', (req, res) => {
    const { status, member_id, search } = req.query;
    let sql = `SELECT o.*, m.company_name, m.contact_name, p.title as product_title 
               FROM orders o 
               LEFT JOIN members m ON o.member_id = m.id
               LEFT JOIN products p ON o.product_id = p.id`;
    const params = [];
    const conditions = [];

    if (status) {
        conditions.push(`o.status = ?`);
        params.push(status);
    }
    if (member_id) {
        conditions.push(`o.member_id = ?`);
        params.push(member_id);
    }
    if (search) {
        conditions.push(`(o.order_number LIKE ? OR m.company_name LIKE ?)`);
        params.push(`%${search}%`, `%${search}%`);
    }

    if (conditions.length > 0) {
        sql += ` WHERE ` + conditions.join(' AND ');
    }
    sql += ` ORDER BY o.created_at DESC`;

    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/orders/:id', (req, res) => {
    const orderId = req.params.id;

    db.get(`SELECT o.*, m.company_name, m.contact_name, m.email as member_email, m.phone as member_phone,
                   p.title as product_title, p.subtitle as product_subtitle
            FROM orders o 
            LEFT JOIN members m ON o.member_id = m.id
            LEFT JOIN products p ON o.product_id = p.id
            WHERE o.id = ?`, [orderId], (err, order) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!order) return res.status(404).json({ error: 'Order not found' });

        db.all(`SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at DESC`, [orderId], (err, history) => {
            res.json({ ...order, status_history: history || [] });
        });
    });
});

app.post('/api/orders', (req, res) => {
    const { member_id, product_id, variant_id, scenario_type, quantity, unit_price,
        shipping_fee, tax, shipping_address, notes } = req.body;

    const id = `ORD-${uuidv4().slice(0, 8).toUpperCase()}`;
    const orderNumber = `INK${new Date().getFullYear()}${String(Date.now()).slice(-6)}`;
    const subtotal = quantity * unit_price;
    const total_price = subtotal + (shipping_fee || 0) + (tax || 0);

    db.run(`INSERT INTO orders (id, order_number, member_id, product_id, variant_id, scenario_type, 
            quantity, unit_price, subtotal, shipping_fee, tax, total_price, shipping_address, notes) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, orderNumber, member_id, product_id, variant_id, scenario_type, quantity, unit_price,
            subtotal, shipping_fee || 0, tax || 0, total_price, shipping_address, notes],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });

            // Add initial status history
            db.run(`INSERT INTO order_status_history (order_id, status, changed_by, notes) VALUES (?, ?, ?, ?)`,
                [id, 'pending', 'system', '訂單建立']);

            res.json({ success: true, id, order_number: orderNumber });
        }
    );
});

app.put('/api/orders/:id', (req, res) => {
    const orderId = req.params.id;
    const { quantity, unit_price, shipping_fee, tax, shipping_address, notes, internal_notes } = req.body;

    const subtotal = quantity * unit_price;
    const total_price = subtotal + (shipping_fee || 0) + (tax || 0);

    db.run(`UPDATE orders SET quantity = ?, unit_price = ?, subtotal = ?, shipping_fee = ?, tax = ?, 
            total_price = ?, shipping_address = ?, notes = ?, internal_notes = ?, updated_at = CURRENT_TIMESTAMP 
            WHERE id = ?`,
        [quantity, unit_price, subtotal, shipping_fee || 0, tax || 0, total_price, shipping_address, notes, internal_notes, orderId],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, changes: this.changes });
        }
    );
});

app.put('/api/orders/:id/status', (req, res) => {
    const orderId = req.params.id;
    const { status, changed_by, notes } = req.body;

    const validStatuses = ['pending', 'confirmed', 'in_production', 'completed', 'shipped', 'cancelled'];
    if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
    }

    db.run(`UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [status, orderId],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });

            // Add to status history
            db.run(`INSERT INTO order_status_history (order_id, status, changed_by, notes) VALUES (?, ?, ?, ?)`,
                [orderId, status, changed_by || 'admin', notes || '']);

            res.json({ success: true, changes: this.changes });
        }
    );
});

// =====================
// Import API (Phase 3)
// =====================

app.post('/api/import/preview', upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const filePath = req.file.path;
    const ext = path.extname(req.file.originalname).toLowerCase();

    let results = [];

    if (ext === '.csv') {
        const csv = require('csv-parser');
        fs.createReadStream(filePath)
            .pipe(csv())
            .on('data', (data) => results.push(data))
            .on('end', () => processPreview(results, 'csv', filePath, req.file.originalname, res))
            .on('error', (err) => {
                res.status(500).json({ error: 'CSV parsing failed: ' + err.message });
                if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
            });
    } else if (ext === '.xlsx' || ext === '.xls') {
        try {
            const workbook = xlsx.readFile(filePath);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            results = xlsx.utils.sheet_to_json(worksheet);
            processPreview(results, 'excel', filePath, req.file.originalname, res);
        } catch (err) {
            res.status(500).json({ error: 'Excel parsing failed: ' + err.message });
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }
    } else {
        res.status(400).json({ error: 'Unsupported format. Please upload CSV or Excel.' });
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
});

function processPreview(results, fileType, filePath, originalName, res) {
    const parsed = results.map((row, index) => {
        const errors = [];
        const rowType = row.row_type || 'product';

        if (rowType === 'product' && !row.title) {
            errors.push({ code: 'IMP-ROW-REQUIRED', field: 'title', message: '商品名稱為必填' });
        }
        if (rowType === 'variant') {
            if (!row.product_id) errors.push({ code: 'IMP-ROW-REQUIRED', field: 'product_id', message: '產品 ID 為必填' });
            if (!row.sku) errors.push({ code: 'IMP-ROW-REQUIRED', field: 'sku', message: 'SKU 為必填' });
        }

        return {
            row_number: index + 1,
            row_type: rowType,
            data: row,
            errors,
            valid: errors.length === 0
        };
    });

    res.json({
        success: true,
        file_name: originalName,
        file_type: fileType,
        total_rows: parsed.length,
        valid_count: parsed.filter(r => r.valid).length,
        error_count: parsed.filter(r => !r.valid).length,
        preview: parsed.slice(0, 20),
        columns: results.length > 0 ? Object.keys(results[0]) : []
    });

    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
}

app.post('/api/import/apply', (req, res) => {
    const { rows, file_name, file_type = 'csv' } = req.body;

    if (!Array.isArray(rows) || rows.length === 0) {
        return res.status(400).json({ error: 'No rows to import' });
    }

    let successCount = 0;
    let errorCount = 0;
    const changeSet = [];

    const processRow = (index) => {
        if (index >= rows.length) {
            db.run(`INSERT INTO import_history (file_name, file_type, row_count, success_count, error_count, change_set) 
                    VALUES (?, ?, ?, ?, ?, ?)`,
                [file_name, file_type, rows.length, successCount, errorCount, JSON.stringify(changeSet)]);

            return res.json({
                success: true,
                total_rows: rows.length,
                success_count: successCount,
                error_count: errorCount
            });
        }

        const row = rows[index];
        const rowData = row.data || row;
        const rowType = rowData.row_type || 'product';

        if (rowType === 'product') {
            const id = rowData.product_id || rowData.id || `PRD-${uuidv4().slice(0, 8).toUpperCase()}`;
            db.run(`INSERT OR REPLACE INTO products (id, title, status, subtitle, description, category_id) VALUES (?, ?, ?, ?, ?, ?)`,
                [id, rowData.title, rowData.status || 'draft', rowData.subtitle, rowData.description, rowData.category_id],
                function (err) {
                    if (err) {
                        errorCount++;
                        changeSet.push({ row: index + 1, type: 'product', action: 'error', error: err.message });
                    } else {
                        successCount++;
                        changeSet.push({ row: index + 1, type: 'product', action: this.changes > 0 ? 'updated' : 'created', id });
                    }
                    processRow(index + 1);
                }
            );
        } else if (rowType === 'variant') {
            db.run(`INSERT INTO product_variants (product_id, sku, name, metadata) VALUES (?, ?, ?, ?)`,
                [rowData.product_id, rowData.sku, rowData.variant_name || rowData.name, JSON.stringify({ color: rowData.color, spec: rowData.spec })],
                function (err) {
                    if (err) {
                        errorCount++;
                        changeSet.push({ row: index + 1, type: 'variant', action: 'error', error: err.message });
                    } else {
                        successCount++;
                        changeSet.push({ row: index + 1, type: 'variant', action: 'created', id: this.lastID });
                    }
                    processRow(index + 1);
                }
            );
        } else {
            processRow(index + 1);
        }
    };

    processRow(0);
});

app.get('/api/import/history', (req, res) => {
    db.all(`SELECT * FROM import_history ORDER BY created_at DESC LIMIT 50`, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// =====================
// ID Generation Utility (Random Alphanumeric)
// =====================
app.get('/api/utils/next-id', (req, res) => {
    const { category } = req.query;
    const prefix = (category || 'PRD').toUpperCase().slice(0, 3);
    const dateStr = new Date().toISOString().slice(2, 4) + new Date().toISOString().slice(5, 7); // YYMM
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    const generateRandomCode = () => {
        let code = '';
        for (let i = 0; i < 4; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return code;
    };

    const tryGenerateUniqueId = () => {
        const randomCode = generateRandomCode();
        const fullId = `${prefix}-${dateStr}-${randomCode}`;

        // Check if this ID already exists (ever used)
        db.get(`SELECT id FROM products WHERE id = ?`, [fullId], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });

            if (row) {
                // Collision! Try again
                tryGenerateUniqueId();
            } else {
                // Success! This ID is fresh
                res.json({ nextId: fullId });
            }
        });
    };

    tryGenerateUniqueId();
});

// =====================
// Dashboard Stats API
// =====================

app.get('/api/stats', (req, res) => {
    const stats = {};
    db.get(`SELECT COUNT(*) as total, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active FROM products`, (err, products) => {
        stats.products = products;
        db.get(`SELECT COUNT(*) as total FROM members WHERE status = 'active'`, (err, members) => {
            stats.members = members;
            db.get(`SELECT COUNT(*) as pending, SUM(total_price) as revenue FROM orders`, (err, orders) => {
                stats.orders = orders;
                db.get(`SELECT COUNT(*) as count FROM orders WHERE status = 'pending'`, (err, pending) => {
                    stats.pending_orders = pending.count;
                    res.json(stats);
                });
            });
        });
    });
});

// =====================
// Design Mode API (Sync back to IDE)
// =====================

const assetUpload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => {
            const dest = file.fieldname === 'logo' ? 'public/assets/icons/' : 'public/assets/img/';
            cb(null, dest);
        },
        filename: (req, file, cb) => {
            cb(null, file.originalname);
        }
    })
});

app.post('/api/design/upload-asset', assetUpload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'logo_text', maxCount: 1 }
]), (req, res) => {
    res.json({ success: true, files: req.files });
});

app.post('/api/design/save-css', (req, res) => {
    const { css } = req.body;
    if (!css) return res.status(400).json({ error: 'No CSS content provided' });

    const cssPath = path.join(__dirname, 'public', 'index.css');
    try {
        fs.writeFileSync(cssPath, css, 'utf8');
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Failed to save CSS: ' + err.message });
    }
});

app.get('/api/design/current-css', (req, res) => {
    const cssPath = path.join(__dirname, 'public', 'index.css');
    try {
        const css = fs.readFileSync(cssPath, 'utf8');
        res.send(css);
    } catch (err) {
        res.status(500).json({ error: 'Failed to read CSS: ' + err.message });
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
