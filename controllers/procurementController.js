const { db } = require('../database');
const { v4: uuidv4 } = require('uuid');

// Helper to generate 12-character alphanumeric code
function generate12CharCode() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let code = '';
    for (let i = 0; i < 12; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
}
// Helper to sync to Listing Management
function syncToProductListing(procProductId, callback) {
    db.get(`SELECT * FROM procurement_products WHERE id = ?`, [procProductId], (err, procProduct) => {
        if (err || !procProduct) return callback && callback(err || new Error('Product not found'));

        db.get(`SELECT id FROM products WHERE procurement_product_id = ?`, [procProductId], (err, existing) => {
            if (err) return callback && callback(err);

            const productId = existing ? existing.id : `P-${Date.now().toString().slice(-8)}`;
            const action = existing ? 'UPDATE' : 'INSERT';

            // Visibility Rule: ONLY 'active' (Published) products stay in Listing Management
            if (procProduct.status !== 'active') {
                if (existing) {
                    // If it was there but now changed to Documented/Editing, REMOVE it
                    return db.run(`DELETE FROM products WHERE procurement_product_id = ?`, [procProductId], callback);
                }
                return callback && callback(null);
            }

            // If Published ('active'):
            if (action === 'INSERT') {
                const sql = `
                    INSERT INTO products (id, product_code, title, status, procurement_product_id, description, subtitle, created_at)
                    VALUES (?, ?, ?, 'published', ?, ?, ?, CURRENT_TIMESTAMP)
                `;
                db.run(sql, [productId, procProduct.code, procProduct.name, procProductId, procProduct.description || '', procProduct.intro || ''], callback);
            } else {
                const sql = `
                    UPDATE products SET 
                        title = ?, description = ?, subtitle = ?, status = 'published', updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                `;
                db.run(sql, [procProduct.name, procProduct.description || '', procProduct.intro || '', productId], callback);
            }
        });
    });
}

exports.listProcurementProducts = (req, res) => {
    const { q, status, series, page = 1, pageSize = 20 } = req.query;
    const limit = Math.min(Math.max(parseInt(pageSize) || 20, 1), 200);
    const offset = (Math.max(parseInt(page) || 1, 1) - 1) * limit;

    let where = ' WHERE 1=1';
    const params = [];

    if (q) {
        const keyword = `%${q}%`;
        where += ` AND (p.name LIKE ? OR p.code LIKE ? OR p.spec_material LIKE ?)`;
        params.push(keyword, keyword, keyword);
    }
    if (status) {
        where += ` AND p.status = ?`;
        params.push(status);
    }
    if (series) {
        where += ` AND p.series = ?`;
        params.push(series);
    }

    const sql = `SELECT p.*, (SELECT COUNT(*) FROM procurement_products p2 ${where}) as total_count FROM procurement_products p ${where} ORDER BY p.updated_at DESC LIMIT ? OFFSET ?`;
    const queryParams = [...params, limit, offset];

    db.all(sql, queryParams, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        const total = rows.length > 0 ? rows[0].total_count : 0;
        res.json({
            items: rows,
            totalCount: total,
            page: parseInt(page),
            pageSize: limit
        });
    });
};

exports.getProcurementProductById = (req, res) => {
    const { id } = req.params;

    db.get(`SELECT * FROM procurement_products WHERE id = ?`, [id], (err, product) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!product) return res.status(404).json({ error: 'Product not found' });

        // Parse spec JSON if it exists (though schema has individual columns, some legacy might use JSON)
        try {
            product.spec = {
                material: product.spec_material,
                size: product.spec_size,
                weight: product.spec_weight,
                packaging: product.spec_packaging
            };
        } catch (e) { }

        // Fetch pricing blocks
        db.all(`SELECT * FROM procurement_pricing_blocks WHERE product_id = ?`, [id], (err, pricing_blocks) => {
            if (err) return res.status(500).json({ error: err.message });
            product.pricing_blocks = pricing_blocks;

            // Fetch mass tiers
            db.all(`SELECT * FROM procurement_mass_tiers WHERE product_id = ? ORDER BY min_qty ASC`, [id], (err, mass_tiers) => {
                if (err) return res.status(500).json({ error: err.message });
                product.mass_tiers = mass_tiers;
                res.json(product);
            });
        });
    });
};

