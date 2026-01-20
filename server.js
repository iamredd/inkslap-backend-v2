const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const xlsx = require('xlsx');
const { db, generateProductCode } = require('./database');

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
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadsDir));

// =====================
// Authentication API
// =====================

// Login
app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: '請輸入帳號與密碼' });
    }

    db.get(`SELECT * FROM users WHERE username = ? AND password = ? AND status = 'active'`,
        [username, password],
        (err, user) => {
            if (err) return res.status(500).json({ error: err.message });

            if (!user) {
                return res.status(401).json({ error: '帳號或密碼錯誤' });
            }

            // Generate simple token (base64 encoded user info)
            const token = Buffer.from(JSON.stringify({
                id: user.id,
                username: user.username,
                role: user.role,
                exp: Date.now() + 24 * 60 * 60 * 1000 // 24 hours
            })).toString('base64');

            res.json({
                success: true,
                token,
                user: {
                    id: user.id,
                    username: user.username,
                    display_name: user.display_name,
                    role: user.role
                }
            });
        }
    );
});

// Get current user info
app.get('/api/auth/me', (req, res) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: '未授權' });
    }

    try {
        const token = authHeader.substring(7);
        const decoded = JSON.parse(Buffer.from(token, 'base64').toString());

        // Check expiration
        if (decoded.exp < Date.now()) {
            return res.status(401).json({ error: 'Token 已過期' });
        }

        db.get(`SELECT id, username, display_name, role, status FROM users WHERE id = ?`,
            [decoded.id],
            (err, user) => {
                if (err) return res.status(500).json({ error: err.message });
                if (!user || user.status !== 'active') {
                    return res.status(401).json({ error: '用戶不存在或已停用' });
                }
                res.json({ user });
            }
        );
    } catch (e) {
        res.status(401).json({ error: 'Token 無效' });
    }
});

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

        if (product.product_ui_config) {
            try { product.product_ui_config = JSON.parse(product.product_ui_config); } catch (e) { product.product_ui_config = null; }
        }
        if (product.product_editor_config) {
            try { product.product_editor_config = JSON.parse(product.product_editor_config); } catch (e) { product.product_editor_config = null; }
        }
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

// Update product basic info (product_code is immutable)
app.post('/api/products/:id', (req, res) => {
    const productId = req.params.id;
    const { title, status, subtitle, description, category_id, enable_editor, template_id, design_guidelines, product_code } = req.body;

    // Forbid product_code update
    if (product_code !== undefined) {
        return res.status(400).json({
            error: 'PRODUCT_CODE_IMMUTABLE',
            message: '商品代碼不可修改'
        });
    }

    db.run(`UPDATE products SET title = ?, status = ?, subtitle = ?, description = ?, category_id = ?, 
            enable_editor = ?, template_id = ?, design_guidelines = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [title, status, subtitle, description, category_id, enable_editor ? 1 : 0, template_id, design_guidelines, productId],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, changes: this.changes });
        }
    );
});

// Update product UI config (Step-based) - always overwrite step0.code with product_code
// Also auto-creates a version record
app.put('/api/products/:id/ui-config', (req, res) => {
    const productId = req.params.id;
    let uiConfig = req.body;

    // Get user from auth header (optional)
    let userId = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        try {
            const token = authHeader.substring(7);
            const decoded = JSON.parse(Buffer.from(token, 'base64').toString());
            userId = decoded.id;
        } catch (e) { /* ignore */ }
    }

    // Fetch product's actual product_code and overwrite step0.code
    db.get(`SELECT product_code FROM products WHERE id = ?`, [productId], (err, product) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!product) return res.status(404).json({ error: 'Product not found' });

        // Overwrite step0.code with actual product_code
        if (uiConfig.step0) {
            uiConfig.step0.code = product.product_code || productId;
        }

        const config = JSON.stringify(uiConfig);

        db.run(`UPDATE products SET product_ui_config = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [config, productId],
            function (updateErr) {
                if (updateErr) return res.status(500).json({ error: updateErr.message });

                // Auto-create version record
                db.get(`SELECT COALESCE(MAX(version_number), 0) as max_version FROM product_ui_config_versions WHERE product_id = ?`,
                    [productId],
                    (vErr, vRow) => {
                        if (vErr) {
                            // Still return success even if version creation fails
                            return res.json({ success: true, ui_config: uiConfig, version_created: false });
                        }

                        const nextVersion = (vRow?.max_version || 0) + 1;
                        const versionId = `VER-${productId}-${nextVersion}`;

                        db.run(
                            `INSERT INTO product_ui_config_versions (id, product_id, version_number, ui_config, created_by) VALUES (?, ?, ?, ?, ?)`,
                            [versionId, productId, nextVersion, config, userId],
                            (insertErr) => {
                                if (insertErr) {
                                    return res.json({ success: true, ui_config: uiConfig, version_created: false });
                                }

                                // Cleanup: keep only last 10 auto-created versions (without version_name)
                                db.run(
                                    `DELETE FROM product_ui_config_versions 
                                     WHERE product_id = ? AND version_name IS NULL 
                                     AND id NOT IN (
                                         SELECT id FROM product_ui_config_versions 
                                         WHERE product_id = ? AND version_name IS NULL 
                                         ORDER BY version_number DESC LIMIT 10
                                     )`,
                                    [productId, productId],
                                    () => {
                                        res.json({
                                            success: true,
                                            ui_config: uiConfig,
                                            version_created: true,
                                            version_number: nextVersion
                                        });
                                    }
                                );
                            }
                        );
                    }
                );
            }
        );
    });
});

// Update product Editor config
app.put('/api/products/:id/editor-config', (req, res) => {
    const productId = req.params.id;
    const config = JSON.stringify(req.body);

    db.run(`UPDATE products SET product_editor_config = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [config, productId],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
});

// Validate UI Config
app.post('/api/products/:id/ui-config/validate', (req, res) => {
    const config = req.body;
    const errors = [];

    if (!config.step0?.name) errors.push({ code: 'PUI_0001', message: '商品標題不能為空' });
    if (!config.step0?.code) errors.push({ code: 'PUI_0002', message: '商品代碼不能為空' });

    if (config.step1?.color_selector?.enabled) {
        if (!config.step1.color_selector.options?.length) errors.push({ code: 'PUI_0101', message: '已啟用顏色選擇，但尚未新增任何顏色' });
        if (!config.step1.color_selector.default_option_id) errors.push({ code: 'PUI_0102', message: '尚未設定預設顏色' });
    }

    if (config.step2?.spec_selector?.enabled) {
        if (!config.step2.spec_selector.options?.length) errors.push({ code: 'PUI_0201', message: '已啟用規格選擇，但尚未新增任何規格' });
        if (!config.step2.spec_selector.default_option_id) errors.push({ code: 'PUI_0202', message: '尚未設定預設規格' });
    }

    if (config.step3?.customization?.enabled) {
        if (!config.step3.customization.areas?.length) errors.push({ code: 'PUI_0301', message: '已啟用客製化，但尚未定義任何編輯區域' });
    }

    if (!config.step4?.printing?.default_option_id) {
        errors.push({ code: 'PUI_0401', message: '尚未設定預設印製方式' });
    }

    const modes = config.step5?.order_modes || {};
    const hasEnabledMode = Object.values(modes).some(m => m.enabled);
    if (!hasEnabledMode) {
        errors.push({ code: 'PUI_0501', message: '至少需要啟用一種訂購模式 (空白/打樣/大宗)' });
    }

    res.json({ success: errors.length === 0, errors });
});

// Create product (Flow A: auto-generate product_code)
app.post('/api/products', (req, res) => {
    const { title, category_id, status, product_code } = req.body;

    // Forbid manual product_code input
    if (product_code) {
        return res.status(400).json({
            error: 'PRODUCT_CODE_FORBIDDEN',
            message: '商品代碼由系統自動產生，不可手動輸入'
        });
    }

    if (!title) {
        return res.status(400).json({ error: '商品標題為必填' });
    }

    // Generate product_code automatically
    const tenantCode = 'TW';
    generateProductCode(tenantCode, (err, generatedCode) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }

        const productId = `PRD-${uuidv4().slice(0, 8).toUpperCase()}`;

        db.run(
            `INSERT INTO products (id, product_code, title, category_id, status) VALUES (?, ?, ?, ?, ?)`,
            [productId, generatedCode, title, category_id || null, status || 'draft'],
            function (insertErr) {
                if (insertErr) return res.status(500).json({ error: insertErr.message });
                res.status(201).json({
                    success: true,
                    product_id: productId,
                    product_code: generatedCode,
                    title,
                    status: status || 'draft'
                });
            }
        );
    });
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
// Product UI Config Versioning API
// =====================

// List versions for a product
app.get('/api/products/:id/versions', (req, res) => {
    const productId = req.params.id;
    const limit = parseInt(req.query.limit) || 20;

    db.all(
        `SELECT v.*, u.display_name as created_by_name 
         FROM product_ui_config_versions v 
         LEFT JOIN users u ON v.created_by = u.id
         WHERE v.product_id = ? 
         ORDER BY v.version_number DESC
         LIMIT ?`,
        [productId, limit],
        (err, rows) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(rows || []);
        }
    );
});

// Get specific version
app.get('/api/products/:id/versions/:vid', (req, res) => {
    const { id, vid } = req.params;

    db.get(
        `SELECT v.*, u.display_name as created_by_name 
         FROM product_ui_config_versions v 
         LEFT JOIN users u ON v.created_by = u.id
         WHERE v.product_id = ? AND v.id = ?`,
        [id, vid],
        (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!row) return res.status(404).json({ error: 'VERSION_NOT_FOUND' });

            // Parse ui_config JSON
            if (row.ui_config) {
                try { row.ui_config = JSON.parse(row.ui_config); } catch (e) { /* ignore */ }
            }
            res.json(row);
        }
    );
});

// Create named version (snapshot)
app.post('/api/products/:id/versions', (req, res) => {
    const productId = req.params.id;
    const { version_name, notes } = req.body;

    if (!version_name) {
        return res.status(400).json({ error: '版本名稱為必填' });
    }

    // Get user from auth header
    let userId = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        try {
            const token = authHeader.substring(7);
            const decoded = JSON.parse(Buffer.from(token, 'base64').toString());
            userId = decoded.id;
        } catch (e) { /* ignore */ }
    }

    // Get current ui_config
    db.get(`SELECT product_ui_config FROM products WHERE id = ?`, [productId], (err, product) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!product) return res.status(404).json({ error: 'Product not found' });

        // Get next version number
        db.get(`SELECT COALESCE(MAX(version_number), 0) as max_version FROM product_ui_config_versions WHERE product_id = ?`,
            [productId],
            (vErr, vRow) => {
                if (vErr) return res.status(500).json({ error: vErr.message });

                const nextVersion = (vRow?.max_version || 0) + 1;
                const versionId = `VER-${productId}-${nextVersion}`;

                db.run(
                    `INSERT INTO product_ui_config_versions (id, product_id, version_number, version_name, ui_config, created_by, notes) 
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [versionId, productId, nextVersion, version_name, product.product_ui_config, userId, notes || null],
                    (insertErr) => {
                        if (insertErr) return res.status(500).json({ error: insertErr.message });
                        res.status(201).json({
                            success: true,
                            id: versionId,
                            version_number: nextVersion,
                            version_name
                        });
                    }
                );
            }
        );
    });
});

