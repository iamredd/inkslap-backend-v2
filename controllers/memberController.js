const { db } = require('../database');
const { v4: uuidv4 } = require('uuid');

exports.listMembers = (req, res) => {
    const { search } = req.query;
    let sql = `SELECT * FROM members WHERE 1=1`;
    const params = [];
    if (search) {
        sql += ` AND (company_name LIKE ? OR contact_name LIKE ? OR email LIKE ?)`;
        const p = `%${search}%`;
        params.push(p, p, p);
    }
    db.all(sql, params, (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
};

exports.getMember = (req, res) => {
    const { id } = req.params;
    db.get(`SELECT * FROM members WHERE id = ?`, [id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Member not found' });
        res.json(row);
    });
};

exports.createMember = (req, res) => {
    const { company_name, contact_name, email, phone, address, tax_id, notes, status } = req.body;
    const id = `MBR-${uuidv4().slice(0, 8).toUpperCase()}`;
    db.run(
        `INSERT INTO members (id, company_name, contact_name, email, phone, address, tax_id, notes, status) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, company_name, contact_name, email, phone, address, tax_id, notes, status || 'active'],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, id });
        }
    );
};

exports.updateMember = (req, res) => {
    const { id } = req.params;
    const { company_name, contact_name, email, phone, address, tax_id, notes, status } = req.body;
    db.run(
        `UPDATE members SET company_name=?, contact_name=?, email=?, phone=?, address=?, tax_id=?, notes=?, status=?, updated_at=CURRENT_TIMESTAMP 
         WHERE id=?`,
        [company_name, contact_name, email, phone, address, tax_id, notes, status, id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
};

exports.deleteMember = (req, res) => {
    const { id } = req.params;
    db.run(`DELETE FROM members WHERE id = ?`, [id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
};