exports.createProcurementProduct = (req, res) => {
    const { name, max_order_qty, image_url, spec, moq } = req.body;
    const id = `PROC-${uuidv4().slice(0, 8).toUpperCase()}`;
    const code = generate12CharCode();

    db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        const sql = `
            INSERT INTO procurement_products (id, code, name, status, image_url, measure_image_url, max_order_qty, spec_material, hs_code, moq)
            VALUES (?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?)
        `;
        const params = [
            id, code, name, image_url || '', req.body.measure_image_url || '',
            max_order_qty || null, spec?.material || '',
            req.body.hs_code || '', parseInt(moq) || 1
        ];

        db.run(sql, params, function (err) {
            if (err) {
                db.run('ROLLBACK');
                return res.status(500).json({ error: err.message });
            }

            // If MOQ is provided, create a default 'bulk' pricing block
            if (moq) {
                const pbId = `PB-${uuidv4().slice(0, 6)}`;
                db.run(`INSERT INTO procurement_pricing_blocks (id, product_id, type, min_qty) VALUES (?, ?, 'bulk', ?)`,
                    [pbId, id, parseInt(moq) || 0],
                    (err) => {
                        if (err) {
                            db.run('ROLLBACK');
                            return res.status(500).json({ error: err.message });
                        }
                        commitAndRespond();
                    }
                );
                // Sync to listing management
                syncToProductListing(id, (syncErr) => {
                    commitAndRespond();
                });
            }
        });

        function commitAndRespond() {
            db.run('COMMIT', (err) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true, id, code });
            });
        }
    });
};

exports.updateProcurementProduct = (req, res) => {
    const { id } = req.params;
    const {
        name, status, intro, description, image_url, spec,
        custom_box_positions, pricing_blocks, mass_tiers,
        spec_attributes // Added for dynamic templates
    } = req.body;

    db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        const mainSql = `
            UPDATE procurement_products SET 
                name = ?, status = ?, intro = ?, description = ?, image_url = ?, measure_image_url = ?,
                spec_material = ?, spec_size = ?, spec_weight = ?, spec_packaging = ?,
                custom_box_positions = ?, hs_code = ?, moq = ?,
                unit_weight_net = ?, unit_weight_gross = ?, default_incoterm = ?,
                pcs_per_carton = ?, carton_l = ?, carton_w = ?, carton_h = ?,
                logo_methods = ?, certifications = ?, sample_lead_time = ?,
                spec_attributes = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `;
        const mainParams = [
            name, status || 'draft', intro, description, image_url, req.body.measure_image_url,
            spec?.material, spec?.size, spec?.weight, spec?.packaging,
            custom_box_positions,
            req.body.hs_code, req.body.moq,
            req.body.unit_weight_net, req.body.unit_weight_gross, req.body.default_incoterm,
            req.body.pcs_per_carton, req.body.carton_l, req.body.carton_w, req.body.carton_h,
            req.body.logo_methods, req.body.certifications, req.body.sample_lead_time,
            spec_attributes,
            id
        ];

        db.run(mainSql, mainParams, function (err) {
            if (err) {
                db.run('ROLLBACK');
                return res.status(500).json({ error: err.message });
            }

            // Update pricing blocks (Delete and Recreate)
            db.run(`DELETE FROM procurement_pricing_blocks WHERE product_id = ?`, [id], (err) => {
                if (err) {
                    db.run('ROLLBACK');
                    return res.status(500).json({ error: err.message });
                }

                if (pricing_blocks && pricing_blocks.length > 0) {
                    const stmt = db.prepare(`
                        INSERT INTO procurement_pricing_blocks 
                        (id, product_id, type, price_amount, lead_time_days, min_qty, max_qty, qty_step)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `);
                    pricing_blocks.forEach(pb => {
                        stmt.run([`PB-${uuidv4().slice(0, 6)}`, id, pb.type, pb.price_amount, pb.lead_time_days, pb.min_qty, pb.max_qty, pb.qty_step]);
                    });
                    stmt.finalize();
                }

                // Update mass tiers (Delete and Recreate)
                db.run(`DELETE FROM procurement_mass_tiers WHERE product_id = ?`, [id], (err) => {
                    if (err) {
                        db.run('ROLLBACK');
                        return res.status(500).json({ error: err.message });
                    }

                    if (mass_tiers && mass_tiers.length > 0) {
                        const stmt = db.prepare(`
                            INSERT INTO procurement_mass_tiers 
                            (id, product_id, min_qty, max_qty, discount_price_amount, lead_time_days)
                            VALUES (?, ?, ?, ?, ?, ?)
                        `);
                        mass_tiers.forEach(t => {
                            stmt.run([`T-${uuidv4().slice(0, 6)}`, id, t.min_qty, t.max_qty, t.discount_price_amount, t.lead_time_days]);
                        });
                        stmt.finalize();
                    }

                    db.run('COMMIT', (err) => {
                        if (err) return res.status(500).json({ error: err.message });

                        // Sync to listing management
                        syncToProductListing(id, (syncErr) => {
                            if (syncErr) console.error('Sync Error:', syncErr.message);
                            res.json({
                                success: true,
                                sync_error: syncErr ? syncErr.message : null
                            });
                        });
                    });
                });
            });
        });
    });
};