// Restore to a specific version
app.post('/api/products/:id/versions/:vid/restore', (req, res) => {
    const { id, vid } = req.params;

    db.get(`SELECT ui_config FROM product_ui_config_versions WHERE product_id = ? AND id = ?`,
        [id, vid],
        (err, version) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!version) return res.status(404).json({ error: 'VERSION_NOT_FOUND' });

            // Update product with this version's config
            db.run(`UPDATE products SET product_ui_config = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                [version.ui_config, id],
                function (updateErr) {
                    if (updateErr) return res.status(500).json({ error: updateErr.message });
                    res.json({ success: true, restored_version: vid });
                }
            );
        }
    );
});

// Compare two versions
app.post('/api/products/:id/versions/compare', (req, res) => {
    const { id } = req.params;
    const { version_a, version_b } = req.body;

    if (!version_a || !version_b) {
        return res.status(400).json({ error: '請指定兩個版本 ID' });
    }

    db.get(`SELECT ui_config, version_number, version_name, created_at FROM product_ui_config_versions WHERE product_id = ? AND id = ?`,
        [id, version_a],
        (err, vA) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!vA) return res.status(404).json({ error: `版本 ${version_a} 不存在` });

            db.get(`SELECT ui_config, version_number, version_name, created_at FROM product_ui_config_versions WHERE product_id = ? AND id = ?`,
                [id, version_b],
                (err2, vB) => {
                    if (err2) return res.status(500).json({ error: err2.message });
                    if (!vB) return res.status(404).json({ error: `版本 ${version_b} 不存在` });

                    let configA, configB;
                    try { configA = JSON.parse(vA.ui_config || '{}'); } catch (e) { configA = {}; }
                    try { configB = JSON.parse(vB.ui_config || '{}'); } catch (e) { configB = {}; }

                    // Simple diff - compare JSON keys
                    const diff = generateDiff(configA, configB);

                    res.json({
                        version_a: {
                            id: version_a,
                            version_number: vA.version_number,
                            version_name: vA.version_name,
                            created_at: vA.created_at,
                            config: configA
                        },
                        version_b: {
                            id: version_b,
                            version_number: vB.version_number,
                            version_name: vB.version_name,
                            created_at: vB.created_at,
                            config: configB
                        },
                        diff
                    });
                }
            );
        }
    );
});

// Helper: Generate diff between two objects
function generateDiff(objA, objB, path = '') {
    const changes = [];

    const allKeys = new Set([...Object.keys(objA || {}), ...Object.keys(objB || {})]);

    for (const key of allKeys) {
        const currentPath = path ? `${path}.${key}` : key;
        const valA = objA?.[key];
        const valB = objB?.[key];

        if (valA === undefined && valB !== undefined) {
            changes.push({ path: currentPath, type: 'added', newValue: valB });
        } else if (valA !== undefined && valB === undefined) {
            changes.push({ path: currentPath, type: 'deleted', oldValue: valA });
        } else if (typeof valA === 'object' && typeof valB === 'object' && valA !== null && valB !== null) {
            if (Array.isArray(valA) && Array.isArray(valB)) {
                if (JSON.stringify(valA) !== JSON.stringify(valB)) {
                    changes.push({ path: currentPath, type: 'modified', oldValue: valA, newValue: valB });
                }
            } else {
                changes.push(...generateDiff(valA, valB, currentPath));
            }
        } else if (valA !== valB) {
            changes.push({ path: currentPath, type: 'modified', oldValue: valA, newValue: valB });
        }
    }

    return changes;
}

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
// Rulesets API
// =====================

// Validate ruleset payload
function validateRulesetPayload(payload) {
    const errors = [];

    if (!payload.allowed_layers || !Array.isArray(payload.allowed_layers)) {
        errors.push({ path: 'allowed_layers', message: 'allowed_layers 必須為陣列' });
    }

    // Check text layer consistency
    if (payload.text?.enabled && !payload.allowed_layers?.includes('text')) {
        errors.push({ path: 'text.enabled', message: 'text.enabled 為 true 但 allowed_layers 不含 text' });
    }

    // Check image layer consistency
    if (payload.image?.enabled && !payload.allowed_layers?.includes('image')) {
        errors.push({ path: 'image.enabled', message: 'image.enabled 為 true 但 allowed_layers 不含 image' });
    }

    // Font size validation
    if (payload.text?.min_font_size && payload.text?.max_font_size) {
        if (payload.text.min_font_size > payload.text.max_font_size) {
            errors.push({ path: 'text', message: 'min_font_size 不可大於 max_font_size' });
        }
    }

    return errors;
}

// List rulesets
app.get('/api/rulesets', (req, res) => {
    const { status, keyword, page = 1, page_size = 50 } = req.query;

    let sql = `SELECT * FROM rulesets WHERE 1=1`;
    const params = [];

    if (status) {
        sql += ` AND status = ?`;
        params.push(status);
    }
    if (keyword) {
        sql += ` AND (name LIKE ? OR code LIKE ?)`;
        params.push(`%${keyword}%`, `%${keyword}%`);
    }

    sql += ` ORDER BY updated_at DESC`;

    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });

        // Parse payload JSON for each row
        const results = rows.map(r => ({
            ...r,
            payload: r.payload ? JSON.parse(r.payload) : null
        }));

        res.json(results);
    });
});

// Get single ruleset
app.get('/api/rulesets/:id', (req, res) => {
    const { id } = req.params;

    db.get(`SELECT * FROM rulesets WHERE id = ?`, [id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'RULESET_NOT_FOUND', message: 'Ruleset 不存在' });

        row.payload = row.payload ? JSON.parse(row.payload) : null;
        res.json(row);
    });
});

// Create ruleset (always draft)
app.post('/api/rulesets', (req, res) => {
    const { name, code, payload } = req.body;

    if (!name) {
        return res.status(400).json({ error: '名稱為必填' });
    }
    if (!payload) {
        return res.status(400).json({ error: 'payload 為必填' });
    }

    // Validate payload
    const validationErrors = validateRulesetPayload(payload);
    if (validationErrors.length > 0) {
        return res.status(422).json({
            error: 'RULESET_SCHEMA_INVALID',
            message: 'Ruleset schema 驗證失敗',
            details: validationErrors
        });
    }

    const id = `RS-${uuidv4().slice(0, 8).toUpperCase()}`;

    db.run(
        `INSERT INTO rulesets (id, name, code, status, schema_version, payload) VALUES (?, ?, ?, 'draft', 1, ?)`,
        [id, name, code || null, JSON.stringify(payload)],
        function (err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(409).json({ error: 'RULESET_CODE_DUPLICATE', message: 'Ruleset code 已存在' });
                }
                return res.status(500).json({ error: err.message });
            }
            res.status(201).json({ success: true, id, status: 'draft' });
        }
    );
});

// Update ruleset (draft only for payload)
app.put('/api/rulesets/:id', (req, res) => {
    const { id } = req.params;
    const { name, code, payload } = req.body;

    db.get(`SELECT * FROM rulesets WHERE id = ?`, [id], (err, ruleset) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!ruleset) return res.status(404).json({ error: 'RULESET_NOT_FOUND' });

        // Active rulesets cannot update payload
        if (ruleset.status === 'active' && payload !== undefined) {
            return res.status(409).json({
                error: 'RULESET_ACTIVE_IMMUTABLE',
                message: '已啟用的 Ruleset 不可修改 payload，請使用 clone 功能'
            });
        }

        // Archived rulesets cannot be updated at all
        if (ruleset.status === 'archived') {
            return res.status(409).json({
                error: 'RULESET_ARCHIVED_IMMUTABLE',
                message: '已封存的 Ruleset 不可修改'
            });
        }

        // Validate payload if provided
        if (payload) {
            const validationErrors = validateRulesetPayload(payload);
            if (validationErrors.length > 0) {
                return res.status(422).json({
                    error: 'RULESET_SCHEMA_INVALID',
                    details: validationErrors
                });
            }
        }

        const updates = [];
        const params = [];

        if (name !== undefined) { updates.push('name = ?'); params.push(name); }
        if (code !== undefined) { updates.push('code = ?'); params.push(code); }
        if (payload !== undefined) { updates.push('payload = ?'); params.push(JSON.stringify(payload)); }
        updates.push('updated_at = CURRENT_TIMESTAMP');
        params.push(id);

        db.run(`UPDATE rulesets SET ${updates.join(', ')} WHERE id = ?`, params, function (updateErr) {
            if (updateErr) {
                if (updateErr.message.includes('UNIQUE constraint failed')) {
                    return res.status(409).json({ error: 'RULESET_CODE_DUPLICATE' });
                }
                return res.status(500).json({ error: updateErr.message });
            }
            res.json({ success: true, changes: this.changes });
        });
    });
});

// Activate ruleset (draft -> active)
app.post('/api/rulesets/:id/activate', (req, res) => {
    const { id } = req.params;

    db.get(`SELECT * FROM rulesets WHERE id = ?`, [id], (err, ruleset) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!ruleset) return res.status(404).json({ error: 'RULESET_NOT_FOUND' });

        if (ruleset.status !== 'draft') {
            return res.status(409).json({
                error: 'INVALID_STATUS_TRANSITION',
                message: `只有 draft 狀態可以 activate，目前狀態為 ${ruleset.status}`
            });
        }

        // Re-validate payload before activation
        const payload = JSON.parse(ruleset.payload);
        const validationErrors = validateRulesetPayload(payload);
        if (validationErrors.length > 0) {
            return res.status(422).json({
                error: 'RULESET_SCHEMA_INVALID',
                message: '啟用前驗證失敗',
                details: validationErrors
            });
        }

        db.run(`UPDATE rulesets SET status = 'active', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [id], function (updateErr) {
            if (updateErr) return res.status(500).json({ error: updateErr.message });
            res.json({ success: true, status: 'active' });
        });
    });
});

