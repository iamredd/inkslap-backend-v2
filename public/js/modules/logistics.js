import { API } from '../utils/api.js';

export const LogisticsModule = {
    async renderLogistics(app) {
        app.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">物流追蹤</h1>
            </div>
            <div class="card">
                <table class="data-table">
                    <thead><tr><th>訂單編號</th><th>物流商</th><th>追蹤單號</th><th>狀態</th><th>操作</th></tr></thead>
                    <tbody id="logistics-body"><tr><td colspan="5">載入中...</td></tr></tbody>
                </table>
            </div>
        `;
        await this.loadLogistics();
    },

    async loadLogistics() {
        const res = await API.get('/api/logistics/logistics-orders');
        const rows = await res.json();
        const tbody = document.getElementById('logistics-body');
        if (!tbody) return;

        if (rows.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:40px">無物流資料</td></tr>';
            return;
        }

        const getStatusLabel = (s) => {
            const labels = {
                'pending': '等待配送',
                'shipped': '已出貨',
                'delivered': '已送達',
                'returned': '已退回',
                'cancelled': '已取消'
            };
            return labels[s] || s;
        };

        tbody.innerHTML = rows.map(lo => `
            <tr>
                <td><strong>#${lo.order_number}</strong></td>
                <td>${lo.vendor_name || '<span style="color:#999">預設物流</span>'}</td>
                <td>${lo.tracking_number ? `<code>${lo.tracking_number}</code>` : '<span style="color:#f59e0b">待填寫</span>'}</td>
                <td><span class="status-badge status-${lo.status}">${getStatusLabel(lo.status)}</span></td>
                <td>
                    <button class="btn btn-sm btn-primary" id="btn-lo-edit-${lo.id}">更新資訊</button>
                </td>
            </tr>
        `).join('');

        rows.forEach(lo => {
            document.getElementById(`btn-lo-edit-${lo.id}`).onclick = () => this.showEditModal(lo.id, lo.status, lo.tracking_number);
        });
    },

    showEditModal(id, status, currentNum) {
        const statusMap = [
            { id: 'pending', label: '等待配送' },
            { id: 'shipped', label: '已出貨' },
            { id: 'delivered', label: '已送達' },
            { id: 'returned', label: '已退回' },
            { id: 'cancelled', label: '已取消' }
        ];

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header">
                    <h3>更新物流資訊</h3>
                    <button class="btn" id="close-lo-modal">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group" style="margin-bottom:15px">
                        <label>物流單號 / 追蹤碼</label>
                        <input id="lo-num" class="form-control" value="${currentNum || ''}" placeholder="請輸入追蹤單號">
                    </div>
                    <div class="form-group">
                        <label>配送狀態</label>
                        <select id="lo-status" class="form-control">
                            ${statusMap.map(s => `<option value="${s.id}" ${status === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}
                        </select>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn" id="cancel-lo-btn">取消</button>
                    <button class="btn btn-primary" id="save-lo">儲存更新</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        const close = () => modal.remove();
        document.getElementById('close-lo-modal').onclick = close;
        document.getElementById('cancel-lo-btn').onclick = close;
        document.getElementById('save-lo').onclick = async () => {
            const newStatus = document.getElementById('lo-status').value;
            const num = document.getElementById('lo-num').value;
            try {
                await API.put(`/api/logistics/logistics-orders/${id}`, { status: newStatus, tracking_number: num });
                close();
                this.loadLogistics();
            } catch (e) {
                alert('更新失敗: ' + e.message);
            }
        };
    }
};
