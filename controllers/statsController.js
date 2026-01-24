const { db } = require('../database');

exports.getStats = async (req, res) => {
    try {
        const queryDB = (sql, params = []) => {
            return new Promise((resolve, reject) => {
                db.get(sql, params, (err, row) => err ? reject(err) : resolve(row));
            });
        };

        const stats = {
            products: { total: 0, active: 0 },
            procurement: { total: 0 },
            orders: { revenue: 0, pending: 0 },
            supply_chain: { factory_load: 0, processor_load: 0, overdue: 0 },
            logistics_pending: 0
        };

        // Products
        const productStats = await queryDB(`SELECT COUNT(*) as total, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active FROM products`);
        if (productStats) stats.products = { total: productStats.total || 0, active: productStats.active || 0 };

        // Procurement
        const procurementCount = await queryDB(`SELECT COUNT(*) as total FROM procurement_products`);
        if (procurementCount) stats.procurement.total = procurementCount.total || 0;

        // Orders & Revenue
        const orderStats = await queryDB(`SELECT COUNT(*) as total, SUM(total_price) as revenue, SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending FROM orders`);
        if (orderStats) {
            stats.orders.revenue = orderStats.revenue || 0;
            stats.orders.pending = orderStats.pending || 0;
            stats.pending_orders = stats.orders.pending; // Alias for frontend compatibility
        }

        // Supply Chain Load (Work Orders in production)
        const woStats = await queryDB(`
            SELECT 
                SUM(CASE WHEN role = 'factory' AND status = 'in_production' THEN 1 ELSE 0 END) as factory_load,
                SUM(CASE WHEN role = 'processor' AND status = 'in_production' THEN 1 ELSE 0 END) as processor_load,
                SUM(CASE WHEN expected_finish_date < date('now') AND status != 'completed' AND status != 'cancelled' THEN 1 ELSE 0 END) as overdue
            FROM work_orders
        `);
        if (woStats) {
            stats.supply_chain = {
                factory_load: woStats.factory_load || 0,
                processor_load: woStats.processor_load || 0,
                overdue: woStats.overdue || 0
            };
        }

        // Logistics Pending
        const logisticsStats = await queryDB(`SELECT COUNT(*) as total FROM logistics_orders WHERE status = 'pending'`);
        if (logisticsStats) stats.logistics_pending = logisticsStats.total || 0;

        res.json(stats);
    } catch (err) {
        console.error('Stats API Error:', err);
        res.status(500).json({ error: 'Internal Server Error' });
    }
};
