const { db } = require('../database');

exports.getAllProductsProgress = async (req, res) => {
    try {
        const queryAll = (sql, params = []) => new Promise((resolve, reject) => {
            db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows));
        });

        // Get all active/draft products
        const products = await queryAll(`SELECT id, title, status FROM products ORDER BY created_at DESC LIMIT 20`);

        // Get all workflow stage definitions
        const stagesDef = await queryAll(`SELECT id, name, owner_roles, stage_order FROM workflow_stage_definitions ORDER BY stage_order ASC`);

        // Get progress for these products
        const progressRows = await queryAll(`SELECT * FROM product_workflow_progress`);

        const results = products.map(p => {
            const productProgress = progressRows.filter(pr => pr.product_id === p.id);
            const stages = stagesDef.map(sd => {
                const pr = productProgress.find(r => r.stage_id === sd.id);
                return {
                    id: sd.id,
                    name: sd.name,
                    status: pr ? pr.status : 'pending',
                    owners: JSON.parse(sd.owner_roles || '[]')
                };
            });

            const completedCount = stages.filter(s => s.status === 'completed').length;
            const percent = stages.length > 0 ? Math.round((completedCount / stages.length) * 100) : 0;
            const currentStage = stages.find(s => s.status === 'in_progress') || stages.find(s => s.status === 'pending');

            return {
                product_id: p.id,
                title: p.title,
                status: p.status,
                percent,
                stages,
                current_stage: currentStage
            };
        });

        res.json({ products: results });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
