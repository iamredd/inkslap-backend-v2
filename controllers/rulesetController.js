const { db } = require('../database');

exports.listRulesets = (req, res) => {
    const { status, keyword, page = 1, page_size = 50 } = req.query;
    let sql = `SELECT * FROM rulesets WHERE 1=1`;
    const params = [];

    if (status) {
        sql += ` AND status = ?`;
        params.push(status);
    }
    if (keyword) {
        sql += ` AND (name LIKE ? OR code LIKE ?)`;
        params.push(`%${keyword}%`, `%${keyword}%`);
    }

    sql += ` ORDER BY updated_at DESC LIMIT ? OFFSET ?`;
    const limit = parseInt(page_size) || 50;
    const offset = (Math.max(parseInt(page) || 1, 1) - 1) * limit;
    params.push(limit, offset);

    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        rows.forEach(r => { r.payload = r.payload ? JSON.parse(r.payload) : null; });
        res.json(rows);
    });
};

exports.getRulesetById = (req, res) => {
    const { id } = req.params;
    db.get(`SELECT * FROM rulesets WHERE id = ?`, [id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'RULESET_NOT_FOUND', message: 'Ruleset 不存在' });
        row.payload = row.payload ? JSON.parse(row.payload) : null;
        res.json(row);
    });
};

exports.createRuleset = (req, res) => {
    const { name, code, payload } = req.body;
    if (!name) return res.status(400).json({ error: '名稱為必填' });
    if (!payload) return res.status(400).json({ error: 'Payload 為必填' });

    const id = `RULE-${Date.now()}`;
    const payloadStr = JSON.stringify(payload);

    db.run(
        `INSERT INTO rulesets (id, name, code, payload, status) VALUES (?, ?, ?, ?, 'draft')`,
        [id, name, code, payloadStr],
        function (err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(400).json({ error: 'CODE_EXISTS', message: '該代碼已存在' });
                }
                return res.status(500).json({ error: err.message });
            }
            res.status(201).json({ success: true, id, status: 'draft' });
        }
    );
};

exports.updateRuleset = (req, res) => {
    const { id } = req.params;
    const { name, code, payload } = req.body;

    db.get(`SELECT * FROM rulesets WHERE id = ?`, [id], (err, ruleset) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!ruleset) return res.status(404).json({ error: 'RULESET_NOT_FOUND' });

        if (ruleset.status !== 'draft' && payload !== undefined) {
            return res.status(400).json({ error: 'CANNOT_UPDATE_ACTIVE_PAYLOAD', message: '僅草稿狀態可修改規則內容' });
        }

        const updates = [];
        const params = [];
        if (name !== undefined) { updates.push('name = ?'); params.push(name); }
        if (code !== undefined) { updates.push('code = ?'); params.push(code); }
        if (payload !== undefined) { updates.push('payload = ?'); params.push(JSON.stringify(payload)); }
        updates.push('updated_at = CURRENT_TIMESTAMP');
        params.push(id);

        db.run(
            `UPDATE rulesets SET ${updates.join(', ')} WHERE id = ?`,
            params,
            function (updateErr) {
                if (updateErr) {
                    if (updateErr.message.includes('UNIQUE constraint failed')) {
                        return res.status(400).json({ error: 'CODE_EXISTS', message: '該代碼已存在' });
                    }
                    return res.status(500).json({ error: updateErr.message });
                }
                res.json({ success: true, changes: this.changes });
            }
        );
    });
};

exports.activateRuleset = (req, res) => {
    const { id } = req.params;
    db.run(`UPDATE rulesets SET status = 'active', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, status: 'active' });
    });
};

exports.archiveRuleset = (req, res) => {
    const { id } = req.params;
    db.run(`UPDATE rulesets SET status = 'archived', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, status: 'archived' });
    });
};