// Archive ruleset (draft/active -> archived)
app.post('/api/rulesets/:id/archive', (req, res) => {
    const { id } = req.params;

    db.get(`SELECT * FROM rulesets WHERE id = ?`, [id], (err, ruleset) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!ruleset) return res.status(404).json({ error: 'RULESET_NOT_FOUND' });

        if (ruleset.status === 'archived') {
            return res.status(409).json({ error: '已經是封存狀態' });
        }

        db.run(`UPDATE rulesets SET status = 'archived', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [id], function (updateErr) {
            if (updateErr) return res.status(500).json({ error: updateErr.message });
            res.json({ success: true, status: 'archived' });
        });
    });
});

// Clone ruleset (create new draft from any)
app.post('/api/rulesets/:id/clone', (req, res) => {
    const { id } = req.params;

    db.get(`SELECT * FROM rulesets WHERE id = ?`, [id], (err, ruleset) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!ruleset) return res.status(404).json({ error: 'RULESET_NOT_FOUND' });

        const newId = `RS-${uuidv4().slice(0, 8).toUpperCase()}`;
        const newName = `${ruleset.name} (Clone)`;

        db.run(
            `INSERT INTO rulesets (id, name, code, status, schema_version, payload) VALUES (?, ?, NULL, 'draft', ?, ?)`,
            [newId, newName, ruleset.schema_version, ruleset.payload],
            function (insertErr) {
                if (insertErr) return res.status(500).json({ error: insertErr.message });
                res.status(201).json({
                    success: true,
                    ruleset_id: newId,
                    status: 'draft',
                    cloned_from: id
                });
            }
        );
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
            order.status_history = history || [];

            db.all(`SELECT wo.*, v.name as vendor_name FROM work_orders wo LEFT JOIN vendors v ON wo.vendor_id = v.id WHERE wo.order_id = ?`, [orderId], (err, workOrders) => {
                order.work_orders = workOrders || [];

                db.all(`SELECT lo.*, v.name as vendor_name FROM logistics_orders lo LEFT JOIN vendors v ON lo.vendor_id = v.id WHERE lo.order_id = ?`, [orderId], (err, logistics) => {
                    order.logistics_orders = logistics || [];
                    res.json(order);
                });
            });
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

            // =====================
            // Rule Matrix: Auto-create Work Orders
            // =====================

            // 1. Factory Work Order (Always needed for production)
            const fwoId = `FWO-${uuidv4().slice(0, 8).toUpperCase()}`;
            db.run(`INSERT INTO work_orders (id, order_id, vendor_id, role, status) VALUES (?, ?, ?, ?, ?)`,
                [fwoId, id, 'VND-FAC-001', 'factory', 'pending']);

            // 2. Processor Work Order (If it's not a blank product)
            if (scenario_type !== 'blank') {
                const pwoId = `PWO-${uuidv4().slice(0, 8).toUpperCase()}`;
                db.run(`INSERT INTO work_orders (id, order_id, vendor_id, role, status) VALUES (?, ?, ?, ?, ?)`,
                    [pwoId, id, 'VND-PRO-001', 'processor', 'pending']);
            }

            // 3. Logistics Order (Always needed for fulfillment)
            const loId = `LOG-${uuidv4().slice(0, 8).toUpperCase()}`;
            db.run(`INSERT INTO logistics_orders (id, order_id, vendor_id, status) VALUES (?, ?, ?, ?)`,
                [loId, id, 'VND-LOG-001', 'pending']);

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
// Format: CategoryAbbrev(3) + YYMM + Random4 (e.g., DRK2601ABCD)
// =====================
app.get('/api/utils/next-id', (req, res) => {
    const { category } = req.query;
    const prefix = (category || 'MSC').toUpperCase().slice(0, 3);
    const now = new Date();
    const yy = now.getFullYear().toString().slice(-2);
    const mm = (now.getMonth() + 1).toString().padStart(2, '0');
    const dateStr = yy + mm; // YYMM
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
        const fullId = `${prefix}${dateStr}${randomCode}`; // No dashes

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

app.get('/api/stats', async (req, res) => {
    try {
        const getStats = (query, params = []) => {
            return new Promise((resolve, reject) => {
                db.get(query, params, (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                });
            });
        };

        const stats = {};

        const products = await getStats(`SELECT COUNT(*) as total, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active FROM products`);
        stats.products = products || { total: 0, active: 0 };

        const members = await getStats(`SELECT COUNT(*) as total FROM members WHERE status = 'active'`);
        stats.members = members || { total: 0 };

        const orders = await getStats(`SELECT COUNT(*) as total, SUM(total_price) as revenue FROM orders`);
        stats.orders = orders || { total: 0, revenue: 0 };

        const pending = await getStats(`SELECT COUNT(*) as count FROM orders WHERE status = 'pending'`);
        stats.pending_orders = pending ? pending.count : 0;

        const supply = await getStats(`SELECT 
            COUNT(*) as total_load,
            SUM(CASE WHEN role = 'factory' AND status = 'in_production' THEN 1 ELSE 0 END) as factory_load,
            SUM(CASE WHEN role = 'processor' AND status = 'in_production' THEN 1 ELSE 0 END) as processor_load,
            SUM(CASE WHEN expected_finish_date < date('now') AND status != 'completed' AND status != 'cancelled' THEN 1 ELSE 0 END) as overdue
            FROM work_orders`);

        stats.supply_chain = supply || { total_load: 0, factory_load: 0, processor_load: 0, overdue: 0 };

        const logi = await getStats(`SELECT COUNT(*) as pending FROM logistics_orders WHERE status = 'pending'`);
        stats.logistics_pending = logi ? (logi.pending || 0) : 0;

        res.json(stats);
    } catch (err) {
        console.error('Stats API Error:', err);
        res.status(500).json({ error: 'Internal Server Error', details: err.message });
    }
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

// =====================
// Supply Chain & Settlement APIs (Factory/Processor/Logistics)
// =====================

// List Vendors
app.get('/api/vendors', (req, res) => {
    const { role } = req.query;
    let sql = `SELECT * FROM vendors`;
    const params = [];
    if (role) {
        sql += ` WHERE role = ?`;
        params.push(role);
    }
    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// List Work Orders
app.get('/api/work-orders', (req, res) => {
    const { role, vendor_id, status, order_id } = req.query;
    let sql = `SELECT wo.*, o.order_number, p.title as product_title 
               FROM work_orders wo
               JOIN orders o ON wo.order_id = o.id
               JOIN products p ON o.product_id = p.id`;
    const params = [];
    const conditions = [];

    if (role) { conditions.push(`wo.role = ?`); params.push(role); }
    if (vendor_id) { conditions.push(`wo.vendor_id = ?`); params.push(vendor_id); }
    if (status) { conditions.push(`wo.status = ?`); params.push(status); }
    if (order_id) { conditions.push(`wo.order_id = ?`); params.push(order_id); }

    if (conditions.length > 0) sql += ` WHERE ` + conditions.join(' AND ');
    sql += ` ORDER BY wo.created_at DESC`;

    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Update Work Order Status (State Machine)
app.put('/api/work-orders/:id/status', (req, res) => {
    const { id } = req.params;
    const { status, changed_by, notes } = req.body;

    db.run(`UPDATE work_orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [status, id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });

            db.run(`INSERT INTO work_order_status_history (work_order_id, status, changed_by, notes) VALUES (?, ?, ?, ?)`,
                [id, status, changed_by || 'unit_operator', notes || '']);

            res.json({ success: true });
        }
    );
});

