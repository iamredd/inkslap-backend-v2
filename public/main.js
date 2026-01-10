const app = {
    view: document.getElementById('main-view'),
    currentRoute: 'products',
    currentProduct: null,
    productFilters: {
        keyword: '',
        category_id: '',
        date_start: '',
        date_end: '',
        color: '',
        spec: ''
    },
    productSort: {
        field: 'created_at',
        order: 'DESC'
    },
    saveTimer: null,
    sidebarItems: [
        { id: 'dashboard', label: '首頁總覽', icon: 'fas fa-chart-line' },
        { id: 'products', label: '商品管理', icon: 'fas fa-box' },
        { id: 'orders', label: '訂單管理', icon: 'fas fa-shopping-cart' },
        { id: 'members', label: '會員管理', icon: 'fas fa-users' },
        { id: 'ui-editor', label: 'UI 修改', icon: 'fas fa-palette' },
        { id: 'settings', label: '帳號管理', icon: 'fas fa-user-shield' }
    ],

    init() {
        this.renderSidebar();
        this.navigate('products');
    },

    renderSidebar() {
        const nav = document.getElementById('sidebar-nav');
        if (!nav) return;

        // Sidebar element
        const sidebar = document.querySelector('.sidebar');
        const isCollapsed = sidebar ? sidebar.classList.contains('collapsed') : false;

        nav.innerHTML = this.sidebarItems.map(item => `
            <div class="nav-item ${this.currentRoute === item.id ? 'active' : ''}" 
                 onclick="app.navigate('${item.id}')" id="nav-${item.id}">
                <i class="${item.icon || ''}" style="display: ${item.icon ? 'inline-block' : 'none'}"></i>
                <span style="display: ${isCollapsed ? 'none' : 'inline'}">${item.label}</span>
            </div>
        `).join('');
    },

    navigate(page, params = null) {
        this.currentRoute = page;

        // Apply Fold Animation to View
        this.view.classList.remove('page-fold-enter');
        void this.view.offsetWidth; // Trigger reflow
        this.view.classList.add('page-fold-enter');

        // Update sidebar active state
        document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
        const navItem = document.getElementById(`nav-${page}`);
        if (navItem) navItem.classList.add('active');

        // Update breadcrumb
        const breadcrumb = document.getElementById('breadcrumb');
        const item = this.sidebarItems.find(i => i.id === page);
        if (breadcrumb && item) breadcrumb.innerText = `首頁 / ${item.label}`;

        switch (page) {
            case 'products':
                this.renderProductList();
                break;
            case 'product-edit':
                this.renderProductEdit(params);
                break;
            case 'dashboard':
                this.renderDashboard();
                break;
            case 'orders':
                this.renderOrders();
                break;
            case 'members':
                this.renderMembers();
                break;
            case 'ui-editor':
                this.renderUIEditor();
                break;
            case 'settings':
                this.renderSettings();
                break;
            case 'placeholder-sales':
                this.renderPlaceholder('累積銷售額分析');
                break;
            case 'placeholder-avg':
                this.renderPlaceholder('客單價與消費行為分析');
                break;
            default:
                this.view.innerHTML = `<div class="card"><div class="card-body"><h1>🚧 ${page} 頁面開發中</h1><p>此功能即將推出</p></div></div>`;
        }
    },

    // =====================
    // Product List
    // =====================
    async renderProductList() {
        this.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">一般商品管理</h1>
                <div>
                    <button class="btn" onclick="app.showImportModal()">
                        <i class="fas fa-file-import"></i> 批次匯入
                    </button>
                    <button class="btn btn-primary" onclick="app.navigate('product-edit', {isNew: true})">
                        <i class="fas fa-plus"></i> 新增商品
                    </button>
                </div>
            </div>

            <!-- Filter Bar -->
            <div class="product-filters">
                <div class="form-group" style="flex:2">
                    <label>關鍵字搜尋</label>
                    <input type="text" id="filter-keyword" class="form-control" placeholder="ID/名稱/描述" value="${this.productFilters.keyword}">
                </div>
                <div class="form-group" style="flex:1">
                    <label>分類</label>
                    <select id="filter-category" class="form-control">
                        <option value="">全部類別</option>
                        <option value="PRD" ${this.productFilters.category_id === 'PRD' ? 'selected' : ''}>通用 (PRD)</option>
                        <option value="CUP" ${this.productFilters.category_id === 'CUP' ? 'selected' : ''}>杯具 (CUP)</option>
                        <option value="TSH" ${this.productFilters.category_id === 'TSH' ? 'selected' : ''}>衣服 (TSH)</option>
                        <option value="BAG" ${this.productFilters.category_id === 'BAG' ? 'selected' : ''}>袋子 (BAG)</option>
                        <option value="OFF" ${this.productFilters.category_id === 'OFF' ? 'selected' : ''}>文具 (OFF)</option>
                    </select>
                </div>
                <div class="form-group" style="flex:1">
                    <label>開始日期</label>
                    <input type="date" id="filter-date-start" class="form-control" value="${this.productFilters.date_start}">
                </div>
                <div class="form-group" style="flex:1">
                    <label>結束日期</label>
                    <input type="date" id="filter-date-end" class="form-control" value="${this.productFilters.date_end}">
                </div>
                <div class="form-group" style="flex:1">
                    <label>規格(顏色)</label>
                    <input type="text" id="filter-color" class="form-control" placeholder="例如: 紅色" value="${this.productFilters.color}">
                </div>
                <div class="form-group">
                    <button class="btn btn-primary" onclick="app.applyProductFilters()">篩選</button>
                    <button class="btn" onclick="app.resetProductFilters()">重設</button>
                </div>
            </div>

            <div class="card">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th class="sortable ${this.productSort.field === 'id' ? 'active' : ''}" onclick="app.sortProducts('id')">
                                ID / SKU <i class="fas fa-sort${this.productSort.field === 'id' ? (this.productSort.order === 'ASC' ? '-up' : '-down') : ''}"></i>
                            </th>
                            <th class="sortable ${this.productSort.field === 'title' ? 'active' : ''}" onclick="app.sortProducts('title')">
                                商品名稱 <i class="fas fa-sort${this.productSort.field === 'title' ? (this.productSort.order === 'ASC' ? '-up' : '-down') : ''}"></i>
                            </th>
                            <th>狀態</th>
                            <th class="sortable ${this.productSort.field === 'created_at' ? 'active' : ''}" onclick="app.sortProducts('created_at')">
                                加入時間 <i class="fas fa-sort${this.productSort.field === 'created_at' ? (this.productSort.order === 'ASC' ? '-up' : '-down') : ''}"></i>
                            </th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody id="product-list-body">
                        <tr><td colspan="5">載入中...</td></tr>
                    </tbody>
                </table>
            </div>
        `;

        try {
            const qs = new URLSearchParams({
                sort_by: this.productSort.field,
                order: this.productSort.order,
                ...this.productFilters
            }).toString();

            const res = await fetch(`/api/products?${qs}`);
            const products = await res.json();
            const tbody = document.getElementById('product-list-body');

            if (products.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5">找不到匹配的商品</td></tr>';
                return;
            }

            tbody.innerHTML = products.map(p => `
                <tr>
                    <td>
                        <div style="font-weight:600">${p.id}</div>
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
                        <button class="btn" style="color:var(--danger)" onclick="app.deleteProduct('${p.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `).join('');
        } catch (e) {
            console.error(e);
        }
    },

    applyProductFilters() {
        this.productFilters = {
            keyword: document.getElementById('filter-keyword').value,
            category_id: document.getElementById('filter-category').value,
            date_start: document.getElementById('filter-date-start').value,
            date_end: document.getElementById('filter-date-end').value,
            color: document.getElementById('filter-color').value,
            spec: '' // Placeholder for more specs
        };
        this.renderProductList();
    },

    resetProductFilters() {
        this.productFilters = { keyword: '', category_id: '', date_start: '', date_end: '', color: '', spec: '' };
        this.renderProductList();
    },

    sortProducts(field) {
        if (this.productSort.field === field) {
            this.productSort.order = this.productSort.order === 'ASC' ? 'DESC' : 'ASC';
        } else {
            this.productSort.field = field;
            this.productSort.order = 'DESC';
        }
        this.renderProductList();
    },

    getStatusLabel(status) {
        const labels = { active: '已發布', draft: '草稿', archived: '已封存' };
        return labels[status] || status;
    },

    async deleteProduct(id) {
        if (!confirm(`確定要刪除商品 ${id}？此操作無法復原。`)) return;
        try {
            await fetch(`/api/products/${id}`, { method: 'DELETE' });
            this.renderProductList();
        } catch (e) {
            alert('刪除失敗');
        }
    },

    // =====================
    // Product Edit Page
    // =====================
    async renderProductEdit(params) {
        let product = {
            info: { id: '', title: '', status: 'draft', subtitle: '', description: '', category_id: '' },
            variants: [],
            scenarios: [],
            editor_areas: [],
            printing_methods: []
        };

        if (params && !params.isNew) {
            const res = await fetch(`/api/products/${params.id}`);
            product = await res.json();
        }

        this.currentProduct = product;

        this.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">${params.isNew ? '新增商品' : '編輯商品: ' + product.info.title}</h1>
                <div>
                    <button class="btn" onclick="app.navigate('products')">取消</button>
                    <button class="btn btn-primary" onclick="app.saveProduct()">
                        <i class="fas fa-save"></i> 保存變更
                    </button>
                </div>
            </div>

            <div class="tabs">
                <div class="tab active" data-target="section-a" onclick="app.switchTab(event)">A. 基本資訊</div>
                <div class="tab" data-target="section-b" onclick="app.switchTab(event)">B. 商品變體</div>
                <div class="tab" data-target="section-c" onclick="app.switchTab(event)">C. 訂購情境與價格</div>
                <div class="tab" data-target="section-d" onclick="app.switchTab(event)">D. 印製方式</div>
                <div class="tab" data-target="section-e" onclick="app.switchTab(event)">E. 客製化編輯器</div>
                <div class="tab" data-target="section-f" onclick="app.switchTab(event)">F. 資產與示意</div>
                <div class="tab" data-target="section-g" onclick="app.switchTab(event)">G. 發布檢查</div>
            </div>

            <!-- Section A: Basic Info -->
            <div id="section-a" class="edit-section active">
                <div class="card">
                    <div class="card-body">
                        <div class="section-title-box" style="margin-bottom: 24px;">
                            <h3 style="font-size: 1.25rem; font-weight: 700; color: var(--text-main);">A. 核心基本資訊</h3>
                            <p style="font-size: 0.85rem; color: var(--text-sub);">設定商品辨識 ID、名稱及分類歸屬</p>
                        </div>

                        <div class="form-row" style="margin-bottom: 24px;">
                            <div class="form-group">
                                <label>商品識別 ID (必填)</label>
                                <div style="display:flex; gap:8px; align-items:center;">
                                    <input type="text" id="p-id" class="form-control" value="${product.info.id}" ${params.isNew ? '' : 'disabled'} placeholder="例如: CUP-2026-001" style="font-family: monospace; font-weight: 600;">
                                    ${params.isNew ? `<button class="btn btn-sm" onclick="app.fetchNextId()" title="自動產生編號"><i class="fas fa-magic"></i></button>` : ''}
                                </div>
                            </div>
                            <div class="form-group">
                                <label>管理狀態</label>
                                <select id="p-status" class="form-control" style="font-weight: 500;">
                                    <option value="draft" ${product.info.status === 'draft' ? 'selected' : ''}>草稿 (Draft Mode)</option>
                                    <option value="active" ${product.info.status === 'active' ? 'selected' : ''}>啟用發布 (Live Online)</option>
                                    <option value="archived" ${product.info.status === 'archived' ? 'selected' : ''}>封存 (Archived)</option>
                                </select>
                            </div>
                        </div>

                        <div class="form-group" style="margin-bottom: 20px;">
                            <label>主要商品名稱 (Title) *</label>
                            <input type="text" id="p-title" class="form-control" value="${product.info.title}" placeholder="輸入具有吸引力的商品標題..." style="font-size: 1.1rem; padding: 12px 16px;">
                        </div>

                        <div class="form-row" style="margin-bottom: 24px;">
                            <div class="form-group">
                                <label>規格副標題 (Subtitle)</label>
                                <input type="text" id="p-subtitle" class="form-control" value="${product.info.subtitle || ''}" placeholder="例如：500ml 醫療級 316 不鏽鋼">
                            </div>
                            <div class="form-group">
                                <label>所屬分類 (Category)</label>
                                <select id="p-category" class="form-control" onchange="app.fetchNextId()">
                                    <option value="PRD" ${product.info.category_id === 'PRD' ? 'selected' : ''}>通用禮品 (General)</option>
                                    <option value="CUP" ${product.info.category_id === 'CUP' ? 'selected' : ''}>飲水容器 (Cups & Mugs)</option>
                                    <option value="TSH" ${product.info.category_id === 'TSH' ? 'selected' : ''}>服飾穿搭 (Apparel)</option>
                                    <option value="BAG" ${product.info.category_id === 'BAG' ? 'selected' : ''}>提袋包款 (Bags)</option>
                                    <option value="OFF" ${product.info.category_id === 'OFF' ? 'selected' : ''}>辦公文具 (Office)</option>
                                </select>
                            </div>
                        </div>

                        <div class="form-group" style="margin-top: 24px;">
                            <label>詳細商品描述</label>
                            <textarea id="p-desc" class="form-control" rows="6" placeholder="從客戶角度描述產品優勢、材質細節與適用場景...">${product.info.description || ''}</textarea>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Section B: Variants -->
            <div id="section-b" class="edit-section">
                <div class="card">
                    <div class="card-body">
                        <div class="section-header" style="margin-bottom: 24px;">
                            <div>
                                <h3 style="font-size: 1.25rem; font-weight: 700; color: var(--text-main);">B. 商品變體 (Variants)</h3>
                                <p style="font-size: 0.85rem; color: var(--text-sub);">每個變體代表一個可購買的 SKU，例如不同顏色、規格或組數。</p>
                            </div>
                            <button class="btn btn-primary" onclick="app.showVariantModal()">
                                <i class="fas fa-plus"></i> 新增變體
                            </button>
                        </div>
                        <div style="border: 1px solid var(--border); border-radius: 12px; overflow: hidden;">
                            <table class="data-table">
                                <thead style="background: var(--bg-hover);">
                                    <tr>
                                        <th>SKU 識別碼</th>
                                        <th>顯示名稱</th>
                                        <th>規格屬性</th>
                                        <th>啟用狀態</th>
                                        <th>操作</th>
                                    </tr>
                                </thead>
                                <tbody id="variants-body">
                                    ${this.renderVariantsTable(product.variants)}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Section C: Scenarios & Pricing -->
            <div id="section-c" class="edit-section">
                <div class="card">
                    <div class="card-body">
                        <div class="section-title-box" style="margin-bottom: 24px;">
                            <h3 style="font-size: 1.25rem; font-weight: 700; color: var(--text-main);">C. 訂購情境與階梯定價</h3>
                            <p style="font-size: 0.85rem; color: var(--text-sub);">針對不同的業務需求（樣品、大宗）設定個別的價格與 MOQ 策略</p>
                        </div>
                        <div class="scenarios-grid">
                            ${this.renderScenarioCard('blank', '空白樣品', '標準庫存直發，無須印製', product.scenarios)}
                            ${this.renderScenarioCard('sample', '客製打樣', '單件產前打樣，確認印刷品質', product.scenarios)}
                            ${this.renderScenarioCard('bulk', '大宗採購', '企業大量訂製，享受階梯折扣', product.scenarios)}
                        </div>
                    </div>
                </div>
            </div>

            <!-- Section D: Printing Methods -->
            <div id="section-d" class="edit-section">
                <div class="card">
                    <div class="card-body">
                        <div class="section-header" style="margin-bottom: 24px;">
                            <div>
                                <h3 style="font-size: 1.25rem; font-weight: 700; color: var(--text-main);">D. 印製方式與限制</h3>
                                <p style="font-size: 0.85rem; color: var(--text-sub);">設定此商品支援的印刷工藝（如雷雕、網印）及其預設值</p>
                            </div>
                            <button class="btn btn-primary" onclick="app.showPrintingMethodModal()">
                                <i class="fas fa-plus"></i> 新增方式
                            </button>
                        </div>
                        <div id="printing-methods-list" style="padding: 20px; background: var(--bg); border-radius: 12px; border: 1px dashed var(--border);">
                            ${this.renderPrintingMethods(product.printing_methods)}
                        </div>
                    </div>
                </div>
            </div>

            <!-- Section E: Editor Areas -->
            <div id="section-e" class="edit-section">
                <div class="card">
                    <div class="card-body">
                        <div class="section-header" style="margin-bottom: 24px;">
                            <div>
                                <h3 style="font-size: 1.25rem; font-weight: 700; color: var(--text-main);">E. 客製化編輯器配置 (2D)</h3>
                                <p style="font-size: 0.85rem; color: var(--text-sub);">設定前端 2D 編輯器的畫布區域、座標與驗證規則</p>
                            </div>
                            <button class="btn btn-primary" onclick="app.showEditorAreaModal()">
                                <i class="fas fa-plus"></i> 新增編輯區
                            </button>
                        </div>
                        <div class="form-row" style="margin-bottom: 32px; padding: 20px; background: var(--bg-hover); border-radius: 12px;">
                            <div class="form-group" style="margin-bottom:0">
                                <label>編輯器引擎狀態</label>
                                <select id="editor-enabled" class="form-control">
                                    <option value="0">關閉 (不可客製)</option>
                                    <option value="1" selected>啟動 (2D UI Editor)</option>
                                </select>
                            </div>
                            <div class="form-group" style="margin-bottom:0">
                                <label>底板範本 ID (Template)</label>
                                <input type="text" id="template-id" class="form-control" value="TPL-001" placeholder="TPL-001">
                            </div>
                        </div>
                        
                        <h4 style="font-size: 1rem; margin-bottom: 16px; color: var(--text-main);">已配置區域 (Active Areas)</h4>
                        <div style="border: 1px solid var(--border); border-radius: 12px; overflow: hidden;">
                            <table class="data-table">
                                <thead style="background: var(--bg-hover);">
                                    <tr>
                                        <th>關鍵字 (Key)</th>
                                        <th>標籤名稱</th>
                                        <th>必填</th>
                                        <th>規則 ID</th>
                                        <th>座標範圍</th>
                                        <th>管理</th>
                                    </tr>
                                </thead>
                                <tbody id="editor-areas-body">
                                    ${this.renderEditorAreasTable(product.editor_areas)}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Section F: Assets -->
            <div id="section-f" class="edit-section">
                <div class="card">
                    <div class="card-body">
                        <div class="section-title-box" style="margin-bottom: 24px;">
                            <h3 style="font-size: 1.25rem; font-weight: 700; color: var(--text-main);">F. 多媒體資產與設計規範</h3>
                            <p style="font-size: 0.85rem; color: var(--text-sub);">管理商品展示圖、編輯器底圖及給客戶的設計指南</p>
                        </div>
                        <div class="form-row" style="margin-bottom: 24px;">
                            <div class="form-group" style="flex: 2">
                                <label>商品展示主圖 (可多選)</label>
                                <div class="upload-zone" id="product-images-zone" style="padding: 32px;">
                                    <i class="fas fa-cloud-upload-alt" style="font-size: 2.5rem; color: var(--primary); margin-bottom: 12px;"></i>
                                    <p style="font-size:0.9rem">拖放圖片至此或點擊上傳</p>
                                    <input type="file" accept="image/*" multiple style="display:none">
                                </div>
                            </div>
                            <div class="form-group" style="flex: 1">
                                <label>編輯器背景原圖</label>
                                <div class="upload-zone" id="editor-bg-zone" style="padding: 32px;">
                                    <i class="fas fa-image" style="font-size: 2.5rem; color: var(--text-muted); margin-bottom: 12px;"></i>
                                    <p style="font-size:0.8rem">1:1 背景圖</p>
                                    <input type="file" accept="image/*" style="display:none">
                                </div>
                            </div>
                        </div>
                        <div class="form-group">
                            <label>設計指南文案 (將顯示於編輯器側面)</label>
                            <textarea id="design-guidelines" class="form-control" rows="5" placeholder="例如：請使用高解析度 PNG 檔案，最小字體不小於 8pt...">${product.info.design_guidelines || ''}</textarea>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Section G: Validation -->
            <div id="section-g" class="edit-section">
                <div class="card">
                    <div class="card-body">
                        <div class="section-header" style="margin-bottom: 24px;">
                            <div>
                                <h3 style="font-size: 1.25rem; font-weight: 700; color: var(--text-main);">G. 發布前最後檢查</h3>
                                <p style="font-size: 0.85rem; color: var(--text-sub);">當商品狀態設為 Active 時，必須通過以下業務規則驗證</p>
                            </div>
                            <button class="btn btn-primary btn-lg" onclick="app.runValidation()" style="padding: 12px 24px;">
                                <i class="fas fa-rocket"></i> 啟動全面檢查
                            </button>
                        </div>
                        
                        <div class="validation-checklist" style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 32px;">
                            <div style="background: var(--bg); padding: 16px; border-radius: 12px; border: 1px solid var(--border);">
                                <h5 style="margin-bottom:12px"><i class="fas fa-list-ul"></i> 商品資料核心</h5>
                                <ul style="list-style: none; font-size: 0.85rem; line-height: 2;">
                                    <li><i class="fas fa-check-circle" style="color:var(--success)"></i> 標題與唯一 ID 配置</li>
                                    <li><i class="fas fa-check-circle" style="color:var(--success)"></i> 至少包含一個啟用的變體 (SKU)</li>
                                    <li><i class="fas fa-check-circle" style="color:var(--success)"></i> 定價規則 (Fixed/Tiered) 設定完整</li>
                                </ul>
                            </div>
                            <div style="background: var(--bg); padding: 16px; border-radius: 12px; border: 1px solid var(--border);">
                                <h5 style="margin-bottom:12px"><i class="fas fa-palette"></i> 編輯器與印刷</h5>
                                <ul style="list-style: none; font-size: 0.85rem; line-height: 2;">
                                    <li><i class="fas fa-check-circle" style="color:var(--success)"></i> 印刷方式與預設值設定</li>
                                    <li><i class="fas fa-check-circle" style="color:var(--success)"></i> 編輯器畫布座標 (x,y,w,h)</li>
                                    <li><i class="fas fa-check-circle" style="color:var(--success)"></i> 預覽圖資產完整性</li>
                                </ul>
                            </div>
                        </div>

                        <div id="validation-result" style="min-height: 100px; padding: 24px; background: var(--bg-hover); border-radius: 12px; text-align: center; border: 2px dashed var(--border);">
                            <p style="color: var(--text-muted); font-size: 0.9rem;">點擊上方「啟動全面檢查」按鈕開始校驗流程</p>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Setup upload zones
        this.setupUploadZones();

        // Auto-fetch ID for new products
        if (params.isNew) {
            this.fetchNextId();
        }
    },

    async fetchNextId() {
        const cat = document.getElementById('p-category')?.value || 'PRD';
        const res = await fetch(`/api/utils/next-id?category=${cat}`);
        const data = await res.json();
        const idInput = document.getElementById('p-id');
        if (idInput) idInput.value = data.nextId;
    },

    // =====================
    // Variants
    // =====================
    renderVariantsTable(variants) {
        if (!variants || variants.length === 0) {
            return '<tr><td colspan="5" style="text-align:center; color:var(--text-muted)">尚無變體，請點擊「新增變體」</td></tr>';
        }
        return variants.map(v => {
            let metadata = {};
            try { metadata = JSON.parse(v.metadata || '{}'); } catch (e) { }
            return `
                <tr>
                    <td><code>${v.sku}</code></td>
                    <td>${v.name}</td>
                    <td>
                        <span class="tag">${metadata.color || '-'}</span>
                        <span class="tag">${metadata.spec || '-'}</span>
                        <span class="tag">${metadata.sets ? metadata.sets + '組' : '-'}</span>
                    </td>
                    <td>${v.is_active ? '<span class="status-badge status-active">啟用</span>' : '<span class="status-badge status-draft">停用</span>'}</td>
                    <td>
                        <button class="btn btn-sm" onclick="app.editVariant(${v.id})"><i class="fas fa-edit"></i></button>
                        <button class="btn btn-sm" style="color:var(--danger)" onclick="app.deleteVariant(${v.id})"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `;
        }).join('');
    },

    showVariantModal(variant = null) {
        const isEdit = variant !== null;
        let metadata = {};
        if (isEdit && variant.metadata) {
            try { metadata = JSON.parse(variant.metadata); } catch (e) { }
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header">
                    <h3>${isEdit ? '編輯變體' : '新增變體'}</h3>
                    <button class="btn" onclick="this.closest('.modal-overlay').remove()">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>SKU *</label>
                        <input type="text" id="modal-sku" class="form-control" value="${isEdit ? variant.sku : ''}" placeholder="SKU-RED-001">
                    </div>
                    <div class="form-group">
                        <label>名稱 *</label>
                        <input type="text" id="modal-name" class="form-control" value="${isEdit ? variant.name : ''}" placeholder="奢華紅 1組">
                    </div>
                    <div class="form-row">
                        <div class="form-group" style="flex:1">
                            <label>顏色</label>
                            <input type="text" id="modal-color" class="form-control" value="${metadata.color || ''}" placeholder="紅色">
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>規格</label>
                            <input type="text" id="modal-spec" class="form-control" value="${metadata.spec || ''}" placeholder="500ml">
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>組數</label>
                            <input type="number" id="modal-sets" class="form-control" value="${metadata.sets || 1}" min="1">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="modal-active" ${!isEdit || variant.is_active ? 'checked' : ''}> 啟用此變體
                        </label>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn" onclick="this.closest('.modal-overlay').remove()">取消</button>
                    <button class="btn btn-primary" onclick="app.saveVariant(${isEdit ? variant.id : 'null'})">${isEdit ? '更新' : '新增'}</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    },

    async saveVariant(variantId) {
        const productId = document.getElementById('p-id').value;
        const data = {
            sku: document.getElementById('modal-sku').value,
            name: document.getElementById('modal-name').value,
            is_active: document.getElementById('modal-active').checked,
            metadata: {
                color: document.getElementById('modal-color').value,
                spec: document.getElementById('modal-spec').value,
                sets: parseInt(document.getElementById('modal-sets').value) || 1
            }
        };

        if (!data.sku || !data.name) {
            alert('SKU 和名稱為必填');
            return;
        }

        try {
            const url = variantId
                ? `/api/products/${productId}/variants/${variantId}`
                : `/api/products/${productId}/variants`;
            const method = variantId ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            const result = await res.json();
            if (result.error) {
                alert(result.error);
                return;
            }

            document.querySelector('.modal-overlay').remove();
            // Refresh variants
            const variantsRes = await fetch(`/api/products/${productId}/variants`);
            const variants = await variantsRes.json();
            document.getElementById('variants-body').innerHTML = this.renderVariantsTable(variants);
            this.currentProduct.variants = variants;
        } catch (e) {
            alert('儲存失敗: ' + e.message);
        }
    },

    async editVariant(variantId) {
        const variant = this.currentProduct.variants.find(v => v.id === variantId);
        if (variant) this.showVariantModal(variant);
    },

    async deleteVariant(variantId) {
        if (!confirm('確定要刪除此變體?')) return;
        const productId = document.getElementById('p-id').value;

        try {
            await fetch(`/api/products/${productId}/variants/${variantId}`, { method: 'DELETE' });
            const variantsRes = await fetch(`/api/products/${productId}/variants`);
            const variants = await variantsRes.json();
            document.getElementById('variants-body').innerHTML = this.renderVariantsTable(variants);
            this.currentProduct.variants = variants;
        } catch (e) {
            alert('刪除失敗');
        }
    },

    // =====================
    // Scenarios
    // =====================
    renderScenarioCard(type, title, desc, scenarios) {
        const scenario = scenarios.find(s => s.type === type) || { is_enabled: 0, pricing_model: 'fixed', moq: 1, unit_price: 0 };
        let tiers = [];
        try { tiers = JSON.parse(scenario.tiers || '[]'); } catch (e) { }

        return `
            <div class="scenario-card ${scenario.is_enabled ? 'enabled' : ''}" id="scenario-${type}">
                <div class="scenario-header">
                    <h4>${title}</h4>
                    <label class="switch">
                        <input type="checkbox" id="scenario-${type}-enabled" ${scenario.is_enabled ? 'checked' : ''} onchange="app.toggleScenario('${type}')">
                        <span class="slider"></span>
                    </label>
                </div>
                <p class="scenario-desc">${desc}</p>
                <div class="scenario-fields" style="${scenario.is_enabled ? '' : 'opacity:0.5; pointer-events:none'}">
                    <div class="form-group">
                        <label>價格模型</label>
                        <select id="scenario-${type}-model" class="form-control" onchange="app.updatePricingUI('${type}')">
                            <option value="fixed" ${scenario.pricing_model === 'fixed' ? 'selected' : ''}>固定價格 (Fixed)</option>
                            <option value="tiered" ${scenario.pricing_model === 'tiered' ? 'selected' : ''}>階梯價格 (Tiered)</option>
                            <option value="quote_only" ${scenario.pricing_model === 'quote_only' ? 'selected' : ''}>僅供詢價 (Quote Only)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>最低訂購量 (MOQ)</label>
                        <input type="number" id="scenario-${type}-moq" class="form-control" value="${scenario.moq || 1}" min="1">
                    </div>
                    <div id="scenario-${type}-fixed-price" class="form-group" ${scenario.pricing_model !== 'fixed' ? 'style="display:none"' : ''}>
                        <label>單價 (元)</label>
                        <input type="number" id="scenario-${type}-unit-price" class="form-control" value="${scenario.unit_price || 0}" min="0">
                    </div>
                    <div id="scenario-${type}-tiered-price" ${scenario.pricing_model !== 'tiered' ? 'style="display:none"' : ''}>
                        <label>階梯價格</label>
                        <div id="scenario-${type}-tiers">
                            ${tiers.length > 0 ? tiers.map((t, i) => `
                                <div class="tier-row">
                                    <input type="number" class="form-control tier-qty" value="${t.qty}" placeholder="數量" style="width:80px">
                                    <span>起 @</span>
                                    <input type="number" class="form-control tier-price" value="${t.price}" placeholder="單價" style="width:100px">
                                    <button class="btn btn-sm" onclick="this.parentElement.remove()">✕</button>
                                </div>
                            `).join('') : '<p style="color:var(--text-muted)">尚未設定階梯</p>'}
                        </div>
                        <button class="btn btn-sm" onclick="app.addTier('${type}')"><i class="fas fa-plus"></i> 新增階梯</button>
                    </div>
                    <div id="scenario-${type}-quote" class="form-group" ${scenario.pricing_model !== 'quote_only' ? 'style="display:none"' : ''}>
                        <label>詢價說明</label>
                        <textarea id="scenario-${type}-quote-instruction" class="form-control" rows="2" placeholder="請描述詢價流程...">${scenario.quote_instruction || ''}</textarea>
                    </div>
                    ${type === 'sample' ? `
                        <div class="form-row">
                            <div class="form-group" style="flex:1">
                                <label>打樣費</label>
                                <input type="number" id="scenario-${type}-sampling-fee" class="form-control" value="${scenario.sampling_fee || 0}" min="0">
                            </div>
                            <div class="form-group" style="flex:1">
                                <label>開版費</label>
                                <input type="number" id="scenario-${type}-setup-fee" class="form-control" value="${scenario.setup_fee || 0}" min="0">
                            </div>
                        </div>
                    ` : ''}
                    <div class="form-group">
                        <label>預估交期 (天)</label>
                        <input type="number" id="scenario-${type}-delivery" class="form-control" value="${scenario.delivery_days || 7}" min="1">
                    </div>
                </div>
            </div>
        `;
    },

    toggleScenario(type) {
        const enabled = document.getElementById(`scenario-${type}-enabled`).checked;
        const card = document.getElementById(`scenario-${type}`);
        const fields = card.querySelector('.scenario-fields');

        if (enabled) {
            card.classList.add('enabled');
            fields.style.opacity = '1';
            fields.style.pointerEvents = 'auto';
        } else {
            card.classList.remove('enabled');
            fields.style.opacity = '0.5';
            fields.style.pointerEvents = 'none';
        }
    },

    updatePricingUI(type) {
        const model = document.getElementById(`scenario-${type}-model`).value;
        document.getElementById(`scenario-${type}-fixed-price`).style.display = model === 'fixed' ? 'block' : 'none';
        document.getElementById(`scenario-${type}-tiered-price`).style.display = model === 'tiered' ? 'block' : 'none';
        document.getElementById(`scenario-${type}-quote`).style.display = model === 'quote_only' ? 'block' : 'none';
    },

    addTier(type) {
        const container = document.getElementById(`scenario-${type}-tiers`);
        const emptyMsg = container.querySelector('p');
        if (emptyMsg) emptyMsg.remove();

        const row = document.createElement('div');
        row.className = 'tier-row';
        row.innerHTML = `
            <input type="number" class="form-control tier-qty" placeholder="數量" style="width:80px">
            <span>起 @</span>
            <input type="number" class="form-control tier-price" placeholder="單價" style="width:100px">
            <button class="btn btn-sm" onclick="this.parentElement.remove()">✕</button>
        `;
        container.appendChild(row);
    },

    collectScenarioData(type) {
        const data = {
            type,
            is_enabled: document.getElementById(`scenario-${type}-enabled`).checked,
            pricing_model: document.getElementById(`scenario-${type}-model`).value,
            moq: parseInt(document.getElementById(`scenario-${type}-moq`).value) || 1,
            unit_price: parseFloat(document.getElementById(`scenario-${type}-unit-price`)?.value) || 0,
            delivery_days: parseInt(document.getElementById(`scenario-${type}-delivery`).value) || 7,
            quote_instruction: document.getElementById(`scenario-${type}-quote-instruction`)?.value || ''
        };

        // Collect tiers
        const tierRows = document.querySelectorAll(`#scenario-${type}-tiers .tier-row`);
        data.tiers = Array.from(tierRows).map(row => ({
            qty: parseInt(row.querySelector('.tier-qty').value) || 0,
            price: parseFloat(row.querySelector('.tier-price').value) || 0
        })).filter(t => t.qty > 0);

        // Sample specific fields
        if (type === 'sample') {
            data.sampling_fee = parseFloat(document.getElementById(`scenario-${type}-sampling-fee`)?.value) || 0;
            data.setup_fee = parseFloat(document.getElementById(`scenario-${type}-setup-fee`)?.value) || 0;
        }

        return data;
    },

    // =====================
    // Printing Methods
    // =====================
    renderPrintingMethods(methods) {
        if (!methods || methods.length === 0) {
            return '<p style="color:var(--text-muted)">尚未設定印製方式</p>';
        }
        return `
            <div class="printing-methods-grid">
                ${methods.map(m => `
                    <div class="printing-method-item ${m.is_default ? 'default' : ''}">
                        <span>${m.method_name}</span>
                        ${m.is_default ? '<span class="tag">預設</span>' : ''}
                        <button class="btn btn-sm" onclick="app.deletePrintingMethod(${m.id})"><i class="fas fa-times"></i></button>
                    </div>
                `).join('')}
            </div>
        `;
    },

    showPrintingMethodModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header">
                    <h3>新增印製方式</h3>
                    <button class="btn" onclick="this.closest('.modal-overlay').remove()">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>印製方式名稱</label>
                        <input type="text" id="modal-method-name" class="form-control" placeholder="例如：雷射雕刻">
                    </div>
                    <div class="form-group">
                        <label><input type="checkbox" id="modal-method-default"> 設為預設</label>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn" onclick="this.closest('.modal-overlay').remove()">取消</button>
                    <button class="btn btn-primary" onclick="app.savePrintingMethod()">新增</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    },

    async savePrintingMethod() {
        const productId = document.getElementById('p-id').value;
        const data = {
            method_name: document.getElementById('modal-method-name').value,
            is_default: document.getElementById('modal-method-default').checked
        };

        if (!data.method_name) {
            alert('請輸入印製方式名稱');
            return;
        }

        try {
            await fetch(`/api/products/${productId}/printing-methods`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            document.querySelector('.modal-overlay').remove();

            const res = await fetch(`/api/products/${productId}/printing-methods`);
            const methods = await res.json();
            document.getElementById('printing-methods-list').innerHTML = this.renderPrintingMethods(methods);
        } catch (e) {
            alert('新增失敗');
        }
    },

    async deletePrintingMethod(methodId) {
        const productId = document.getElementById('p-id').value;
        try {
            await fetch(`/api/products/${productId}/printing-methods/${methodId}`, { method: 'DELETE' });
            const res = await fetch(`/api/products/${productId}/printing-methods`);
            const methods = await res.json();
            document.getElementById('printing-methods-list').innerHTML = this.renderPrintingMethods(methods);
        } catch (e) {
            alert('刪除失敗');
        }
    },

    // =====================
    // Editor Areas
    // =====================
    renderEditorAreasTable(areas) {
        if (!areas || areas.length === 0) {
            return '<tr><td colspan="6" style="text-align:center; color:var(--text-muted)">尚無配置區域</td></tr>';
        }
        return areas.map(a => {
            let geo = {};
            try { geo = JSON.parse(a.geometry || '{}'); } catch (e) { }
            return `
                <tr>
                    <td><code>${a.area_key}</code></td>
                    <td>${a.display_name}</td>
                    <td>${a.is_required ? '<span class="status-badge status-active">是</span>' : '否'}</td>
                    <td><code>${a.ruleset_id || '-'}</code></td>
                    <td>${geo.x || 0}, ${geo.y || 0}, ${geo.w || 0}, ${geo.h || 0}</td>
                    <td>
                        <button class="btn btn-sm" onclick="app.editEditorArea(${a.id})"><i class="fas fa-edit"></i></button>
                        <button class="btn btn-sm" style="color:var(--danger)" onclick="app.deleteEditorArea(${a.id})"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `;
        }).join('');
    },

    showEditorAreaModal(area = null) {
        const isEdit = area !== null;
        let geo = {};
        if (isEdit && area.geometry) {
            try { geo = JSON.parse(area.geometry); } catch (e) { }
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header">
                    <h3>${isEdit ? '編輯' : '新增'}編輯區域</h3>
                    <button class="btn" onclick="this.closest('.modal-overlay').remove()">✕</button>
                </div>
                <div class="modal-body">
                    <div class="form-row">
                        <div class="form-group" style="flex:1">
                            <label>區域 Key *</label>
                            <input type="text" id="modal-area-key" class="form-control" value="${isEdit ? area.area_key : ''}" placeholder="bottle_A1">
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>顯示名稱 *</label>
                            <input type="text" id="modal-area-name" class="form-control" value="${isEdit ? area.display_name : ''}" placeholder="瓶身正面">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Ruleset ID</label>
                        <input type="text" id="modal-area-ruleset" class="form-control" value="${isEdit ? area.ruleset_id || '' : ''}" placeholder="RULESET-001">
                    </div>
                    <div class="form-row">
                        <div class="form-group" style="flex:1">
                            <label>X</label>
                            <input type="number" id="modal-geo-x" class="form-control" value="${geo.x || 0}">
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>Y</label>
                            <input type="number" id="modal-geo-y" class="form-control" value="${geo.y || 0}">
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>W</label>
                            <input type="number" id="modal-geo-w" class="form-control" value="${geo.w || 100}">
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>H</label>
                            <input type="number" id="modal-geo-h" class="form-control" value="${geo.h || 100}">
                        </div>
                    </div>
                    <div class="form-group">
                        <label><input type="checkbox" id="modal-area-required" ${isEdit && area.is_required ? 'checked' : ''}> 此區域為必填</label>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn" onclick="this.closest('.modal-overlay').remove()">取消</button>
                    <button class="btn btn-primary" onclick="app.saveEditorArea(${isEdit ? area.id : 'null'})">${isEdit ? '更新' : '新增'}</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    },

    async saveEditorArea(areaId) {
        const productId = document.getElementById('p-id').value;
        const data = {
            area_key: document.getElementById('modal-area-key').value,
            display_name: document.getElementById('modal-area-name').value,
            ruleset_id: document.getElementById('modal-area-ruleset').value,
            is_required: document.getElementById('modal-area-required').checked,
            geometry: {
                x: parseInt(document.getElementById('modal-geo-x').value) || 0,
                y: parseInt(document.getElementById('modal-geo-y').value) || 0,
                w: parseInt(document.getElementById('modal-geo-w').value) || 100,
                h: parseInt(document.getElementById('modal-geo-h').value) || 100
            }
        };

        if (!data.area_key || !data.display_name) {
            alert('區域 Key 和顯示名稱為必填');
            return;
        }

        try {
            const url = areaId
                ? `/api/products/${productId}/editor-areas/${areaId}`
                : `/api/products/${productId}/editor-areas`;
            const method = areaId ? 'PUT' : 'POST';

            await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            document.querySelector('.modal-overlay').remove();
            const res = await fetch(`/api/products/${productId}/editor-areas`);
            const areas = await res.json();
            document.getElementById('editor-areas-body').innerHTML = this.renderEditorAreasTable(areas);
            this.currentProduct.editor_areas = areas;
        } catch (e) {
            alert('儲存失敗');
        }
    },

    async editEditorArea(areaId) {
        const area = this.currentProduct.editor_areas.find(a => a.id === areaId);
        if (area) this.showEditorAreaModal(area);
    },

    async deleteEditorArea(areaId) {
        if (!confirm('確定要刪除此編輯區域?')) return;
        const productId = document.getElementById('p-id').value;

        try {
            await fetch(`/api/products/${productId}/editor-areas/${areaId}`, { method: 'DELETE' });
            const res = await fetch(`/api/products/${productId}/editor-areas`);
            const areas = await res.json();
            document.getElementById('editor-areas-body').innerHTML = this.renderEditorAreasTable(areas);
            this.currentProduct.editor_areas = areas;
        } catch (e) {
            alert('刪除失敗');
        }
    },

    // =====================
    // Validation
    // =====================
    async runValidation() {
        const productId = document.getElementById('p-id').value;
        if (!productId) {
            alert('請先儲存商品');
            return;
        }

        const container = document.getElementById('validation-result');
        container.innerHTML = '<p><i class="fas fa-spinner fa-spin"></i> 檢查中...</p>';

        try {
            const res = await fetch(`/api/products/${productId}/validate`);
            const result = await res.json();

            if (result.valid) {
                container.innerHTML = `
                    <div class="validation-success">
                        <i class="fas fa-check-circle"></i>
                        <span>所有檢查項目通過！商品可以發布。</span>
                    </div>
                `;
            } else {
                container.innerHTML = `
                    <div class="validation-failed">
                        <div class="validation-header">
                            <i class="fas fa-exclamation-triangle"></i>
                            <span>檢查未通過，請修正以下問題：</span>
                        </div>
                        <ul class="validation-errors">
                            ${result.errors.map(e => `<li><code>${e.code}</code> ${e.message}</li>`).join('')}
                        </ul>
                        ${result.warnings.length > 0 ? `
                            <div class="validation-warnings">
                                <strong>警告：</strong>
                                <ul>
                                    ${result.warnings.map(w => `<li><code>${w.code}</code> ${w.message}</li>`).join('')}
                                </ul>
                            </div>
                        ` : ''}
                    </div>
                `;
            }
        } catch (e) {
            container.innerHTML = `<p style="color:var(--danger)">檢查失敗: ${e.message}</p>`;
        }
    },

    // =====================
    // Upload Zones
    // =====================
    setupUploadZones() {
        document.querySelectorAll('.upload-zone').forEach(zone => {
            const input = zone.querySelector('input[type="file"]');
            zone.addEventListener('click', () => input.click());
            zone.addEventListener('dragover', e => {
                e.preventDefault();
                zone.classList.add('dragover');
            });
            zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
            zone.addEventListener('drop', e => {
                e.preventDefault();
                zone.classList.remove('dragover');
                // TODO: Handle file upload
                console.log('Files dropped:', e.dataTransfer.files);
            });
            input.addEventListener('change', () => {
                // TODO: Handle file upload
                console.log('Files selected:', input.files);
            });
        });
    },

    // =====================
    // Save Product
    // =====================
    async saveProduct() {
        const productId = document.getElementById('p-id').value;
        const isNew = !this.currentProduct?.info?.id;

        // Basic info
        const basicData = {
            id: productId,
            title: document.getElementById('p-title').value,
            status: document.getElementById('p-status').value,
            subtitle: document.getElementById('p-subtitle').value,
            description: document.getElementById('p-desc').value,
            category_id: document.getElementById('p-category').value,
            design_guidelines: document.getElementById('design-guidelines').value
        };

        if (!basicData.title) {
            alert('商品名稱為必填');
            return;
        }

        try {
            // Save basic info
            if (isNew) {
                const res = await fetch('/api/products', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(basicData)
                });
                const result = await res.json();
                if (result.error) {
                    alert(result.error);
                    return;
                }
            } else {
                await fetch(`/api/products/${productId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(basicData)
                });
            }

            // Save scenarios
            const scenarios = ['blank', 'sample', 'bulk'].map(type => this.collectScenarioData(type));
            await fetch(`/api/products/${productId}/scenarios/batch`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ scenarios })
            });

            alert('儲存成功！');
            this.navigate('products');
        } catch (e) {
            alert('儲存失敗: ' + e.message);
        }
    },

    switchTab(e) {
        const target = e.target.getAttribute('data-target');
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        e.target.classList.add('active');

        document.querySelectorAll('.edit-section').forEach(s => s.classList.remove('active'));
        document.getElementById(target).classList.add('active');
    },

    // =====================
    // Dashboard
    // =====================
    renderDashboard() {
        this.view.innerHTML = `
            <h1 class="page-title">數據總覽</h1>
            <div class="stats-grid">
                <div class="stat-card" onclick="app.navigate('placeholder-sales')">
                    <div class="stat-icon" style="background:var(--gradient-1)">
                        <i class="fas fa-dollar-sign"></i>
                    </div>
                    <div class="stat-info">
                        <div class="stat-value">$245,000</div>
                        <div class="stat-label">累積銷售額</div>
                        <div class="stat-change positive">+12% vs 上月</div>
                    </div>
                </div>
                <div class="stat-card" onclick="app.navigate('orders')">
                    <div class="stat-icon" style="background:var(--gradient-2)">
                        <i class="fas fa-shopping-cart"></i>
                    </div>
                    <div class="stat-info">
                        <div class="stat-value">14</div>
                        <div class="stat-label">待處理訂單</div>
                        <div class="stat-change warning">需加快進度</div>
                    </div>
                </div>
                <div class="stat-card" onclick="app.navigate('products')">
                    <div class="stat-icon" style="background:linear-gradient(135deg, #447eb5, #1b1464)">
                        <i class="fas fa-box"></i>
                    </div>
                    <div class="stat-info">
                        <div class="stat-value">156</div>
                        <div class="stat-label">商品數</div>
                        <div class="stat-change neutral">85 個已發布</div>
                    </div>
                </div>
                <div class="stat-card" onclick="app.navigate('members')">
                    <div class="stat-icon" style="background:linear-gradient(135deg, #98d223, #43e97b)">
                        <i class="fas fa-users"></i>
                    </div>
                    <div class="stat-info">
                        <div class="stat-value">1,208</div>
                        <div class="stat-label">會員數</div>
                        <div class="stat-change positive">+5.2% 本周</div>
                    </div>
                </div>
                <div class="stat-card" onclick="app.navigate('placeholder-avg')">
                    <div class="stat-icon" style="background:linear-gradient(135deg, #f6d365, #fda085)">
                        <i class="fas fa-chart-line"></i>
                    </div>
                    <div class="stat-info">
                        <div class="stat-value">$1,580</div>
                        <div class="stat-label">平均客單價</div>
                        <div class="stat-change positive">+3.1% 穩定增長</div>
                    </div>
                </div>
            </div>
            <div class="card">
                <div class="card-body">
                    <h3 style="margin-bottom: 24px; font-weight: 700; color: var(--text-main);">週銷售趨勢分析</h3>
                    <div class="chart-container">
                        ${[30, 50, 45, 80, 60, 90, 100].map((h, i) => `
                            <div class="chart-bar" style="height:${h}%">
                                <span class="chart-label">${['一', '二', '三', '四', '五', '六', '日'][i]}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    },

    renderPlaceholder(title) {
        this.view.innerHTML = `
            <div class="placeholder-page" style="text-align:center; padding: 100px 20px;">
                <i class="fas fa-tools" style="font-size: 4rem; color: var(--border); margin-bottom: 24px;"></i>
                <h1 class="page-title">${title}</h1>
                <p style="color:var(--text-sub); max-width: 500px; margin: 0 auto 32px;">
                    該模組目前正在開發中，我們將在下個版本中整合更詳細的數據圖表與分析報告。
                </p>
                <button class="btn btn-primary" onclick="app.navigate('dashboard')">返回總覽</button>
            </div>
        `;
    },


    // =====================
    // Orders (Phase 3)
    // =====================
    async renderOrders() {
        this.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">訂單管理</h1>
                <div class="filter-group">
                    <select id="order-status-filter" class="form-control" onchange="app.filterOrders()">
                        <option value="">全部狀態</option>
                        <option value="pending">待處理</option>
                        <option value="confirmed">已確認</option>
                        <option value="in_production">生產中</option>
                        <option value="completed">已完成</option>
                        <option value="shipped">已出貨</option>
                        <option value="cancelled">已取消</option>
                    </select>
                    <input type="text" id="order-search" class="form-control" placeholder="搜尋訂單編號..." onkeyup="app.filterOrders()">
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
        this.loadOrders();
    },

    async loadOrders() {
        const status = document.getElementById('order-status-filter')?.value || '';
        const search = document.getElementById('order-search')?.value || '';
        let url = '/api/orders?';
        if (status) url += `status=${status}&`;
        if (search) url += `search=${encodeURIComponent(search)}`;

        const res = await fetch(url);
        const orders = await res.json();
        const tbody = document.getElementById('orders-body');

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
                    <button class="btn btn-sm" onclick="app.viewOrder('${o.id}')"><i class="fas fa-eye"></i></button>
                    <button class="btn btn-sm" onclick="app.showOrderStatusModal('${o.id}', '${o.status}')"><i class="fas fa-exchange-alt"></i></button>
                </td>
            </tr>
        `).join('');
    },

    filterOrders() { this.loadOrders(); },

    getOrderStatusLabel(s) {
        const m = { pending: '待處理', confirmed: '已確認', in_production: '生產中', completed: '已完成', shipped: '已出貨', cancelled: '已取消' };
        return m[s] || s;
    },

    async viewOrder(id) {
        const res = await fetch(`/api/orders/${id}`);
        const o = await res.json();

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal" style="max-width:600px">
                <div class="modal-header">
                    <h3>訂單詳情 - ${o.order_number}</h3>
                    <button class="btn" onclick="this.closest('.modal-overlay').remove()">✕</button>
                </div>
                <div class="modal-body">
                    <div class="order-info-grid">
                        <div><strong>狀態</strong><br><span class="status-badge status-${o.status}">${this.getOrderStatusLabel(o.status)}</span></div>
                        <div><strong>客戶</strong><br>${o.company_name || '-'}</div>
                        <div><strong>商品</strong><br>${o.product_title || '-'}</div>
                        <div><strong>情境</strong><br>${o.scenario_type}</div>
                        <div><strong>數量</strong><br>${o.quantity}</div>
                        <div><strong>總金額</strong><br>$${(o.total_price || 0).toLocaleString()}</div>
                    </div>
                    ${o.notes ? `<div class="form-group"><strong>備註</strong><p>${o.notes}</p></div>` : ''}
                    <h4 style="margin-top:20px">狀態歷史</h4>
                    <ul class="status-history">
                        ${(o.status_history || []).map(h => `<li><span class="status-badge status-${h.status}">${this.getOrderStatusLabel(h.status)}</span> ${new Date(h.created_at).toLocaleString()} - ${h.changed_by}</li>`).join('')}
                    </ul>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    },

    showOrderStatusModal(id, current) {
        const statuses = ['pending', 'confirmed', 'in_production', 'completed', 'shipped', 'cancelled'];
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header"><h3>變更訂單狀態</h3><button class="btn" onclick="this.closest('.modal-overlay').remove()">✕</button></div>
                <div class="modal-body">
                    <div class="form-group"><label>新狀態</label>
                        <select id="new-status" class="form-control">${statuses.map(s => `<option value="${s}" ${s === current ? 'selected' : ''}>${this.getOrderStatusLabel(s)}</option>`).join('')}</select>
                    </div>
                    <div class="form-group"><label>備註</label><input id="status-note" class="form-control" placeholder="變更原因"></div>
                </div>
                <div class="modal-footer"><button class="btn" onclick="this.closest('.modal-overlay').remove()">取消</button><button class="btn btn-primary" onclick="app.updateOrderStatus('${id}')">確認變更</button></div>
            </div>
        `;
        document.body.appendChild(modal);
    },

    async updateOrderStatus(id) {
        const status = document.getElementById('new-status').value;
        const notes = document.getElementById('status-note').value;
        await fetch(`/api/orders/${id}/status`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, notes, changed_by: 'admin' }) });
        document.querySelector('.modal-overlay').remove();
        this.loadOrders();
    },

    // =====================
    // Members (Phase 3)
    // =====================
    async renderMembers() {
        this.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">會員管理</h1>
                <div style="display:flex;gap:12px">
                    <input type="text" id="member-search" class="form-control" placeholder="搜尋公司/聯絡人..." onkeyup="app.loadMembers()">
                    <button class="btn btn-primary" onclick="app.showMemberModal()"><i class="fas fa-plus"></i> 新增會員</button>
                </div>
            </div>
            <div class="card">
                <table class="data-table">
                    <thead><tr><th>ID</th><th>公司名稱</th><th>聯絡人</th><th>Email</th><th>電話</th><th>狀態</th><th>操作</th></tr></thead>
                    <tbody id="members-body"><tr><td colspan="7">載入中...</td></tr></tbody>
                </table>
            </div>
        `;
        this.loadMembers();
    },

    async loadMembers() {
        const search = document.getElementById('member-search')?.value || '';
        const res = await fetch(`/api/members?search=${encodeURIComponent(search)}`);
        const members = await res.json();
        const tbody = document.getElementById('members-body');

        if (members.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center">目前無會員</td></tr>';
            return;
        }

        tbody.innerHTML = members.map(m => `
            <tr>
                <td><code>${m.id}</code></td>
                <td>${m.company_name || '-'}</td>
                <td>${m.contact_name || '-'}</td>
                <td>${m.email || '-'}</td>
                <td>${m.phone || '-'}</td>
                <td><span class="status-badge status-${m.status}">${m.status === 'active' ? '啟用' : '停用'}</span></td>
                <td>
                    <button class="btn btn-sm" onclick="app.showMemberModal('${m.id}')"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-sm" style="color:var(--danger)" onclick="app.deleteMember('${m.id}')"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `).join('');
    },

    async showMemberModal(id = null) {
        let m = { company_name: '', contact_name: '', email: '', phone: '', address: '', tax_id: '', notes: '', status: 'active' };
        if (id) {
            const res = await fetch(`/api/members/${id}`);
            m = await res.json();
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header"><h3>${id ? '編輯' : '新增'}會員</h3><button class="btn" onclick="this.closest('.modal-overlay').remove()">✕</button></div>
                <div class="modal-body">
                    <div class="form-group"><label>公司名稱 *</label><input id="m-company" class="form-control" value="${m.company_name || ''}"></div>
                    <div class="form-row">
                        <div class="form-group" style="flex:1"><label>聯絡人</label><input id="m-contact" class="form-control" value="${m.contact_name || ''}"></div>
                        <div class="form-group" style="flex:1"><label>電話</label><input id="m-phone" class="form-control" value="${m.phone || ''}"></div>
                    </div>
                    <div class="form-group"><label>Email *</label><input id="m-email" class="form-control" type="email" value="${m.email || ''}"></div>
                    <div class="form-row">
                        <div class="form-group" style="flex:1"><label>統一編號</label><input id="m-taxid" class="form-control" value="${m.tax_id || ''}"></div>
                        <div class="form-group" style="flex:1"><label>狀態</label><select id="m-status" class="form-control"><option value="active" ${m.status === 'active' ? 'selected' : ''}>啟用</option><option value="inactive" ${m.status === 'inactive' ? 'selected' : ''}>停用</option></select></div>
                    </div>
                    <div class="form-group"><label>地址</label><input id="m-address" class="form-control" value="${m.address || ''}"></div>
                    <div class="form-group"><label>備註</label><textarea id="m-notes" class="form-control" rows="2">${m.notes || ''}</textarea></div>
                </div>
                <div class="modal-footer"><button class="btn" onclick="this.closest('.modal-overlay').remove()">取消</button><button class="btn btn-primary" onclick="app.saveMember(${id ? `'${id}'` : 'null'})">${id ? '更新' : '新增'}</button></div>
            </div>
        `;
        document.body.appendChild(modal);
    },

    async saveMember(id) {
        const data = {
            company_name: document.getElementById('m-company').value,
            contact_name: document.getElementById('m-contact').value,
            email: document.getElementById('m-email').value,
            phone: document.getElementById('m-phone').value,
            address: document.getElementById('m-address').value,
            tax_id: document.getElementById('m-taxid').value,
            notes: document.getElementById('m-notes').value,
            status: document.getElementById('m-status').value
        };
        if (!data.company_name || !data.email) { alert('公司名稱和 Email 為必填'); return; }

        const url = id ? `/api/members/${id}` : '/api/members';
        const method = id ? 'PUT' : 'POST';
        const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        const result = await res.json();
        if (result.error) { alert(result.error); return; }
        document.querySelector('.modal-overlay').remove();
        this.loadMembers();
    },

    async deleteMember(id) {
        if (!confirm('確定要刪除此會員?')) return;
        await fetch(`/api/members/${id}`, { method: 'DELETE' });
        this.loadMembers();
    },

    // =====================
    // Import Center (Phase 3)
    // =====================
    // =====================
    // Import Modal (Phase 3 Integrated)
    // =====================
    showImportModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.id = 'import-modal';
        modal.innerHTML = `
            <div class="modal" style="max-width: 900px; width: 90%;">
                <div class="modal-header">
                    <h3>批次匯入商品</h3>
                    <button class="btn" onclick="this.closest('.modal-overlay').remove()">✕</button>
                </div>
                <div class="modal-body">
                    <div class="card" style="background:var(--bg); border:1px dashed var(--border)">
                        <h4 style="margin-top:0">1. 上傳 CSV 或 Excel 檔案</h4>
                        <p class="section-desc" style="font-size:0.85rem">支援 Full Bundle 格式範本，系統將自動識別商品與變體資料。</p>
                        <div class="upload-zone" id="import-zone" onclick="document.getElementById('import-file').click()" style="padding:20px">
                            <i class="fas fa-cloud-upload-alt" style="font-size:2.5rem;color:var(--primary);margin-bottom:10px"></i>
                            <p>點擊或拖放檔案至此 (.csv, .xlsx)</p>
                            <input type="file" id="import-file" accept=".csv, .xlsx, .xls" style="display:none" onchange="app.previewImport(this.files[0])">
                        </div>
                    </div>

                    <div id="import-preview" style="display:none; margin-top:20px">
                        <div class="section-header" style="justify-content:space-between">
                            <h4>2. 預覽與確認</h4>
                            <button class="btn btn-primary btn-sm" onclick="app.applyImport()">
                                <i class="fas fa-check"></i> 確認匯入
                            </button>
                        </div>
                        <div id="preview-stats" style="margin-bottom:12px; font-size:0.9rem"></div>
                        <div style="max-height: 250px; overflow: auto; border: 1px solid var(--border); border-radius: 8px;">
                            <table class="data-table" id="preview-table" style="font-size:0.85rem"></table>
                        </div>
                    </div>

                    <div style="margin-top:20px">
                        <h4>最近匯入紀錄</h4>
                        <div style="max-height: 150px; overflow: auto;">
                            <table class="data-table" style="font-size:0.85rem">
                                <thead><tr><th>檔案</th><th>成功/失敗</th><th>時間</th></tr></thead>
                                <tbody id="import-history"><tr><td colspan="3">載入中...</td></tr></tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        this.loadImportHistory();
    },

    async loadImportHistory() {
        const res = await fetch('/api/import/history');
        const history = await res.json();
        const tbody = document.getElementById('import-history');
        if (!tbody) return;

        if (history.length === 0) {
            tbody.innerHTML = '<tr><td colspan="3" style="text-align:center">目前無紀錄</td></tr>';
            return;
        }
        tbody.innerHTML = history.map(h => `
            <tr>
                <td title="${h.file_name}">${h.file_name.length > 20 ? h.file_name.slice(0, 17) + '...' : h.file_name}</td>
                <td><span style="color:var(--success)">${h.success_count}</span> / <span style="color:var(--danger)">${h.error_count}</span></td>
                <td style="font-size:0.75rem">${new Date(h.created_at).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
            </tr>
        `).join('');
    },

    importData: null,

    async previewImport(file) {
        if (!file) return;
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch('/api/import/preview', { method: 'POST', body: formData });
        const data = await res.json();

        if (data.error) { alert(data.error); return; }

        this.importData = data;
        const previewEl = document.getElementById('import-preview');
        if (previewEl) previewEl.style.display = 'block';

        const statsEl = document.getElementById('preview-stats');
        if (statsEl) {
            statsEl.innerHTML = `
                <div style="display:flex;gap:15px; background:var(--bg-lighter); padding:8px 12px; border-radius:6px">
                    <span>總共: <strong>${data.total_rows}</strong></span>
                    <span style="color:var(--success)">就緒: <strong>${data.valid_count}</strong></span>
                    <span style="color:var(--danger)">異常: <strong>${data.error_count}</strong></span>
                </div>
            `;
        }

        const table = document.getElementById('preview-table');
        if (!table) return;
        const cols = data.columns || [];
        table.innerHTML = `
            <thead style="position:sticky; top:0; background:var(--bg-card)">
                <tr><th>#</th><th>狀態</th>${cols.map(c => `<th>${c}</th>`).join('')}</tr>
            </thead>
            <tbody>
                ${data.preview.map(r => `
                    <tr style="${r.valid ? '' : 'background:rgba(239,68,68,0.1)'}">
                        <td>${r.row_number}</td>
                        <td>${r.valid ? '<i class="fas fa-check-circle" style="color:var(--success)"></i>' : '<i class="fas fa-exclamation-circle" style="color:var(--danger)"></i>'}</td>
                        ${cols.map(c => `<td>${r.data[c] || ''}</td>`).join('')}
                    </tr>
                `).join('')}
            </tbody>
        `;
    },

    async applyImport() {
        if (!this.importData || !this.importData.preview) { alert('請先選取檔案'); return; }
        const validRows = this.importData.preview.filter(r => r.valid).map(r => r.data);
        if (validRows.length === 0) { alert('清單中沒有有效的資料可供匯入'); return; }

        try {
            const res = await fetch('/api/import/apply', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    rows: validRows,
                    file_name: this.importData.file_name,
                    file_type: this.importData.file_type
                })
            });
            const result = await res.json();
            alert(`匯入作業成功！\n- 成功匯入: ${result.success_count} 筆\n- 略過/錯誤: ${result.error_count} 筆`);

            const previewEl = document.getElementById('import-preview');
            if (previewEl) previewEl.style.display = 'none';
            this.loadImportHistory();
            this.renderProductList();
        } catch (e) {
            alert('匯入過程發生意外錯誤');
            console.error(e);
        }
    },

    // =====================
    // UI Editor (Design Center)
    // =====================
    renderUIEditor() {
        this.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">UI 視覺修改中心</h1>
                <button class="btn btn-primary" onclick="app.saveDesignToIDE()">
                    <i class="fas fa-save"></i> 儲存並同步到 IDE
                </button>
            </div>

            <div class="scenarios-grid">
                <!-- Logo Management -->
                <div class="card" style="grid-column: span 2">
                    <div class="card-header" onclick="app.toggleCard(this)">
                        <h3>品牌識別管理</h3>
                    </div>
                    <div class="card-body">
                        <p class="section-desc">更換或調整左側導覽欄的 Logo。</p>
                    
                    <div class="form-row">
                        <div class="form-group" style="flex:1">
                            <label>Logo 文字圖項 (logo-text.svg) <button class="btn btn-sm btn-danger" onclick="app.deleteLogo('text')" style="float:right; padding:2px 8px; font-size:10px">刪除</button></label>
                            <div class="upload-zone" id="logo-upload-zone" onclick="document.getElementById('design-logo-text').click()" style="padding:20px; border-style:dashed; background: var(--bg-hover); min-height: 120px">
                                <div id="logo-preview-container" style="display: flex; flex-direction: column; align-items: center; gap: 10px">
                                    <div class="logo-viewport" style="border: 1px dashed var(--border); padding: 5px; border-radius: 4px; background: white">
                                        <img src="assets/img/logo-text.svg" id="preview-logo-text" style="max-height:40px; max-width:100%">
                                    </div>
                                    <div id="logo-upload-placeholder" style="display:none; text-align:center">
                                        <i class="fas fa-image" style="font-size:2rem; color:var(--border); margin-bottom:10px"></i>
                                        <p style="font-size:0.9rem; font-weight:bold; color:var(--text-sub)">點擊設定 Logo</p>
                                    </div>
                                    <p style="font-size:0.8rem; color:var(--text-sub)">點擊更換 SVG/IMG</p>
                                </div>
                                <input type="file" id="design-logo-text" accept=".svg,.png,.jpg,.jpeg" style="display:none" onchange="app.handleDesignUpload(this, 'logo_text')">
                            </div>
                        </div>
                    </div>

                    <div class="form-row" style="margin-top:20px; background:var(--bg); padding:15px; border-radius:8px">
                        <div class="form-group" style="flex:1">
                            <label>Logo 縮放 (Zoom)</label>
                            <input type="range" min="0.5" max="3" step="0.1" value="1" class="form-control" oninput="app.updateLiveStyle('--logo-scale', this.value)">
                            <div class="range-labels"><span>0.5x</span><span id="label-logo-scale">1</span><span>3x</span></div>
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>水平偏移 (X Offset)</label>
                            <input type="range" min="-100" max="100" value="0" class="form-control" oninput="app.updateLiveStyle('--logo-offset-x', this.value + 'px')">
                            <div class="range-labels"><span>-100px</span><span id="label-logo-offset-x">0px</span><span>100px</span></div>
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>垂直偏移 (Y Offset)</label>
                            <input type="range" min="-100" max="100" value="0" class="form-control" oninput="app.updateLiveStyle('--logo-offset-y', this.value + 'px')">
                            <div class="range-labels"><span>-100px</span><span id="label-logo-offset-y">0px</span><span>100px</span></div>
                        </div>
                    </div>

                    <div class="form-row" style="margin-top:20px">
                        <div class="form-group" style="flex:1">
                            <label>可視視窗高度 (Window)</label>
                            <input type="range" min="10" max="100" value="25" class="form-control" id="range-logo-size" oninput="app.updateLiveStyle('--logo-size', this.value + 'px')">
                            <div class="range-labels">
                                <span>10px</span>
                                <span id="label-logo-size">25px</span>
                                <span>100px</span>
                            </div>
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>頁首/區域總高度 (Header Height)</label>
                            <input type="range" min="40" max="120" value="68" class="form-control" id="range-header-height" oninput="app.updateLiveStyle('--header-height', this.value + 'px')">
                            <div class="range-labels">
                                <span>40px</span>
                                <span id="label-header-height">68px</span>
                                <span>120px</span>
                            </div>
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>Logo 下方間距 (Margin)</label>
                            <input type="range" min="0" max="100" value="24" class="form-control" oninput="app.updateLiveStyle('--logo-margin-bottom', this.value + 'px')">
                            <div class="range-labels"><span>0px</span><span id="label-logo-margin-bottom">24px</span><span>100px</span></div>
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>Logo 對齊方式</label>
                            <select class="form-control" onchange="app.updateLiveStyle('--logo-align', this.value)">
                                <option value="flex-start">齊左對齊</option>
                                <option value="center">置中對齊</option>
                                <option value="flex-end">齊右對齊</option>
                            </select>
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>導覽欄寬度</label>
                            <input type="range" min="150" max="400" value="217" class="form-control" id="range-sidebar-width" oninput="app.updateLiveStyle('--sidebar-width', this.value + 'px')">
                            <div class="range-labels">
                                <span>150px</span>
                                <span id="label-sidebar-width">217px</span>
                                <span>400px</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Sidebar Typography -->
                <div class="card">
                    <div class="card-header" onclick="app.toggleCard(this)">
                        <h3>側邊欄文字設定 (Sidebar)</h3>
                    </div>
                    <div class="card-body">
                    <div class="form-group">
                        <label>字型大小 (px)</label>
                        <input type="range" min="10" max="24" value="14" class="form-control" oninput="app.updateLiveStyle('--sb-font-size', this.value + 'px')">
                        <div class="range-labels"><span>10px</span><span id="label-sb-font-size">14px</span><span>24px</span></div>
                    </div>
                    <div class="form-group">
                        <label>行高 (Line Height)</label>
                        <input type="range" min="1.0" max="2.5" step="0.1" value="1.5" class="form-control" oninput="app.updateLiveStyle('--sb-line-height', this.value)">
                        <div class="range-labels"><span>1.0</span><span id="label-sb-line-height">1.5</span><span>2.5</span></div>
                    </div>
                    <div class="form-group">
                        <label>字距 (Letter Spacing)</label>
                        <input type="range" min="-1" max="5" step="0.1" value="0.2" class="form-control" oninput="app.updateLiveStyle('--sb-letter-spacing', this.value + 'px')">
                        <div class="range-labels"><span>-1px</span><span id="label-sb-letter-spacing">0.2px</span><span>5px</span></div>
                    </div>
                </div>

                <!-- Main Content Typography -->
                <div class="card">
                    <div class="card-header" onclick="app.toggleCard(this)">
                        <h3>內容區域文字設定 (Content)</h3>
                    </div>
                    <div class="card-body">
                    <div class="form-group">
                        <label>基礎字型大小 (px)</label>
                        <input type="range" min="10" max="24" value="13" class="form-control" oninput="app.updateLiveStyle('--font-size', this.value + 'px')">
                        <div class="range-labels"><span>10px</span><span id="label-font-size">13px</span><span>24px</span></div>
                    </div>
                    <div class="form-group">
                        <label>行高 (Line Height)</label>
                        <input type="range" min="1.0" max="2.5" step="0.1" value="1.3" class="form-control" oninput="app.updateLiveStyle('--line-height', this.value)">
                        <div class="range-labels"><span>1.0</span><span id="label-line-height">1.3</span><span>2.5</span></div>
                    </div>
                    <div class="form-group">
                        <label>字距 (Letter Spacing)</label>
                        <input type="range" min="-1" max="5" step="0.1" value="0.4" class="form-control" oninput="app.updateLiveStyle('--letter-spacing', this.value + 'px')">
                        <div class="range-labels"><span>-1px</span><span id="label-letter-spacing">0.4px</span><span>5px</span></div>
                    </div>
                </div>

                <!-- Background & Colors -->
                <div class="card" style="grid-column: span 2">
                    <div class="card-header" onclick="app.toggleCard(this)">
                        <h3>顏色與背景設定</h3>
                    </div>
                    <div class="card-body">
                    <div class="form-row">
                        <div class="form-group" style="flex:1">
                            <label>整體背景色</label>
                            <input type="color" value="#f8fafc" class="form-control" style="height:45px" oninput="app.updateLiveStyle('--bg', this.value)">
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>側邊欄背景色</label>
                            <input type="color" value="#ffffff" class="form-control" style="height:45px" oninput="app.updateLiveStyle('--bg-sidebar', this.value)">
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>品牌主色</label>
                            <input type="color" value="#0099de" class="form-control" style="height:45px" oninput="app.updateLiveStyle('--primary', this.value)">
                        </div>
                        <div class="form-group" style="flex:1">
                            <label>主文字顏色</label>
                            <input type="color" value="#474747" class="form-control" style="height:45px" oninput="app.updateLiveStyle('--text-main', this.value)">
                        </div>
                    </div>
                </div>

                <!-- Sidebar Advanced Layout -->
                <div class="card">
                    <div class="card-header" onclick="app.toggleCard(this)">
                        <h3>側邊欄版面對齊</h3>
                    </div>
                    <div class="card-body">
                    <div class="form-group">
                        <label>項目對齊方式</label>
                        <select class="form-control" onchange="app.updateLiveStyle('--sb-item-align', this.value)">
                            <option value="flex-start">靠左對齊</option>
                            <option value="center">置中對齊</option>
                            <option value="flex-end">靠右對齊</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>文字與圖示間距 (Gap: px)</label>
                        <input type="range" min="0" max="40" value="12" class="form-control" oninput="app.updateLiveStyle('--sb-item-gap', this.value + 'px')">
                        <div class="range-labels"><span>0px</span><span id="label-sb-item-gap">12px</span><span>40px</span></div>
                    </div>
                    <div class="form-group">
                        <label>選項欄高 (Row Height)</label>
                        <input type="range" min="0" max="40" value="12" class="form-control" oninput="app.updateLiveStyle('--sb-item-padding-v', this.value + 'px')">
                        <div class="range-labels"><span>0px</span><span id="label-sb-item-padding-v">12px</span><span>40px</span></div>
                    </div>
                    <div class="form-group">
                        <label>左右內邊距 (Padding H)</label>
                        <input type="range" min="0" max="40" value="16" class="form-control" oninput="app.updateLiveStyle('--sb-item-padding-h', this.value + 'px')">
                        <div class="range-labels"><span>0px</span><span id="label-sb-item-padding-h">16px</span><span>40px</span></div>
                    </div>
                </div>

                <!-- Icons & Items Management -->
                <div class="card" style="grid-column: span 2">
                    <div class="card-header" onclick="app.toggleCard(this)">
                        <h3 style="margin:0">側邊欄項目管理 (單獨調整)</h3>
                        <button class="btn btn-sm btn-primary" onclick="app.addSidebarItem(); event.stopPropagation()">
                            <i class="fas fa-plus"></i> 新增選單項目
                        </button>
                    </div>
                    <div class="card-body">
                    <div class="sidebar-mgmt-list" style="display:grid; grid-template-columns: repeat(2, 1fr); gap:12px">
                        ${this.sidebarItems.map(item => `
                            <div class="card" style="padding:12px; background:var(--bg); display:flex; flex-direction:column; gap:8px">
                                <div style="display:flex; gap:8px; align-items:center">
                                    <div style="width:40px; height:40px; background:white; border-radius:6px; display:flex; align-items:center; justify-content:center; border:1px solid var(--border)">
                                        <i class="${item.icon || 'fas fa-question'}" id="mgmt-icon-${item.id}"></i>
                                    </div>
                                    <input type="text" class="form-control" value="${item.label}" 
                                           onchange="app.updateSidebarItem('${item.id}', 'label', this.value)" 
                                           style="flex:1; font-weight:bold">
                                    <button class="btn btn-sm btn-danger" onclick="app.deleteSidebarItem('${item.id}')" title="刪除項目">
                                        <i class="fas fa-trash"></i>
                                    </button>
                                </div>
                                <div style="display:flex; gap:8px">
                                    <input type="text" class="form-control" value="${item.icon || ''}" 
                                           placeholder="FontAwesome Class (如: fas fa-home)"
                                           onchange="app.updateSidebarItem('${item.id}', 'icon', this.value)" 
                                           style="flex:1; font-size:12px">
                                    <button class="btn btn-sm" onclick="app.updateSidebarItem('${item.id}', 'icon', '')" title="移除 Icon">
                                        <i class="fas fa-eye-slash"></i>
                                    </button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
                </div>
            </div>
            
            <div class="card" style="margin-top:24px">
                <h3>即時設計工具箱</h3>
                <button class="btn btn-secondary" onclick="app.toggleDesignToolbox()">
                    <i class="fas fa-tools"></i> 開啟進階工具箱
                </button>
            </div>
        `;

        this.syncEditorUI();
    },

    syncEditorUI() {
        const styles = getComputedStyle(document.documentElement);
        const map = {
            '--logo-size': 'logo-size',
            '--header-height': 'header-height',
            '--logo-margin-bottom': 'logo-margin-bottom',
            '--logo-scale': 'logo-scale',
            '--logo-offset-x': 'logo-offset-x',
            '--logo-offset-y': 'logo-offset-y',
            '--sidebar-width': 'sidebar-width',
            '--font-size': 'font-size',
            '--line-height': 'line-height',
            '--letter-spacing': 'letter-spacing',
            '--sb-font-size': 'sb-font-size',
            '--sb-line-height': 'sb-line-height',
            '--sb-letter-spacing': 'sb-letter-spacing',
            '--sb-item-gap': 'sb-item-gap',
            '--sb-item-padding-v': 'sb-item-padding-v',
            '--sb-item-padding-h': 'sb-item-padding-h',
            '--table-padding': 'table-padding',
            '--card-radius': 'card-radius'
        };

        Object.entries(map).forEach(([varName, labelId]) => {
            const val = styles.getPropertyValue(varName).trim();
            const label = document.getElementById('label-' + labelId);
            if (label) label.innerText = val;
            const input = document.querySelector(`input[oninput*="${varName}"]`);
            if (input) input.value = parseFloat(val);
        });

        // Special Sync for Selects & States
        const align = styles.getPropertyValue('--logo-align').trim();
        const display = styles.getPropertyValue('--logo-display').trim();
        const alignSelect = document.querySelector(`select[onchange*="--logo-align"]`);
        if (alignSelect) alignSelect.value = align;

        const sbAlign = styles.getPropertyValue('--sb-item-align').trim();
        const sbAlignSelect = document.querySelector(`select[onchange*="--sb-item-align"]`);
        if (sbAlignSelect) sbAlignSelect.value = sbAlign;

        if (display === 'none') {
            const previewLogo = document.getElementById('preview-logo-text');
            const placeholder = document.getElementById('logo-upload-placeholder');
            const sidebarContainer = document.getElementById('sidebar-logo-container');
            if (previewLogo) previewLogo.style.display = 'none';
            if (placeholder) placeholder.style.display = 'block';
            if (sidebarContainer) sidebarContainer.setAttribute('data-empty', 'true');
        }
    },

    deleteLogo(type) {
        if (!confirm('確定要暫時隱藏此 Logo 嗎?')) return;

        // Hide on sidebar
        const sidebarLogo = document.getElementById('sidebar-logo-container');
        if (sidebarLogo) sidebarLogo.setAttribute('data-empty', 'true');

        // Hide on Editor preview
        const previewLogo = document.getElementById('preview-logo-text');
        const placeholder = document.getElementById('logo-upload-placeholder');
        if (previewLogo) previewLogo.style.display = 'none';
        if (placeholder) placeholder.style.display = 'block';

        this.updateLiveStyle('--logo-display', 'none');
        alert('Logo 已隱藏，顯示佔位符。');
    },

    // Sidebar Management
    updateSidebarItem(id, field, value) {
        const item = this.sidebarItems.find(i => i.id === id);
        if (item) {
            item[field] = value;
            this.renderSidebar();
            if (this.currentRoute === 'ui-editor') {
                // Refresh list without full re-render if possible
                const iconEl = document.getElementById(`mgmt-icon-${id}`);
                if (iconEl && field === 'icon') iconEl.className = value || 'fas fa-question';
            }
        }
    },

    deleteSidebarItem(id) {
        if (!confirm('確定要刪除此選單項目嗎?')) return;
        this.sidebarItems = this.sidebarItems.filter(i => i.id !== id);
        this.renderSidebar();
        this.renderUIEditor();
    },

    addSidebarItem() {
        const label = prompt('請輸入選單名稱:');
        if (!label) return;
        const id = 'new-' + Date.now();
        this.sidebarItems.push({
            id: id,
            label: label,
            icon: 'fas fa-star'
        });
        this.renderSidebar();
        this.renderUIEditor();
    },

    // =====================
    // Account Management (Repurposed settings)
    // =====================
    renderSettings() {
        this.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">帳號管理 / 人員設定</h1>
                <button class="btn btn-primary" onclick="alert('新增人員暫未開放')">
                    <i class="fas fa-user-plus"></i> 新增後台人員
                </button>
            </div>

            <div class="card">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>姓名</th>
                            <th>帳號 / Email</th>
                            <th>角色</th>
                            <th>狀態</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>Redd Hu</td>
                            <td>reddhu@inkslap.com</td>
                            <td><span class="status-badge status-active">超級管理員</span></td>
                            <td>正常</td>
                            <td><button class="btn btn-sm">編輯</button></td>
                        </tr>
                        <tr>
                            <td>設計人員 A</td>
                            <td>design01@inkslap.com</td>
                            <td><span class="status-badge status-draft" style="background:#e2e8f0; color:#475569">介面設計師</span></td>
                            <td>正常</td>
                            <td><button class="btn btn-sm">編輯</button></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        `;
    },

    updateLiveStyle(variable, value) {
        document.documentElement.style.setProperty(variable, value);
        const labelId = 'label-' + variable.replace('--', '');
        const label = document.getElementById(labelId);
        if (label) label.innerText = value;

        // Auto-Sync to IDE (Debounced)
        if (this.saveTimer) clearTimeout(this.saveTimer);
        this.saveTimer = setTimeout(() => {
            this.saveDesignToIDE(true);
        }, 800); // 0.8s debounce to prevent overkill
    },

    async handleDesignUpload(input, type) {
        if (!input.files || !input.files[0]) return;
        const file = input.files[0];
        const reader = new FileReader();
        reader.onload = (e) => {
            const previewImg = document.getElementById('preview-logo-text');
            const placeholder = document.getElementById('logo-upload-placeholder');
            const sidebarImg = document.getElementById('sidebar-logo');
            const sidebarLogoContainer = document.getElementById('sidebar-logo-container');

            if (previewImg) {
                previewImg.src = e.target.result;
                previewImg.style.display = 'block';
            }
            if (placeholder) placeholder.style.display = 'none';
            if (sidebarImg) sidebarImg.src = e.target.result;
            if (sidebarLogoContainer) sidebarLogoContainer.removeAttribute('data-empty');

            this.updateLiveStyle('--logo-display', 'block');
        };
        reader.readAsDataURL(file);

        const formData = new FormData();
        formData.append(type, file, type === 'logo' ? 'sparkle.svg' : 'logo-text.svg');
        await fetch('/api/design/upload-asset', { method: 'POST', body: formData });
    },

    async saveDesignToIDE(silent = false) {
        try {
            // Add timestamp to prevent caching when fetching current CSS
            const res = await fetch(`/api/design/current-css?t=${Date.now()}`);
            let css = await res.text();

            const rootVars = [
                '--primary', '--sidebar-width', '--logo-size', '--logo-padding',
                '--header-height', '--logo-margin-bottom', '--logo-align', '--logo-display',
                '--logo-scale', '--logo-offset-x', '--logo-offset-y',
                '--btn-radius', '--font-size', '--line-height', '--letter-spacing',
                '--sb-font-size', '--sb-line-height', '--sb-letter-spacing',
                '--sb-item-align', '--sb-item-gap', '--sb-item-padding-v', '--sb-item-padding-h',
                '--bg', '--bg-sidebar',
                '--text-main', '--text-sub', '--table-padding', '--card-radius'
            ];

            const styles = document.documentElement.style;
            let updateCount = 0;

            rootVars.forEach(v => {
                const val = styles.getPropertyValue(v);
                if (val) {
                    // Optimized regex to handle spaces around colon safely
                    const regex = new RegExp(`${v}\\s*:\\s*[^;]+;`, 'g');
                    if (regex.test(css)) {
                        css = css.replace(regex, `${v}: ${val.trim()};`);
                        updateCount++;
                    }
                }
            });

            console.log(`[Design Sync] Syncing ${updateCount} modified variables to IDE...`);

            const saveRes = await fetch('/api/design/save-css', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ css })
            });
            const result = await saveRes.json();
            if (result.success && !silent) {
                alert('設計已同步至實體程式碼！');
            }
            if (result.success) {
                console.log(`[Auto-Sync] ${updateCount} variables updated in index.css`);
            }
        } catch (e) {
            if (!silent) alert('同步失敗: ' + e.message);
            console.error('[Design Sync Error]', e);
        }
    },

    toggleSidebar() {
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            sidebar.classList.toggle('collapsed');
            this.renderSidebar(); // Refresh to update icons/labels
        }
    },

    toggleCard(headerEl) {
        const card = headerEl.closest('.card');
        if (card) {
            card.classList.toggle('is-folded');
            const body = card.querySelector('.card-body');
            if (body) {
                body.style.display = card.classList.contains('is-folded') ? 'none' : 'block';
            }
        }
    },

    toggleDesignToolbox() {
        let box = document.getElementById('design-toolbox');
        if (box) { box.remove(); return; }
        box = document.createElement('div');
        box.id = 'design-toolbox';
        box.style = `position: fixed; bottom: 20px; right: 20px; width: 250px; background: var(--bg-card); border: 1px solid var(--primary); border-radius: 12px; box-shadow: var(--shadow-lg); z-index: 9999; padding: 16px;`;
        box.innerHTML = `
            <div style="display:flex; justify-content:space-between; margin-bottom:12px">
                <strong style="color:var(--primary)">設計工具箱</strong>
                <button onclick="this.closest('#design-toolbox').remove()" style="border:none;background:none;cursor:pointer">✕</button>
            </div>
            <div class="form-group">
                <label style="font-size:0.8rem">Logo 上下間距 (padding)</label>
                <input type="range" min="0" max="60" value="24" class="form-control" oninput="app.updateLiveStyle('--logo-padding', this.value + 'px')">
            </div>
            <div class="form-group">
                <label style="font-size:0.8rem">按鈕圓角 (radius)</label>
                <input type="range" min="0" max="24" value="8" class="form-control" oninput="app.updateLiveStyle('--btn-radius', this.value + 'px')">
            </div>
            <p style="font-size:0.7rem; color:var(--text-muted)">調整將即時反映並可同步至 IDE</p>
        `;
        document.body.appendChild(box);
    }
};

app.init();
window.app = app;
