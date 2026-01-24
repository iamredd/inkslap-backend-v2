import { API } from '../utils/api.js';

export const OrdersModule = {
    async renderOrders(app) {
        app.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">訂單管理</h1>
                <div class="filter-group">
                    <select id="order-status-filter" class="form-control">
                        <option value="">全部狀態</option>
                        <option value="pending">待處理</option>
                        <option value="confirmed">已確認</option>
                        <option value="in_production">生產中</option>
                        <option value="completed">已完成</option>
                        <option value="shipped">已出貨</option>
                        <option value="cancelled">已取消</option>
                    </select>
                    <input type="text" id="order-search" class="form-control" placeholder="搜尋訂單編號...">
                </div>
            </div>
            <div class="card">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>訂單編號</th>
                            <th>客戶</th>
                            <th>商品</th>
                            <th>數量</th>
                            <th>金額</th>
                            <th>狀態</th>
                            <th>建立時間</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody id="orders-body"><tr><td colspan="8">載入中...</td></tr></tbody>
                </table>
            </div>
        `;

        // Bind events
        document.getElementById('order-status-filter').onchange = () => this.loadOrders();
        document.getElementById('order-search').onkeyup = () => this.loadOrders();

        await this.loadOrders();
    },

    async loadOrders() {
        const status = document.getElementById('order-status-filter')?.value || '';
        const search = document.getElementById('order-search')?.value || '';
        const params = new URLSearchParams({ status, search });
        const res = await API.get(`/api/orders?${params.toString()}`);
        const orders = await res.json();
        const tbody = document.getElementById('orders-body');
        if (!tbody) return;

        if (orders.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center">目前無訂單</td></tr>';
            return;
        }

        tbody.innerHTML = orders.map(o => `
            <tr>
                <td><code>${o.order_number}</code></td>
                <td>${o.company_name || '-'}<br><small>${o.contact_name || ''}</small></td>
                <td>${o.product_title || o.product_id}</td>
                <td>${o.quantity}</td>
                <td>$${(o.total_price || 0).toLocaleString()}</td>
                <td><span class="status-badge status-${o.status}">${this.getOrderStatusLabel(o.status)}</span></td>
                <td>${new Date(o.created_at).toLocaleDateString()}</td>
                <td>
                    <button class="btn btn-sm btn-icon" title="查看詳情" id="view-order-${o.id}"><i class="fas fa-eye"></i></button>
                    <button class="btn btn-sm btn-icon" title="變更狀態" id="status-order-${o.id}"><i class="fas fa-exchange-alt"></i></button>
                </td>
            </tr>
        `).join('');

        // Bind actions
        orders.forEach(o => {
            document.getElementById(`view-order-${o.id}`).onclick = () => this.viewOrder(o.id);
            document.getElementById(`status-order-${o.id}`).onclick = () => this.showOrderStatusModal(o.id, o.status);
        });
    },

    getOrderStatusLabel(s) {
        const m = { pending: '待處理', confirmed: '已確認', in_production: '生產中', completed: '已完成', shipped: '已出貨', cancelled: '已取消' };
        return m[s] || s;
    },

    async viewOrder(id) {
        const res = await API.get(`/api/orders/${id}`);
        const o = await res.json();

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal" style="max-width:650px">
                <div class="modal-header">
                    <h3>訂單詳情 - ${o.order_number}</h3>
                    <button class="btn" id="close-order-modal">✕</button>
                </div>
                <div class="modal-body">
                    <div class="order-info-grid" style="display:grid; grid-template-columns:1fr 1fr; gap:15px; margin-bottom:20px;">
                        <div><strong>狀態</strong><br><span class="status-badge status-${o.status}">${this.getOrderStatusLabel(o.status)}</span></div>
                        <div><strong>客戶</strong><br>${o.company_name || '-'}</div>
                        <div><strong>商品</strong><br>${o.product_title || '-'}</div>
                        <div><strong>數量/金額</strong><br>${o.quantity} / $${(o.total_price || 0).toLocaleString()}</div>
                    </div>
                    
                    <h4 style="border-bottom:1px solid #eee; padding-bottom:10px; margin:20px 0 10px">供應鏈執行</h4>
                    <div style="background:#f9f9f9; padding:15px; border-radius:8px;">
                        <p style="font-weight:600; font-size:0.9rem; margin-bottom:10px">工廠工單</p>
                        ${(o.work_orders || []).map(wo => `
                            <div style="display:flex; justify-content:space-between; margin-bottom:5px; font-size:0.85rem">
                                <span>${wo.vendor_name} (${wo.role})</span>
                                <span class="badge badge-${wo.status}">${wo.status}</span>
                            </div>
                        `).join('') || '<p style="color:#999;font-size:0.8rem">無工單資訊</p>'}
                    </div>

                    <h4 style="border-bottom:1px solid #eee; padding-bottom:10px; margin:20px 0 10px">狀態紀錄</h4>
                    <div style="max-height:150px; overflow:auto; font-size:0.85rem">
                        ${(o.status_history || []).map(h => `
                            <div style="margin-bottom:8px">
                                <span style="color:#888">${new Date(h.created_at).toLocaleString()}</span><br>
                                <strong>${this.getOrderStatusLabel(h.status)}</strong> - ${h.changed_by} ${h.notes ? `(${h.notes})` : ''}
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        document.getElementById('close-order-modal').onclick = () => modal.remove();
    },

    showOrderStatusModal(id, current) {
        const statuses = ['pending', 'confirmed', 'in_production', 'completed', 'shipped', 'cancelled'];
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header"><h3>變更狀態</h3><button class="btn" id="close-status-modal">✕</button></div>
                <div class="modal-body">
                    <div class="form-group"><label>新狀態</label>
                        <select id="new-status" class="form-control">${statuses.map(s => `<option value="${s}" ${s === current ? 'selected' : ''}>${this.getOrderStatusLabel(s)}</option>`).join('')}</select>
                    </div>
                    <div class="form-group"><label>備註</label><input id="status-note" class="form-control"></div>
                </div>
                <div class="modal-footer"><button class="btn btn-primary" id="confirm-status-change">確認</button></div>
            </div>
        `;
        document.body.appendChild(modal);
        document.getElementById('close-status-modal').onclick = () => modal.remove();
        document.getElementById('confirm-status-change').onclick = async () => {
            const status = document.getElementById('new-status').value;
            const remarks = document.getElementById('status-note').value;
            await API.put(`/api/orders/${id}/status`, { status, remarks, changed_by: 'admin' });
            modal.remove();
            this.loadOrders();
        };
    }
};
