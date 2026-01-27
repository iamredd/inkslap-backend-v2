const { db } = require('../database');

exports.getAllProducts = (req, res) => {
    const {
        sort_by = 'created_at',
        order = 'DESC',
        category_id,
        date_start,
        date_end,
        keyword,
        color,
        spec,
        status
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

    if (status) {
        query += ` AND status = ?`;
        params.push(status);
    }

    if (keyword) {
        query += ` AND (title LIKE ? OR id LIKE ? OR description LIKE ?)`;
        params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }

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

    const allowedSortFields = ['created_at', 'updated_at', 'title', 'id'];
    const finalSortBy = allowedSortFields.includes(sort_by) ? sort_by : 'created_at';
    const finalOrder = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    query += ` ORDER BY ${finalSortBy} ${finalOrder}`;

    db.all(query, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
};

exports.getProductById = (req, res) => {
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

                            // Fetch procurement pricing if linked to procurement product
                            if (product.procurement_product_id) {
                                db.all(`SELECT * FROM procurement_pricing_blocks WHERE product_id = ?`,
                                    [product.procurement_product_id], (err, pricingBlocks) => {
                                        result.pricing_blocks = pricingBlocks || [];

                                        db.all(`SELECT * FROM procurement_mass_tiers WHERE product_id = ? ORDER BY min_qty ASC`,
                                            [product.procurement_product_id], (err, massTiers) => {
                                                result.mass_tiers = massTiers || [];
                                                res.json(result);
                                            });
                                    });
                            } else {
                                result.pricing_blocks = [];
                                result.mass_tiers = [];
                                res.json(result);
                            }
                        });
                    });
                });
            });
        });
    });
};

exports.updateProduct = (req, res) => {
    const productId = req.params.id;
    const { title, status, subtitle, description, category_id, enable_editor, template_id, design_guidelines, product_code } = req.body;

    if (product_code !== undefined) {
        return res.status(400).json({ error: 'PRODUCT_CODE_IMMUTABLE', message: '商品代碼不可修改' });
    }

    db.run(`UPDATE products SET title = ?, status = ?, subtitle = ?, description = ?, category_id = ?, 
            enable_editor = ?, template_id = ?, design_guidelines = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [title, status, subtitle, description, category_id, enable_editor ? 1 : 0, template_id, design_guidelines, productId],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, changes: this.changes });
        }
    );
};

exports.updateUiConfig = (req, res) => {
    const productId = req.params.id;
    let uiConfig = req.body.product_ui_config || req.body;
    let subtitle = req.body.subtitle;
    let userId = req.user?.id || null;

    db.get(`SELECT product_code FROM products WHERE id = ?`, [productId], (err, product) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!product) return res.status(404).json({ error: 'Product not found' });

        if (uiConfig.step0) {
            uiConfig.step0.code = product.product_code || productId;
        }

        const configJson = JSON.stringify(uiConfig);

        // Update BOTH ui_config and subtitle if provided
        let sql = `UPDATE products SET product_ui_config = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
        let params = [configJson, productId];

        if (subtitle !== undefined) {
            sql = `UPDATE products SET product_ui_config = ?, subtitle = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
            params = [configJson, subtitle, productId];
        }

        db.run(sql, params, function (updateErr) {
            if (updateErr) return res.status(500).json({ error: updateErr.message });

            db.get(`SELECT COALESCE(MAX(version_number), 0) as max_version FROM product_ui_config_versions WHERE product_id = ?`,
                [productId],
                (vErr, vRow) => {
                    if (vErr) return res.json({ success: true, ui_config: uiConfig, version_created: false });

                    const nextVersion = (vRow?.max_version || 0) + 1;
                    const versionId = `VER-${productId}-${nextVersion}`;

                    db.run(
                        `INSERT INTO product_ui_config_versions (id, product_id, version_number, ui_config, created_by) VALUES (?, ?, ?, ?, ?)`,
                        [versionId, productId, nextVersion, config, userId],
                        (insertErr) => {
                            if (insertErr) return res.json({ success: true, ui_config: uiConfig, version_created: false });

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
                                    res.json({ success: true, ui_config: uiConfig, version_created: true, version_number: nextVersion });
                                }
                            );
                        }
                    );
                }
            );
        }
        );
    });
};

exports.updateEditorConfig = (req, res) => {
    const productId = req.params.id;
    const config = JSON.stringify(req.body);

    db.run(`UPDATE products SET product_editor_config = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [config, productId],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
};

exports.validateUiConfig = (req, res) => {
    const config = req.body;
    const errors = [];
    if (!config.step0?.name) errors.push({ code: 'PUI_0001', message: '商品標題不能為空' });
    if (!config.step0?.code) errors.push({ code: 'PUI_0002', message: '商品代碼不能為空' });
    res.json({ valid: errors.length === 0, errors });
};