exports.deleteProcurementProduct = (req, res) => {
    const { id } = req.params;
    db.run(`DELETE FROM procurement_products WHERE id = ?`, [id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
};

exports.archiveProcurementProduct = (req, res) => {
    const { id } = req.params;
    db.run(`UPDATE procurement_products SET status = 'archived' WHERE id = ?`, [id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
};

exports.publishProcurementProduct = (req, res) => {
    const { id } = req.params;

    // 1. Get info from procurement_products
    db.get(`SELECT * FROM procurement_products WHERE id = ?`, [id], (err, procProduct) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!procProduct) return res.status(404).json({ error: 'Not found' });

        // 2. Check if already synced
        db.get(`SELECT id FROM products WHERE procurement_product_id = ?`, [id], (err, existing) => {
            if (err) return res.status(500).json({ error: err.message });

            const productId = existing ? existing.id : `P-${Date.now().toString().slice(-8)}`;
            const action = existing ? 'UPDATE' : 'INSERT';

            db.serialize(() => {
                db.run('BEGIN TRANSACTION');

                // 3. Upsert into products table
                if (action === 'INSERT') {
                    db.run(`
                        INSERT INTO products (id, product_code, title, status, procurement_product_id, description, subtitle)
                        VALUES (?, ?, ?, 'published', ?, ?, ?)
                    `, [productId, procProduct.code, procProduct.name, id, procProduct.description, procProduct.intro]);
                } else {
                    db.run(`
                        UPDATE products SET 
                            title = ?, description = ?, subtitle = ?, status = 'published'
                        WHERE id = ?
                    `, [procProduct.name, procProduct.description, procProduct.intro, productId]);
                }

                // 4. Set procurement product status to active
                db.run(`UPDATE procurement_products SET status = 'active' WHERE id = ?`, [id]);

                db.run('COMMIT', (err) => {
                    if (err) return res.status(500).json({ error: err.message });

                    // Unified sync
                    syncToProductListing(id, (syncErr) => {
                        res.json({
                            success: true,
                            message: syncErr ? '已發佈，但同步至上架管理時發生錯誤' : '已同步至商品上架管理並發佈'
                        });
                    });
                });
            });
        });
    });
};

// Update procurement pricing
exports.updateProcurementPricing = (req, res) => {
    const { id } = req.params;
    const { blank_sample, proofing, bulk, mass_tiers } = req.body;

    db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        // Update or insert blank_sample pricing
        if (blank_sample) {
            db.run(`
                INSERT INTO procurement_pricing_blocks (id, product_id, type, price_amount, lead_time_days, min_qty, max_qty)
                VALUES (?, ?, 'blank_sample', ?, ?, ?, ?)
                ON CONFLICT(product_id, type) DO UPDATE SET
                    price_amount = excluded.price_amount,
                    lead_time_days = excluded.lead_time_days,
                    min_qty = excluded.min_qty,
                    max_qty = excluded.max_qty
            `, [uuidv4(), id, blank_sample.price_amount, blank_sample.lead_time_days, blank_sample.min_qty, blank_sample.max_qty]);
        }

        // Update or insert proofing pricing
        if (proofing) {
            db.run(`
                INSERT INTO procurement_pricing_blocks (id, product_id, type, price_amount, lead_time_days, min_qty, max_qty)
                VALUES (?, ?, 'proofing', ?, ?, ?, ?)
                ON CONFLICT(product_id, type) DO UPDATE SET
                    price_amount = excluded.price_amount,
                    lead_time_days = excluded.lead_time_days,
                    min_qty = excluded.min_qty,
                    max_qty = excluded.max_qty
            `, [uuidv4(), id, proofing.price_amount, proofing.lead_time_days, proofing.min_qty, proofing.max_qty]);
        }

        // Update or insert bulk pricing
        if (bulk) {
            db.run(`
                INSERT INTO procurement_pricing_blocks (id, product_id, type, price_amount, lead_time_days)
                VALUES (?, ?, 'mass', ?, ?)
                ON CONFLICT(product_id, type) DO UPDATE SET
                    price_amount = excluded.price_amount,
                    lead_time_days = excluded.lead_time_days
            `, [uuidv4(), id, bulk.price_amount, bulk.lead_time_days]);
        }

        // Delete existing mass tiers and recreate
        db.run(`DELETE FROM procurement_mass_tiers WHERE product_id = ?`, [id], (err) => {
            if (err) {
                db.run('ROLLBACK');
                return res.status(500).json({ error: err.message });
            }

            // Insert new mass tiers
            if (mass_tiers && mass_tiers.length > 0) {
                const stmt = db.prepare(`
                    INSERT INTO procurement_mass_tiers (id, product_id, min_qty, max_qty, discount_price_amount, lead_time_days, sort)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                `);

                mass_tiers.forEach((tier, index) => {
                    stmt.run(uuidv4(), id, tier.min_qty, tier.max_qty, tier.discount_price_amount, bulk?.lead_time_days || 0, index);
                });

                stmt.finalize();
            }

            db.run('COMMIT', (err) => {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true, message: '定價資訊已更新' });
            });
        });
    });
};
const pdf = require('pdf-parse');
const mammoth = require('mammoth');
const xlsx = require('xlsx');

