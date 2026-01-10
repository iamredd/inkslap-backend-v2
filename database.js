const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'inkslap.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    // =====================
    // Products Tables
    // =====================

    // Products Table
    db.run(`CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        status TEXT DEFAULT 'draft',
        category_id TEXT,
        subtitle TEXT,
        description TEXT,
        enable_editor INTEGER DEFAULT 1,
        template_id TEXT,
        design_guidelines TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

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
});

module.exports = db;
