const { db } = require('../database');
const { v4: uuidv4 } = require('uuid');

exports.listOrders = (req, res) => {
    const { status, search } = req.query;
    let sql = `
        SELECT o.*, m.company_name, m.contact_name, p.title as product_title 
        FROM orders o 
        LEFT JOIN members m ON o.member_id = m.id 
        LEFT JOIN products p ON o.product_id = p.id 
        WHERE 1=1
    `;
    const params = [];
    if (status) {
        sql += ` AND o.status = ?`;
        params.push(status);
    }
    if (search) {
        sql += ` AND (o.order_number LIKE ? OR m.company_name LIKE ?)`;
        params.push(`%${search}%`, `%${search}%`);
    }
    sql += ` ORDER BY o.created_at DESC`;
    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
};

exports.getOrderDetails = async (req, res) => {
    const { id } = req.params;
    try {
        const queryDB = (sql, params = []) => new Promise((res, rej) => db.get(sql, params, (e, r) => e ? rej(e) : res(r)));
        const queryAll = (sql, params = []) => new Promise((res, rej) => db.all(sql, params, (e, r) => e ? rej(e) : res(r)));

        const order = await queryDB(`
            SELECT o.*, m.company_name, p.title as product_title 
            FROM orders o 
            LEFT JOIN members m ON o.member_id = m.id 
            LEFT JOIN products p ON o.product_id = p.id 
            WHERE o.id = ? OR o.order_number = ?`, [id, id]);

        if (!order) return res.status(404).json({ error: 'Order not found' });

        order.status_history = await queryAll(`SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at DESC`, [order.id]);
        order.work_orders = await queryAll(`
            SELECT wo.*, v.name as vendor_name 
            FROM work_orders wo 
            JOIN vendors v ON wo.vendor_id = v.id 
            WHERE wo.order_id = ?`, [order.id]);
        order.logistics_orders = await queryAll(`
            SELECT lo.*, v.name as vendor_name 
            FROM logistics_orders lo 
            LEFT JOIN vendors v ON lo.vendor_id = v.id 
            WHERE lo.order_id = ?`, [order.id]);

        res.json(order);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.updateStatus = (req, res) => {
    const { id } = req.params;
    const { status, remarks, changed_by } = req.body;

    db.serialize(() => {
        db.run('BEGIN TRANSACTION');

        db.run(`UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [status, id], function (err) {
            if (err) {
                db.run('ROLLBACK');
                return res.status(500).json({ error: err.message });
            }

            db.run(`INSERT INTO order_status_history (order_id, status, changed_by, notes) VALUES (?, ?, ?, ?)`,
                [id, status, changed_by || 'system', remarks || '']);

            // If status is 'confirmed', trigger sub-order creation (Split Order Logic)
            if (status === 'confirmed') {
                this.createSubOrders(id, (err) => {
                    if (err) {
                        db.run('ROLLBACK');
                        return res.status(500).json({ error: 'Failed to create sub-orders: ' + err.message });
                    }
                    db.run('COMMIT');
                    res.json({ success: true, sub_orders_created: true });
                });
            } else {
                db.run('COMMIT');
                res.json({ success: true });
            }
        }.bind(this));
    });
};

exports.createSubOrders = (orderId, callback) => {
    db.get('SELECT * FROM orders WHERE id = ?', [orderId], (err, order) => {
        if (err || !order) return callback(err || new Error('Order not found'));

        // 1. Check if sub-orders already exist
        db.get('SELECT COUNT(*) as count FROM work_orders WHERE order_id = ?', [orderId], (err, row) => {
            if (err) return callback(err);
            if (row.count > 0) return callback(null); // Already split

            // 2. Fetch product info to determine roles
            db.get('SELECT * FROM products WHERE id = ?', [order.product_id], (err, product) => {
                if (err) return callback(err);

                // 3. Create Factory Work Order (Always needed for production)
                const fwoId = `FWO-${uuidv4().slice(0, 8).toUpperCase()}`;
                db.run(`INSERT INTO work_orders (id, order_id, vendor_id, role, status) VALUES (?, ?, ?, ?, ?)`,
                    [fwoId, orderId, 'VND-FAC-001', 'factory', 'pending']);

                // 4. Create Processor Work Order if it's a bulk/custom order
                if (order.scenario_type === 'bulk' || order.design_data) {
                    const pwoId = `PWO-${uuidv4().slice(0, 8).toUpperCase()}`;
                    db.run(`INSERT INTO work_orders (id, order_id, vendor_id, role, status) VALUES (?, ?, ?, ?, ?)`,
                        [pwoId, orderId, 'VND-PRO-001', 'processor', 'pending']);
                }

                // 5. Create Logistics Order
                const logId = `LOG-${uuidv4().slice(0, 8).toUpperCase()}`;
                db.run(`INSERT INTO logistics_orders (id, order_id, vendor_id, status) VALUES (?, ?, ?, ?)`,
                    [logId, orderId, 'VND-LOG-001', 'pending']);

                callback(null);
            });
        });
    });
};
