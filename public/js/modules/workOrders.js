import { API } from '../utils/api.js';

export const WorkOrdersModule = {
    async renderWorkOrders(app) {
        const roleFilter = app.woRoleFilter || '';

        app.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">生產製令管理</h1>
                <div class="filter-group">
                    <select id="wo-role-filter" class="form-control">
                        <option value="">全部類別</option>
                        <option value="factory" ${roleFilter === 'factory' ? 'selected' : ''}>🏭 工廠製造</option>
                        <option value="processor" ${roleFilter === 'processor' ? 'selected' : ''}>🎨 加工印製</option>
                    </select>
                </div>
            </div>
            <div id="wo-container">
                <div class="card">
                    <table class="data-table">
                        <thead><tr><th>製令編號</th><th>來源單號</th><th>品項</th><th>角色</th><th>狀態</th><th>操作</th></tr></thead>
                        <tbody id="work-orders-body"><tr><td colspan="6">載入中...</td></tr></tbody>
                    </table>
                </div>
            </div>
        `;

        document.getElementById('wo-role-filter').onchange = (e) => {
            app.woRoleFilter = e.target.value;
            this.loadWorkOrders();
        };

        await this.loadWorkOrders();
    },

    async loadWorkOrders() {
        const role = document.getElementById('wo-role-filter')?.value || '';
        const res = await API.get(`/api/work-orders/work-orders?role=${role}`);
        const rows = await res.json();
        const tbody = document.getElementById('work-orders-body');
        if (!tbody) return;

        if (rows.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:40px">目前無製令單</td></tr>';
            return;
        }

        const getStatusLabel = (s) => {
            const labels = {
                'pending': '等待中',
                'confirmed': '已確認',
                'in_production': '生產中',
                'completed': '已完成',
                'cancelled': '已取消'
            };
            return labels[s] || s;
        };

        tbody.innerHTML = rows.map(wo => `
            <tr>
                <td><code>${wo.id}</code></td>
                <td>${wo.order_number}</td>
                <td><strong>${wo.product_title}</strong></td>
                <td>${wo.role === 'factory' ? '<span style="color:#6366f1">🏭 製造</span>' : '<span style="color:#ec4899">🎨 加工</span>'}</td>
                <td><span class="status-badge status-${wo.status}">${getStatusLabel(wo.status)}</span></td>
                <td>
                    <button class="btn btn-sm" id="btn-wo-view-${wo.id}">詳情</button>
                    <button class="btn btn-sm btn-primary" id="btn-wo-status-${wo.id}">更新狀態</button>
                </td>
            </tr>
        `).join('');

        rows.forEach(wo => {
            document.getElementById(`btn-wo-view-${wo.id}`).onclick = () => this.showDetailModal(wo);
            document.getElementById(`btn-wo-status-${wo.id}`).onclick = () => this.showStatusModal(wo.id, wo.status);
        });
    },

    showDetailModal(wo) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal" style="max-width:600px">
                <div class="modal-header">
                    <h3>製令詳情: ${wo.id}</h3>
                    <button class="btn" id="close-wo-detail">✕</button>
                </div>
                <div class="modal-body">
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px">
                        <div>
                            <label style="color:#999; font-size:0.8rem">來源訂單</label>
                            <p>#${wo.order_number}</p>
                        </div>
                        <div>
                            <label style="color:#999; font-size:0.8rem">負責角色</label>
                            <p>${wo.role === 'factory' ? '製造工廠' : '加工廠'}</p>
                        </div>
                        <div style="grid-column: span 2">
                            <label style="color:#999; font-size:0.8rem">商品品項</label>
                            <p><strong>${wo.product_title}</strong></p>
                        </div>
                        <div style="grid-column: span 2">
                            <label style="color:#999; font-size:0.8rem">備註 / 交付要求</label>
                            <p style="background:#f9fafb; padding:10px; border-radius:4px; min-height:60px">${wo.notes || '無特殊需求'}</p>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn" id="close-wo-detail-btn">關閉</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        const close = () => modal.remove();
        document.getElementById('close-wo-detail').onclick = close;
        document.getElementById('close-wo-detail-btn').onclick = close;
    },

    showStatusModal(id, current) {
        const statusMap = [
            { id: 'pending', label: '等待中' },
            { id: 'confirmed', label: '已確認' },
            { id: 'in_production', label: '生產中' },
            { id: 'completed', label: '已完成' },
            { id: 'cancelled', label: '已取消' }
        ];
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header"><h3>更新進度</h3><button class="btn" id="close-wo-modal">✕</button></div>
                <div class="modal-body">
                    <label>選取新狀態</label>
                    <select id="new-wo-status" class="form-control" style="margin-bottom:15px">
                        ${statusMap.map(s => `<option value="${s.id}" ${s.id === current ? 'selected' : ''}>${s.label}</option>`).join('')}
                    </select>
                    <label>進度備註 (可選)</label>
                    <textarea id="wo-note" class="form-control" placeholder="請輸入更新進度的說明..." rows="3"></textarea>
                </div>
                <div class="modal-footer">
                    <button class="btn" id="cancel-wo-save">取消</button>
                    <button class="btn btn-primary" id="save-wo-status">確認更新</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        document.getElementById('close-wo-modal').onclick = () => modal.remove();
        document.getElementById('cancel-wo-save').onclick = () => modal.remove();
        document.getElementById('save-wo-status').onclick = async () => {
            const status = document.getElementById('new-wo-status').value;
            const notes = document.getElementById('wo-note').value;
            try {
                await API.put(`/api/work-orders/work-orders/${id}/status`, { status, notes });
                modal.remove();
                this.loadWorkOrders();
            } catch (e) {
                alert('更新失敗: ' + e.message);
            }
        };
    }
};
