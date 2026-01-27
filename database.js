const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'inkslap.db');
const db = new sqlite3.Database(dbPath);

// Luhn checksum calculator for product_code
function luhnChecksum(digits) {
    let sum = 0;
    let isSecond = false;
    for (let i = digits.length - 1; i >= 0; i--) {
        let d = parseInt(digits[i], 10);
        if (isSecond) {
            d *= 2;
            if (d > 9) d -= 9;
        }
        sum += d;
        isSecond = !isSecond;
    }
    return (10 - (sum % 10)) % 10;
}

// Generate product code with format: P-TW-YYMM-NNNNNN-C
function generateProductCode(tenantCode, callback) {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const period = `${now.getFullYear()}${mm}`;
    const yymm = `${yy}${mm}`;

    db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        db.get(
            `SELECT last_seq FROM product_code_sequences WHERE tenant_code = ? AND period = ?`,
            [tenantCode, period],
            (err, row) => {
                if (err) {
                    db.run('ROLLBACK');
                    return callback(err, null);
                }

                let nextSeq;
                if (row) {
                    nextSeq = row.last_seq + 1;
                    db.run(
                        `UPDATE product_code_sequences SET last_seq = ?, updated_at = CURRENT_TIMESTAMP WHERE tenant_code = ? AND period = ?`,
                        [nextSeq, tenantCode, period]
                    );
                } else {
                    nextSeq = 1;
                    db.run(
                        `INSERT INTO product_code_sequences (tenant_code, period, last_seq) VALUES (?, ?, ?)`,
                        [tenantCode, period, nextSeq]
                    );
                }

                const seqStr = String(nextSeq).padStart(6, '0');
                const checkDigit = luhnChecksum(yymm + seqStr);
                const productCode = `P-${tenantCode}-${yymm}-${seqStr}-${checkDigit}`;

                db.run('COMMIT', (commitErr) => {
                    if (commitErr) {
                        return callback(commitErr, null);
                    }
                    callback(null, productCode);
                });
            }
        );
    });
}