// List Logistics Orders
app.get('/api/logistics-orders', (req, res) => {
    const { status, order_id } = req.query;
    let sql = `SELECT lo.*, o.order_number FROM logistics_orders lo JOIN orders o ON lo.order_id = o.id`;
    const params = [];
    const conditions = [];

    if (status) { conditions.push(`lo.status = ?`); params.push(status); }
    if (order_id) { conditions.push(`lo.order_id = ?`); params.push(order_id); }

    if (conditions.length > 0) sql += ` WHERE ` + conditions.join(' AND ');

    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Update Logistics Tracking
app.put('/api/logistics-orders/:id', (req, res) => {
    const { id } = req.params;
    const { tracking_number, status, shipping_method } = req.body;

    db.run(`UPDATE logistics_orders SET tracking_number = ?, status = ?, shipping_method = ?, updated_at = CURRENT_TIMESTAMP 
            WHERE id = ?`,
        [tracking_number, status, shipping_method, id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
});

// =====================
// Exchange Rates API (台灣銀行即時匯率)
// =====================

let cachedRates = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 10 * 60 * 1000; // 10 minutes

app.get('/api/exchange-rates', async (req, res) => {
    // Return cached data if still valid
    if (cachedRates && Date.now() - cacheTimestamp < CACHE_DURATION) {
        return res.json({ success: true, rates: cachedRates, cached: true });
    }

    try {
        const https = require('https');

        // Taiwan Bank CSV endpoint
        const url = 'https://rate.bot.com.tw/xrt/flcsv/0/day';

        https.get(url, (response) => {
            let data = '';

            response.on('data', (chunk) => {
                data += chunk;
            });

            response.on('end', () => {
                try {
                    // Split CSV into lines
                    const lines = data.split('\n').filter(line => line.trim());

                    // Skip header row
                    const rates = [];
                    for (let i = 1; i < lines.length; i++) {
                        const parts = lines[i].split(',').map(part => part.trim().replace(/"/g, ''));

                        if (parts.length >= 13) {
                            // Taiwan Bank CSV format:
                            // 0: 幣別, 1: 幣別英文, 12: 本行現金買入, 13: 本行現金賣出
                            const currency = parts[0]; // Chinese name
                            const code = parts[1]; // English code
                            const buyRate = parts[12] || '-'; // Cash buy rate
                            const sellRate = parts[13] || '-'; // Cash sell rate

                            if (currency && code) {
                                rates.push({
                                    currency: `${currency} (${code})`,
                                    code: code,
                                    buy: buyRate,
                                    sell: sellRate
                                });
                            }
                        }
                    }

                    // Update cache
                    cachedRates = rates;
                    cacheTimestamp = Date.now();

                    res.json({ success: true, rates: rates, cached: false });

                } catch (parseErr) {
                    console.error('Parse error:', parseErr);
                    // Return cached data if available
                    if (cachedRates) {
                        return res.json({ success: true, rates: cachedRates, cached: true, error: 'Using cached data' });
                    }
                    res.status(500).json({ error: '解析匯率資料失敗' });
                }
            });

        }).on('error', (err) => {
            console.error('Request error:', err);
            // Return cached data if available
            if (cachedRates) {
                return res.json({ success: true, rates: cachedRates, cached: true, error: 'Using cached data' });
            }
            res.status(500).json({ error: '無法取得匯率資料' });
        });

    } catch (err) {
        console.error('Exchange rate API error:', err);
        // Return cached data if available
        if (cachedRates) {
            return res.json({ success: true, rates: cachedRates, cached: true, error: 'Using cached data' });
        }
        res.status(500).json({ error: err.message });
    }
});

// =====================
// Procurement Products API (採購商品資料庫)
// =====================

// List procurement products with pagination and filters
app.get('/api/procurement-products', (req, res) => {
    const { q, status, series, page = 1, pageSize = 20 } = req.query;
    const limit = Math.min(Math.max(parseInt(pageSize) || 20, 1), 200);
    const offset = (Math.max(parseInt(page) || 1, 1) - 1) * limit;

    let countSql = `SELECT COUNT(*) as total FROM procurement_products WHERE 1=1`;
    let sql = `SELECT p.*, 
        (SELECT url FROM procurement_product_images WHERE product_id = p.id ORDER BY is_primary DESC, sort ASC LIMIT 1) as primary_image
        FROM procurement_products p WHERE 1=1`;
    const params = [];

    if (q) {
        sql += ` AND (p.code LIKE ? OR p.name LIKE ?)`;
        countSql += ` AND (code LIKE ? OR name LIKE ?)`;
        params.push(`%${q}%`, `%${q}%`);
    }
    if (status) {
        sql += ` AND p.status = ?`;
        countSql += ` AND status = ?`;
        params.push(status);
    }
    if (series) {
        sql += ` AND p.series = ?`;
        countSql += ` AND series = ?`;
        params.push(series);
    }

    sql += ` ORDER BY p.updated_at DESC LIMIT ? OFFSET ?`;

    db.get(countSql, params, (err, countRow) => {
        if (err) return res.status(500).json({ error: err.message });

        db.all(sql, [...params, limit, offset], (err2, rows) => {
            if (err2) return res.status(500).json({ error: err2.message });
            res.json({
                page: parseInt(page) || 1,
                pageSize: limit,
                totalCount: countRow?.total || 0,
                items: rows || []
            });
        });
    });
});

// Get single procurement product with all children
app.get('/api/procurement-products/:id', (req, res) => {
    const { id } = req.params;

    db.get(`SELECT * FROM procurement_products WHERE id = ?`, [id], (err, product) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!product) return res.status(404).json({ error: 'PRODUCT_NOT_FOUND' });

        // Fetch all children in parallel
        const children = {};
        let completed = 0;
        const total = 5;

        const checkComplete = () => {
            completed++;
            if (completed === total) {
                // Assemble DTO
                const pricing = {};
                (children.pricingBlocks || []).forEach(b => {
                    const blockData = {
                        price: b.price_amount,
                        lead_days: b.lead_time_days,
                        currency: b.price_currency,
                        min_qty: b.min_qty,
                        max_qty: b.max_qty,
                        qty_step: b.qty_step
                    };
                    if (b.type === 'blank_sample') pricing.blank_sample = blockData;
                    if (b.type === 'proofing') pricing.proofing = blockData;
                    if (b.type === 'bulk') pricing.bulk = blockData;
                    if (b.type === 'mass') pricing.mass = { shipping_days: b.shipping_days };
                });

                res.json({
                    id: product.id,
                    code: product.code,
                    name: product.name,
                    series: product.series,
                    status: product.status,
                    image_url: product.image_url,
                    spec: {
                        material: product.spec_material,
                        size: product.spec_size,
                        weight: product.spec_weight,
                        packaging: product.spec_packaging,
                        raw_text: product.spec_raw_text
                    },
                    custom: {
                        positions_note: product.custom_positions_note,
                        default_area: {
                            w_cm: product.custom_position_default_w_cm,
                            h_cm: product.custom_position_default_h_cm,
                            x_px: product.custom_position_default_x_px,
                            y_px: product.custom_position_default_y_px
                        },
                        back_area: { w_cm: product.custom_back_area_w_cm, h_cm: product.custom_back_area_h_cm },
                        outline_image: product.custom_outline_image,
                        mirrored_image: product.custom_mirrored_image,
                        box_positions: product.custom_box_positions,
                        area_rule: product.custom_area_rule,
                        color_rule: product.custom_color_rule
                    },
                    max_order_qty: product.max_order_qty,
                    images: children.images || [],
                    colors: children.colors || [],
                    techniques: children.techniques || [],
                    pricing,
                    mass_tiers: (children.massTiers || []).map(t => ({
                        min_qty: t.min_qty,
                        max_qty: t.max_qty,
                        discount_price: t.discount_price_amount,
                        currency: t.discount_price_currency,
                        lead_days: t.lead_time_days
                    })),
                    updated_at: product.updated_at
                });
            }
        };

        db.all(`SELECT * FROM procurement_product_images WHERE product_id = ? ORDER BY is_primary DESC, sort ASC`, [id], (e, r) => { children.images = r; checkComplete(); });
        db.all(`SELECT * FROM procurement_product_colors WHERE product_id = ? ORDER BY sort ASC`, [id], (e, r) => { children.colors = r; checkComplete(); });
        db.all(`SELECT * FROM procurement_product_techniques WHERE product_id = ? ORDER BY sort ASC`, [id], (e, r) => { children.techniques = r; checkComplete(); });
        db.all(`SELECT * FROM procurement_pricing_blocks WHERE product_id = ?`, [id], (e, r) => { children.pricingBlocks = r; checkComplete(); });
        db.all(`SELECT * FROM procurement_mass_tiers WHERE product_id = ? ORDER BY min_qty ASC`, [id], (e, r) => { children.massTiers = r; checkComplete(); });
    });
});

// Create procurement product
app.post('/api/procurement-products', (req, res) => {
    const { name, series, status, spec, custom, max_order_qty, images, colors, techniques, pricing_blocks, mass_tiers } = req.body;

    if (!name) {
        return res.status(400).json({ error: 'name 為必填' });
    }

    // Auto-generate 12-character alphanumeric code
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let autoCode = '';
    for (let i = 0; i < 12; i++) {
        autoCode += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const id = `PROC-${uuidv4().slice(0, 8).toUpperCase()}`;
    const specObj = spec || {};
    const customObj = custom || {};
    const defaultArea = customObj.default_area || {};

    db.run(
        `INSERT INTO procurement_products (id, code, name, series, status, spec_material, spec_size, spec_weight, spec_packaging, spec_raw_text,
            custom_positions_note, custom_position_default_w_cm, custom_position_default_h_cm, custom_area_rule, custom_color_rule, max_order_qty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, autoCode, name, series || null, status || 'draft', specObj.material, specObj.size, specObj.weight, specObj.packaging, specObj.raw_text,
            customObj.positions_note, defaultArea.w_cm, defaultArea.h_cm, customObj.area_rule, customObj.color_rule, max_order_qty],
        function (err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(409).json({ error: 'CODE_DUPLICATE', message: '採購商品代碼已存在' });
                }
                return res.status(500).json({ error: err.message });
            }

            // Insert children async (fire and forget for now)
            insertProcurementChildren(id, { images, colors, techniques, pricing_blocks, mass_tiers });

            res.status(201).json({ success: true, id, code: autoCode });
        }
    );
});

// Helper: Insert procurement children
function insertProcurementChildren(productId, children) {
    const { images, colors, techniques, pricing_blocks, mass_tiers } = children;

    if (images?.length) {
        images.forEach((img, idx) => {
            const imgId = `PIMG-${uuidv4().slice(0, 8)}`;
            db.run(`INSERT INTO procurement_product_images (id, product_id, url, sort, is_primary) VALUES (?, ?, ?, ?, ?)`,
                [imgId, productId, img.url, img.sort ?? idx, img.is_primary ? 1 : 0]);
        });
    }

    if (colors?.length) {
        colors.forEach((c, idx) => {
            const cId = `PCLR-${uuidv4().slice(0, 8)}`;
            db.run(`INSERT INTO procurement_product_colors (id, product_id, scope, name, hex, pantone, note, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [cId, productId, c.scope || 'base', c.name, c.hex, c.pantone, c.note, c.sort ?? idx]);
        });
    }

    if (techniques?.length) {
        techniques.forEach((t, idx) => {
            const tId = `PTCH-${uuidv4().slice(0, 8)}`;
            db.run(`INSERT INTO procurement_product_techniques (id, product_id, name, code, sort) VALUES (?, ?, ?, ?, ?)`,
                [tId, productId, t.name, t.code, t.sort ?? idx]);
        });
    }

    if (pricing_blocks?.length) {
        pricing_blocks.forEach(pb => {
            const pbId = `PPB-${uuidv4().slice(0, 8)}`;
            db.run(`INSERT OR REPLACE INTO procurement_pricing_blocks (id, product_id, type, price_amount, price_currency, lead_time_days, shipping_days, min_qty, max_qty, qty_step, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [pbId, productId, pb.type, pb.price_amount, pb.price_currency || 'TWD', pb.lead_time_days, pb.shipping_days, pb.min_qty, pb.max_qty, pb.qty_step, pb.note]);
        });
    }

    if (mass_tiers?.length) {
        mass_tiers.forEach((t, idx) => {
            const tId = `PMT-${uuidv4().slice(0, 8)}`;
            db.run(`INSERT INTO procurement_mass_tiers (id, product_id, min_qty, max_qty, discount_price_amount, discount_price_currency, lead_time_days, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [tId, productId, t.min_qty, t.max_qty, t.discount_price_amount || t.discount_price, t.discount_price_currency || 'TWD', t.lead_time_days || t.lead_days, t.sort ?? idx]);
        });
    }
}

// Exchange rate cache
let exchangeRateCache = {
    lastUpdate: 0,
    rates: []
};

// Fetch exchange rates from Bank of Taiwan (CSV)
async function fetchBOTRates() {
    try {
        const fetch = (await import('node-fetch')).default;
        const response = await fetch('https://rate.bot.com.tw/xrt/flcsv/0/day');
        const csvText = await response.text();
        const lines = csvText.split('\n');

        const rates = [];
        // Skip header
        for (let i = 1; i < lines.length; i++) {
            const cols = lines[i].split(',');
            if (cols.length < 13) continue;

            // Col 0: Currency Name, Col 2: Unit, Col 12: Cash Buy, Col 13: Cash Sell
            const currencyName = cols[0].trim();
            const buy = parseFloat(cols[2]) || 0; // Spot Buy
            const sell = parseFloat(cols[12]) || 0; // Spot Sell

            rates.push({
                currency: currencyName,
                buy: buy,
                sell: sell
            });
        }

        exchangeRateCache = {
            lastUpdate: Date.now(),
            rates: rates
        };
        console.log('Exchange rates updated from BOT');
        return rates;
    } catch (err) {
        console.error('Error fetching BOT rates:', err);
        return exchangeRateCache.rates;
    }
}

app.get('/api/exchange-rates', async (req, res) => {
    // If cache is older than 5 minutes, refresh
    if (Date.now() - exchangeRateCache.lastUpdate > 5 * 60 * 1000) {
        await fetchBOTRates();
    }
    res.json(exchangeRateCache);
});

// Initial fetch
fetchBOTRates();

// Update procurement product (PATCH)
app.patch('/api/procurement-products/:id', (req, res) => {
    const { id } = req.params;
    const { name, series, status, spec, custom, max_order_qty, images, colors, techniques, pricing_blocks, mass_tiers, image_url } = req.body;

    const specObj = spec || {};
    const customObj = custom || {};
    const defaultArea = customObj.default_area || {};
    const backArea = customObj.back_area || {};

    db.run(
        `UPDATE procurement_products SET
            name = COALESCE(?, name),
            series = COALESCE(?, series),
            status = COALESCE(?, status),
            image_url = ?,
            spec_material = COALESCE(?, spec_material),
            spec_size = COALESCE(?, spec_size),
            spec_weight = COALESCE(?, spec_weight),
            spec_packaging = COALESCE(?, spec_packaging),
            spec_raw_text = COALESCE(?, spec_raw_text),
            custom_positions_note = COALESCE(?, custom_positions_note),
            custom_position_default_w_cm = COALESCE(?, custom_position_default_w_cm),
            custom_position_default_h_cm = COALESCE(?, custom_position_default_h_cm),
            custom_position_default_x_px = COALESCE(?, custom_position_default_x_px),
            custom_position_default_y_px = COALESCE(?, custom_position_default_y_px),
            custom_back_area_w_cm = COALESCE(?, custom_back_area_w_cm),
            custom_back_area_h_cm = COALESCE(?, custom_back_area_h_cm),
            custom_outline_image = ?,
            custom_mirrored_image = COALESCE(?, custom_mirrored_image),
            custom_box_positions = COALESCE(?, custom_box_positions),
            custom_area_rule = COALESCE(?, custom_area_rule),
            custom_color_rule = COALESCE(?, custom_color_rule),
            max_order_qty = COALESCE(?, max_order_qty),
            updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [name, series, status, image_url, specObj.material, specObj.size, specObj.weight, specObj.packaging, specObj.raw_text,
            customObj.positions_note, defaultArea.w_cm, defaultArea.h_cm, defaultArea.x_px, defaultArea.y_px, backArea.w_cm, backArea.h_cm, customObj.outline_image, customObj.mirrored_image, customObj.box_positions, customObj.area_rule, customObj.color_rule, max_order_qty, id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            if (this.changes === 0) return res.status(404).json({ error: 'PRODUCT_NOT_FOUND' });

            // Replace children if provided
            if (images !== undefined) {
                db.run(`DELETE FROM procurement_product_images WHERE product_id = ?`, [id]);
                if (images?.length) images.forEach((img, idx) => {
                    const imgId = `PIMG-${uuidv4().slice(0, 8)}`;
                    db.run(`INSERT INTO procurement_product_images (id, product_id, url, sort, is_primary) VALUES (?, ?, ?, ?, ?)`,
                        [imgId, id, img.url, img.sort ?? idx, img.is_primary ? 1 : 0]);
                });
            }

            if (colors !== undefined) {
                db.run(`DELETE FROM procurement_product_colors WHERE product_id = ?`, [id]);
                if (colors?.length) colors.forEach((c, idx) => {
                    const cId = `PCLR-${uuidv4().slice(0, 8)}`;
                    db.run(`INSERT INTO procurement_product_colors (id, product_id, scope, name, hex, pantone, note, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                        [cId, id, c.scope || 'base', c.name, c.hex, c.pantone, c.note, c.sort ?? idx]);
                });
            }

            if (techniques !== undefined) {
                db.run(`DELETE FROM procurement_product_techniques WHERE product_id = ?`, [id]);
                if (techniques?.length) techniques.forEach((t, idx) => {
                    const tId = `PTCH-${uuidv4().slice(0, 8)}`;
                    db.run(`INSERT INTO procurement_product_techniques (id, product_id, name, code, sort) VALUES (?, ?, ?, ?, ?)`,
                        [tId, id, t.name, t.code, t.sort ?? idx]);
                });
            }

            if (pricing_blocks !== undefined) {
                db.run(`DELETE FROM procurement_pricing_blocks WHERE product_id = ?`, [id]);
                if (pricing_blocks?.length) pricing_blocks.forEach(pb => {
                    const pbId = `PPB-${uuidv4().slice(0, 8)}`;
                    db.run(`INSERT INTO procurement_pricing_blocks (id, product_id, type, price_amount, price_currency, lead_time_days, shipping_days, min_qty, max_qty, qty_step, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [pbId, id, pb.type, pb.price_amount, pb.price_currency || 'TWD', pb.lead_time_days, pb.shipping_days, pb.min_qty, pb.max_qty, pb.qty_step, pb.note]);
                });
            }

            if (mass_tiers !== undefined) {
                db.run(`DELETE FROM procurement_mass_tiers WHERE product_id = ?`, [id]);
                if (mass_tiers?.length) mass_tiers.forEach((t, idx) => {
                    const tId = `PMT-${uuidv4().slice(0, 8)}`;
                    db.run(`INSERT INTO procurement_mass_tiers (id, product_id, min_qty, max_qty, discount_price_amount, discount_price_currency, lead_time_days, sort) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                        [tId, id, t.min_qty, t.max_qty, t.discount_price_amount || t.discount_price, t.discount_price_currency || 'TWD', t.lead_time_days || t.lead_days, t.sort ?? idx]);
                });
            }

            res.json({ success: true, id });
        }
    );
});

// Publish procurement product → Sync to products table
app.post('/api/procurement-products/:id/publish', (req, res) => {
    const { id } = req.params;

    // First get the procurement product data
    db.get(`SELECT * FROM procurement_products WHERE id = ?`, [id], (err, procProduct) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!procProduct) return res.status(404).json({ error: 'PRODUCT_NOT_FOUND' });

        // Use procurement product code as the products id (商品資料庫代碼=商品上架管理ID)
        const productId = procProduct.code;

        // Check if already published (already has a products entry)
        db.get(`SELECT id FROM products WHERE id = ?`, [productId], (err2, existingProduct) => {
            if (err2) return res.status(500).json({ error: err2.message });

            if (existingProduct) {
                // Already published, just update status
                db.run(`UPDATE procurement_products SET status = 'active', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [id]);
                return res.json({ success: true, status: 'active', product_id: existingProduct.id, message: '商品已發布（商品上架管理已存在）' });
            }

            // Get lead_time_days from pricing blocks
            db.get(`SELECT lead_time_days FROM procurement_pricing_blocks WHERE product_id = ? AND type = 'proofing'`, [id], (err3, pricing) => {
                const leadTimeDays = pricing?.lead_time_days || null;

                // Build description from specs
                const specParts = [];
                if (procProduct.spec_material) specParts.push(`材質：${procProduct.spec_material}`);
                if (procProduct.spec_size) specParts.push(`尺寸：${procProduct.spec_size}`);
                if (procProduct.spec_weight) specParts.push(`重量：${procProduct.spec_weight}`);
                const description = specParts.join('；') || procProduct.spec_raw_text || '';

                // Create product entry using procurement code as id
                db.run(
                    `INSERT INTO products (id, product_code, title, status, description, procurement_product_id, lead_time_days)
                     VALUES (?, ?, ?, 'draft', ?, ?, ?)`,
                    [productId, productId, procProduct.name, description, id, leadTimeDays],
                    function (insErr) {
                        if (insErr) return res.status(500).json({ error: insErr.message });

                        // Update procurement product status
                        db.run(`UPDATE procurement_products SET status = 'active', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [id]);

                        res.json({
                            success: true,
                            status: 'active',
                            product_id: productId,
                            message: '商品已發布，並同步至商品上架管理'
                        });
                    }
                );
            });
        });
    });
});

