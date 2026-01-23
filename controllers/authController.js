const jwt = require('jsonwebtoken');
const { db } = require('../database');
const { JWT_SECRET } = require('../middleware/auth');

exports.login = (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: '請輸入帳號與密碼' });
    }

    db.get(`SELECT * FROM users WHERE username = ? AND password = ? AND status = 'active'`,
        [username, password],
        (err, user) => {
            if (err) return res.status(500).json({ error: err.message });

            if (!user) {
                return res.status(401).json({ error: '帳號或密碼錯誤' });
            }

            const token = jwt.sign(
                { id: user.id, username: user.username, role: user.role },
                JWT_SECRET,
                { expiresIn: '24h' }
            );

            res.json({
                success: true,
                token,
                user: {
                    id: user.id,
                    username: user.username,
                    display_name: user.display_name,
                    role: user.role
                }
            });
        }
    );
};

exports.getMe = (req, res) => {
    const decoded = req.user;
    db.get(`SELECT id, username, display_name, role, status FROM users WHERE id = ?`,
        [decoded.id],
        (err, user) => {
            if (err) return res.status(500).json({ error: err.message });
            if (!user || user.status !== 'active') {
                return res.status(401).json({ error: '用戶不存在或已停用' });
            }
            res.json({ user });
        }
    );
};
