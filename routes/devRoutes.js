const express = require('express');
const router = express.Router();
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

/**
 * GET /api/dev/history
 * Returns git commits from the last 7 days.
 */
router.get('/history', async (req, res) => {
    try {
        // Fetch commits from the last 7 days with hash, date, author, and subject
        const { stdout } = await execPromise('git log --since="7 days ago" --pretty=format:"%h|%ad|%an|%s" --date=short');

        if (!stdout) {
            return res.json([]);
        }

        const history = stdout.split('\n').map(line => {
            const [hash, date, author, subject] = line.split('|');
            return { hash, date, author, subject };
        });

        res.json(history);
    } catch (error) {
        console.error('Error fetching git history:', error);
        res.status(500).json({ error: 'Failed to fetch git history' });
    }
});

/**
 * POST /api/dev/rollback
 * Reverts to a specific commit.
 * Body: { hash: "commit_hash" }
 */
router.post('/rollback', async (req, res) => {
    const { hash } = req.body;

    if (!hash) {
        return res.status(400).json({ error: 'Commit hash is required' });
    }

    try {
        // We use git checkout to rollback. 
        // WARNING: This moves the HEAD. In a production env, this would be risky.
        // For local development tool, it achieves the user's "backtrack" goal.
        const { stdout, stderr } = await execPromise(`git checkout ${hash}`);

        res.json({
            message: `Successfully rolled back to ${hash}`,
            output: stdout || stderr
        });
    } catch (error) {
        console.error('Error during rollback:', error);
        res.status(500).json({ error: 'Rollback failed', details: error.message });
    }
});

module.exports = router;