// Archive procurement product
app.post('/api/procurement-products/:id/archive', (req, res) => {
    const { id } = req.params;
    db.run(`UPDATE procurement_products SET status = 'archived', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        if (this.changes === 0) return res.status(404).json({ error: 'PRODUCT_NOT_FOUND' });
        res.json({ success: true, status: 'archived' });
    });
});

// Delete procurement product
app.delete('/api/procurement-products/:id', (req, res) => {
    const { id } = req.params;
    db.run(`DELETE FROM procurement_products WHERE id = ?`, [id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, changes: this.changes });
    });
});

// =====================
// CSV Import - Parse for dev.csv format (handles multi-row tiers)
// =====================
app.post('/api/procurement-products/import/parse-csv', (req, res) => {
    const { csvText } = req.body;
    if (!csvText) return res.status(400).json({ error: 'csvText is required' });

    // Parse CSV (handle multi-line cells)
    function parseCSV(text) {
        const lines = [];
        let currentLine = [];
        let currentCell = '';
        let inQuotes = false;

        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            const nextChar = text[i + 1];

            if (char === '"') {
                if (inQuotes && nextChar === '"') {
                    currentCell += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (char === ',' && !inQuotes) {
                currentLine.push(currentCell.trim());
                currentCell = '';
            } else if ((char === '\r' || char === '\n') && !inQuotes) {
                if (char === '\r' && nextChar === '\n') i++;
                currentLine.push(currentCell.trim());
                if (currentLine.some(c => c !== '')) {
                    lines.push(currentLine);
                }
                currentLine = [];
                currentCell = '';
            } else {
                currentCell += char;
            }
        }
        if (currentCell || currentLine.length) {
            currentLine.push(currentCell.trim());
            if (currentLine.some(c => c !== '')) {
                lines.push(currentLine);
            }
        }
        return lines;
    }

    // Parse spec text to extract material, size, weight, packaging
    function parseSpec(rawText) {
        const result = { material: '', size: '', weight: '', packaging: '', raw_text: rawText };
        if (!rawText) return result;

        const lines = rawText.split('\n').map(l => l.trim()).filter(l => l);
        lines.forEach(line => {
            if (line.startsWith('材質：')) result.material = line.replace('材質：', '').trim();
            else if (line.startsWith('尺寸：')) result.size = line.replace('尺寸：', '').trim();
            else if (line.startsWith('重量：')) result.weight = line.replace('重量：', '').trim();
            else if (line.startsWith('包裝方式：')) result.packaging = line.replace('包裝方式：', '').trim();
        });
        return result;
    }

    // Parse price string (e.g., "$1,000" -> 1000)
    function parsePrice(priceStr) {
        if (!priceStr) return null;
        const cleaned = priceStr.replace(/[$,\s]/g, '');
        const num = parseFloat(cleaned);
        return isNaN(num) ? null : num;
    }

    // Parse lead time (e.g., "12天" -> 12)
    function parseLeadTime(str) {
        if (!str) return null;
        const match = str.match(/(\d+)/);
        return match ? parseInt(match[1]) : null;
    }

    // Parse area (e.g., "5*5CM" -> {w: 5, h: 5})
    function parseArea(str) {
        if (!str) return { w: null, h: null };
        const match = str.match(/(\d+(?:\.\d+)?)\s*[\*xX×]\s*(\d+(?:\.\d+)?)/);
        return match ? { w: parseFloat(match[1]), h: parseFloat(match[2]) } : { w: null, h: null };
    }

    try {
        const lines = parseCSV(csvText);
        if (lines.length < 4) {
            return res.status(400).json({ error: 'CSV 內容太短，至少需要 4 行（2 行標題 + 資料）' });
        }

        // Header row (columns are at index based on for dev.csv structure)
        // CSV columns: 上架or問題(0), 編號(1), 名稱(2), 圖片(3), 系列(4), 詳細規格(5), 顏色選項(6), _(7),
        //              客製工藝(8), 客製位置(9), 客製範圍(10), 客製顏色(11), 打樣費用(12), 打樣時間(13),
        //              樣品價格(14), 樣品交期(15), 採購價格(16), 最大值(17), 最小數量(18), 最大數量(19), 折扣價(20), 交期天數(21), 運輸天數(22)

        const products = [];
        let currentProduct = null;

        // Skip header rows (first 3 lines)
        for (let i = 3; i < lines.length; i++) {
            const row = lines[i];
            const code = row[1];
            const name = row[2];

            // If has code and name, this is a new product
            if (code && name) {
                // Save previous product
                if (currentProduct) {
                    products.push(currentProduct);
                }

                // Generate 12-char alphanumeric code
                const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
                let autoCode = '';
                for (let j = 0; j < 12; j++) {
                    autoCode += chars.charAt(Math.floor(Math.random() * chars.length));
                }

                const spec = parseSpec(row[5]);
                const customArea = parseArea(row[10]);

                currentProduct = {
                    code: autoCode,  // Use auto-generated 12-char code
                    original_code: code,  // Keep original for reference
                    name: name,
                    series: row[4] || '',
                    spec: spec,
                    colors_base: row[6] ? row[6].split(/[、,，]/).map(c => c.trim()).filter(c => c) : [],
                    custom: {
                        techniques: row[8] ? row[8].split(/[、,，\n]/).map(t => t.trim()).filter(t => t) : [],
                        positions_note: row[9] || '',
                        default_area: { w_cm: customArea.w, h_cm: customArea.h },
                        area_rule: row[10] || '',
                        color_rule: row[11] || ''
                    },
                    pricing: {
                        proofing: {
                            price: parsePrice(row[12]),
                            lead_time_days: parseLeadTime(row[13])
                        },
                        blank_sample: {
                            price: parsePrice(row[14]),
                            lead_time_days: parseLeadTime(row[15])
                        }
                    },
                    max_order_qty: parsePrice(row[17]),
                    mass_tiers: []
                };

                // First tier from main row
                const minQty = parsePrice(row[18]);
                const maxQty = parsePrice(row[19]);
                const tierPrice = parsePrice(row[20]);
                const tierLeadDays = parseLeadTime(row[21]);

                if (minQty !== null && maxQty !== null && tierPrice !== null) {
                    currentProduct.mass_tiers.push({
                        min_qty: minQty,
                        max_qty: maxQty,
                        discount_price_amount: tierPrice,
                        lead_time_days: tierLeadDays || 15
                    });
                }
            } else if (currentProduct) {
                // This is a continuation row (additional tier for current product)
                const minQty = parsePrice(row[18]);
                const maxQty = parsePrice(row[19]);
                const tierPrice = parsePrice(row[20]);
                const tierLeadDays = parseLeadTime(row[21]);

                if (minQty !== null && tierPrice !== null) {
                    currentProduct.mass_tiers.push({
                        min_qty: minQty,
                        max_qty: maxQty || minQty + 999,
                        discount_price_amount: tierPrice,
                        lead_time_days: tierLeadDays || 15
                    });
                }
            }
        }

        // Don't forget last product
        if (currentProduct) {
            products.push(currentProduct);
        }

        // Convert mass_tiers to string format for existing import API
        products.forEach(p => {
            if (p.mass_tiers.length > 0) {
                p.mass_tiers_str = p.mass_tiers
                    .map(t => `${t.min_qty}-${t.max_qty}@${t.discount_price_amount}@${t.lead_time_days}`)
                    .join('|');
            }
        });

        res.json({
            success: true,
            parsed_count: products.length,
            products: products.map(p => ({
                code: p.code,
                name: p.name,
                series: p.series,
                spec: p.spec,
                colors_base: p.colors_base,
                custom: p.custom,
                pricing: p.pricing,
                max_order_qty: p.max_order_qty,
                mass_tiers: p.mass_tiers,
                mass_tiers_str: p.mass_tiers_str
            }))
        });

    } catch (err) {
        res.status(500).json({ error: 'CSV 解析失敗: ' + err.message });
    }
});

// CSV Import - Validate
app.post('/api/procurement-products/import/validate', (req, res) => {
    const { rows } = req.body;
    if (!Array.isArray(rows)) return res.status(400).json({ error: 'rows must be an array' });

    const errors = [];
    const seenCodes = new Set();

    rows.forEach((r, idx) => {
        if (!r.code) errors.push({ row_index: idx, field: 'code', code: 'REQUIRED', message: 'code 為必填' });
        if (!r.name) errors.push({ row_index: idx, field: 'name', code: 'REQUIRED', message: 'name 為必填' });
        if (r.code && seenCodes.has(r.code)) {
            errors.push({ row_index: idx, field: 'code', code: 'DUPLICATE', message: 'CSV 內 code 重複' });
        }
        if (r.code) seenCodes.add(r.code);

        // Validate mass_tiers if present
        if (r.mass_tiers_str) {
            try {
                parseMassTiersString(r.mass_tiers_str);
            } catch (e) {
                errors.push({ row_index: idx, field: 'mass_tiers', code: 'INVALID_FORMAT', message: e.message });
            }
        }
    });

    res.json({
        validCount: rows.length - errors.filter((e, i, a) => a.findIndex(x => x.row_index === e.row_index) === i).length,
        invalidCount: new Set(errors.map(e => e.row_index)).size,
        errors,
        preview: rows.slice(0, 20)
    });
});

// Helper: Parse mass_tiers string
function parseMassTiersString(str) {
    if (!str) return [];
    const regex = /^(\d+-\d+@\d+(?:\.\d+)?@\d+)(\|\d+-\d+@\d+(?:\.\d+)?@\d+)*$/;
    if (!regex.test(str)) throw new Error('格式不符：應為 min-max@price@days|...');

    return str.split('|').map(chunk => {
        const [range, price, lead] = chunk.split('@');
        const [min, max] = range.split('-').map(Number);
        if (min > max) throw new Error(`階梯範圍錯誤：${min} > ${max}`);
        return { min_qty: min, max_qty: max, discount_price_amount: Number(price), lead_time_days: Number(lead) };
    });
}

// CSV Import - Commit
app.post('/api/procurement-products/import/commit', (req, res) => {
    const { rows } = req.body;
    if (!Array.isArray(rows)) return res.status(400).json({ error: 'rows must be an array' });

    let created = 0, updated = 0;
    const failures = [];
    let completed = 0;

    if (rows.length === 0) return res.json({ created: 0, updated: 0, failed: 0, failures: [] });

    rows.forEach((r, idx) => {
        db.get(`SELECT id FROM procurement_products WHERE code = ?`, [r.code], (err, existing) => {
            if (err) {
                failures.push({ row_index: idx, code: r.code, message: err.message });
                checkDone();
                return;
            }

            const specObj = r.spec || {};
            const customObj = r.custom || {};
            const defaultArea = customObj.default_area || {};
            const pricingObj = r.pricing || {};

            // Helper to insert child records
            function insertChildRecords(productId) {
                // Insert mass tiers
                if (r.mass_tiers_str) {
                    const tiers = parseMassTiersString(r.mass_tiers_str);
                    db.run(`DELETE FROM procurement_mass_tiers WHERE product_id = ?`, [productId]);
                    tiers.forEach((t, ti) => {
                        db.run(`INSERT INTO procurement_mass_tiers (id, product_id, min_qty, max_qty, discount_price_amount, lead_time_days, sort) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                            [`PMT-${uuidv4().slice(0, 8)}`, productId, t.min_qty, t.max_qty, t.discount_price_amount, t.lead_time_days, ti]);
                    });
                }

                // Insert colors
                if (r.colors_base && Array.isArray(r.colors_base) && r.colors_base.length > 0) {
                    db.run(`DELETE FROM procurement_product_colors WHERE product_id = ?`, [productId]);
                    r.colors_base.forEach((color, ci) => {
                        db.run(`INSERT INTO procurement_product_colors (id, product_id, scope, name, sort) VALUES (?, ?, ?, ?, ?)`,
                            [`PPC-${uuidv4().slice(0, 8)}`, productId, 'base', color, ci]);
                    });
                }

                // Insert techniques
                if (customObj.techniques && Array.isArray(customObj.techniques) && customObj.techniques.length > 0) {
                    db.run(`DELETE FROM procurement_product_techniques WHERE product_id = ?`, [productId]);
                    customObj.techniques.forEach((tech, ti) => {
                        db.run(`INSERT INTO procurement_product_techniques (id, product_id, name, sort) VALUES (?, ?, ?, ?)`,
                            [`PPT-${uuidv4().slice(0, 8)}`, productId, tech, ti]);
                    });
                }

                // Insert pricing blocks (proofing, blank_sample)
                if (pricingObj.proofing || pricingObj.blank_sample) {
                    db.run(`DELETE FROM procurement_pricing_blocks WHERE product_id = ?`, [productId]);
                    if (pricingObj.proofing && pricingObj.proofing.price) {
                        db.run(`INSERT INTO procurement_pricing_blocks (id, product_id, type, price_amount, lead_time_days) VALUES (?, ?, ?, ?, ?)`,
                            [`PPB-${uuidv4().slice(0, 8)}`, productId, 'proofing', pricingObj.proofing.price, pricingObj.proofing.lead_time_days]);
                    }
                    if (pricingObj.blank_sample && pricingObj.blank_sample.price) {
                        db.run(`INSERT INTO procurement_pricing_blocks (id, product_id, type, price_amount, lead_time_days) VALUES (?, ?, ?, ?, ?)`,
                            [`PPB-${uuidv4().slice(0, 8)}`, productId, 'blank_sample', pricingObj.blank_sample.price, pricingObj.blank_sample.lead_time_days]);
                    }
                }
            }

            if (existing) {
                // Update
                db.run(
                    `UPDATE procurement_products SET name = ?, series = ?, spec_material = ?, spec_size = ?, spec_weight = ?, spec_packaging = ?, spec_raw_text = ?,
                        custom_positions_note = ?, custom_position_default_w_cm = ?, custom_position_default_h_cm = ?, custom_area_rule = ?, custom_color_rule = ?,
                        max_order_qty = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                    [r.name, r.series, specObj.material, specObj.size, specObj.weight, specObj.packaging, specObj.raw_text,
                    customObj.positions_note, defaultArea.w_cm, defaultArea.h_cm, customObj.area_rule, customObj.color_rule,
                    r.max_order_qty, existing.id],
                    (upErr) => {
                        if (upErr) failures.push({ row_index: idx, code: r.code, message: upErr.message });
                        else {
                            updated++;
                            insertChildRecords(existing.id);
                        }
                        checkDone();
                    }
                );
            } else {
                // Create - Generate 12-char alphanumeric code
                const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
                let autoCode = '';
                for (let i = 0; i < 12; i++) {
                    autoCode += chars.charAt(Math.floor(Math.random() * chars.length));
                }

                const newId = `PROC-${uuidv4().slice(0, 8).toUpperCase()}`;
                db.run(
                    `INSERT INTO procurement_products (id, code, name, series, status, spec_material, spec_size, spec_weight, spec_packaging, spec_raw_text,
                        custom_positions_note, custom_position_default_w_cm, custom_position_default_h_cm, custom_area_rule, custom_color_rule, max_order_qty)
                     VALUES (?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [newId, autoCode, r.name, r.series, specObj.material, specObj.size, specObj.weight, specObj.packaging, specObj.raw_text,
                        customObj.positions_note, defaultArea.w_cm, defaultArea.h_cm, customObj.area_rule, customObj.color_rule, r.max_order_qty],
                    (insErr) => {
                        if (insErr) failures.push({ row_index: idx, code: autoCode, message: insErr.message });
                        else {
                            created++;
                            insertChildRecords(newId);
                        }
                        checkDone();
                    }
                );
            }
        });
    });

    function checkDone() {
        completed++;
        if (completed === rows.length) {
            res.json({ created, updated, failed: failures.length, failures });
        }
    }
});

