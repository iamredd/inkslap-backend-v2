const { db } = require('../database');

exports.listWorkOrders = (req, res) => {
    const { role } = req.query;
    let sql = `
        SELECT wo.*, o.order_number, p.title as product_title 
        FROM work_orders wo 
        JOIN orders o ON wo.order_id = o.id 
        JOIN products p ON o.product_id = p.id 
        WHERE 1=1
    `;
    const params = [];
    if (role) {
        sql += ` AND wo.role = ?`;
        params.push(role);
    }
    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
};

exports.updateWorkOrderStatus = (req, res) => {
    const { id } = req.params;
    const { status, notes, changed_by } = req.body;
    db.serialize(() => {
        db.run(`UPDATE work_orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [status, id]);
        db.run(`INSERT INTO work_order_status_history (work_order_id, status, changed_by, notes) VALUES (?, ?, ?, ?)`, [id, status, changed_by || 'system', notes || '']);
        res.json({ success: true });
    });
};

exports.listLogistics = (req, res) => {
    db.all(`
        SELECT lo.*, o.order_number, v.name as vendor_name, m.company_name as customer_company 
        FROM logistics_orders lo 
        JOIN orders o ON lo.order_id = o.id 
        JOIN members m ON o.member_id = m.id 
        LEFT JOIN vendors v ON lo.vendor_id = v.id
    `, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
};

exports.updateLogistics = (req, res) => {
    const { id } = req.params;
    const { status, tracking_number } = req.body;
    db.run(
        `UPDATE logistics_orders SET status = ?, tracking_number = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [status, tracking_number, id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
};