// AI Specification Extraction using Gemini
exports.extractSpec = async (req, res) => {
    const { text } = req.body;
    if (!text) return res.status(400).json({ success: false, error: 'No text provided' });

    const GEMINI_KEY = (process.env.GEMINI_API_KEY || '').trim();
    if (!GEMINI_KEY) {
        console.error('GEMINI_API_KEY is empty or not set');
        return res.status(500).json({ success: false, error: 'Gemini API Key 未設定' });
    }

    try {
        const model = "gemini-flash-latest";
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`;

        const prompt = `
            你是一個專業的 B2B 商品採購專家。請從下方的文字描述中提取商品規格。
            請以 JSON 格式返回，包含以下欄位（若無則留空或根據常識判斷）：
            - material (材質)
            - size (尺寸，如 10x10cm)
            - weight (重量數值，純數字)
            - weight_unit (重量單位，g 或 kg)
            - packaging (包裝方式)
            - capacity (容量，如果有)
            - battery (電池容量，如果有)
            
            原始文字：
            "${text}"
            
            僅返回 JSON 物件格式。文字描述可能包含噪音，請精準提取。
        `;

        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }]
            })
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error?.message || 'Gemini API 請求失敗');
        }

        const data = await response.json();
        const aiText = data.candidates[0].content.parts[0].text;
        const jsonMatch = aiText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) throw new Error('AI 返回格式錯誤');
        res.json({ success: true, data: JSON.parse(jsonMatch[0]) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

exports.extractSpecFromFile = async (req, res) => {
    if (!req.file) return res.status(400).json({ success: false, error: 'No file uploaded' });

    const GEMINI_KEY = (process.env.GEMINI_API_KEY || '').trim();
    const model = "gemini-flash-latest";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`;

    try {
        let contentPart = null;
        const fileExt = req.file.originalname.split('.').pop().toLowerCase();

        // 1. Process File Content based on type
        if (['jpg', 'jpeg', 'png', 'webp'].includes(fileExt)) {
            // Multimodal Image processing
            contentPart = {
                inlineData: {
                    mimeType: req.file.mimetype,
                    data: req.file.buffer.toString('base64')
                }
            };
        } else {
            // Text-based files
            let text = '';
            if (fileExt === 'pdf') {
                const pdfData = await pdf(req.file.buffer);
                text = pdfData.text;
            } else if (fileExt === 'docx') {
                const result = await mammoth.extractRawText({ buffer: req.file.buffer });
                text = result.value;
            } else if (fileExt === 'xlsx') {
                const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
                const sheetName = workbook.SheetNames[0];
                const sheet = workbook.Sheets[sheetName];
                text = xlsx.utils.sheet_to_txt(sheet);
            } else {
                text = req.file.buffer.toString('utf8');
            }
            contentPart = { text: `這是從文件中提取的內容：\n${text}` };
        }

        const promptPart = {
            text: `
                你是一個專業的 B2B 商品規格解析專家。請分析附件中的內容（圖片或文字），並提取出商品規格。
                請以 JSON 格式返回，包含以下欄位：
                - material (材質)
                - size (尺寸)
                - weight (重量，僅數字)
                - weight_unit (重量單位, g/kg)
                - packaging (包裝)
                - capacity (容量)
                - battery (電池)
                
                僅返回 JSON 物件格式。如果某個規格不存在，請設為 ""。
            `
        };

        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [promptPart, contentPart] }]
            })
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error?.message || 'Gemini 處理失敗');
        }

        const data = await response.json();
        const aiText = data.candidates[0].content.parts[0].text;
        const jsonMatch = aiText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) throw new Error('AI 解析結果無效');

        res.json({ success: true, data: JSON.parse(jsonMatch[0]) });
    } catch (err) {
        console.error('File AI Extraction Error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
};
