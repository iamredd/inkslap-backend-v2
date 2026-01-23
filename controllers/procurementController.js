const { db } = require('../database');

exports.listProcurementProducts = (req, res) => {
    const { q, status, series, page = 1, pageSize = 20 } = req.query;
    const limit = Math.min(Math.max(parseInt(pageSize) || 20, 1), 200);
    const offset = (Math.max(parseInt(page) || 1, 1) - 1) * limit;

    let sql = `SELECT p.*, (SELECT COUNT(*) FROM procurement_products) as total_count FROM procurement_products p WHERE 1=1`;
    let countSql = `SELECT COUNT(*) as count FROM procurement_products WHERE 1=1`;
    const params = [];

    if (q) {
        const keyword = `%${q}%`;
        sql += ` AND (p.name LIKE ? OR p.code LIKE ? OR p.material LIKE ?)`;
        countSql += ` AND (name LIKE ? OR code LIKE ? OR material LIKE ?)`;
        params.push(keyword, keyword, keyword);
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
    const queryParams = [...params, limit, offset];

    db.all(sql, queryParams, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        const total = rows.length > 0 ? rows[0].total_count : 0;
        res.json({
            data: rows,
            pagination: {
                total,
                page: parseInt(page),
                pageSize: limit,
                totalPages: Math.ceil(total / limit)
            }
        });
    });
};

exports.getProcurementProductById = (req, res) => {
    const { id } = req.params;
    db.get(`SELECT * FROM procurement_products WHERE id = ?`, [id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Not Found' });
        res.json(row);
    });
};

exports.updateProcurementProduct = (req, res) => {
    const { id } = req.params;
    const fields = req.body;
    const sets = [];
    const params = [];
    Object.keys(fields).forEach(key => {
        if (key !== 'id' && key !== 'updated_at') {
            sets.push(`${key} = ?`);
            params.push(fields[key]);
        }
    });

    if (sets.length === 0) return res.json({ success: true });

    params.push(id);
    db.run(`UPDATE procurement_products SET ${sets.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, params, function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, changes: this.changes });
    });
};