db.serialize(() => {
    // =====================
    // Product Code Sequences (for auto-generation)
    // =====================
    db.run(`CREATE TABLE IF NOT EXISTS product_code_sequences (
        tenant_code TEXT NOT NULL DEFAULT 'TW',
        period TEXT NOT NULL,
        last_seq INTEGER NOT NULL DEFAULT 0,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (tenant_code, period)
    )`);

    // =====================
    // Rulesets (Editor Rules)
    // =====================
    db.run(`CREATE TABLE IF NOT EXISTS rulesets (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        code TEXT UNIQUE,
        status TEXT DEFAULT 'draft' CHECK(status IN ('draft', 'active', 'archived')),
        schema_version INTEGER DEFAULT 1,
        payload TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // =====================
    // Product UI Config Versions (Draft Versioning System)
    // =====================
    db.run(`CREATE TABLE IF NOT EXISTS product_ui_config_versions (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        version_number INTEGER NOT NULL,
        version_name TEXT,
        ui_config TEXT NOT NULL,
        created_by TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_published INTEGER DEFAULT 0,
        notes TEXT,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    )`);

    // =====================
    // Products Tables
    // =====================

    // Products Table (with product_code)
    db.run(`CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        product_code TEXT UNIQUE,
        title TEXT NOT NULL,
        status TEXT DEFAULT 'draft',
        category_id TEXT,
        subtitle TEXT,
        description TEXT,
        enable_editor INTEGER DEFAULT 1,
        template_id TEXT,
        design_guidelines TEXT,
        product_ui_config TEXT,
        product_editor_config TEXT,
        procurement_product_id TEXT,
        lead_time_days INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (procurement_product_id) REFERENCES procurement_products(id) ON DELETE SET NULL
    )`);

    // Add columns to existing products table if they don't exist
    db.run(`ALTER TABLE products ADD COLUMN product_code TEXT UNIQUE`, (err) => {
        // Ignore error if column already exists
    });
    db.run(`ALTER TABLE products ADD COLUMN procurement_product_id TEXT`, (err) => { });
    db.run(`ALTER TABLE products ADD COLUMN lead_time_days INTEGER`, (err) => { });

    // Product Variants Table
    db.run(`CREATE TABLE IF NOT EXISTS product_variants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id TEXT,
        sku TEXT UNIQUE,
        name TEXT,
        is_active INTEGER DEFAULT 1,
        metadata TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
    )`);

    // Product Scenarios Table (Blank, Sample, Bulk)
    db.run(`CREATE TABLE IF NOT EXISTS product_scenarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id TEXT,
        type TEXT CHECK(type IN ('blank', 'sample', 'bulk')),
        is_enabled INTEGER DEFAULT 0,
        pricing_model TEXT,
        moq INTEGER DEFAULT 1,
        unit_price REAL,
        tiers TEXT,
        sampling_fee REAL,
        setup_fee REAL,
        delivery_days INTEGER,
        quote_instruction TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
    )`);

    // Product Editor Areas
    db.run(`CREATE TABLE IF NOT EXISTS product_editor_areas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id TEXT,
        area_key TEXT,
        display_name TEXT,
        is_required INTEGER DEFAULT 0,
        ruleset_id TEXT,
        geometry TEXT,
        mask_asset_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
    )`);

    // Printing Methods
    db.run(`CREATE TABLE IF NOT EXISTS product_printing_methods (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id TEXT,
        method_name TEXT,
        is_default INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
    )`);

    // Product Assets (images)
    db.run(`CREATE TABLE IF NOT EXISTS product_assets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id TEXT,
        asset_type TEXT,
        file_url TEXT,
        file_name TEXT,
        sort_order INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
    )`);

    // =====================
    // Members Tables (Phase 3)
    // =====================

    db.run(`CREATE TABLE IF NOT EXISTS members (
        id TEXT PRIMARY KEY,
        company_name TEXT,
        contact_name TEXT,
        email TEXT UNIQUE,
        phone TEXT,
        address TEXT,
        tax_id TEXT,
        notes TEXT,
        status TEXT DEFAULT 'active',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS member_logos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        member_id TEXT,
        logo_url TEXT,
        logo_name TEXT,
        is_approved INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(member_id) REFERENCES members(id) ON DELETE CASCADE
    )`);

    // =====================
    // Orders Tables (Phase 3)
    // =====================

    db.run(`CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        order_number TEXT UNIQUE,
        member_id TEXT,
        product_id TEXT,
        variant_id INTEGER,
        scenario_type TEXT,
        quantity INTEGER,
        unit_price REAL,
        subtotal REAL,
        shipping_fee REAL DEFAULT 0,
        tax REAL DEFAULT 0,
        total_price REAL,
        status TEXT DEFAULT 'pending',
        render_file_url TEXT,
        design_data TEXT,
        shipping_address TEXT,
        notes TEXT,
        internal_notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(member_id) REFERENCES members(id),
        FOREIGN KEY(product_id) REFERENCES products(id),
        FOREIGN KEY(variant_id) REFERENCES product_variants(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS order_status_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id TEXT,
        status TEXT,
        changed_by TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE
    )`);

    // =====================
    // Settlement Domains (Supply Chain Extension)
    // =====================

    // Vendors Table
    db.run(`CREATE TABLE IF NOT EXISTS vendors (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        role TEXT NOT NULL, -- factory | processor | logistics
        contact_info TEXT,
        status TEXT DEFAULT 'active',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Work Orders Table (Factory / Processor)
    db.run(`CREATE TABLE IF NOT EXISTS work_orders (
        id TEXT PRIMARY KEY,
        order_id TEXT,
        vendor_id TEXT,
        role TEXT, -- factory | processor
        status TEXT DEFAULT 'pending', -- pending | confirmed | in_production | completed | cancelled
        expected_finish_date DATE,
        actual_finish_date DATE,
        metadata TEXT, -- JSON for specific instructions, render files, etc.
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(order_id) REFERENCES orders(id),
        FOREIGN KEY(vendor_id) REFERENCES vendors(id)
    )`);

    // Logistics Orders Table
    db.run(`CREATE TABLE IF NOT EXISTS logistics_orders (
        id TEXT PRIMARY KEY,
        order_id TEXT,
        vendor_id TEXT,
        tracking_number TEXT,
        status TEXT DEFAULT 'pending', -- pending | picked_up | in_transit | delivered | exception
        shipping_method TEXT,
        shipped_at DATETIME,
        delivered_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(order_id) REFERENCES orders(id),
        FOREIGN KEY(vendor_id) REFERENCES vendors(id)
    )`);

    // Work Order Status History
    db.run(`CREATE TABLE IF NOT EXISTS work_order_status_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        work_order_id TEXT,
        status TEXT,
        changed_by TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(work_order_id) REFERENCES work_orders(id) ON DELETE CASCADE
    )`);

    // =====================
    // Import History (Phase 3)
    // =====================

    db.run(`CREATE TABLE IF NOT EXISTS import_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        file_name TEXT,
        file_type TEXT,
        row_count INTEGER,
        success_count INTEGER,
        error_count INTEGER,
        status TEXT DEFAULT 'completed',
        change_set TEXT,
        created_by TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // =====================
    // Users Table (Auth System) - Expanded Roles for Collaboration
    // =====================

    // Create users table with role enum (bizops merged into procurement)
    // Note: For existing DBs with old CHECK constraint, delete the DB file to recreate
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        display_name TEXT,
        role TEXT NOT NULL CHECK(role IN (
            'admin','procurement','designer','cs','production','logistics','planner','marketing'
        )),
        status TEXT DEFAULT 'active',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // =====================
    // Workflow Stage Definitions (Admin can add/remove)
    // =====================
    db.run(`CREATE TABLE IF NOT EXISTS workflow_stage_definitions (
        id TEXT PRIMARY KEY,
        workflow_type TEXT NOT NULL,
        stage_order INTEGER NOT NULL,
        name TEXT NOT NULL,
        required_fields TEXT,
        owner_roles TEXT NOT NULL,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // =====================
    // Product Workflow Progress (Per-product progress tracking)
    // =====================
    db.run(`CREATE TABLE IF NOT EXISTS product_workflow_progress (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        stage_id TEXT NOT NULL,
        status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'in_progress', 'completed')),
        completed_by TEXT,
        completed_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
        FOREIGN KEY (stage_id) REFERENCES workflow_stage_definitions(id) ON DELETE CASCADE,
        UNIQUE(product_id, stage_id)
    )`);

    // Add workflow_current_stage column to products if not exists
    db.run(`ALTER TABLE products ADD COLUMN workflow_current_stage TEXT`, (err) => { });

    // Seed users with INSERT OR IGNORE (bizops removed, merged into procurement)
    setTimeout(() => {
        const seeds = [
            ['USR-ADMIN', 'admin', 'admin123', '系統管理員', 'admin'],
            ['USR-PROC', 'procurement', 'proc123', '採購專員', 'procurement'],
            ['USR-DSN', 'designer', 'dsn123', '設計', 'designer'],
            ['USR-CS', 'cs', 'cs123', '客服', 'cs'],
            ['USR-PROD', 'production', 'prod123', '生管', 'production'],
            ['USR-LOG', 'logistics', 'log123', '物流', 'logistics'],
            ['USR-PLN', 'planner', 'pln123', '企劃', 'planner'],
            ['USR-MKT', 'marketing', 'mkt123', '行銷', 'marketing']
        ];

        seeds.forEach(([id, username, password, displayName, role]) => {
            db.run(
                `INSERT OR IGNORE INTO users (id, username, password, display_name, role, status) VALUES (?, ?, ?, ?, ?, 'active')`,
                [id, username, password, displayName, role]
            );
        });

        // Seed default workflow stages
        const workflowStages = [
            ['WS-S1', 'product_onboarding', 1, '建立商品骨架', '["title","category_id"]', '["procurement"]'],
            ['WS-S2', 'product_onboarding', 2, '基本資料完成', '["description","subtitle"]', '["designer","procurement"]'],
            ['WS-S3', 'product_onboarding', 3, '客製資訊完成', '["product_editor_config"]', '["designer"]'],
            ['WS-S4', 'product_onboarding', 4, '價格與交期完成', '["lead_time_days"]', '["procurement"]'],
            ['WS-S5', 'product_onboarding', 5, '上架審核通過', '["status"]', '["admin"]']
        ];

        workflowStages.forEach(([id, workflowType, order, name, requiredFields, ownerRoles]) => {
            db.run(
                `INSERT OR IGNORE INTO workflow_stage_definitions (id, workflow_type, stage_order, name, required_fields, owner_roles, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)`,
                [id, workflowType, order, name, requiredFields, ownerRoles]
            );
        });
    }, 100);

    // =====================
    // Seed Data
    // =====================

    // Seed product if empty
    db.get("SELECT COUNT(*) as count FROM products", (err, row) => {
        if (row && row.count === 0) {
            const initialId = 'PRD-001';
            db.run(`INSERT INTO products (id, title, status, category_id, subtitle, description) 
                    VALUES (?, ?, ?, ?, ?, ?)`,
                [initialId, '客製化保溫杯', 'active', 'CAT-001', '500ml 雙層不鏽鋼', '高品質不鏽鋼保溫杯，支援雷雕與烤花。']);

            db.run(`INSERT INTO product_variants (product_id, sku, name, metadata) VALUES (?, ?, ?, ?)`,
                [initialId, 'SKU-CUP-RED', '奢華紅', '{"color":"紅色","spec":"500ml","sets":1}']);

            db.run(`INSERT INTO product_variants (product_id, sku, name, metadata) VALUES (?, ?, ?, ?)`,
                [initialId, 'SKU-CUP-BLU', '經典藍', '{"color":"藍色","spec":"500ml","sets":1}']);

            db.run(`INSERT INTO product_scenarios (product_id, type, is_enabled, pricing_model, unit_price, moq, delivery_days) 
                    VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [initialId, 'blank', 1, 'fixed', 350, 10, 3]);

            db.run(`INSERT INTO product_scenarios (product_id, type, is_enabled, pricing_model, moq, delivery_days, sampling_fee) 
                    VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [initialId, 'sample', 1, 'quote_only', 1, 7, 500]);

            db.run(`INSERT INTO product_scenarios (product_id, type, is_enabled, pricing_model, moq, delivery_days, tiers) 
                    VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [initialId, 'bulk', 1, 'tiered', 100, 14, '[{"qty":100,"price":280},{"qty":500,"price":250},{"qty":1000,"price":220}]']);

            db.run(`INSERT INTO product_printing_methods (product_id, method_name, is_default) VALUES (?, ?, ?)`,
                [initialId, '雷射雕刻', 1]);

            db.run(`INSERT INTO product_printing_methods (product_id, method_name, is_default) VALUES (?, ?, ?)`,
                [initialId, '烤花轉印', 0]);

            db.run(`INSERT INTO product_editor_areas (product_id, area_key, display_name, is_required, geometry) VALUES (?, ?, ?, ?, ?)`,
                [initialId, 'bottle_body', '瓶身正面', 1, '{"x":100,"y":50,"w":300,"h":400}']);
        }
    });

    // Seed members if empty
    db.get("SELECT COUNT(*) as count FROM members", (err, row) => {
        if (row && row.count === 0) {
            db.run(`INSERT INTO members (id, company_name, contact_name, email, phone, status) VALUES (?, ?, ?, ?, ?, ?)`,
                ['MBR-001', '台灣科技股份有限公司', '王大明', 'david@techcorp.tw', '02-2345-6789', 'active']);

            db.run(`INSERT INTO members (id, company_name, contact_name, email, phone, status) VALUES (?, ?, ?, ?, ?, ?)`,
                ['MBR-002', '創新設計有限公司', '李小華', 'lisa@innovate.com', '03-9876-5432', 'active']);
        }
    });

    // Seed orders if empty
    db.get("SELECT COUNT(*) as count FROM orders", (err, row) => {
        if (row && row.count === 0) {
            db.run(`INSERT INTO orders (id, order_number, member_id, product_id, scenario_type, quantity, unit_price, total_price, status, notes) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                ['ORD-001', 'INK2026010001', 'MBR-001', 'PRD-001', 'bulk', 500, 250, 125000, 'confirmed', '需印製公司 Logo']);

            db.run(`INSERT INTO orders (id, order_number, member_id, product_id, scenario_type, quantity, unit_price, total_price, status, notes) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                ['ORD-002', 'INK2026010002', 'MBR-002', 'PRD-001', 'sample', 1, 500, 500, 'pending', '打樣確認中']);

            db.run(`INSERT INTO order_status_history (order_id, status, changed_by, notes) VALUES (?, ?, ?, ?)`,
                ['ORD-001', 'pending', 'system', '訂單建立']);

            db.run(`INSERT INTO order_status_history (order_id, status, changed_by, notes) VALUES (?, ?, ?, ?)`,
                ['ORD-001', 'confirmed', 'admin', '已確認訂單內容']);
        }
    });
    // Seed vendors if empty
    db.get("SELECT COUNT(*) as count FROM vendors", (err, row) => {
        if (row && row.count === 0) {
            db.run(`INSERT INTO vendors (id, name, role, contact_info) VALUES (?, ?, ?, ?)`,
                ['VND-FAC-001', '恒運玻璃製品有限公司', 'factory', 'factory-001@inkslap.com']);

            db.run(`INSERT INTO vendors (id, name, role, contact_info) VALUES (?, ?, ?, ?)`,
                ['VND-PRO-001', '鑫仁玻璃科技有限公司', 'processor', 'processor-001@inkslap.com']);

            db.run(`INSERT INTO vendors (id, name, role, contact_info) VALUES (?, ?, ?, ?)`,
                ['VND-LOG-001', '群龍股份有限公司', 'logistics', 'logistics@qunlong.com.tw']);
        }
    });

    // Seed specific case study: 雙層玻璃泡茶杯
    db.get("SELECT id FROM products WHERE id = ?", ['P20250132'], (err, row) => {
        if (!row) {
            const pid = 'P20250132';
            db.run(`INSERT INTO products (id, title, status, category_id, subtitle, description) 
                    VALUES (?, ?, ?, ?, ?, ?)`,
                [pid, '雙層玻璃泡茶杯', 'active', 'CAT-001', '高硼矽耐熱玻璃', '內含不鏽鋼濾網，雙層隔熱設計。']);

            db.run(`INSERT INTO product_variants (product_id, sku, name, metadata) VALUES (?, ?, ?, ?)`,
                [pid, 'SKU-GLS-001', '透明/不鏽鋼', '{"color":"透明","spec":"1組","sets":1}']);

            db.run(`INSERT INTO product_scenarios (product_id, type, is_enabled, pricing_model, unit_price, moq, delivery_days, tiers) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [pid, 'bulk', 1, 'tiered', 1950, 100, 21, '[{"qty":100,"price":1950}]']);

            db.run(`INSERT INTO product_printing_methods (product_id, method_name, is_default) VALUES (?, ?, ?)`,
                [pid, '烤花', 1]);

            // Create a sample order for this product
            const oid = `ORD-${Date.now().toString().slice(-6)}`;
            db.run(`INSERT INTO orders (id, order_number, member_id, product_id, scenario_type, quantity, unit_price, total_price, status, shipping_address) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [oid, 'INKSLAP251112027', 'MBR-001', pid, 'bulk', 100, 1950, 20475, 'in_production', '台北市大安區光復南路290巷26號11F']);

            // Create associated work orders
            db.run(`INSERT INTO work_orders (id, order_id, vendor_id, role, status, expected_finish_date) VALUES (?, ?, ?, ?, ?, ?)`,
                [`FWO-${pid}-001`, oid, 'VND-FAC-001', 'factory', 'in_production', '2026-02-04']);

            db.run(`INSERT INTO work_orders (id, order_id, vendor_id, role, status, expected_finish_date) VALUES (?, ?, ?, ?, ?, ?)`,
                [`PWO-${pid}-001`, oid, 'VND-PRO-001', 'processor', 'confirmed', '2026-02-04']);

            db.run(`INSERT INTO logistics_orders (id, order_id, vendor_id, status, tracking_number, shipping_method) VALUES (?, ?, ?, ?, ?, ?)`,
                [`LOG-${pid}-001`, oid, 'VND-LOG-001', 'pending', '8181507681', '新竹物流']);
        }
    });

    // =====================
    // Procurement Products Tables (採購商品資料庫)
    // =====================

    // Main procurement products table (SPU)
    db.run(`CREATE TABLE IF NOT EXISTS procurement_products (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        series TEXT,
        status TEXT DEFAULT 'draft',
        image_url TEXT,
        spec_material TEXT,
        spec_size TEXT,
        spec_weight TEXT,
        spec_packaging TEXT,
        spec_raw_text TEXT,
        custom_positions_note TEXT,
        custom_position_default_w_cm REAL,
        custom_position_default_h_cm REAL,
        custom_position_default_x_px INTEGER DEFAULT 0,
        custom_position_default_y_px INTEGER DEFAULT 0,
        custom_back_area_w_cm REAL,
        custom_back_area_h_cm REAL,
        custom_outline_image TEXT,
        custom_mirrored_image TEXT,
        custom_box_positions TEXT,
        custom_area_rule TEXT,
        custom_color_rule TEXT,
        max_order_qty INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`ALTER TABLE procurement_products ADD COLUMN custom_position_default_x_px INTEGER DEFAULT 0`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN custom_position_default_y_px INTEGER DEFAULT 0`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN intro TEXT`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN description TEXT`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN hs_code TEXT`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN moq INTEGER DEFAULT 1`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN unit_weight_net REAL`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN unit_weight_gross REAL`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN default_incoterm TEXT DEFAULT 'FOB'`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN pcs_per_carton INTEGER`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN carton_l REAL`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN carton_w REAL`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN carton_h REAL`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN logo_methods TEXT`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN certifications TEXT`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN sample_lead_time INTEGER`, (err) => { });
    db.run(`ALTER TABLE procurement_products ADD COLUMN spec_attributes TEXT`, (err) => { });

    // Procurement product images
    db.run(`CREATE TABLE IF NOT EXISTS procurement_product_images (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        url TEXT NOT NULL,
        sort INTEGER DEFAULT 0,
        is_primary INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES procurement_products(id) ON DELETE CASCADE
    )`);

    // Procurement product colors
    db.run(`CREATE TABLE IF NOT EXISTS procurement_product_colors (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        scope TEXT NOT NULL CHECK(scope IN ('base', 'custom')),
        name TEXT NOT NULL,
        hex TEXT,
        pantone TEXT,
        note TEXT,
        sort INTEGER DEFAULT 0,
        FOREIGN KEY (product_id) REFERENCES procurement_products(id) ON DELETE CASCADE
    )`);

    // Procurement product techniques (客製工藝)
    db.run(`CREATE TABLE IF NOT EXISTS procurement_product_techniques (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        name TEXT NOT NULL,
        code TEXT,
        sort INTEGER DEFAULT 0,
        FOREIGN KEY (product_id) REFERENCES procurement_products(id) ON DELETE CASCADE
    )`);

    // Procurement product positions (圈選位置)
    db.run(`CREATE TABLE IF NOT EXISTS procurement_product_positions (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        image_id TEXT NOT NULL,
        name TEXT NOT NULL,
        shape_type TEXT NOT NULL CHECK(shape_type IN ('rect', 'polygon')),
        coords_norm TEXT NOT NULL,
        scale TEXT NOT NULL,
        size_cm TEXT NOT NULL,
        note TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES procurement_products(id) ON DELETE CASCADE,
        FOREIGN KEY (image_id) REFERENCES procurement_product_images(id) ON DELETE CASCADE
    )`);

    // Procurement pricing blocks (空白樣/打樣/大宗/大貨)
    db.run(`CREATE TABLE IF NOT EXISTS procurement_pricing_blocks (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('blank_sample', 'proofing', 'bulk', 'mass')),
        price_amount REAL,
        price_currency TEXT DEFAULT 'TWD',
        lead_time_days INTEGER,
        shipping_days INTEGER,
        min_qty REAL,
        max_qty REAL,
        qty_step REAL DEFAULT 1,
        note TEXT,
        FOREIGN KEY (product_id) REFERENCES procurement_products(id) ON DELETE CASCADE,
        UNIQUE(product_id, type)
    )`);

    db.run(`ALTER TABLE procurement_pricing_blocks ADD COLUMN qty_step REAL DEFAULT 1`, (err) => { });
    db.run(`ALTER TABLE procurement_pricing_blocks ADD COLUMN min_qty REAL`, (err) => { });
    db.run(`ALTER TABLE procurement_pricing_blocks ADD COLUMN max_qty REAL`, (err) => { });

    // Procurement mass tiers (大貨階梯)
    db.run(`CREATE TABLE IF NOT EXISTS procurement_mass_tiers (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        min_qty INTEGER NOT NULL,
        max_qty INTEGER NOT NULL,
        discount_price_amount REAL NOT NULL,
        discount_price_currency TEXT DEFAULT 'TWD',
        lead_time_days INTEGER NOT NULL,
        sort INTEGER DEFAULT 0,
        FOREIGN KEY (product_id) REFERENCES procurement_products(id) ON DELETE CASCADE
    )`);

    // =====================
    // Seed Data: Procurement Products with 12-char alphanumeric codes
    // =====================
    function generate12CharCode() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let code = '';
        for (let i = 0; i < 12; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return code;
    }

    // Check if seed data already exists
    db.get("SELECT COUNT(*) as count FROM procurement_products", (err, row) => {
        if (err || (row && row.count > 0)) return; // Skip if data exists or error

        // Fixed 12-char codes matching existing image files in /assets/img/
        const seedProducts = [
            { code: 'rxolyh9kF9Kx', name: '針織毛帽', material: '100%壓克力纖維', size: '頭圍56-58cm', weight: '80g', packaging: '獨立OPP袋' },
            { code: 'tAO64235ncQC', name: '帆布托特包', material: '12盎司純棉帆布', size: '38x42cm', weight: '200g', packaging: '塑膠袋' },
            { code: 'JfA3UH1FsKfc', name: 'polo衫', material: '棉50%/聚酯50%', size: 'S-XXL', weight: '220g', packaging: '單件折疊' },
            { code: 'xpmLmlJKhynS', name: '零錢包', material: 'PU皮革', size: '10x8cm', weight: '30g', packaging: '彩盒' },
            { code: 'keKI04TMWGxq', name: 'T-shirt', material: '100%純棉', size: 'S-3XL', weight: '180g', packaging: '單件折疊' },
            { code: 'j34xZ8uJ9jFs', name: '隨身鏡', material: 'ABS塑膠+玻璃', size: '直徑7cm', weight: '25g', packaging: '絨布袋' },
            { code: 'MZ3Rei7LJnPD', name: '皮革鑰匙圈', material: '真皮', size: '5x3cm', weight: '15g', packaging: 'OPP袋' },
            { code: 'Lx6j27RxPffD', name: '行李吊牌', material: 'PVC', size: '8x5cm', weight: '20g', packaging: 'OPP袋' },
            { code: '3s4b1pVHV0Je', name: '密碼包', material: '牛津布', size: '25x18cm', weight: '150g', packaging: '紙盒' },
            { code: '2nCh2WptKErL', name: '毛帽', material: '羊毛混紡', size: '頭圍54-60cm', weight: '100g', packaging: 'OPP袋' },
            { code: 'Hwb7bLZTayLg', name: '短襪', material: '棉80%/彈性纖維20%', size: '均碼', weight: '40g', packaging: '紙卡' }
        ];

        const { v4: uuidv4 } = require('uuid');

        seedProducts.forEach((p, idx) => {
            const prodId = `PROC-${uuidv4().slice(0, 8).toUpperCase()}`;

            db.run(
                `INSERT INTO procurement_products (id, code, name, status, spec_material, spec_size, spec_weight, spec_packaging)
                 VALUES (?, ?, ?, 'draft', ?, ?, ?, ?)`,
                [prodId, p.code, p.name, p.material, p.size, p.weight, p.packaging],
                function (err) {
                    if (err) {
                        console.error(`Failed to insert seed product ${p.name}:`, err.message);
                    } else {
                        console.log(`Seed product created: ${p.name} (Code: ${p.code})`);
                    }
                }
            );
        });
    });
});

module.exports = { db, generateProductCode };
