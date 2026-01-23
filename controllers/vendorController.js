const { db } = require('../database');

exports.listVendors = (req, res) => {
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
};

exports.updateWorkOrderStatus = (req, res) => {
    const { id } = req.params;
    const { status, changed_by, notes } = req.body;
    db.run(`UPDATE work_orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [status, id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
};

exports.updateLogistics = (req, res) => {
    const { id } = req.params;
    const { tracking_number, status, shipping_method } = req.body;
    db.run(`UPDATE logistics_orders SET tracking_number = ?, status = ?, shipping_method = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [tracking_number, status, shipping_method, id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
};
