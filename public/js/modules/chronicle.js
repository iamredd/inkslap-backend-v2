async function fetchHistory() {
    const timeline = document.getElementById('timeline');
    timeline.innerHTML = '<div class="loading">正在擷取 Git 歷史...</div>';

    try {
        const response = await fetch('/api/dev/history');
        const history = await response.json();

        if (history.length === 0) {
            timeline.innerHTML = '<div class="loading">最近 7 天沒有開發紀錄。</div>';
            return;
        }

        timeline.innerHTML = history.map(commit => `
            <div class="commit-item">
                <div class="commit-dot"></div>
                <div class="commit-card">
                    <div class="commit-header">
                        <span class="commit-hash">#${commit.hash}</span>
                        <span class="commit-date">${commit.date}</span>
                    </div>
                    <div class="commit-subject">${commit.subject}</div>
                    <div class="commit-footer">
                        <span class="commit-author">By: ${commit.author}</span>
                        <button class="rollback-btn" onclick="showRollbackModal('${commit.hash}')">回溯到此處</button>
                    </div>
                </div>
            </div>
        `).join('');
    } catch (error) {
        timeline.innerHTML = '<div class="loading">載入失敗，請確認伺服器是否運行。</div>';
        console.error('History fetch error:', error);
    }
}

let pendingHash = null;

function showRollbackModal(hash) {
    pendingHash = hash;
    document.getElementById('targetHash').innerText = hash;
    document.getElementById('confirmModal').style.display = 'flex';
}

function closeModal() {
    document.getElementById('confirmModal').style.display = 'none';
}

async function confirmRollback() {
    if (!pendingHash) return;

    try {
        const response = await fetch('/api/dev/rollback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ hash: pendingHash })
        });

        const result = await response.json();

        if (response.ok) {
            alert('回溯成功！檔案已更新。');
            location.reload();
        } else {
            alert('回溯失敗：' + (result.details || result.error));
        }
    } catch (error) {
        alert('請求發生錯誤。');
        console.error('Rollback error:', error);
    } finally {
        closeModal();
    }
}

// Initial fetch
document.addEventListener('DOMContentLoaded', fetchHistory);
