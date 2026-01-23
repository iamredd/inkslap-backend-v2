const { db } = require('../database');

exports.getStats = async (req, res) => {
    try {
        const queryDB = (sql, params = []) => {
            return new Promise((resolve, reject) => {
                db.get(sql, params, (err, row) => err ? reject(err) : resolve(row));
            });
        };

        const stats = {};
        const productStats = await queryDB(`SELECT COUNT(*) as total, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active FROM products`);
        stats.products = productStats || { total: 0, active: 0 };

        // Other status queries...
        const procurementStats = await queryDB(`SELECT COUNT(*) as total FROM procurement_products`);
        stats.procurement = procurementStats || { total: 0 };

        res.json(stats);
    } catch (err) {
        console.error('Stats API Error:', err);
        res.status(500).json({ error: 'Internal Server Error' });
    }
};
