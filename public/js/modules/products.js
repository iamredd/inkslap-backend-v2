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
                <!-- Filters here ... -->
                <table class="table">
                    <thead>
                        <tr>
                            <th>商品代碼</th>
                            <th>標題</th>
                            <th>類別</th>
                            <th>狀態</th>
                            <th>更新時間</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${products.map(p => `
                            <tr>
                                <td>${p.product_code || p.id}</td>
                                <td>${p.title}</td>
                                <td>${p.category_id}</td>
                                <td><span class="badge badge-${p.status}">${p.status}</span></td>
                                <td>${new Date(p.updated_at).toLocaleString()}</td>
                                <td>
                                    <button class="btn btn-sm" onclick="app.navigate('product-edit', {id: '${p.id}'})">編輯</button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }
};