// =====================
// Dashboard Progress API
// =====================

// Workflow stage definitions with owner roles (bizops merged into procurement)
const WORKFLOW_STAGES = {
    A: { // Product Onboarding
        name: '新增商品進度',
        stages: [
            { id: 'A1', name: '建立商品骨架', owners: ['procurement'] },
            { id: 'A2', name: '基本資料完成', owners: ['designer', 'procurement'] },
            { id: 'A3', name: '客製資訊完成', owners: ['designer'] },
            { id: 'A4', name: '價格與交期完成', owners: ['procurement'] },
            { id: 'A5', name: '上架審核通過', owners: ['admin'] }
        ]
    },
    B: { // Merchandising
        name: '商品企劃進度',
        stages: [
            { id: 'B1', name: '企劃 Brief 完成', owners: ['procurement', 'planner'] },
            { id: 'B2', name: '素材與文案完成', owners: ['designer'] },
            { id: 'B3', name: '方案與價格策略', owners: ['procurement'] },
            { id: 'B4', name: '供應可行性確認', owners: ['procurement', 'production'] },
            { id: 'B5', name: '上線檔期確認', owners: ['planner'] }
        ]
    },
    C: { // Fulfillment
        name: '出貨履約進度',
        stages: [
            { id: 'C1', name: '訂單確認', owners: ['cs'] },
            { id: 'C2', name: '生產/備貨中', owners: ['production'] },
            { id: 'C3', name: '品檢與包裝', owners: ['production'] },
            { id: 'C4', name: '已交運', owners: ['logistics'] },
            { id: 'C5', name: '已送達/結案', owners: ['cs'] }
        ]
    }
};

