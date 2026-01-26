import { API } from '../utils/api.js';

export const ProductModule = {
    async listProducts(filters = {}, sort = {}) {
        const params = new URLSearchParams({
            ...filters,
            sort_by: sort.field,
            order: sort.order
        });
        const res = await API.get(`/api/products?${params.toString()}`);
        return await res.json();
    },

    renderProductList(app, products) {
        app.view.innerHTML = `
            <div class="product-list-container">
                <div class="header-actions">
                    <h2>商品上架管理</h2>
                    <button class="btn btn-primary" onclick="app.showCreateProductModal()">
                        <i class="fas fa-plus"></i> 新增商品
                    </button>
                </div>
                
                 <div class="filter-bar" style="display:flex; gap:10px; margin-bottom:20px; background:#fff; padding:15px; border-radius:8px; border:1px solid #e5e7eb">
                    <div class="form-group" style="flex:2">
                        <label>關鍵字搜尋</label>
                        <input type="text" id="filter-keyword" class="form-control" placeholder="商品名稱、ID、描述..." value="${app.productFilters.keyword}">
                    </div>
                    <div class="form-group" style="flex:1">
                        <label>商品分類</label>
                        <select id="filter-category" class="form-control">
                            <option value="">全部類別</option>
                            ${app.categoryMap.map(cat => `
                                <option value="${cat.id}" ${app.productFilters.category_id === cat.id ? 'selected' : ''}>${cat.label_zh} (${cat.id})</option>
                            `).join('')}
                        </select>
                    </div>
                    <div class="form-group" style="flex:1">
                        <label>開始日期</label>
                        <input type="date" id="filter-date-start" class="form-control" value="${app.productFilters.date_start}">
                    </div>
                    <div class="form-group" style="flex:1">
                        <label>結束日期</label>
                        <input type="date" id="filter-date-end" class="form-control" value="${app.productFilters.date_end}">
                    </div>
                    <div class="form-group" style="flex:1">
                        <label>規格(顏色)</label>
                        <input type="text" id="filter-color" class="form-control" placeholder="例如: 紅色" value="${app.productFilters.color}">
                    </div>
                    <div class="form-group" style="flex:1">
                        <label>上架狀態</label>
                        <select id="filter-status" class="form-control">
                            <option value="">全部狀態</option>
                            <option value="published" ${app.productFilters.status === 'published' ? 'selected' : ''}>已發佈</option>
                            <option value="documented" ${app.productFilters.status === 'documented' ? 'selected' : ''}>已建檔</option>
                            <option value="editing" ${app.productFilters.status === 'editing' ? 'selected' : ''}>編輯中</option>
                            <option value="active" ${app.productFilters.status === 'active' ? 'selected' : ''}>已發佈 (舊)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <button class="btn btn-primary" onclick="window.ProductModule.applyProductFilters(app)">篩選</button>
                        <button class="btn" onclick="window.ProductModule.resetProductFilters(app)">重設</button>
                    </div>
                </div>

                <div class="card">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th class="sortable ${app.productSort.field === 'id' ? 'active' : ''}" onclick="window.ProductModule.sortProducts(app, 'id')">
                                    ID / SKU <i class="fas fa-sort${app.productSort.field === 'id' ? (app.productSort.order === 'ASC' ? '-up' : '-down') : ''}"></i>
                                </th>
                                <th class="sortable ${app.productSort.field === 'title' ? 'active' : ''}" onclick="window.ProductModule.sortProducts(app, 'title')">
                                    商品名稱 <i class="fas fa-sort${app.productSort.field === 'title' ? (app.productSort.order === 'ASC' ? '-up' : '-down') : ''}"></i>
                                </th>
                                <th>狀態</th>
                                <th class="sortable ${app.productSort.field === 'created_at' ? 'active' : ''}" onclick="window.ProductModule.sortProducts(app, 'created_at')">
                                    加入時間 <i class="fas fa-sort${app.productSort.field === 'created_at' ? (app.productSort.order === 'ASC' ? '-up' : '-down') : ''}"></i>
                                </th>
                                <th>操作</th>
                            </tr>
                        </thead>
                        <tbody id="product-list-body">
                             ${this.renderProductRows(products)}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    },

    renderProductRows(products) {
        if (!products || products.length === 0) {
            return '<tr><td colspan="5">找不到匹配的商品</td></tr>';
        }

        return products.map(p => `
            <tr>
                <td>
                    <div style="font-weight:600">${p.product_code || p.id}</div>
                    <div style="font-size:0.8rem; color:var(--text-muted)">CAT: ${p.category_id || '-'}</div>
                </td>
                <td>
                    <div>${p.title}</div>
                    <div style="font-size:0.8rem; color:var(--text-muted)">${p.subtitle || ''}</div>
                </td>
                <td>
                    <span class="status-badge status-${p.status}">${this.getStatusLabel(p.status)}</span>
                </td>
                <td>${new Date(p.created_at).toLocaleDateString()}</td>
                <td>
                    <button class="btn" style="color:var(--primary)" onclick="app.navigate('product-edit', {id: '${p.id}'})">
                        <i class="fas fa-edit"></i> 編輯
                    </button>
                    <button class="btn" style="color:var(--danger)" onclick="window.ProductModule.deleteProduct('${p.id}', app)">
                        <i class="fas fa-trash"></i>
                    </button>
                </td>
            </tr>
        `).join('');
    },

    async applyProductFilters(app) {
        app.productFilters = {
            keyword: document.getElementById('filter-keyword').value,
            category_id: document.getElementById('filter-category').value,
            date_start: document.getElementById('filter-date-start').value,
            date_end: document.getElementById('filter-date-end').value,
            color: document.getElementById('filter-color').value,
            status: document.getElementById('filter-status').value,
            spec: ''
        };
        const products = await this.listProducts(app.productFilters, app.productSort);
        const tbody = document.getElementById('product-list-body');
        if (tbody) tbody.innerHTML = this.renderProductRows(products);
    },

    async resetProductFilters(app) {
        app.productFilters = { keyword: '', category_id: '', date_start: '', date_end: '', color: '', status: '', spec: '' };
        document.getElementById('filter-keyword').value = '';
        document.getElementById('filter-category').value = '';
        document.getElementById('filter-date-start').value = '';
        document.getElementById('filter-date-end').value = '';
        document.getElementById('filter-color').value = '';

        const products = await this.listProducts(app.productFilters, app.productSort);
        const tbody = document.getElementById('product-list-body');
        if (tbody) tbody.innerHTML = this.renderProductRows(products);
    },

    async sortProducts(app, field) {
        if (app.productSort.field === field) {
            app.productSort.order = app.productSort.order === 'ASC' ? 'DESC' : 'ASC';
        } else {
            app.productSort.field = field;
            app.productSort.order = 'DESC';
        }
        app.renderProductList();
    },

    getStatusLabel(status) {
        const labels = {
            published: '已發佈',
            documented: '已建檔',
            editing: '編輯中',
            active: '已發佈',
            draft: '已建檔'
        };
        return labels[status] || status;
    },

    async deleteProduct(id, app) {
        if (!confirm(`確定要刪除商品 ${id}？此操作無法復原。`)) return;
        try {
            await API.delete(`/api/products/${id}`);
            app.renderProductList();
        } catch (e) {
            alert('刪除失敗');
        }
    }
};
