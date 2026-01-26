const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.resolve(__dirname, 'inkslap.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    console.log('Starting Migration: Removing status constraint from procurement_products...');

    // 1. Rename existing table
    db.run(`ALTER TABLE procurement_products RENAME TO procurement_products_old`, (err) => {
        if (err) {
            console.error('Rename failed (maybe it already exists?):', err.message);
            process.exit(1);
        }

        // 2. Create new table with updated schema
        db.run(`CREATE TABLE procurement_products (
            id TEXT PRIMARY KEY,
            code TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            series TEXT,
            status TEXT DEFAULT 'draft',
            image_url TEXT,
            measure_image_url TEXT,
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
            intro TEXT,
            description TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
            if (err) {
                console.error('Create failed:', err.message);
                db.run('ALTER TABLE procurement_products_old RENAME TO procurement_products');
                process.exit(1);
            }

            // 3. Copy data (only columns that existed)
            db.run(`INSERT INTO procurement_products 
                    (id, code, name, series, status, image_url, measure_image_url, spec_material, spec_size, spec_weight, spec_packaging, 
                     custom_box_positions, max_order_qty, intro, description, created_at, updated_at) 
                    SELECT id, code, name, series, status, image_url, measure_image_url, spec_material, spec_size, spec_weight, spec_packaging, 
                           custom_box_positions, max_order_qty, intro, description, created_at, updated_at 
                    FROM procurement_products_old`, (err) => {
                if (err) {
                    console.error('Data copy failed:', err.message);
                    process.exit(1);
                }

                // 4. Drop old table
                db.run(`DROP TABLE procurement_products_old`, (err) => {
                    console.log('Migration completed successfully.');
                    process.exit(0);
                });
            });
        });
    });
});