// Role display name mapping (bizops removed)
const ROLE_DISPLAY_NAMES = {
    admin: '系統管理員',
    procurement: '採購',
    designer: '設計',
    cs: '客服',
    production: '生管',
    logistics: '物流',
    planner: '企劃',
    marketing: '行銷'
};

// GET /api/dashboard/progress - Dashboard progress overview
app.get('/api/dashboard/progress', (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    let user;
    try {
        const token = authHeader.replace('Bearer ', '');
        user = JSON.parse(Buffer.from(token, 'base64').toString());
    } catch (e) {
        return res.status(401).json({ error: 'Invalid token' });
    }

    const userRole = user.role;
    const isAdmin = userRole === 'admin';

    // Calculate workflow progress based on actual data
    const workflows = [];

    // Workflow A: Product Onboarding (based on products table)
    db.all(`SELECT id, status, product_code, title, updated_at FROM products ORDER BY updated_at DESC LIMIT 50`, (err, products) => {
        if (err) products = [];

        // Calculate stage for each product based on its completeness
        let stageA_counts = { A1: 0, A2: 0, A3: 0, A4: 0, A5: 0 };
        let bottleneckA = null;

        products.forEach(p => {
            if (p.status === 'active') {
                stageA_counts.A5++;
            } else if (p.status === 'draft') {
                // Check what's missing to determine stage
                if (!p.product_code) {
                    stageA_counts.A1++;
                } else {
                    stageA_counts.A2++; // In progress
                }
            }
        });

        // Find bottleneck (stage with most items)
        let maxCount = 0;
        Object.entries(stageA_counts).forEach(([stage, count]) => {
            if (count > maxCount) {
                maxCount = count;
                bottleneckA = stage;
            }
        });

        const totalA = products.length || 1;
        const completedA = stageA_counts.A5;
        const percentA = Math.round((completedA / totalA) * 100);

        const currentStageA = WORKFLOW_STAGES.A.stages.find(s => s.id === bottleneckA) || WORKFLOW_STAGES.A.stages[0];
        const canSeeDetailA = isAdmin || currentStageA.owners.includes(userRole);

        workflows.push({
            workflow: 'A',
            name: WORKFLOW_STAGES.A.name,
            percent: percentA,
            current_stage: currentStageA.id,
            current_stage_name: currentStageA.name,
            owner_roles: currentStageA.owners.map(r => ROLE_DISPLAY_NAMES[r] || r).join('/'),
            total_items: products.length,
            completed_items: completedA,
            bottleneck: canSeeDetailA ? bottleneckA : null,
            exceptions: canSeeDetailA ? [] : null,
            next_action: canSeeDetailA ? (completedA < totalA ? '完成商品資料填寫' : '所有商品已就緒') : null,
            deeplink: canSeeDetailA ? '/products' : null,
            stages: WORKFLOW_STAGES.A.stages.map((s, idx) => {
                const stageIdx = WORKFLOW_STAGES.A.stages.findIndex(st => st.id === currentStageA.id);
                const isCompleted = idx < stageIdx || (percentA === 100);
                const isCurrent = s.id === currentStageA.id && percentA < 100;
                return {
                    id: s.id,
                    name: s.name,
                    owners: s.owners.map(r => ROLE_DISPLAY_NAMES[r] || r),
                    status: isCompleted ? 'completed' : (isCurrent ? 'current' : 'pending'),
                    deeplink: s.id === 'A1' || s.id === 'A2' ? '/products' :
                        s.id === 'A3' ? '/products' :
                            s.id === 'A4' ? '/procurement-products' :
                                s.id === 'A5' ? '/settings' : null,
                    can_access: isAdmin || s.owners.includes(userRole)
                };
            })
        });

        // Workflow B: Merchandising (based on products with UI config)
        let stageB_counts = { B1: 0, B2: 0, B3: 0, B4: 0, B5: 0 };
        products.forEach(p => {
            if (p.status === 'active') {
                stageB_counts.B5++;
            } else {
                stageB_counts.B1++;
            }
        });

        const completedB = stageB_counts.B5;
        const percentB = Math.round((completedB / totalA) * 100);
        const currentStageB = WORKFLOW_STAGES.B.stages[0];
        const canSeeDetailB = isAdmin || currentStageB.owners.includes(userRole);

        workflows.push({
            workflow: 'B',
            name: WORKFLOW_STAGES.B.name,
            percent: percentB,
            current_stage: 'B1',
            current_stage_name: currentStageB.name,
            owner_roles: currentStageB.owners.map(r => ROLE_DISPLAY_NAMES[r] || r).join('/'),
            total_items: products.length,
            completed_items: completedB,
            bottleneck: canSeeDetailB ? 'B1' : null,
            exceptions: canSeeDetailB ? [] : null,
            next_action: canSeeDetailB ? '完成企劃 Brief' : null,
            deeplink: canSeeDetailB ? '/products' : null,
            stages: WORKFLOW_STAGES.B.stages.map((s, idx) => {
                const stageIdx = 0; // B1 is current
                const isCompleted = idx < stageIdx || (percentB === 100);
                const isCurrent = idx === stageIdx && percentB < 100;
                return {
                    id: s.id,
                    name: s.name,
                    owners: s.owners.map(r => ROLE_DISPLAY_NAMES[r] || r),
                    status: isCompleted ? 'completed' : (isCurrent ? 'current' : 'pending'),
                    deeplink: s.id === 'B1' ? '/products' :
                        s.id === 'B2' ? '/products' :
                            s.id === 'B3' ? '/procurement-products' :
                                s.id === 'B4' ? '/work-orders' :
                                    s.id === 'B5' ? '/marketing' : null,
                    can_access: isAdmin || s.owners.includes(userRole)
                };
            })
        });

        // Workflow C: Fulfillment (based on orders)
        db.all(`SELECT id, status FROM orders ORDER BY created_at DESC LIMIT 50`, (err2, orders) => {
            if (err2) orders = [];

            let stageC_counts = { C1: 0, C2: 0, C3: 0, C4: 0, C5: 0 };
            orders.forEach(o => {
                if (o.status === 'completed' || o.status === 'delivered') {
                    stageC_counts.C5++;
                } else if (o.status === 'shipped') {
                    stageC_counts.C4++;
                } else if (o.status === 'processing') {
                    stageC_counts.C2++;
                } else {
                    stageC_counts.C1++;
                }
            });

            const totalC = orders.length || 1;
            const completedC = stageC_counts.C5;
            const percentC = Math.round((completedC / totalC) * 100);

            let bottleneckC = 'C1';
            let maxC = 0;
            Object.entries(stageC_counts).forEach(([stage, count]) => {
                if (count > maxC) {
                    maxC = count;
                    bottleneckC = stage;
                }
            });

            const currentStageC = WORKFLOW_STAGES.C.stages.find(s => s.id === bottleneckC) || WORKFLOW_STAGES.C.stages[0];
            const canSeeDetailC = isAdmin || currentStageC.owners.includes(userRole);

            workflows.push({
                workflow: 'C',
                name: WORKFLOW_STAGES.C.name,
                percent: percentC,
                current_stage: currentStageC.id,
                current_stage_name: currentStageC.name,
                owner_roles: currentStageC.owners.map(r => ROLE_DISPLAY_NAMES[r] || r).join('/'),
                total_items: orders.length,
                completed_items: completedC,
                bottleneck: canSeeDetailC ? bottleneckC : null,
                exceptions: canSeeDetailC ? [] : null,
                next_action: canSeeDetailC ? (completedC < totalC ? '處理待確認訂單' : '無待處理訂單') : null,
                deeplink: canSeeDetailC ? '/orders' : null,
                stages: WORKFLOW_STAGES.C.stages.map((s, idx) => {
                    const stageIdx = WORKFLOW_STAGES.C.stages.findIndex(st => st.id === currentStageC.id);
                    const isCompleted = idx < stageIdx || (percentC === 100);
                    const isCurrent = s.id === currentStageC.id && percentC < 100;
                    return {
                        id: s.id,
                        name: s.name,
                        owners: s.owners.map(r => ROLE_DISPLAY_NAMES[r] || r),
                        status: isCompleted ? 'completed' : (isCurrent ? 'current' : 'pending'),
                        deeplink: s.id === 'C1' ? '/orders' :
                            s.id === 'C2' ? '/work-orders' :
                                s.id === 'C3' ? '/work-orders' :
                                    s.id === 'C4' ? '/logistics' :
                                        s.id === 'C5' ? '/orders' : null,
                        can_access: isAdmin || s.owners.includes(userRole)
                    };
                })
            });

            res.json({
                user: {
                    id: user.id,
                    username: user.username,
                    role: user.role,
                    role_display: ROLE_DISPLAY_NAMES[user.role] || user.role
                },
                workflows,
                generated_at: new Date().toISOString()
            });
        });
    });
});

// =====================
// Per-Product Progress API
// =====================

// Helper: Calculate product progress based on filled fields
function calculateProductProgress(product, callback) {
    db.all(`SELECT * FROM workflow_stage_definitions WHERE workflow_type = 'product_onboarding' AND is_active = 1 ORDER BY stage_order`, (err, stages) => {
        if (err || !stages || stages.length === 0) {
            return callback(null, { stages: [], current_stage: null, percent: 0 });
        }

        const stageProgress = stages.map(stage => {
            const requiredFields = JSON.parse(stage.required_fields || '[]');
            let isComplete = true;

            requiredFields.forEach(field => {
                if (field === 'status') {
                    isComplete = isComplete && product.status === 'active';
                } else {
                    isComplete = isComplete && product[field] && product[field].toString().trim() !== '';
                }
            });

            return {
                id: stage.id,
                name: stage.name,
                stage_order: stage.stage_order,
                owners: JSON.parse(stage.owner_roles || '[]'),
                required_fields: requiredFields,
                status: isComplete ? 'completed' : 'pending'
            };
        });

        // Find current stage (first non-completed)
        let currentStage = stageProgress.find(s => s.status !== 'completed') || stageProgress[stageProgress.length - 1];
        const completedCount = stageProgress.filter(s => s.status === 'completed').length;
        const percent = Math.round((completedCount / stageProgress.length) * 100);

        // Mark current stage
        stageProgress.forEach(s => {
            if (s.id === currentStage.id && s.status !== 'completed') {
                s.status = 'in_progress';
            }
        });

        callback(null, {
            stages: stageProgress,
            current_stage: currentStage,
            completed_count: completedCount,
            total_stages: stageProgress.length,
            percent
        });
    });
}

// GET /api/products/:id/progress - Get single product progress
app.get('/api/products/:id/progress', (req, res) => {
    const { id } = req.params;

    db.get(`SELECT * FROM products WHERE id = ?`, [id], (err, product) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!product) return res.status(404).json({ error: 'Product not found' });

        calculateProductProgress(product, (err, progress) => {
            if (err) return res.status(500).json({ error: err.message });

            res.json({
                product_id: id,
                product_title: product.title,
                ...progress
            });
        });
    });
});

// GET /api/dashboard/all-products-progress - Get all products with progress (Admin view)
app.get('/api/dashboard/all-products-progress', (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    let user;
    try {
        const token = authHeader.replace('Bearer ', '');
        user = JSON.parse(Buffer.from(token, 'base64').toString());
    } catch (e) {
        return res.status(401).json({ error: 'Invalid token' });
    }

    db.all(`SELECT * FROM products ORDER BY updated_at DESC`, (err, products) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!products || products.length === 0) {
            return res.json({ products: [], total: 0 });
        }

        let completed = 0;
        const results = [];

        products.forEach((product, idx) => {
            calculateProductProgress(product, (err, progress) => {
                results[idx] = {
                    product_id: product.id,
                    product_code: product.product_code,
                    title: product.title,
                    status: product.status,
                    ...progress
                };
                completed++;
                if (completed === products.length) {
                    res.json({
                        user: {
                            id: user.id,
                            role: user.role,
                            role_display: ROLE_DISPLAY_NAMES[user.role] || user.role
                        },
                        products: results,
                        total: results.length,
                        generated_at: new Date().toISOString()
                    });
                }
            });
        });
    });
});

// GET /api/workflow-stages - Get workflow stage definitions
app.get('/api/workflow-stages', (req, res) => {
    db.all(`SELECT * FROM workflow_stage_definitions WHERE is_active = 1 ORDER BY workflow_type, stage_order`, (err, stages) => {
        if (err) return res.status(500).json({ error: err.message });

        const grouped = {};
        stages.forEach(s => {
            if (!grouped[s.workflow_type]) grouped[s.workflow_type] = [];
            grouped[s.workflow_type].push({
                ...s,
                owner_roles: JSON.parse(s.owner_roles || '[]'),
                required_fields: JSON.parse(s.required_fields || '[]')
            });
        });

        res.json({ stages: grouped });
    });
});

// POST /api/workflow-stages - Admin add new stage
app.post('/api/workflow-stages', (req, res) => {
    const { workflow_type, stage_order, name, required_fields, owner_roles } = req.body;
    const id = `WS-${Date.now()}`;

    db.run(
        `INSERT INTO workflow_stage_definitions (id, workflow_type, stage_order, name, required_fields, owner_roles, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`,
        [id, workflow_type, stage_order, name, JSON.stringify(required_fields || []), JSON.stringify(owner_roles || [])],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, id });
        }
    );
});

// DELETE /api/workflow-stages/:id - Admin delete stage
app.delete('/api/workflow-stages/:id', (req, res) => {
    db.run(`UPDATE workflow_stage_definitions SET is_active = 0 WHERE id = ?`, [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// =====================
// Remove.bg API Proxy (Background Removal)
// =====================
const REMOVEBG_API_KEY = process.env.REMOVEBG_API_KEY || '';

// Remove background from image URL
app.post('/api/remove-background', async (req, res) => {
    const { image_url, image_base64 } = req.body;

    if (!REMOVEBG_API_KEY) {
        return res.status(400).json({
            error: 'REMOVEBG_API_KEY 未設定',
            message: '請設定環境變數 REMOVEBG_API_KEY，可從 https://www.remove.bg/api 取得'
        });
    }

    if (!image_url && !image_base64) {
        return res.status(400).json({ error: '請提供 image_url 或 image_base64' });
    }

    try {
        const fetch = (await import('node-fetch')).default;
        const FormData = (await import('form-data')).default;

        const formData = new FormData();

        if (image_url) {
            formData.append('image_url', image_url);
        } else if (image_base64) {
            // Remove data URL prefix if present
            const base64Data = image_base64.replace(/^data:image\/\w+;base64,/, '');
            const imageBuffer = Buffer.from(base64Data, 'base64');
            formData.append('image_file', imageBuffer, { filename: 'image.png' });
        }

        formData.append('size', 'auto');
        formData.append('format', 'png');

        const response = await fetch('https://api.remove.bg/v1.0/removebg', {
            method: 'POST',
            headers: {
                'X-Api-Key': REMOVEBG_API_KEY,
                ...formData.getHeaders()
            },
            body: formData
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Remove.bg error:', errorText);
            return res.status(response.status).json({
                error: 'Remove.bg API 錯誤',
                details: errorText
            });
        }

        // Convert response to base64
        const arrayBuffer = await response.arrayBuffer();
        const base64Result = Buffer.from(arrayBuffer).toString('base64');
        const dataUrl = `data:image/png;base64,${base64Result}`;

        res.json({
            success: true,
            image: dataUrl,
            credits_remaining: response.headers.get('x-credits-remaining')
        });

    } catch (error) {
        console.error('Remove background error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Upload image and remove background
app.post('/api/remove-background/upload', upload.single('image'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: '請上傳圖片' });
    }

    if (!REMOVEBG_API_KEY) {
        return res.status(400).json({
            error: 'REMOVEBG_API_KEY 未設定',
            message: '請設定環境變數 REMOVEBG_API_KEY'
        });
    }

    try {
        const fetch = (await import('node-fetch')).default;
        const FormData = (await import('form-data')).default;

        const formData = new FormData();
        formData.append('image_file', fs.createReadStream(req.file.path));
        formData.append('size', 'auto');
        formData.append('format', 'png');

        const response = await fetch('https://api.remove.bg/v1.0/removebg', {
            method: 'POST',
            headers: {
                'X-Api-Key': REMOVEBG_API_KEY,
                ...formData.getHeaders()
            },
            body: formData
        });

        // Clean up uploaded file
        fs.unlink(req.file.path, () => { });

        if (!response.ok) {
            const errorText = await response.text();
            return res.status(response.status).json({ error: errorText });
        }

        const arrayBuffer = await response.arrayBuffer();
        const base64Result = Buffer.from(arrayBuffer).toString('base64');
        const dataUrl = `data:image/png;base64,${base64Result}`;

        res.json({
            success: true,
            image: dataUrl,
            credits_remaining: response.headers.get('x-credits-remaining')
        });

    } catch (error) {
        console.error('Remove background upload error:', error);
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on port ${PORT}`);
});
