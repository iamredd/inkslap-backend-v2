const app = {
    view: document.getElementById('main-view'),
    currentRoute: 'products',
    currentProduct: null,
    measurementState: {
        mode: 'reference',
        rects: [],
        currentRect: null,
        ppmX: null,
        ppmY: null,
        refWidth: 5.5,
        refHeight: 8.0,
        scale: 1,
        offset: { x: 0, y: 0 },
        isPanning: false,
        lastMousePos: { x: 0, y: 0 },
        draggingIdx: null,
        dragOffset: { x: 0, y: 0 },
        draggingIdx: null,
        dragOffset: { x: 0, y: 0 },
        history: [], // For Undo
        zoomTimer: null,
        canvas: null,
        ctx: null,
        img: null
    },

    // Toast notification helper
    showToast(message, type = 'success') {
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.style.cssText = 'position: fixed; top: 80px; right: 20px; z-index: 9999;';
            document.body.appendChild(container);
        }
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.style.cssText = `
            padding: 12px 20px;
            margin-bottom: 10px;
            border-radius: 8px;
            color: white;
            font-weight: 500;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            animation: slideIn 0.3s ease;
            background: ${type === 'success' ? '#10B981' : type === 'error' ? '#EF4444' : '#3B82F6'};
        `;
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.animation = 'fadeOut 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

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
        { id: 'procurement-products', label: '商品資料庫', icon: 'fas fa-warehouse' },
        { id: 'products', label: '商品上架管理', icon: 'fas fa-box' },
        { id: 'orders', label: '訂單管理', icon: 'fas fa-shopping-cart' },
        { id: 'work-orders', label: '生產製令', icon: 'fas fa-industry' },
        { id: 'logistics', label: '物流追蹤', icon: 'fas fa-truck' },
        { id: 'members', label: '會員管理', icon: 'fas fa-users' },
        { id: 'marketing', label: '行銷活動', icon: 'fas fa-bullhorn' },
        { id: 'settings', label: '帳號管理', icon: 'fas fa-user-shield' }
    ],
    printingMethods: [
        { id: 'uv', label: 'UV印', img: '/assets/printing_methods/uv.jpg', desc: '利用紫外線（UV）光照射，使油墨瞬間快速固化。' },
        { id: 'cloth', label: '布標', img: '/assets/printing_methods/cloth_label.jpg', desc: '縫在衣物或紡織品上的品牌識別標籤。' },
        { id: 'offset', label: '平板印刷', img: '/assets/printing_methods/offset.jpg', desc: '適合大批量、高品質的印刷。' },
        { id: 'jacquard', label: '提花', img: '/assets/printing_methods/jacquard.jpg', desc: '經緯線交錯編織出凹凸花紋的工藝。' },
        { id: 'dtg', label: '數位直噴', img: '/assets/printing_methods/dtg.jpg', desc: '高解析度、自然質感，適合小量生產。' },
        { id: 'crystal', label: '水晶貼', img: '/assets/printing_methods/crystal.jpg', desc: '乾式轉印貼，可應用在各種光滑材質。' },
        { id: 'bake', label: '烤花', img: '/assets/printing_methods/bake.jpg', desc: '高溫烘烤使圖案與玻璃/陶瓷結合。' },
        { id: 'heat', label: '熱轉印', img: '/assets/printing_methods/heat_transfer.jpg', desc: '高溫高壓將設計轉移至材質表面。' },
        { id: 'gold', label: '燙金', img: '/assets/printing_methods/gold.jpg', desc: '細膩光澤、觸感立體的高質感工藝。' },
        { id: 'silver', label: '燙銀', img: '/assets/printing_methods/silver.jpg', desc: '金屬光澤的熱燙印加工。' },
        { id: 'black_foil', label: '燙黑', img: '/assets/printing_methods/black_foil.jpg', desc: '低調有質感的霧面黑色金屬箔轉印。' },
        { id: 'leather', label: '皮革標', img: '/assets/printing_methods/leather.jpg', desc: '專用於皮革製品的品牌標籤。' },
        { id: 'screen', label: '網版印刷', img: '/assets/printing_methods/screen.jpg', desc: '經典持久且顯色的印刷方式。' },
        { id: 'woven', label: '織標', img: '/assets/printing_methods/woven.jpg', desc: '紗線編織而成的高品質商標。' },
        { id: 'laser', label: '雷射雕刻', img: '/assets/printing_methods/laser.jpg', desc: '高能量雷射束進行精準刻蝕。' },
        { id: 'embroidery', label: '電繡', img: '/assets/printing_methods/embroidery.jpg', desc: '電腦控制刺繡機製作的高質感圖案。' }
    ],
    categoryMap: [
        { id: 'APP', label_zh: '服飾與配件', label_en: 'Apparel & Accessories' },
        { id: 'TXT', label_zh: '紡織品與布料', label_en: 'Textiles & Fabrics' },
        { id: 'LTH', label_zh: '皮革製品', label_en: 'Leather Goods' },
        { id: 'FTW', label_zh: '鞋類', label_en: 'Footwear & Shoes' },
        { id: 'JWL', label_zh: '珠寶與飾品', label_en: 'Jewelry & Accessories' },
        { id: 'BAG', label_zh: '包袋與行李用品', label_en: 'Bags & Luggage' },
        { id: 'HOM', label_zh: '居家與生活用品', label_en: 'Home & Living' },
        { id: 'KTW', label_zh: '廚具與餐具', label_en: 'Kitchen & Tableware' },
        { id: 'DRK', label_zh: '杯壺類', label_en: 'Drinkware' },
        { id: 'STN', label_zh: '文具與辦公用品', label_en: 'Stationery & Office Supplies' },
        { id: 'ELC', label_zh: '電子與科技配件', label_en: 'Electronics & Gadgets' },
        { id: 'BPC', label_zh: '美妝與個人護理用品', label_en: 'Beauty & Personal Care' },
        { id: 'TOY', label_zh: '玩具、遊戲與嗜好用品', label_en: 'Toys, Games & Hobbies' },
        { id: 'OUT', label_zh: '戶外與運動用品', label_en: 'Outdoor & Sports Goods' },
        { id: 'GFT', label_zh: '禮贈與宣傳商品', label_en: 'Gift & Promotional Items' },
        { id: 'PKG', label_zh: '包裝與印刷材料', label_en: 'Packaging & Printing' },
        { id: 'LIF', label_zh: '生活小物與雜項', label_en: 'Lifestyle Products' },
        { id: 'MSC', label_zh: '雜項商品', label_en: 'Miscellaneous Goods' }
    ],

    generateProductID() {
        console.log('generateProductID called');
        const catSelect = this.view.querySelector('[name="s0-category"]');
        console.log('catSelect:', catSelect);

        if (!catSelect) {
            console.error('Category select not found');
            return;
        }

        const catId = catSelect.value;
        console.log('catId:', catId);

        if (!catId) {
            alert('請先選擇分類以產生 ID');
            return;
        }

        const now = new Date();
        const yymm = (now.getFullYear().toString().slice(-2)) + ((now.getMonth() + 1).toString().padStart(2, '0'));

        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let random = '';
        for (let i = 0; i < 4; i++) {
            random += chars.charAt(Math.floor(Math.random() * chars.length));
        }

        const newId = `${catId}${yymm}${random}`;
        console.log('Generated ID:', newId);

        const input = this.view.querySelector('[name="s0-code"]');
        if (input) {
            input.value = newId;
            this.syncPreview();
        }
    },

    // Current logged-in user
    currentUser: null,

    init() {
        // Check authentication first
        const token = localStorage.getItem('inkslap_token');
        if (token) {
            this.verifyToken(token);
        } else {
            this.renderLogin();
        }
    },

    async verifyToken(token) {
        try {
            const res = await fetch('/api/auth/me', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                this.currentUser = data.user;
                this.startApp();
            } else {
                localStorage.removeItem('inkslap_token');
                this.renderLogin();
            }
        } catch (e) {
            localStorage.removeItem('inkslap_token');
            this.renderLogin();
        }
    },

    startApp() {
        // Show main layout, hide login
        document.querySelector('.sidebar').style.display = 'flex';
        document.querySelector('.main-content').style.display = 'block';

        // Update user display in header
        const userInfo = document.querySelector('.user-info');
        if (userInfo && this.currentUser) {
            userInfo.innerHTML = `
                <div style="font-weight: 600; font-size: 0.9rem">${this.currentUser.display_name}</div>
                <div style="font-size: 0.75rem; color: var(--text-muted)">${this.getRoleLabel(this.currentUser.role)}</div>
            `;
        }

        const avatar = document.querySelector('.avatar');
        if (avatar && this.currentUser) {
            avatar.textContent = this.currentUser.display_name.slice(0, 2);
        }

        this.renderSidebar();
        this.navigate('products');
    },

    getRoleLabel(role) {
        const labels = {
            'admin': '系統管理員',
            'procurement': '採購專員',
            'planner': '商品企劃',
            'marketing': '行銷專員'
        };
        return labels[role] || role;
    },

    renderLogin() {
        // Hide main layout
        const sidebar = document.querySelector('.sidebar');
        const mainContent = document.querySelector('.main-content');
        if (sidebar) sidebar.style.display = 'none';
        if (mainContent) mainContent.style.display = 'none';

        // Create login overlay
        let loginOverlay = document.getElementById('login-overlay');
        if (!loginOverlay) {
            loginOverlay = document.createElement('div');
            loginOverlay.id = 'login-overlay';
            document.body.appendChild(loginOverlay);
        }

        loginOverlay.innerHTML = `
            <div class="login-container">
                <div class="login-card">
                    <div class="login-header">
                        <img src="/assets/logo-inkslap-dark.svg" alt="INKSLAP" style="height: 32px; margin-bottom: 16px;">
                        <h2>後台管理系統</h2>
                        <p style="color: var(--text-muted); font-size: 0.9rem;">請輸入您的帳號密碼登入</p>
                    </div>
                    <div class="login-body">
                        <div class="form-group">
                            <label>帳號</label>
                            <input type="text" id="login-username" class="form-control" placeholder="請輸入帳號">
                        </div>
                        <div class="form-group">
                            <label>密碼</label>
                            <input type="password" id="login-password" class="form-control" placeholder="請輸入密碼">
                        </div>
                        <div id="login-error" style="color: var(--danger); font-size: 0.85rem; margin-bottom: 12px; display: none;"></div>
                        <button class="btn btn-primary" style="width: 100%; padding: 12px;" onclick="app.doLogin()">登入</button>
                    </div>
                    <div class="login-footer">
                        <p style="color: var(--text-muted); font-size: 0.8rem;">© 2026 INKSLAP. All rights reserved.</p>
                    </div>
                </div>
            </div>
        `;

        // Add enter key listener
        setTimeout(() => {
            const pwdInput = document.getElementById('login-password');
            if (pwdInput) {
                pwdInput.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter') this.doLogin();
                });
            }
        }, 100);
    },

    async doLogin() {
        const username = document.getElementById('login-username').value;
        const password = document.getElementById('login-password').value;
        const errorEl = document.getElementById('login-error');

        if (!username || !password) {
            errorEl.textContent = '請輸入帳號與密碼';
            errorEl.style.display = 'block';
            return;
        }

        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });

            const data = await res.json();

            if (data.success) {
                localStorage.setItem('inkslap_token', data.token);
                this.currentUser = data.user;

                // Remove login overlay
                const overlay = document.getElementById('login-overlay');
                if (overlay) overlay.remove();

                this.startApp();
            } else {
                errorEl.textContent = data.error || '登入失敗';
                errorEl.style.display = 'block';
            }
        } catch (e) {
            errorEl.textContent = '連線錯誤，請稍後再試';
            errorEl.style.display = 'block';
        }
    },

    toggleUserDropdown(event) {
        if (event) event.stopPropagation();
        const dropdown = document.getElementById('user-dropdown');
        if (dropdown) {
            dropdown.classList.toggle('show');
        }

        // Close dropdown when clicking outside
        document.addEventListener('click', function closeDropdown(e) {
            const dropdown = document.getElementById('user-dropdown');
            const profile = document.querySelector('.user-profile');
            if (dropdown && !profile.contains(e.target)) {
                dropdown.classList.remove('show');
                document.removeEventListener('click', closeDropdown);
            }
        });
    },

    logout() {
        localStorage.removeItem('inkslap_token');
        this.currentUser = null;
        this.renderLogin();
    },

    renderSidebar() {
        const nav = document.getElementById('sidebar-nav');
        if (!nav) return;

        // Sidebar element
        const sidebar = document.querySelector('.sidebar');
        const isCollapsed = sidebar ? sidebar.classList.contains('collapsed') : false;

        // Role-based sidebar permissions
        const userRole = this.currentUser?.role || 'admin';

        // Define which roles can ACCESS which menu items (bizops merged into procurement)
        // All items are VISIBLE to everyone, but only allowed roles can click
        const rolePermissions = {
            'dashboard': ['admin', 'procurement', 'designer', 'cs', 'production', 'logistics', 'planner', 'marketing'], // Everyone
            'products': ['admin', 'procurement', 'designer', 'planner'],           // 採購、設計、企劃
            'procurement-products': ['admin', 'procurement'],                       // 採購
            'orders': ['admin', 'cs', 'procurement'],                               // 客服、採購
            'work-orders': ['admin', 'production', 'procurement', 'planner'],       // 生管、採購、企劃
            'logistics': ['admin', 'logistics', 'cs', 'production'],                // 物流、客服、生管
            'members': ['admin', 'cs', 'procurement', 'marketing'],                 // 客服、採購、行銷
            'marketing': ['admin', 'marketing', 'procurement', 'designer'],         // 行銷、採購、設計
            'settings': ['admin']                                                    // Admin only
        };

        // All items are shown, but disabled ones are grayed out
        nav.innerHTML = this.sidebarItems.map(item => {
            const allowedRoles = rolePermissions[item.id] || ['admin'];
            const hasAccess = allowedRoles.includes(userRole);
            const isActive = this.currentRoute === item.id;

            return `
            <div class="nav-item ${isActive ? 'active' : ''} ${!hasAccess ? 'disabled' : ''}" 
                 ${hasAccess ? `onclick="app.navigate('${item.id}')"` : ''} 
                 id="nav-${item.id}"
                 style="${!hasAccess ? 'opacity: 0.4; cursor: not-allowed;' : ''}"
                 title="${!hasAccess ? '無權限存取此頁面' : item.label}">
                <i class="${item.icon || ''}" style="display: ${item.icon ? 'inline-block' : 'none'}"></i>
                <span style="display: ${isCollapsed ? 'none' : 'inline'}">${item.label}</span>
            </div>
        `;
        }).join('');

        // Add logout item at the bottom
        nav.innerHTML += `
            <div class="nav-item" style="margin-top: auto; color: var(--danger);" onclick="app.logout()">
                <i class="fas fa-sign-out-alt" style="display: inline-block"></i>
                <span style="display: ${isCollapsed ? 'none' : 'inline'}">登出</span>
            </div>
        `;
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
            case 'work-orders':
                this.renderWorkOrders();
                break;
            case 'logistics':
                this.renderLogistics();
                break;
            case 'procurement-products':
                this.renderProcurementProducts();
                break;
            case 'procurement-product-edit':
                this.renderProcurementProductEdit(params);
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
                    <button class="btn btn-primary" onclick="app.showCreateProductModal()">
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
                        ${this.categoryMap.map(cat => `
                            <option value="${cat.id}" ${this.productFilters.category_id === cat.id ? 'selected' : ''}>${cat.label_zh} (${cat.id})</option>
                        `).join('')}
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
    // Create Product Modal (Flow A)
    // =====================
    showCreateProductModal() {
        // Create modal overlay
        let modal = document.getElementById('create-product-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'create-product-modal';
            modal.className = 'modal-overlay';
            document.body.appendChild(modal);
        }

        const categories = this.categoryMap.map(cat =>
            `<option value="${cat.id}">${cat.label_zh} (${cat.id})</option>`
        ).join('');

        modal.innerHTML = `
            <div class="modal-content" style="max-width: 450px;">
                <div class="modal-header">
                    <h3 style="margin:0;">新增商品</h3>
                    <button class="btn-close" onclick="app.closeCreateProductModal()">&times;</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>商品標題 <span style="color:var(--danger)">*</span></label>
                        <input type="text" id="new-product-title" class="form-control" placeholder="請輸入商品名稱">
                    </div>
                    <div class="form-group">
                        <label>商品分類 <span style="color:var(--danger)">*</span></label>
                        <select id="new-product-category" class="form-control">
                            <option value="">-- 請選擇分類 --</option>
                            ${categories}
                        </select>
                    </div>
                    <div id="create-product-error" style="color:var(--danger); font-size:0.85rem; display:none;"></div>
                </div>
                <div class="modal-footer" style="display:flex; gap:12px; justify-content:flex-end;">
                    <button class="btn" onclick="app.closeCreateProductModal()">取消</button>
                    <button class="btn btn-primary" onclick="app.submitCreateProduct()">建立商品</button>
                </div>
            </div>
        `;

        modal.style.display = 'flex';
    },

    closeCreateProductModal() {
        const modal = document.getElementById('create-product-modal');
        if (modal) modal.style.display = 'none';
    },

    async submitCreateProduct() {
        const title = document.getElementById('new-product-title').value.trim();
        const category_id = document.getElementById('new-product-category').value;
        const errorEl = document.getElementById('create-product-error');

        // Validation
        if (!title) {
            errorEl.textContent = '請輸入商品標題';
            errorEl.style.display = 'block';
            return;
        }
        if (!category_id) {
            errorEl.textContent = '請選擇商品分類';
            errorEl.style.display = 'block';
            return;
        }

        try {
            const res = await fetch('/api/products', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title, category_id })
            });

            const data = await res.json();

            if (res.ok && data.success) {
                this.closeCreateProductModal();
                // Navigate to edit page with new product ID
                this.navigate('product-edit', { id: data.product_id });
            } else {
                errorEl.textContent = data.message || data.error || '建立失敗';
                errorEl.style.display = 'block';
            }
        } catch (e) {
            errorEl.textContent = '連線錯誤，請稍後再試';
            errorEl.style.display = 'block';
        }
    },

    // =====================
    // Product Edit Page
    // =====================
    async renderProductEdit(params) {
        // Flow A: always require product id (no isNew mode)
        if (!params || !params.id) {
            alert('錯誤：請先建立商品');
            this.navigate('products');
            return;
        }

        const res = await fetch(`/api/products/${params.id}`);
        if (!res.ok) {
            alert('商品不存在');
            this.navigate('products');
            return;
        }
        const product = await res.json();

        this.currentProduct = product;

        this.view.innerHTML = `
            <div class="edit-header">
                <div class="edit-header-container">
                    <!-- LEFT Group -->
                    <div class="edit-header-row">
                        <h2 class="title-large">${product.info.title || '新商品'}</h2>
                        <div class="status-tag">ACTIVE</div>
                    </div>
                    
                    <!-- COMBINED RIGHT Group (Center + Right) -->
                    <div style="display: flex; align-items: center; gap: 40px;">
                        <!-- Primary Actions (Center) -->
                        <div class="edit-header-row" style="gap: 12px;">
                            <button class="btn-pill btn-pill-blue" onclick="app.runValidation()"><i class="fas fa-shield-alt"></i> 啟動全面檢查</button>
                            <button class="btn-pill btn-pill-green" onclick="app.saveProductUIConfig(true)"><i class="fas fa-rocket"></i> 發布變更</button>
                        </div>

                        <!-- Secondary Actions (Right) -->
                        <div class="edit-header-row" style="gap: 24px;">
                            <input type="hidden" id="p-id" value="${product.info.id}">
                            <button class="btn-ghost-sm" onclick="app.saveProductUIConfig(false)"><i class="far fa-save"></i> 儲存草稿</button>
                            <button class="btn-ghost-sm" onclick="app.showVersionHistory()"><i class="fas fa-history"></i> 版本歷史</button>
                            <button class="btn-ghost-sm" onclick="app.renderProducts()">取消</button>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="edit-content-grid" style="display: grid; grid-template-columns: 450px 1fr; gap: 24px; padding: 24px;">
                <!-- Left: Step Editor -->
                <div class="step-editor-column" style="display: flex; flex-direction: column; gap: 16px;">
                    ${this.renderStep0(product)}
                    ${this.renderStep1(product)}
                    ${this.renderStep2(product)}
                    ${this.renderStep3(product)}
                    ${this.renderStep4(product)}
                    ${this.renderStep5(product)}
                    
                    <!-- Validation Result Zone -->
                    <div id="validation-panel" class="card" style="margin-top:20px; display:none">
                        <div class="card-body">
                            <h4 id="validation-title" style="margin-bottom:10px"></h4>
                            <ul id="validation-list" style="font-size:0.9rem; color:var(--danger); padding-left:20px"></ul>
                        </div>
                    </div>
                </div>

                <!-- Right: Live Preview -->
                <div class="preview-column">
                    <div class="preview-sticky-wrap" style="position: sticky; top: 100px;">
                        <div id="live-preview-area" class="card" style="border: 2px solid var(--border); overflow: hidden;">
                            ${this.renderPreviewSkeleton()}
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Initialize UI config if empty
        if (!product.info.product_ui_config) {
            product.info.product_ui_config = this.getDefaultUIConfig(product.info);
        }

        this.updateLivePreview();
    },

    renderStep0(product) {
        const config = product.info.product_ui_config?.step0 || {};
        const categories = this.categoryMap.map(cat => `
            <option value="${cat.id}" ${product.info.category_id === cat.id ? 'selected' : ''}>${cat.label_zh} (${cat.id})</option>
        `).join('');

        return `
            <div class="step-box active" id="step-0">
                <div class="step-header" onclick="app.toggleStep(0)">
                    <span class="step-number">0</span>
                    <span class="step-title">主資訊與預覽素材</span>
                    <i class="fas fa-chevron-down"></i>
                </div>
                <div class="step-body" style="display: block;">
                    <div class="form-group">
                        <label>商品分類</label>
                        <select class="form-control" name="s0-category" onchange="app.syncPreview()">
                            <option value="">-- 請選擇分類 --</option>
                            ${categories}
                        </select>
                    </div>
                    <div class="form-group">
                        <label>商品代碼 <span style="font-size:0.75rem; color:var(--text-muted)">(系統自動產生，不可修改)</span></label>
                        <div style="display:flex; gap:8px; align-items:center;">
                            <input type="text" class="form-control" name="s0-code" value="${product.info.product_code || product.info.id}" readonly style="background:#f5f5f5; cursor:not-allowed;">
                            <button type="button" class="btn btn-sm" onclick="navigator.clipboard.writeText('${product.info.product_code || product.info.id}'); alert('已複製');" title="複製">
                                <i class="fas fa-copy"></i>
                            </button>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>商品標題</label>
                        <input type="text" class="form-control" name="s0-name" value="${config.name || product.info.title}" oninput="app.syncPreview()">
                    </div>
                    <div class="form-group">
                        <label>短評簡述</label>
                        <textarea class="form-control" name="s0-desc" oninput="app.syncPreview()">${config.short_description || product.info.description || ''}</textarea>
                    </div>
                    <div class="form-group">
                        <label>Hero 主視覺圖片 (URL)</label>
                        <div class="input-with-upload">
                            <input type="text" class="form-control" name="s0-hero" value="${config.hero_image_url || ''}" oninput="app.syncPreview()">
                            <button class="btn btn-sm"><i class="fas fa-upload"></i></button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    renderStep1(product) {
        const config = product.info.product_ui_config?.step1?.color_selector || { enabled: true, options: [] };
        return `
            <div class="step-box" id="step-1">
                <div class="step-header" onclick="app.toggleStep(1)">
                    <span class="step-number">1</span>
                    <span class="step-title">顏色選擇系統 (Step 1)</span>
                    <i class="fas fa-chevron-down"></i>
                </div>
                <div class="step-body">
                    <div class="form-group">
                        <label class="switch-label">
                            <input type="checkbox" name="s1-enabled" ${config.enabled ? 'checked' : ''} onchange="app.syncPreview()"> 啟用顏色選擇
                        </label>
                    </div>
                    <div id="s1-colors-list" style="margin-top:10px;">
                        ${(config.options || []).map((opt, i) => this.renderColorRow(opt, i, config.default_option_id)).join('')}
                    </div>
                    <div style="margin-top:12px; display:flex; gap:8px;">
                        <button class="btn btn-sm" onclick="app.addColorRow()"><i class="fas fa-plus"></i> 新增顏色</button>
                        <button class="btn btn-sm" onclick="app.autoExtractColors()"><i class="fas fa-magic"></i> 從變體自動抓取</button>
                    </div>
                </div>
            </div>
        `;
    },

    renderColorRow(opt, index, defaultId) {
        const isDefault = opt.id === defaultId;
        return `
            <div class="option-row color-row" data-index="${index}" style="display:flex; align-items:center; gap:8px; margin-bottom:8px; padding-bottom:8px; border-bottom:1px solid #f0f0f0;">
                <input type="radio" name="s1-default" value="${opt.id}" ${isDefault ? 'checked' : ''} onchange="app.syncPreview()" title="設為預設">
                <div style="width:24px; height:24px; border-radius:4px; background:${opt.color_code || '#eee'}; border:1px solid #ddd; flex-shrink:0;"></div>
                <input type="text" class="form-control form-control-sm" name="s1-label-${index}" value="${opt.label || ''}" placeholder="標籤 (如: 極簡黑)" oninput="app.syncPreview()" style="flex:2">
                <input type="text" class="form-control form-control-sm" name="s1-value-${index}" value="${opt.color_code || ''}" placeholder="#HEX / URL" oninput="app.syncPreview()" style="flex:2">
                <button class="btn btn-sm text-danger" onclick="this.closest('.option-row').remove(); app.syncPreview();"><i class="fas fa-times"></i></button>
            </div>
        `;
    },

    renderStep2(product) {
        const config = product.info.product_ui_config?.step2?.spec_selector || { enabled: true, options: [] };
        return `
            <div class="step-box" id="step-2">
                <div class="step-header" onclick="app.toggleStep(2)">
                    <span class="step-number">2</span>
                    <span class="step-title">規格與組合 (Step 2)</span>
                    <i class="fas fa-chevron-down"></i>
                </div>
                <div class="step-body">
                    <div class="form-group">
                        <label class="switch-label">
                            <input type="checkbox" name="s2-enabled" ${config.enabled ? 'checked' : ''} onchange="app.syncPreview()"> 啟用規格選擇
                        </label>
                    </div>
                    <div id="s2-specs-list" style="margin-top:10px;">
                        ${(config.options || []).map((opt, i) => this.renderSpecRow(opt, i, config.default_option_id)).join('')}
                    </div>
                    <div style="margin-top:12px;">
                        <button class="btn btn-sm" onclick="app.addSpecRow()"><i class="fas fa-plus"></i> 新增規格</button>
                    </div>
                </div>
            </div>
        `;
    },

    renderSpecRow(opt, index, defaultId) {
        const isDefault = opt.id === defaultId;
        return `
            <div class="option-row spec-row" data-index="${index}" style="display:flex; align-items:center; gap:8px; margin-bottom:8px;">
                <input type="radio" name="s2-default" value="${opt.id}" ${isDefault ? 'checked' : ''} onchange="app.syncPreview()" title="設為預設">
                <input type="text" class="form-control form-control-sm" name="s2-label-${index}" value="${opt.label || ''}" placeholder="規格名稱 (如: 500ml / 禮盒裝)" oninput="app.syncPreview()">
                <button class="btn btn-sm text-danger" onclick="this.closest('.option-row').remove(); app.syncPreview();"><i class="fas fa-times"></i></button>
            </div>
        `;
    },
    renderStep3(product) {
        const config = product.info.product_ui_config?.step3?.customization || { enabled: true, areas: [] };
        return `
            <div class="step-box" id="step-3">
                <div class="step-header" onclick="app.toggleStep(3)">
                    <span class="step-number">3</span>
                    <span class="step-title">設計製作配置 (Step 3)</span>
                    <i class="fas fa-chevron-down"></i>
                </div>
                <div class="step-body">
                    <div class="form-group">
                        <label class="switch-label">
                            <input type="checkbox" name="s3-enabled" ${config.enabled ? 'checked' : ''} onchange="app.syncPreview()"> 啟用客製化編輯器
                        </label>
                    </div>
                    <div id="s3-areas-list">
                        ${(config.areas || []).map((area, i) => this.renderAreaRow(area, i)).join('')}
                    </div>
                    <button class="btn btn-sm" onclick="app.addAreaRow()" style="margin-top:10px;"><i class="fas fa-expand"></i> 新增編輯區域 (Area)</button>
                </div>
            </div>
        `;
    },

    renderAreaRow(area, index) {
        return `
            <div class="option-row area-row" data-index="${index}" style="background:#f9f9f9; padding:12px; border-radius:8px; margin-bottom:10px; border:1px solid #eee;">
                <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
                    <input type="text" class="form-control form-control-sm" name="s3-id-${index}" value="${area.id || ''}" placeholder="Area ID (e.g. A1)" style="width:45%; font-weight:700">
                    <input type="text" class="form-control form-control-sm" name="s3-name-${index}" value="${area.display_name || ''}" placeholder="名稱 (e.g. 正面雷雕)" style="width:45%">
                    <button class="btn btn-sm text-danger" onclick="this.closest('.option-row').remove(); app.syncPreview();"><i class="fas fa-times"></i></button>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                    <div>
                        <label style="font-size:0.75rem">Geometry (JSON)</label>
                        <input type="text" class="form-control form-control-sm" name="s3-geo-${index}" value='${JSON.stringify(area.geometry || {})}' oninput="app.syncPreview()">
                    </div>
                    <div style="display:flex; align-items:center; gap:8px;">
                         <label style="font-size:0.75rem; margin-top:20px;"><input type="checkbox" name="s3-ai-${index}" ${area.ai_enabled ? 'checked' : ''} onchange="app.syncPreview()"> AI 生成</label>
                    </div>
                </div>
            </div>
        `;
    },

    renderStep4(product) {
        const config = product.info.product_ui_config?.step4?.printing || { mode: 'single', default_method_id: '' };
        return `
            <div class="step-box" id="step-4">
                <div class="step-header" onclick="app.toggleStep(4)">
                    <span class="step-number">4</span>
                    <span class="step-title">印製工藝選擇 (Step 4)</span>
                    <i class="fas fa-chevron-down"></i>
                </div>
                <div class="step-body">
                    <div class="form-group">
                        <label>預設印製方式</label>
                        <select class="form-control" name="s4-default" onchange="app.syncPreview()">
                            <option value="">-- 請選擇 --</option>
                            ${app.printingMethods.map(m => `<option value="${m.id}" ${m.id == config.default_option_id ? 'selected' : ''}>${m.label}</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label class="switch-label">
                            <input type="checkbox" name="s4-selectable" ${config.frontend_selectable ? 'checked' : ''} onchange="app.syncPreview()"> 允許前台切換印製方式
                        </label>
                    </div>
                </div>
            </div>
        `;
    },

    renderStep5(product) {
        const modes = product.info.product_ui_config?.step5?.order_modes || {
            blank: { enabled: true, unit_price: 0, min_qty: 1, lead_time_days: 7 },
            sample: { enabled: true, unit_price: 0, min_qty: 1, lead_time_days: 14 },
            bulk: { enabled: true, unit_price: 0, min_qty: 100, lead_time_days: 21 }
        };
        return `
            <div class="step-box" id="step-5">
                <div class="step-header" onclick="app.toggleStep(5)">
                    <span class="step-number">5</span>
                    <span class="step-title">訂購情境與定價 (Step 5)</span>
                    <i class="fas fa-chevron-down"></i>
                </div>
                <div class="step-body">
                    ${this.renderModeEditor('blank', '空白樣品', modes.blank)}
                    ${this.renderModeEditor('sample', '客製打樣', modes.sample)}
                    ${this.renderModeEditor('bulk', '大宗採購', modes.bulk)}
                </div>
            </div>
        `;
    },

    renderModeEditor(type, label, data) {
        return `
            <div class="mode-editor" style="padding:12px; border:1px solid #eee; border-radius:8px; margin-bottom:12px; background:${data.enabled ? '#fff' : '#f9f9f9'}">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                    <h5 style="margin:0; color:var(--primary); font-weight:700">${label}</h5>
                    <label class="switch-label"><input type="checkbox" name="s5-${type}-enabled" ${data.enabled ? 'checked' : ''} onchange="app.syncPreview()"> 啟用</label>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; ${data.enabled ? '' : 'opacity:0.5; pointer-events:none'}">
                    <div class="form-group"><label>單價 (TWD)</label><input type="number" class="form-control form-control-sm" name="s5-${type}-price" value="${data.unit_price || 0}" oninput="app.syncPreview()"></div>
                    <div class="form-group"><label>MOQ (最小量)</label><input type="number" class="form-control form-control-sm" name="s5-${type}-moq" value="${data.min_qty || 1}" oninput="app.syncPreview()"></div>
                    <div class="form-group" style="grid-column: span 2"><label>預估交期 (天)</label><input type="number" class="form-control form-control-sm" name="s5-${type}-lead" value="${data.lead_time_days || 7}" oninput="app.syncPreview()"></div>
                </div>
            </div>
        `;
    },

    renderPreviewSkeleton() {
        return `
            <div class="preview-card">
                <div style="display: grid; grid-template-columns: 1fr 1.25fr; gap: 40px;">
                    <!-- LEFT Column: Visuals -->
                    <div class="preview-visual-column">
                        <div style="display: flex; gap: 16px;">
                            <!-- Main Large Area -->
                            <div id="prev-canvas" style="flex:1; aspect-ratio:1; background:#f5f5f5; border-radius:8px; position:relative; overflow:hidden; border:1px solid #eee;">
                                <img id="prev-hero-img" src="/assets/products/product_main.jpg" style="width:100%; height:100%; object-fit:contain;">
                                <div style="position:absolute; top:12px; left:12px; background:white; width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 6px rgba(0,0,0,0.1)">
                                    <i class="fas fa-search-plus" style="font-size:0.8rem; color:#666"></i>
                                </div>
                            </div>
                            
                            <!-- Vertical Thumbnails Mock -->
                            <div style="width: 50px; display: flex; flex-direction: column; gap: 8px;">
                                <div style="width:50px; height:50px; border:2.5px solid #00a1e9; border-radius:4px; padding:2px; background:white;"><img id="prev-thumb-0" src="/assets/products/product_main.jpg" style="width:100%; height:100%; object-fit:contain;"></div>
                                <div style="width:50px; height:50px; border:2.5px solid transparent; background:#f9f9f9; border-radius:4px; overflow:hidden;"><img src="/assets/products/product_thumb.jpg" style="width:100%; height:100%; object-fit:cover;"></div>
                                <div style="width:50px; height:50px; border:2.5px solid transparent; background:#f9f9f9; border-radius:4px; display:flex; align-items:center; justify-content:center; color:#ccc"><i class="fas fa-chevron-down"></i></div>
                            </div>
                        </div>
                        
                        <div style="margin-top:20px; display:flex; justify-content:center;">
                             <div style="color:#00a1e9; font-size:1.2rem; cursor:pointer;"><i class="fas fa-cloud-download-alt"></i></div>
                        </div>
                    </div>

                    <!-- RIGHT Column: Purchase Flow -->
                    <div class="preview-details-column">
                        <div style="margin-bottom:24px">
                            <h2 id="prev-title" style="font-size: 1.6rem; font-weight: 800; color: #1a1a1a; margin-bottom: 4px;">商品標題</h2>
                            <div id="prev-code" style="font-size: 0.85rem; color: #888; font-family: monospace; margin-bottom: 12px;">P0000000</div>
                            <p id="prev-desc" style="font-size: 0.9rem; color: #666; line-height: 1.5; margin-bottom: 16px;">商品短描述內容...</p>
                            <a href="#" style="color:#00a1e9; font-size:0.8rem; font-weight:700; text-decoration:none;">查看完整商品資訊</a>
                        </div>

                        <!-- Step 1: Colors -->
                        <div id="prev-s1-block" class="preview-step-block">
                            <div class="prev-step-title">STEP 1 選擇商品顏色 <i class="fas fa-chevron-down" style="font-size:0.6rem"></i></div>
                            <div id="prev-colors" class="prev-color-group"></div>
                        </div>

                        <!-- Step 2: Specs -->
                        <div id="prev-s2-block" class="preview-step-block">
                            <div class="prev-step-title">STEP 2 選擇商品規格 <i class="fas fa-chevron-down" style="font-size:0.6rem"></i></div>
                            <div id="prev-specs" style="display:flex; gap:8px; flex-wrap:wrap"></div>
                        </div>

                        <!-- Step 3: Customization -->
                        <div id="prev-s3-block" class="preview-step-block">
                            <div class="prev-step-title">STEP 3 設計製作 <i class="fas fa-chevron-down" style="font-size:0.6rem"></i></div>
                            <div id="prev-custom-mocks"></div>
                        </div>

                        <!-- Step 4: Printing -->
                        <div id="prev-s4-block" class="preview-step-block">
                            <div class="prev-step-title">STEP 4 印製方式 <i class="fas fa-chevron-down" style="font-size:0.6rem"></i></div>
                            <div id="prev-print-mock"></div>
                        </div>

                        <!-- Step 5: Order Mode -->
                        <div id="prev-s5-block" class="preview-step-block">
                            <div class="prev-step-title">STEP 5 訂購種類 <i class="fas fa-chevron-down" style="font-size:0.6rem"></i></div>
                            <div id="prev-order-modes"></div>
                        </div>

                        <!-- Bottom Summary & CTA -->
                        <div style="margin-top:20px; border-top:1px solid #f0f0f0; padding-top:20px;">
                            <div style="display:flex; justify-content:space-between; align-items:flex-end;">
                                <div style="font-size:0.75rem; color:#888;">預算 2026-01-17 或之前出貨 <i class="fas fa-info-circle"></i></div>
                                <div style="text-align:right">
                                    <span style="font-size:0.8rem; color:#888;">總額(未稅)</span>
                                    <span id="prev-total-price" style="font-size:1.4rem; font-weight:800; color:#00a1e9; margin-left:8px;">NT 0</span>
                                </div>
                            </div>

                            <div class="prev-bottom-actions">
                                <div class="prev-btn-outline">直接購買</div>
                                <div class="prev-btn-cart"><i class="fas fa-shopping-cart"></i> 加入購物車</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    toggleStep(n) {
        const boxes = document.querySelectorAll('.step-box');
        boxes.forEach((b, i) => {
            const body = b.querySelector('.step-body');
            if (i === n) {
                const isActive = b.classList.contains('active');
                b.classList.remove('active');
                if (!isActive) b.classList.add('active');
                body.style.display = isActive ? 'none' : 'block';
            }
        });
    },

    getDefaultUIConfig(productInfo) {
        return {
            version: 1,
            step0: { name: productInfo.title, code: productInfo.id, short_description: productInfo.description, hero_image_url: '' },
            step1: { color_selector: { enabled: true, options: [] } },
            step2: { spec_selector: { enabled: true, options: [] } },
            step3: { customization: { enabled: true, areas: [] } },
            step4: { printing: { mode: 'single', default_option_id: '' } },
            step5: {
                order_modes: {
                    blank: { enabled: true, unit_price: 0, min_qty: 1, lead_time_days: 7 },
                    sample: { enabled: true, unit_price: 0, min_qty: 1, lead_time_days: 14 },
                    bulk: { enabled: true, unit_price: 0, min_qty: 100, lead_time_days: 21 }
                }
            }
        };
    },

    syncPreview() {
        // Collect current state from editor
        const getValue = (name) => this.view.querySelector(`[name="${name}"]`)?.value;
        const isChecked = (name) => !!this.view.querySelector(`[name="${name}"]`)?.checked;

        // Step 0: Basic Info
        const titleEl = document.getElementById('prev-title');
        const codeEl = document.getElementById('prev-code');
        const descEl = document.getElementById('prev-desc');
        const heroEl = document.getElementById('prev-hero-img');
        const thumb0 = document.getElementById('prev-thumb-0');

        if (titleEl) titleEl.innerText = getValue('s0-name') || '未命名商品';
        if (codeEl) codeEl.innerText = getValue('s0-code') || 'P00000000';
        if (descEl) descEl.innerText = getValue('s0-desc') || '商品描述將會顯示在此區域。';
        if (heroEl) heroEl.src = getValue('s0-hero') || '/assets/products/product_main.jpg';
        if (thumb0) thumb0.src = getValue('s0-hero') || '/assets/products/product_main.jpg';

        // Step 1: Colors
        const prevColors = document.getElementById('prev-colors');
        if (prevColors) {
            const enabled = isChecked('s1-enabled');
            if (!enabled) {
                document.getElementById('prev-s1-block').style.display = 'none';
            } else {
                document.getElementById('prev-s1-block').style.display = 'block';
                const rows = Array.from(this.view.querySelectorAll('.color-row'));
                prevColors.innerHTML = rows.map(row => {
                    const val = row.querySelector('[name^="s1-value"]')?.value || '#eee';
                    const active = row.querySelector('[name="s1-default"]')?.checked;
                    return `<div class="prev-color-chip ${active ? 'active' : ''}" style="background:${val}"></div>`;
                }).join('') || '<div style="font-size:0.8rem; color:#999">請新增顏色</div>';
            }
        }

        // Step 2: Specs
        const prevSpecs = document.getElementById('prev-specs');
        if (prevSpecs) {
            const enabled = isChecked('s2-enabled');
            if (!enabled) {
                document.getElementById('prev-s2-block').style.display = 'none';
            } else {
                document.getElementById('prev-s2-block').style.display = 'block';
                const rows = Array.from(this.view.querySelectorAll('.spec-row'));
                prevSpecs.innerHTML = rows.map(row => {
                    const label = row.querySelector('[name^="s2-label"]')?.value || '未命名';
                    const active = row.querySelector('[name="s2-default"]')?.checked;
                    return active ? `<div class="prev-spec-pill">${label}</div>` : '';
                }).join('') || '<div style="font-size:0.8rem; color:#999">未選取預設規格</div>';
            }
        }

        // Step 3: Customization (Mocks)
        const prevCustom = document.getElementById('prev-custom-mocks');
        if (prevCustom) {
            const enabled = isChecked('s3-enabled');
            if (!enabled) {
                document.getElementById('prev-s3-block').style.display = 'none';
            } else {
                document.getElementById('prev-s3-block').style.display = 'block';
                const areas = Array.from(this.view.querySelectorAll('.area-row'));
                prevCustom.innerHTML = areas.map(row => {
                    const name = row.querySelector('[name^="s3-name"]')?.value || '編輯區域';
                    return `
                        <div style="font-size:0.85rem; margin-bottom:6px; font-weight:700">上傳 ${name} 設計</div>
                        <div class="prev-input-mock">
                             <span>請輸入圖片描述，AI將為您生成圖像</span>
                             <div style="display:flex; gap:10px">
                                <i class="far fa-image"></i>
                                <i class="fas fa-upload"></i>
                                <i class="fas fa-magic" style="color:#00a1e9"></i>
                             </div>
                        </div>
                    `;
                }).join('') || '<div style="font-size:0.8rem; color:#999">未設定編輯區域</div>';
            }
        }

        // Step 4: Printing
        const prevPrint = document.getElementById('prev-print-mock');
        if (prevPrint) {
            const selectedId = getValue('s4-default');
            const showSelect = isChecked('s4-selectable');
            const method = app.printingMethods.find(m => m.id === selectedId);

            if (method) {
                prevPrint.innerHTML = `
                    <div class="prev-print-box">
                        <div class="left">
                            <img src="${method.img}" alt="${method.label}">
                            <div style="font-size:0.85rem">
                                <div style="font-weight:800">${method.label}</div>
                                <div style="font-size:0.7rem; color:#888;">${method.desc}</div>
                            </div>
                        </div>
                        ${showSelect ? '<i class="fas fa-chevron-down" style="color:#888; font-size:0.8rem"></i>' : ''}
                    </div>
                `;
            } else {
                prevPrint.innerHTML = '<div style="font-size:0.8rem; color:#999">請選擇預設印製方式</div>';
            }
        }

        // Step 5: Order Types & Price
        const prevOrderModes = document.getElementById('prev-order-modes');
        if (prevOrderModes) {
            const modes = [
                { id: 'blank', label: '空白樣品' },
                { id: 'sample', label: '客製打樣' },
                { id: 'bulk', label: '大宗採購' }
            ];

            let html = '';
            let activeModeData = null;

            modes.forEach((m, idx) => {
                const enabled = isChecked(`s5-${m.id}-enabled`);
                if (enabled) {
                    const price = getValue(`s5-${m.id}-price`) || 0;
                    const isFirst = !activeModeData;
                    if (isFirst) activeModeData = { id: m.id, price };

                    html += `
                        <div class="prev-order-mode ${isFirst ? 'active' : ''}">
                            <div class="prev-radio-indicator"></div>
                            <div style="font-weight:700">${m.label}</div>
                        </div>
                        ${isFirst ? `
                            <div class="prev-qty-box" style="margin-bottom:20px">
                                <div class="prev-qty-controls">
                                    <span class="prev-qty-action">-</span>
                                    <span style="font-weight:800">1</span>
                                    <span class="prev-qty-action">+</span>
                                </div>
                                <div class="prev-price-tag">NT ${price}</div>
                            </div>
                        ` : ''}
                    `;
                }
            });

            prevOrderModes.innerHTML = html || '<div style="font-size:0.8rem; color:red">請至少啟用一個訂購模式</div>';
            document.getElementById('prev-total-price').innerText = activeModeData ? `NT ${activeModeData.price}` : 'NT 0';
        }
    },

    addAreaRow() {
        const container = document.getElementById('s3-areas-list');
        const index = container.querySelectorAll('.area-row').length;
        const div = document.createElement('div');
        div.innerHTML = this.renderAreaRow({ id: 'A' + (index + 1), display_name: '', geometry: { x: 0, y: 0, w: 100, h: 100 }, ai_enabled: true }, index);
        container.appendChild(div.firstElementChild);
        this.syncPreview();
    },

    addColorRow() {
        const container = document.getElementById('s1-colors-list');
        const index = container.querySelectorAll('.color-row').length;
        const div = document.createElement('div');
        div.innerHTML = this.renderColorRow({ id: 'c' + Date.now(), label: '', color_code: '#000000' }, index, null);
        container.appendChild(div.firstElementChild);
        this.syncPreview();
    },

    autoExtractColors() {
        if (!this.currentProduct || !this.currentProduct.variants) return;
        const colors = new Set();
        this.currentProduct.variants.forEach(v => {
            try {
                const meta = JSON.parse(v.metadata || '{}');
                if (meta.color) colors.add(meta.color);
            } catch (e) { }
        });

        if (colors.size === 0) {
            alert('找不到任何變體顏色資訊');
            return;
        }

        const container = document.getElementById('s1-colors-list');
        container.innerHTML = '';
        Array.from(colors).forEach((c, i) => {
            const div = document.createElement('div');
            div.innerHTML = this.renderColorRow({ id: 'c' + i, label: c, color_code: '#cccccc' }, i, i === 0 ? 'c0' : null);
            container.appendChild(div.firstElementChild);
        });
        this.syncPreview();
    },

    addSpecRow() {
        const container = document.getElementById('s2-specs-list');
        const index = container.querySelectorAll('.spec-row').length;
        const div = document.createElement('div');
        div.innerHTML = this.renderSpecRow({ id: 's' + Date.now(), label: '' }, index, null);
        container.appendChild(div.firstElementChild);
        this.syncPreview();
    },

    updateLivePreview() {
        if (!this.currentProduct) return;
        this.syncPreview();
    },

    async saveProductUIConfig(isPublish = false) {
        if (!this.currentProduct) return;
        const productId = this.currentProduct.info.id;

        const uiConfig = this.currentProduct.info.product_ui_config || this.getDefaultUIConfig(this.currentProduct.info);
        this.collectAllStepData(uiConfig);

        try {
            const res = await fetch(`/api/products/${productId}/ui-config`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(uiConfig)
            });
            const result = await res.json();
            if (result.success) {
                if (isPublish) {
                    this.runValidation(true);
                } else {
                    this.showToast('草稿已成功儲存！', 'success');
                }
            } else {
                this.showToast('儲存失敗: ' + (result.error || '未知錯誤'), 'error');
            }
        } catch (e) {
            this.showToast('儲存失敗: ' + e.message, 'error');
        }
    },

    // =====================
    // Version History Methods
    // =====================

    async showVersionHistory() {
        if (!this.currentProduct) return;
        const productId = this.currentProduct.info.id;

        try {
            const res = await fetch(`/api/products/${productId}/versions`, {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });
            const versions = await res.json();

            const modal = document.createElement('div');
            modal.id = 'version-history-modal';
            modal.className = 'modal-overlay';
            modal.innerHTML = `
                <div class="modal-content" style="max-width: 700px; max-height: 80vh; overflow: hidden; display: flex; flex-direction: column;">
                    <div class="modal-header">
                        <h3><i class="fas fa-history"></i> 版本歷史</h3>
                        <button onclick="document.getElementById('version-history-modal').remove()" class="btn-ghost-sm">✕</button>
                    </div>
                    <div style="padding: 16px; overflow-y: auto; flex: 1;">
                        <div style="margin-bottom: 16px; display: flex; gap: 12px;">
                            <button class="btn-pill btn-pill-blue" onclick="app.showCreateVersionModal()">
                                <i class="fas fa-bookmark"></i> 建立命名版本
                            </button>
                            <button class="btn-pill btn-pill-outline" onclick="app.showCompareVersionsModal()">
                                <i class="fas fa-code-branch"></i> 比較版本
                            </button>
                        </div>
                        ${versions.length === 0 ? '<p style="color: #888; text-align: center;">尚無版本記錄</p>' : `
                        <table class="data-table" style="width: 100%;">
                            <thead>
                                <tr>
                                    <th>版本</th>
                                    <th>名稱</th>
                                    <th>建立時間</th>
                                    <th>建立者</th>
                                    <th>操作</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${versions.map((v, i) => `
                                    <tr>
                                        <td><strong>v${v.version_number}</strong> ${i === 0 ? '<span style="color: #10B981; font-size: 11px;">當前</span>' : ''}</td>
                                        <td>${v.version_name || '<span style="color: #888;">自動儲存</span>'}</td>
                                        <td>${new Date(v.created_at).toLocaleString('zh-TW')}</td>
                                        <td>${v.created_by_name || '-'}</td>
                                        <td>
                                            ${i > 0 ? `<button class="btn-link" onclick="app.restoreVersion('${v.id}', ${v.version_number})">還原</button>` : ''}
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                        `}
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        } catch (e) {
            this.showToast('載入版本歷史失敗', 'error');
        }
    },

    showCreateVersionModal() {
        const modal = document.createElement('div');
        modal.id = 'create-version-modal';
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 450px;">
                <div class="modal-header">
                    <h3><i class="fas fa-bookmark"></i> 建立命名版本</h3>
                    <button onclick="document.getElementById('create-version-modal').remove()" class="btn-ghost-sm">✕</button>
                </div>
                <div style="padding: 20px;">
                    <div class="form-group">
                        <label>版本名稱 <span style="color: red;">*</span></label>
                        <input type="text" id="new-version-name" class="form-input" placeholder="例如：春季促銷版、客戶A專用">
                    </div>
                    <div class="form-group">
                        <label>備註</label>
                        <textarea id="new-version-notes" class="form-input" rows="3" placeholder="可選的版本備註"></textarea>
                    </div>
                    <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 20px;">
                        <button class="btn-ghost-sm" onclick="document.getElementById('create-version-modal').remove()">取消</button>
                        <button class="btn-pill btn-pill-blue" onclick="app.submitCreateVersion()">建立版本</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        document.getElementById('new-version-name').focus();
    },

    async submitCreateVersion() {
        const name = document.getElementById('new-version-name').value.trim();
        const notes = document.getElementById('new-version-notes').value.trim();

        if (!name) {
            this.showToast('請輸入版本名稱', 'error');
            return;
        }

        if (!this.currentProduct) return;
        const productId = this.currentProduct.info.id;

        try {
            const res = await fetch(`/api/products/${productId}/versions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({ version_name: name, notes })
            });

            const result = await res.json();
            if (result.success) {
                document.getElementById('create-version-modal')?.remove();
                document.getElementById('version-history-modal')?.remove();
                this.showToast(`版本 "${name}" 已建立`, 'success');
                this.showVersionHistory(); // Refresh list
            } else {
                this.showToast(result.error || '建立失敗', 'error');
            }
        } catch (e) {
            this.showToast('建立版本失敗', 'error');
        }
    },

    async restoreVersion(versionId, versionNumber) {
        if (!confirm(`確定要還原到版本 v${versionNumber} 嗎？目前的變更將會失去。`)) return;

        if (!this.currentProduct) return;
        const productId = this.currentProduct.info.id;

        try {
            const res = await fetch(`/api/products/${productId}/versions/${versionId}/restore`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });

            const result = await res.json();
            if (result.success) {
                document.getElementById('version-history-modal')?.remove();
                this.showToast(`已還原到版本 v${versionNumber}`, 'success');
                // Reload product to show restored config
                this.renderProductEdit({ id: productId });
            } else {
                this.showToast(result.error || '還原失敗', 'error');
            }
        } catch (e) {
            this.showToast('還原版本失敗', 'error');
        }
    },

    async showCompareVersionsModal() {
        if (!this.currentProduct) return;
        const productId = this.currentProduct.info.id;

        try {
            const res = await fetch(`/api/products/${productId}/versions?limit=20`, {
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
            });
            const versions = await res.json();

            if (versions.length < 2) {
                this.showToast('至少需要 2 個版本才能比較', 'error');
                return;
            }

            const options = versions.map(v =>
                `<option value="${v.id}">v${v.version_number} - ${v.version_name || '自動儲存'} (${new Date(v.created_at).toLocaleDateString('zh-TW')})</option>`
            ).join('');

            const modal = document.createElement('div');
            modal.id = 'compare-versions-modal';
            modal.className = 'modal-overlay';
            modal.innerHTML = `
                <div class="modal-content" style="max-width: 900px; max-height: 85vh; overflow: hidden; display: flex; flex-direction: column;">
                    <div class="modal-header">
                        <h3><i class="fas fa-code-branch"></i> 版本比較</h3>
                        <button onclick="document.getElementById('compare-versions-modal').remove()" class="btn-ghost-sm">✕</button>
                    </div>
                    <div style="padding: 16px; border-bottom: 1px solid #eee; display: flex; gap: 16px; align-items: center;">
                        <div style="flex: 1;">
                            <label>版本 A</label>
                            <select id="compare-version-a" class="form-input">${options}</select>
                        </div>
                        <div style="padding-top: 20px;"><i class="fas fa-exchange-alt"></i></div>
                        <div style="flex: 1;">
                            <label>版本 B</label>
                            <select id="compare-version-b" class="form-input">
                                ${versions.length > 1 ? versions.map((v, i) =>
                `<option value="${v.id}" ${i === 1 ? 'selected' : ''}>v${v.version_number} - ${v.version_name || '自動儲存'}</option>`
            ).join('') : options}
                            </select>
                        </div>
                        <button class="btn-pill btn-pill-blue" onclick="app.runVersionCompare()" style="margin-top: 20px;">
                            <i class="fas fa-search"></i> 比較
                        </button>
                    </div>
                    <div id="compare-result" style="padding: 16px; overflow-y: auto; flex: 1;">
                        <p style="color: #888; text-align: center;">選擇兩個版本後點擊比較</p>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
        } catch (e) {
            this.showToast('載入版本列表失敗', 'error');
        }
    },

    async runVersionCompare() {
        if (!this.currentProduct) return;
        const productId = this.currentProduct.info.id;
        const versionA = document.getElementById('compare-version-a').value;
        const versionB = document.getElementById('compare-version-b').value;

        if (versionA === versionB) {
            this.showToast('請選擇不同的版本', 'error');
            return;
        }

        const resultDiv = document.getElementById('compare-result');
        resultDiv.innerHTML = '<p style="text-align: center;"><i class="fas fa-spinner fa-spin"></i> 比較中...</p>';

        try {
            const res = await fetch(`/api/products/${productId}/versions/compare`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({ version_a: versionA, version_b: versionB })
            });

            const result = await res.json();

            if (result.diff.length === 0) {
                resultDiv.innerHTML = '<p style="text-align: center; color: #10B981;"><i class="fas fa-check-circle"></i> 兩個版本完全相同，無差異</p>';
                return;
            }

            resultDiv.innerHTML = `
                <div style="margin-bottom: 12px;">
                    <strong>共發現 ${result.diff.length} 項差異</strong>
                </div>
                <table class="data-table" style="width: 100%;">
                    <thead>
                        <tr>
                            <th>路徑</th>
                            <th>類型</th>
                            <th>v${result.version_a.version_number} 值</th>
                            <th>v${result.version_b.version_number} 值</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${result.diff.map(d => `
                            <tr>
                                <td><code>${d.path}</code></td>
                                <td>
                                    ${d.type === 'added' ? '<span style="color: #10B981;">新增</span>' :
                    d.type === 'deleted' ? '<span style="color: #EF4444;">刪除</span>' :
                        '<span style="color: #F59E0B;">修改</span>'}
                                </td>
                                <td style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${d.oldValue !== undefined ? JSON.stringify(d.oldValue).slice(0, 50) : '-'}</td>
                                <td style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${d.newValue !== undefined ? JSON.stringify(d.newValue).slice(0, 50) : '-'}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            `;
        } catch (e) {
            resultDiv.innerHTML = '<p style="color: #EF4444;">比較失敗</p>';
        }
    },

    collectAllStepData(uiConfig) {
        const catSelect = this.view.querySelector('[name="s0-category"]');
        const nameInput = this.view.querySelector('[name="s0-name"]');
        const codeInput = this.view.querySelector('[name="s0-code"]');
        const descInput = this.view.querySelector('[name="s0-desc"]');
        const heroInput = this.view.querySelector('[name="s0-hero"]');

        // Update product info category_id
        if (this.currentProduct && catSelect) {
            this.currentProduct.info.category_id = catSelect.value;
        }

        uiConfig.step0.name = nameInput?.value;
        uiConfig.step0.code = codeInput?.value;
        uiConfig.step0.short_description = descInput?.value;
        uiConfig.step0.hero_image_url = heroInput?.value;

        // Step 1
        uiConfig.step1.color_selector.enabled = this.view.querySelector('[name="s1-enabled"]')?.checked;
        uiConfig.step1.color_selector.options = Array.from(this.view.querySelectorAll('.color-row')).map((row, i) => ({
            id: row.querySelector('[name="s1-default"]')?.value,
            label: row.querySelector('[name^="s1-label"]')?.value,
            color_code: row.querySelector('[name^="s1-value"]')?.value,
            sort: i
        }));
        uiConfig.step1.color_selector.default_option_id = this.view.querySelector('[name="s1-default"]:checked')?.value;

        // Step 2
        uiConfig.step2.spec_selector.enabled = this.view.querySelector('[name="s2-enabled"]')?.checked;
        uiConfig.step2.spec_selector.options = Array.from(this.view.querySelectorAll('.spec-row')).map((row, i) => ({
            id: row.querySelector('[name="s2-default"]')?.value,
            label: row.querySelector('[name^="s2-label"]')?.value,
            sort: i
        }));
        uiConfig.step2.spec_selector.default_option_id = this.view.querySelector('[name="s2-default"]:checked')?.value;

        // Step 3
        uiConfig.step3.customization.enabled = this.view.querySelector('[name="s3-enabled"]')?.checked;
        uiConfig.step3.customization.areas = Array.from(this.view.querySelectorAll('.area-row')).map((row, i) => {
            let geo = {};
            try { geo = JSON.parse(row.querySelector('[name^="s3-geo"]')?.value || '{}'); } catch (e) { }
            return {
                id: row.querySelector('[name^="s3-id"]')?.value,
                display_name: row.querySelector('[name^="s3-name"]')?.value,
                geometry: geo,
                ai_enabled: row.querySelector('[name^="s3-ai"]')?.checked,
                sort: i
            };
        });

        // Step 4
        uiConfig.step4.printing.default_option_id = this.view.querySelector('[name="s4-default"]')?.value;
        uiConfig.step4.printing.frontend_selectable = this.view.querySelector('[name="s4-selectable"]')?.checked;

        // Step 5
        ['blank', 'sample', 'bulk'].forEach(mode => {
            uiConfig.step5.order_modes[mode] = {
                enabled: this.view.querySelector(`[name="s5-${mode}-enabled"]`)?.checked,
                unit_price: parseFloat(this.view.querySelector(`[name="s5-${mode}-price"]`)?.value) || 0,
                min_qty: parseInt(this.view.querySelector(`[name="s5-${mode}-moq"]`)?.value) || 1,
                lead_time_days: parseInt(this.view.querySelector(`[name="s5-${mode}-lead"]`)?.value) || 7
            };
        });
    },

    async runValidation(isPublishAction = false) {
        if (!this.currentProduct) return;
        const productId = this.currentProduct.info.id;

        // Ensure latest data is in uiConfig before validation
        const uiConfig = this.currentProduct.info.product_ui_config || this.getDefaultUIConfig(this.currentProduct.info);
        this.collectAllStepData(uiConfig);

        const res = await fetch(`/api/products/${productId}/ui-config/validate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(uiConfig)
        });
        const result = await res.json();

        const panel = document.getElementById('validation-panel');
        const title = document.getElementById('validation-title');
        const list = document.getElementById('validation-list');

        panel.style.display = 'block';
        list.innerHTML = '';

        if (result.success) {
            title.innerHTML = '<i class="fas fa-check-circle" style="color:var(--success)"></i> 配置驗證通過';
            title.style.color = 'var(--success)';
            if (isPublishAction) alert('配置已成功發布至前台！');
        } else {
            title.innerHTML = '<i class="fas fa-exclamation-triangle"></i> 配置驗證失敗 (' + result.errors.length + ')';
            title.style.color = 'var(--danger)';
            result.errors.forEach(err => {
                const li = document.createElement('li');
                li.innerText = `[${err.code}] ${err.message}`;
                list.appendChild(li);
            });
            if (isPublishAction) alert('發布中斷：請修正驗證錯誤後再試。');
        }

        panel.scrollIntoView({ behavior: 'smooth' });
    },


    async fetchNextId() {
        const cat = document.getElementById('p-category')?.value || 'PRD';
        const res = await fetch(`/api/utils/next-id?category=${cat} `);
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
    < tr >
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
                </tr >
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
    < div class="modal" >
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
            </div >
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
    // Other Helpers
    // =====================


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
    async renderDashboard() {
        this.view.innerHTML = `<div style="padding: 40px; text-align: center;"><i class="fas fa-circle-notch fa-spin" style="font-size: 2rem; color: var(--primary);"></i><p>分析數據讀取中...</p></div>`;

        try {
            // Fetch stats and per-product progress
            const [statsRes, productsProgressRes] = await Promise.all([
                fetch('/api/stats'),
                fetch('/api/dashboard/all-products-progress', {
                    headers: { 'Authorization': 'Bearer ' + localStorage.getItem('inkslap_token') }
                })
            ]);

            if (!statsRes.ok) {
                const text = await statsRes.text();
                throw new Error(`伺服器回應錯誤 (${statsRes.status}): ${text.slice(0, 100)}`);
            }
            const stats = await statsRes.json();

            // Get per-product progress
            let productsProgress = [];
            if (productsProgressRes.ok) {
                const progressData = await productsProgressRes.json();
                productsProgress = progressData.products || [];
            }

            // Role display names
            const roleDisplayNames = {
                admin: '管理員', procurement: '採購', designer: '設計',
                cs: '客服', production: '生管', logistics: '物流',
                planner: '企劃', marketing: '行銷'
            };

            this.view.innerHTML = `
                <div class="header-actions">
                    <h1 class="page-title">數據分佈與營運總覽</h1>
                    <div style="font-size: 0.85rem; color: var(--text-muted)">最後更新時間: ${new Date().toLocaleTimeString()}</div>
                </div>

                <!-- 商品進度列表（每商品獨立進度條） -->
                <div class="card" style="margin-bottom: 24px;">
                    <div class="card-body">
                        <h3 style="margin-bottom: 20px; font-weight: 700; color: var(--text-main); display: flex; align-items: center; justify-content: space-between;">
                            <span>
                                <i class="fas fa-tasks" style="color: var(--primary); margin-right: 8px;"></i>
                                商品工作流程進度
                            </span>
                            <span style="font-size: 0.8rem; color: var(--text-muted); font-weight: 400;">
                                共 ${productsProgress.length} 個商品
                            </span>
                        </h3>
                        
                        ${productsProgress.length === 0 ? `
                            <div style="text-align: center; padding: 40px; color: var(--text-muted);">
                                <i class="fas fa-box-open" style="font-size: 3rem; margin-bottom: 16px; opacity: 0.3;"></i>
                                <p>尚無商品</p>
                            </div>
                        ` : `
                            <div style="display: grid; gap: 16px;">
                                ${productsProgress.map(p => `
                                    <div class="product-progress-item" 
                                         style="background: var(--bg); border-radius: 12px; padding: 16px; cursor: pointer; transition: all 0.2s ease;"
                                         onclick="app.navigate('products', {editId: '${p.product_id}'})"
                                         onmouseover="this.style.boxShadow='0 4px 12px rgba(0,0,0,0.1)'"
                                         onmouseout="this.style.boxShadow='none'">
                                        
                                        <!-- Product Header -->
                                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                                            <div>
                                                <span style="font-weight: 600; color: var(--text-main);">${p.title}</span>
                                                <span style="font-size: 0.75rem; color: var(--text-muted); margin-left: 8px;">${p.product_code || p.product_id}</span>
                                                <span style="font-size: 0.7rem; padding: 2px 8px; border-radius: 4px; margin-left: 8px;
                                                    background: ${p.status === 'active' ? '#d1fae5' : '#fef3c7'}; 
                                                    color: ${p.status === 'active' ? '#047857' : '#b45309'};">
                                                    ${p.status === 'active' ? '已上架' : '草稿'}
                                                </span>
                                            </div>
                                            <span style="font-weight: 700; color: ${p.percent === 100 ? '#10b981' : 'var(--primary)'}; font-size: 1.1rem;">
                                                ${p.percent}%
                                            </span>
                                        </div>
                                        
                                        <!-- Timeline Nodes -->
                                        ${p.stages && p.stages.length > 0 ? `
                                            <div style="display: flex; align-items: flex-start; position: relative; padding: 0 10px;">
                                                <!-- Progress Line -->
                                                <div style="position: absolute; top: 12px; left: 25px; right: 25px; height: 3px; background: var(--border); border-radius: 2px; z-index: 1;">
                                                    <div style="height: 100%; background: linear-gradient(135deg, #667eea, #764ba2); width: ${p.percent}%; border-radius: 2px; transition: width 0.5s ease;"></div>
                                                </div>
                                                
                                                <!-- Stage Nodes -->
                                                ${p.stages.map((stage, idx) => `
                                                    <div style="flex: 1; display: flex; flex-direction: column; align-items: center; z-index: 2;">
                                                        <div style="
                                                            width: 24px; height: 24px; border-radius: 50%; 
                                                            display: flex; align-items: center; justify-content: center;
                                                            background: ${stage.status === 'completed' ? '#10b981' : stage.status === 'in_progress' ? 'var(--primary)' : 'var(--bg-card)'};
                                                            border: 2px solid ${stage.status === 'completed' ? '#10b981' : stage.status === 'in_progress' ? 'var(--primary)' : 'var(--border)'};
                                                            color: ${stage.status === 'pending' ? 'var(--text-muted)' : 'white'};
                                                            font-size: 0.6rem; font-weight: 600;
                                                        " title="${stage.name} (${stage.owners.map(r => roleDisplayNames[r] || r).join('/')})">
                                                            ${stage.status === 'completed' ? '<i class="fas fa-check" style="font-size: 0.55rem;"></i>' : (idx + 1)}
                                                        </div>
                                                        <div style="margin-top: 6px; text-align: center; max-width: 70px;">
                                                            <div style="font-size: 0.6rem; color: ${stage.status === 'in_progress' ? 'var(--primary)' : 'var(--text-muted)'}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                                                ${stage.name}
                                                            </div>
                                                        </div>
                                                    </div>
                                                `).join('')}
                                            </div>
                                        ` : ''}
                                        
                                        <!-- Current Stage Info -->
                                        ${p.current_stage ? `
                                            <div style="margin-top: 12px; padding-top: 10px; border-top: 1px dashed var(--border); font-size: 0.75rem; color: var(--text-muted);">
                                                <i class="fas fa-user-clock" style="margin-right: 4px; color: var(--primary);"></i>
                                                目前：${p.current_stage.name} 
                                                <span style="margin-left: 8px;">負責人：${p.current_stage.owners.map(r => roleDisplayNames[r] || r).join('/')}</span>
                                            </div>
                                        ` : ''}
                                    </div>
                                `).join('')}
                            </div>
                        `}
                    </div>
                </div>

                <!-- 核心營運指標 -->
                <div class="stats-grid">
                    <div class="stat-card" onclick="app.navigate('placeholder-sales')">
                        <div class="stat-icon" style="background:var(--gradient-1)">
                            <i class="fas fa-dollar-sign"></i>
                        </div>
                        <div class="stat-info">
                            <div class="stat-value">$${(stats.orders?.revenue || 0).toLocaleString()}</div>
                            <div class="stat-label">累積銷售額</div>
                            <div class="stat-change positive">營收正常</div>
                        </div>
                    </div>
                    <div class="stat-card" onclick="app.navigate('orders')">
                        <div class="stat-icon" style="background:var(--gradient-2)">
                            <i class="fas fa-shopping-cart"></i>
                        </div>
                        <div class="stat-info">
                            <div class="stat-value">${stats.pending_orders || 0}</div>
                            <div class="stat-label">待處理訂單</div>
                            <div class="stat-change ${stats.pending_orders > 10 ? 'warning' : 'neutral'}">${stats.pending_orders > 10 ? '量體集中' : '處理量正常'}</div>
                        </div>
                    </div>
                    <div class="stat-card" onclick="app.navigate('work-orders', {status: 'overdue'})">
                        <div class="stat-icon" style="background:linear-gradient(135deg, #ff416c, #ff4b2b)">
                            <i class="fas fa-exclamation-triangle"></i>
                        </div>
                        <div class="stat-info">
                            <div class="stat-value">${stats.supply_chain?.overdue || 0}</div>
                            <div class="stat-label">逾期製令</div>
                            <div class="stat-change danger">需密切追蹤</div>
                        </div>
                    </div>
                    <div class="stat-card" onclick="app.navigate('logistics')">
                        <div class="stat-icon" style="background:linear-gradient(135deg, #1e3c72, #2a5298)">
                            <i class="fas fa-truck"></i>
                        </div>
                        <div class="stat-info">
                            <div class="stat-value">${stats.logistics_pending || 0}</div>
                            <div class="stat-label">待出貨包裹</div>
                            <div class="stat-change neutral">物流作業中</div>
                        </div>
                    </div>
                </div>

                <div style="display: grid; grid-template-columns: 2fr 1.2fr; gap: 24px; margin-top: 24px;">
                    <!-- 週趨勢分析 -->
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

                    <!-- 供應鏈負載狀態 -->
                    <div class="card">
                        <div class="card-body">
                            <h3 style="margin-bottom: 16px; font-weight: 700; color: var(--text-main);">供應鏈產能負荷</h3>
                            <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 24px;">當前「生產中」各單位負荷量</p>
                            
                            <div style="margin-bottom: 24px;">
                                <div style="display:flex; justify-content:space-between; margin-bottom:8px">
                                    <span style="font-size:0.9rem">🏭 工廠基本生產</span>
                                    <span style="font-weight:600">${stats.supply_chain?.factory_load || 0} 件</span>
                                </div>
                                <div style="height:8px; border-radius:4px; background:var(--bg-hover); overflow:hidden;">
                                    <div style="width:${Math.min(100, (stats.supply_chain?.factory_load || 0) * 10)}%; height:100%; background:var(--primary); transition:0.3s;"></div>
                                </div>
                            </div>

                            <div style="margin-bottom: 24px;">
                                <div style="display:flex; justify-content:space-between; margin-bottom:8px">
                                    <span style="font-size:0.9rem">🎨 加工廠工藝印製</span>
                                    <span style="font-weight:600">${stats.supply_chain?.processor_load || 0} 件</span>
                                </div>
                                <div style="height:8px; border-radius:4px; background:var(--bg-hover); overflow:hidden;">
                                    <div style="width:${Math.min(100, (stats.supply_chain?.processor_load || 0) * 20)}%; height:100%; background:#43e97b; transition:0.3s;"></div>
                                </div>
                            </div>

                            <div style="background:var(--bg); border-radius:8px; padding:16px; border:1px dashed var(--border);">
                                <div style="font-size:0.8rem; color:var(--text-muted); line-height:1.6">
                                    💡 系統提示：目前工廠端負荷為 ${(stats.supply_chain?.factory_load || 0) > 5 ? '高' : '正常'}。<br>
                                    逾期項目中有 ${stats.supply_chain?.overdue || 0} 件需要今日優先處理。
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        } catch (e) {
            this.view.innerHTML = `<div class="card"><div class="card-body"><h3>數據載入失敗</h3><p>${e.message}</p></div></div>`;
        }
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
                    ${o.product_id === 'P20250132' ? `
                    <div style="background: white; border: 1px solid #0099de; border-radius: 8px; padding: 15px; margin-bottom: 20px; display: flex; align-items: center; gap: 15px; box-shadow: 0 2px 8px rgba(0, 153, 222, 0.1);">
                        <img src="https://via.placeholder.com/60?text=Cup" style="width:60px; height:60px; object-fit:contain; border-radius:4px">
                        <div style="flex:1">
                            <div style="font-weight:700; font-size:1rem; color:var(--text-main)">雙層玻璃泡茶杯 <span style="font-weight:normal; color:#888; font-size:0.8rem">P20250132</span></div>
                            <div style="font-size:0.8rem; color:#666; margin-top:4px">規格: 玻璃/不鏽鋼 | 烤花 | 大宗採購</div>
                        </div>
                        <div style="text-align:right">
                            <div style="font-weight:700; color:#f65b13">$20,400</div>
                            <div style="font-size:0.75rem; color:#888">Qty: 100</div>
                        </div>
                    </div>
                    ` : ''}
                    <div class="order-info-grid">
                        <div><strong>狀態</strong><br><span class="status-badge status-${o.status}">${this.getOrderStatusLabel(o.status)}</span></div>
                        <div><strong>客戶</strong><br>${o.company_name || '-'}</div>
                        <div><strong>商品</strong><br>${o.product_title || '-'}</div>
                        <div><strong>情境</strong><br>${o.scenario_type}</div>
                        <div><strong>數量</strong><br>${o.quantity}</div>
                        <div><strong>總金額</strong><br>$${(o.total_price || 0).toLocaleString()}</div>
                    </div>
                    ${o.notes ? `<div class="form-group"><strong>備註</strong><p>${o.notes}</p></div>` : ''}
                    <h4 style="margin-top:20px">供應鏈執行狀態</h4>
                    <div style="background:var(--bg); border-radius:8px; padding:15px; border:1px solid var(--border); margin-top:10px;">
                        <div style="font-size:0.9rem; margin-bottom:10px;"><strong>工廠/加工廠工單</strong></div>
                        ${(o.work_orders || []).map(wo => `
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; font-size:0.85rem;">
                                <span>${wo.role === 'factory' ? '🏭 工廠' : '🎨 加工'} - ${wo.vendor_name}</span>
                                <span class="status-badge status-${wo.status}">${wo.status}</span>
                            </div>
                        `).join('')}
                        ${o.work_orders?.length === 0 ? '<p style="font-size:0.8rem; color:var(--text-muted)">無關聯工單</p>' : ''}
                    </div>

                    <div style="background:var(--bg); border-radius:8px; padding:15px; border:1px solid var(--border); margin-top:10px;">
                        <div style="font-size:0.9rem; margin-bottom:10px;"><strong>物流單狀態</strong></div>
                        ${(o.logistics_orders || []).map(lo => `
                            <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.85rem;">
                                <span>🚚 ${lo.vendor_name || '預設物流'} (${lo.tracking_number || '待填'})</span>
                                <span class="status-badge status-${lo.status}">${lo.status}</span>
                            </div>
                        `).join('')}
                        ${o.logistics_orders?.length === 0 ? '<p style="font-size:0.8rem; color:var(--text-muted)">無關聯物流單</p>' : ''}
                    </div>

                    <h4 style="margin-top:20px">訂單狀態歷史</h4>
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
    },

    // =====================
    // Supply Chain: Work Orders & Logistics
    // =====================

    async renderWorkOrders() {
        const roleFilter = document.getElementById('wo-role-filter')?.value || '';

        // Custom Placeholder logic for the Case Study
        this.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">生產製令管理 <small style="font-size:1rem; font-weight:normal; color:var(--text-muted)">- 雙層玻璃泡茶杯 案例</small></h1>
                <div class="filter-group">
                    <select id="wo-role-filter" class="form-control" onchange="app.renderWorkOrders()">
                        <option value="">全部類別</option>
                        <option value="factory" ${roleFilter === 'factory' ? 'selected' : ''}>🏭 工廠製造 (橘色體系)</option>
                        <option value="processor" ${roleFilter === 'processor' ? 'selected' : ''}>🎨 加工印製 (紅色體系)</option>
                    </select>
                </div>
            </div>

            <div id="supply-chain-placeholder-content">
                ${roleFilter === 'factory' ? this.getFactoryPlaceholderHTML() :
                roleFilter === 'processor' ? this.getProcessorPlaceholderHTML() :
                    this.getDefaultWorkOrdersHTML()}
            </div>
        `;
        if (!roleFilter) this.loadWorkOrders();
    },

    getFactoryPlaceholderHTML() {
        return `
            <div class="theme-factory" style="background: white; border-radius: 12px; border: 1px solid var(--border); overflow: hidden;">
                <div style="background: var(--primary); color: white; padding: 20px; display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <h2 style="margin:0">您好，恒運玻璃製品有限公司</h2>
                        <p style="margin:5px 0 0; opacity:0.8; font-size:0.9rem">您有新的 1 筆訂單來自 一刻製品</p>
                    </div>
                    <div style="background: rgba(255,255,255,0.2); padding: 8px 16px; border-radius: 4px;">工廠端管理介面 (模擬)</div>
                </div>
                <div style="padding: 24px;">
                    <table class="data-table">
                        <thead>
                            <tr style="background:#f9fafb">
                                <th>訂單編號</th>
                                <th>訂單日期</th>
                                <th>單據類型</th>
                                <th>付款狀態</th>
                                <th>運送狀態</th>
                                <th>訂單件數</th>
                                <th>總金額</th>
                                <th>操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>INKSLAP251112027</td>
                                <td>2025-12-12</td>
                                <td>銷貨單 / 一般訂單</td>
                                <td>月結付款</td>
                                <td style="color:var(--primary); font-weight:600">配送中<br><small>8181507681 (新竹物流)</small></td>
                                <td>100</td>
                                <td>$20,475</td>
                                <td><button class="btn btn-sm btn-primary">查看詳情</button></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    },

    getProcessorPlaceholderHTML() {
        return `
            <div class="theme-processor" style="background: white; border-radius: 12px; border: 1px solid var(--border); overflow: hidden;">
                <div style="background: var(--primary); color: white; padding: 20px; display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <h2 style="margin:0">您好，鑫仁玻璃科技有限公司</h2>
                        <p style="margin:5px 0 0; opacity:0.8; font-size:0.9rem">您有新的 1 筆訂單來自 一刻製品 - 雙層玻璃泡茶杯 加工完成</p>
                    </div>
                </div>
                <div style="padding: 24px; display: grid; grid-template-columns: 1fr 1fr 1.5fr; gap: 24px;">
                    <div class="card" style="border-radius:8px">
                        <div style="background:var(--primary); color:white; padding:10px; font-weight:600">商品細節表</div>
                        <div style="padding:15px; font-size:0.85rem; line-height:2">
                            <strong>製單編號:</strong> 12345-001<br>
                            <strong>產品名稱:</strong> 雙層玻璃泡茶杯<br>
                            <strong>產品編號:</strong> AAA-001<br>
                            <strong>入箱方式:</strong> 50隻入密封袋, 10袋/箱<br>
                            <strong>訂單數量:</strong> 100pcs<br>
                            <strong>外箱尺寸:</strong> 70*60*40cm
                        </div>
                    </div>
                    <div class="card" style="border-radius:8px">
                        <div style="background:#eee; padding:10px; font-weight:600">客製資訊</div>
                        <div style="padding:15px; font-size:0.85rem;">
                            <strong>客製圖像:</strong> <br>
                            <img src="https://img.icons8.com/ios-filled/50/000000/tea-cup.png" style="width:40px; margin:10px 0;">
                            <br>
                            <strong>加工工藝:</strong> 烤花<br>
                            <strong>加工顏色:</strong> 1 色<br>
                            <strong>相對位置:</strong> 正視水瓶，垂直置中
                        </div>
                    </div>
                    <div class="card" style="border-radius:8px; text-align:center">
                        <div style="background:#eee; padding:10px; font-weight:600">成品示意圖</div>
                        <div style="padding:20px;">
                            <img src="https://via.placeholder.com/200x300?text=雙層玻璃泡茶杯" style="max-height:250px; border:1px solid #ddd">
                            <p style="margin-top:10px; font-size:0.75rem; color:#888">示意圖預覽</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },

    getDefaultWorkOrdersHTML() {
        return `<div class="card"><table class="data-table"><thead><tr><th>製令編號</th><th>來源單號</th><th>品項</th><th>角色</th><th>狀態</th><th>建立時間</th><th>操作</th></tr></thead><tbody id="work-orders-body"></tbody></table></div>`;
    },

    async loadWorkOrders() {
        const role = document.getElementById('wo-role-filter')?.value || '';
        const res = await fetch(`/api/work-orders?role=${role}`);
        const rows = await res.json();
        const tbody = document.getElementById('work-orders-body');
        if (!tbody) return;

        if (rows.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center">目前無製令單</td></tr>';
            return;
        }

        tbody.innerHTML = rows.map(wo => `
            <tr>
                <td><code>${wo.id}</code></td>
                <td><a href="#" onclick="app.viewOrder('${wo.order_id}')">${wo.order_number}</a></td>
                <td>${wo.product_title}</td>
                <td>${wo.role === 'factory' ? '🏭 工廠' : '🎨 加工'}</td>
                <td><span class="status-badge status-${wo.status}">${wo.status}</span></td>
                <td>${new Date(wo.created_at).toLocaleDateString()}</td>
                <td>
                    <button class="btn btn-sm" onclick="app.showWorkOrderModal('${wo.id}', '${wo.status}')"><i class="fas fa-edit"></i> 狀態</button>
                </td>
            </tr>
        `).join('');
    },

    showWorkOrderModal(id, current) {
        const statuses = ['pending', 'confirmed', 'in_production', 'completed', 'cancelled'];
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header"><h3>更新製令進度</h3><button class="btn" onclick="this.closest('.modal-overlay').remove()">✕</button></div>
                <div class="modal-body">
                    <div class="form-group"><label>新狀態</label>
                        <select id="new-wo-status" class="form-control">${statuses.map(s => `<option value="${s}" ${s === current ? 'selected' : ''}>${s}</option>`).join('')}</select>
                    </div>
                    <div class="form-group"><label>進度說明</label><input id="wo-status-note" class="form-control" placeholder="請輸入生產備註..."></div>
                </div>
                <div class="modal-footer"><button class="btn" onclick="this.closest('.modal-overlay').remove()">取消</button><button class="btn btn-primary" onclick="app.updateWorkOrderStatus('${id}')">更新同步</button></div>
            </div>
        `;
        document.body.appendChild(modal);
    },

    async updateWorkOrderStatus(id) {
        const status = document.getElementById('new-wo-status').value;
        const notes = document.getElementById('wo-status-note').value;
        await fetch(`/api/work-orders/${id}/status`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, notes, changed_by: 'admin' }) });
        document.querySelector('.modal-overlay').remove();
        this.renderWorkOrders();
    },

    async renderLogistics() {
        this.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">物流配送管理 <small style="font-size:1rem; font-weight:normal; color:var(--text-muted)">- 追蹤與撤銷模擬</small></h1>
                <div style="background:var(--bg-card); padding:20px; border-radius:12px; border:1px solid var(--border); width:100%">
                    <div style="display:flex; gap:24px;">
                        <div style="flex:1" class="theme-logistics">
                            <h3 style="color:var(--primary); margin-bottom:15px">您好，群龍股份有限公司</h3>
                            <div class="form-group"><label>託運單號查詢</label><input class="form-control" placeholder="請輸入託運單號..."></div>
                            <div style="display:flex; gap:10px">
                                <button class="btn btn-primary">查詢</button>
                                <button class="btn">匯出查詢結果</button>
                            </div>
                        </div>
                        <div style="flex:2; background:#f9fbff; padding:20px; border-radius:8px; border:1px solid #dcebfa">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px">
                                <strong>叫貨記錄 Track & Cancel</strong>
                                <span class="status-badge" style="background:#2196f3; color:white">已送達</span>
                            </div>
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:20px; font-size:0.85rem">
                                <div>
                                    <strong>收件貨件地址資訊</strong><br>
                                    一刻製品 台北市大安區光復南路...<br>
                                    <small>2026-01-05 (預計送達)</small>
                                </div>
                                <div>
                                    <strong>貨件運送地資訊</strong><br>
                                    群龍股份有限公司 Nancy<br>
                                    台北市大安區光復南路290巷26號...
                                </div>
                            </div>
                            <div style="margin-top:20px; font-size:0.75rem; border-top:1px solid #eee; padding-top:10px">
                                <strong>狀態對照時間表</strong>
                                <div style="display:flex; justify-content:space-between; margin-top:5px; color:#666">
                                    <span>訂單確認: 2026-01-05 13:48</span>
                                    <span>取貨: 14:30</span>
                                    <span>轉運: 15:00</span>
                                    <span>配運: 16:11</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="card" style="margin-top:24px">
                <table class="data-table">
                    <thead><tr><th>物流單號</th><th>訂單編號</th><th>追蹤碼</th><th>方式</th><th>狀態</th><th>建立時間</th><th>操作</th></tr></thead>
                    <tbody id="logistics-body"></tbody>
                </table>
            </div>
        `;
        this.loadLogistics();
    },

    async loadLogistics() {
        const status = document.getElementById('log-status-filter')?.value || '';
        const res = await fetch(`/api/logistics-orders?status=${status}`);
        const rows = await res.json();
        const tbody = document.getElementById('logistics-body');

        if (rows.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center">目前無物流單</td></tr>';
            return;
        }

        tbody.innerHTML = rows.map(lo => `
            <tr>
                <td><code>${lo.id}</code></td>
                <td><a href="#" onclick="app.viewOrder('${lo.order_id}')">${lo.order_number}</a></td>
                <td>${lo.tracking_number || '<span style="color:var(--text-muted)">未填寫</span>'}</td>
                <td>${lo.shipping_method || '-'}</td>
                <td><span class="status-badge status-${lo.status}">${lo.status}</span></td>
                <td>${new Date(lo.created_at).toLocaleDateString()}</td>
                <td>
                    <button class="btn btn-sm" onclick="app.showLogisticsModal('${lo.id}', '${lo.status}', '${lo.tracking_number || ''}', '${lo.shipping_method || ''}')"><i class="fas fa-truck"></i> 更新</button>
                </td>
            </tr>
        `).join('');
    },

    showLogisticsModal(id, status, tracking, method) {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header"><h3>更新物流資訊</h3><button class="btn" onclick="this.closest('.modal-overlay').remove()">✕</button></div>
                <div class="modal-body">
                    <div class="form-group"><label>配送狀態</label>
                        <select id="log-status" class="form-control">
                            <option value="pending" ${status === 'pending' ? 'selected' : ''}>待處理</option>
                            <option value="shipped" ${status === 'shipped' ? 'selected' : ''}>已出貨</option>
                            <option value="delivered" ${status === 'delivered' ? 'selected' : ''}>已送達</option>
                        </select>
                    </div>
                    <div class="form-group"><label>貨運商/方式</label><input id="log-method" class="form-control" value="${method}" placeholder="例如: 黑貓宅急便"></div>
                    <div class="form-group"><label>物流追蹤碼</label><input id="log-tracking" class="form-control" value="${tracking}" placeholder="TRK12345678"></div>
                </div>
                <div class="modal-footer"><button class="btn" onclick="this.closest('.modal-overlay').remove()">取消</button><button class="btn btn-primary" onclick="app.updateLogisticsStatus('${id}')">保存資訊</button></div>
            </div>
        `;
        document.body.appendChild(modal);
    },

    async updateLogisticsStatus(id) {
        const status = document.getElementById('log-status').value;
        const tracking_number = document.getElementById('log-tracking').value;
        const shipping_method = document.getElementById('log-method').value;
        await fetch(`/api/logistics-orders/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status, tracking_number, shipping_method })
        });
        document.querySelector('.modal-overlay').remove();
        this.loadLogistics();
    },

    // =====================
    // Procurement Products (採購商品資料庫)
    // =====================
    procurementState: { page: 1, pageSize: 20, q: '', status: '' },

    async renderProcurementProducts() {
        this.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">商品資料庫</h1>
                <div>
                    <button class="btn" onclick="app.showProcurementImportModal()">
                        <i class="fas fa-file-import"></i> CSV 匯入
                    </button>
                    <button class="btn btn-primary" onclick="app.showProcurementCreateModal()">
                        <i class="fas fa-plus"></i> 新增商品
                    </button>
                </div>
            </div>

            <div class="product-filters">
                <div class="form-group">
                    <label>搜尋</label>
                    <input type="text" class="form-control" placeholder="代碼或名稱" id="proc-search" value="${this.procurementState.q}" onkeyup="if(event.key==='Enter') app.loadProcurementProducts()">
                </div>
                <div class="form-group">
                    <label>狀態</label>
                    <select class="form-control" id="proc-status-filter" onchange="app.loadProcurementProducts()">
                        <option value="">全部</option>
                        <option value="draft" ${this.procurementState.status === 'draft' ? 'selected' : ''}>草稿</option>
                        <option value="active" ${this.procurementState.status === 'active' ? 'selected' : ''}>上架中</option>
                        <option value="archived" ${this.procurementState.status === 'archived' ? 'selected' : ''}>已封存</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>顏色篩選</label>
                    <div style="display: flex; align-items: center; gap: 8px;">
                        <input type="color" id="proc-color-filter" value="#ffffff" style="width: 40px; height: 36px; border: 1px solid var(--border); border-radius: 6px; cursor: pointer;">
                        <button class="btn btn-sm" onclick="app.loadProcurementProducts()" title="依顏色篩選"><i class="fas fa-filter"></i></button>
                        <button class="btn btn-sm" onclick="document.getElementById('proc-color-filter').value='#ffffff'; app.loadProcurementProducts()" title="清除顏色篩選"><i class="fas fa-times"></i></button>
                    </div>
                </div>
                <button class="btn" onclick="app.loadProcurementProducts()"><i class="fas fa-search"></i> 搜尋</button>
            </div>

            <div class="card">
                <div class="card-body" style="padding: 0;">
                    <table class="data-table" id="proc-products-table">
                        <thead>
                            <tr>
                                <th style="width: 100px;">採購縮圖</th>
                                <th>商品代碼</th>
                                <th>商品名稱</th>
                                <th>狀態</th>
                                <th>更新時間</th>
                                <th style="width: 150px;">操作</th>
                            </tr>
                        </thead>
                        <tbody id="proc-products-body">
                            <tr><td colspan="6" style="text-align: center; padding: 40px;">載入中...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div id="proc-pagination" style="display: flex; justify-content: center; gap: 12px; margin-top: 16px;"></div>
        `;
        this.loadProcurementProducts();
    },

    async loadProcurementProducts() {
        this.procurementState.q = document.getElementById('proc-search')?.value || '';
        this.procurementState.status = document.getElementById('proc-status-filter')?.value || '';

        const params = new URLSearchParams({
            page: this.procurementState.page,
            pageSize: this.procurementState.pageSize,
            q: this.procurementState.q,
            status: this.procurementState.status
        });

        try {
            const res = await fetch(`/api/procurement-products?${params}`);
            const data = await res.json();
            const tbody = document.getElementById('proc-products-body');

            if (!data.items?.length) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 40px;">暫無資料</td></tr>';
                return;
            }

            tbody.innerHTML = data.items.map(p => {
                // Use local image if exists, or placeholder
                const imgPath = `/assets/img/${p.code}.png`;
                return `
                <tr class="product-row" style="cursor: pointer; transition: background-color 0.2s ease;" 
                    onmouseover="this.style.backgroundColor='var(--bg-card-hover, #f0f4ff)'" 
                    onmouseout="this.style.backgroundColor=''" 
                    onclick="app.navigate('procurement-product-edit', { id: '${p.id}' })">
                    <td><img src="${imgPath}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 8px;" onerror="this.src='/assets/img/${p.code}.jpg'; this.onerror=function(){this.src='/assets/placeholder.png'}"></td>
                    <td><code>${p.code}</code></td>
                    <td><strong>${p.name}</strong></td>
                    <td><span class="status-badge status-${p.status}">${p.status === 'draft' ? '草稿' : p.status === 'active' ? '上架中' : '已封存'}</span></td>
                    <td>${new Date(p.updated_at).toLocaleString('zh-TW')}</td>
                    <td onclick="event.stopPropagation()">
                        <button class="btn btn-sm" onclick="app.navigate('procurement-product-edit', { id: '${p.id}' })"><i class="fas fa-edit"></i></button>
                        ${p.status === 'draft' ? `<button class="btn btn-sm" onclick="app.publishProcurementProduct('${p.id}')"><i class="fas fa-rocket"></i></button>` : ''}
                        ${p.status !== 'archived' ? `<button class="btn btn-sm" onclick="app.archiveProcurementProduct('${p.id}')"><i class="fas fa-archive"></i></button>` : ''}
                        <button class="btn btn-sm" style="color: var(--danger);" onclick="app.deleteProcurementProduct('${p.id}')"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `}).join('');

            // Pagination
            const totalPages = Math.ceil(data.totalCount / data.pageSize);
            document.getElementById('proc-pagination').innerHTML = `
                <button class="btn btn-sm" ${this.procurementState.page <= 1 ? 'disabled' : ''} onclick="app.procurementState.page--; app.loadProcurementProducts()">上一頁</button>
                <span>第 ${data.page} / ${totalPages || 1} 頁 (共 ${data.totalCount} 筆)</span>
                <button class="btn btn-sm" ${this.procurementState.page >= totalPages ? 'disabled' : ''} onclick="app.procurementState.page++; app.loadProcurementProducts()">下一頁</button>
            `;
        } catch (e) {
            document.getElementById('proc-products-body').innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--danger);">載入失敗</td></tr>';
        }
    },

    showProcurementCreateModal() {
        const modal = document.createElement('div');
        modal.id = 'proc-create-modal';
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 500px; background: #fff;">
                <div class="modal-header">
                    <h3><i class="fas fa-plus-circle"></i> 新增商品</h3>
                    <button onclick="document.getElementById('proc-create-modal').remove()" class="btn-ghost-sm">✕</button>
                </div>
                <div style="padding: 24px;">
                    <p style="color: #666; font-size: 13px; margin-bottom: 16px; background: #f5f5f5; padding: 12px; border-radius: 6px;">
                        <i class="fas fa-info-circle"></i> 商品代碼將自動產生（12位英數混合）
                    </p>
                    <div class="form-group" style="margin-bottom: 16px;">
                        <label>商品名稱 <span style="color: red;">*</span></label>
                        <input type="text" id="proc-new-name" class="form-control" placeholder="例如：環保帆布袋">
                    </div>
                    
                    <div class="form-group" style="margin-bottom: 16px;">
                        <label>列表商品縮圖</label>
                        <div style="display: flex; gap: 12px; align-items: start;">
                            <div id="proc-create-thumbnail-preview-container" style="width: 80px; height: 80px; border: 1px dashed #ddd; border-radius: 6px; display: flex; align-items: center; justify-content: center; overflow: hidden; background: #f9f9f9; cursor: pointer; flex-shrink: 0;" onclick="document.getElementById('proc-create-thumbnail-input').click()">
                                <img id="proc-create-thumbnail-preview" src="" style="max-width: 100%; max-height: 100%; display: none;">
                                <div id="proc-create-thumbnail-placeholder" style="color: #999; font-size: 20px;"><i class="fas fa-image"></i></div>
                            </div>
                            <div style="flex: 1;">
                                <input type="text" id="proc-new-image-url" class="form-control" placeholder="貼上圖片網址" style="margin-bottom: 8px;" onchange="app.handleCreateImageUrlChange(this.value)">
                                <button class="btn btn-sm" style="width: 100%; height: 32px;" onclick="document.getElementById('proc-create-thumbnail-input').click()">
                                    <i class="fas fa-upload"></i> 上傳圖片
                                </button>
                                <input type="file" id="proc-create-thumbnail-input" accept="image/*" style="display: none;" onchange="app.handleCreateThumbnailUpload(event)">
                            </div>
                        </div>
                    </div>

                    <div class="form-row" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                        <div class="form-group" style="margin-bottom: 16px;">
                            <label>商品介紹 (限50字)</label>
                            <input type="text" id="proc-new-intro" class="form-control" maxlength="50" placeholder="簡短介紹">
                        </div>
                        <div class="form-group" style="margin-bottom: 16px;">
                            <label>規格材質</label>
                            <input type="text" id="proc-new-material" class="form-control" placeholder="例如：12盎司純棉">
                        </div>
                    </div>

                    <div class="form-group" style="margin-bottom: 16px;">
                        <label>商品詳細介紹 (限200字)</label>
                        <textarea id="proc-new-description" class="form-control" maxlength="200" rows="2" style="width: 100%; border: 1px solid #ddd; border-radius: 6px; padding: 8px 12px;" placeholder="詳細商品描述..."></textarea>
                    </div>

                    <div class="form-group">
                        <label>最大訂購量</label>
                        <input type="number" id="proc-new-max-qty" class="form-control" placeholder="例如：5000">
                    </div>
                    <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 24px;">
                        <button class="btn" onclick="document.getElementById('proc-create-modal').remove()">取消</button>
                        <button class="btn btn-primary" onclick="app.submitProcurementCreate()">建立</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    },

    async submitProcurementCreate() {
        const name = document.getElementById('proc-new-name').value.trim();
        const intro = document.getElementById('proc-new-intro').value.trim();
        const description = document.getElementById('proc-new-description').value.trim();
        const max_order_qty = parseInt(document.getElementById('proc-new-max-qty').value) || null;
        const material = document.getElementById('proc-new-material').value.trim();
        const image_url = document.getElementById('proc-new-image-url').value.trim();

        if (!name) {
            this.showToast('商品名稱為必填', 'error');
            return;
        }

        try {
            const res = await fetch('/api/procurement-products', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, max_order_qty, image_url, spec: { material } })
            });
            const result = await res.json();
            if (result.success) {
                document.getElementById('proc-create-modal')?.remove();
                this.showToast(`商品已建立，代碼：${result.code}`, 'success');
                this.loadProcurementProducts();
            } else {
                this.showToast(result.error || result.message || '建立失敗', 'error');
            }
        } catch (e) {
            this.showToast('建立失敗: ' + e.message, 'error');
        }
    },

    async publishProcurementProduct(id) {
        if (!confirm('確定要發布此商品嗎？發布後將同步至「商品管理」。')) return;
        try {
            const res = await fetch(`/api/procurement-products/${id}/publish`, { method: 'POST' });
            const result = await res.json();
            if (result.success) {
                this.showToast(result.message || '商品已發布並同步至商品管理', 'success');
                if (result.product_code) {
                    this.showToast(`商品代碼：${result.product_code}`, 'info');
                }
            } else {
                this.showToast(result.error || '發布失敗', 'error');
            }
            this.loadProcurementProducts();
        } catch (e) {
            this.showToast('發布失敗: ' + e.message, 'error');
        }
    },

    async archiveProcurementProduct(id) {
        if (!confirm('確定要封存此商品嗎？')) return;
        try {
            await fetch(`/api/procurement-products/${id}/archive`, { method: 'POST' });
            this.showToast('商品已封存', 'success');
            this.loadProcurementProducts();
        } catch (e) {
            this.showToast('封存失敗', 'error');
        }
    },

    async deleteProcurementProduct(id) {
        if (!confirm('確定要刪除此商品嗎？此操作無法復原。')) return;
        try {
            await fetch(`/api/procurement-products/${id}`, { method: 'DELETE' });
            this.showToast('商品已刪除', 'success');
            this.loadProcurementProducts();
        } catch (e) {
            this.showToast('刪除失敗', 'error');
        }
    },

    async renderProcurementProductEdit(params) {
        if (!params?.id) {
            this.view.innerHTML = '<div class="card"><div class="card-body"><p>缺少商品 ID</p></div></div>';
            return;
        }

        try {
            const res = await fetch(`/api/procurement-products/${params.id}`);
            const product = await res.json();

            // Transform pricing_blocks array to pricing object for easier access
            product.pricing = {};
            if (product.pricing_blocks) {
                product.pricing_blocks.forEach(pb => {
                    product.pricing[pb.type] = {
                        price: pb.price_amount,
                        lead_days: pb.lead_time_days,
                        min_qty: pb.min_qty,
                        max_qty: pb.max_qty,
                        qty_step: pb.qty_step
                    };
                });
            }

            // Generate 12-char product code if not exists (alphanumeric)
            const displayCode = product.code || this.generateAlphanumericCode(12);
            const thumbnailUrl = product.image_url || `https://placehold.co/100x100?text=LOGO`;

            this.view.innerHTML = `
                <!-- Header -->
                <div class="proc-edit-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; padding: 16px 0;">
                    <div style="display: flex; align-items: center; gap: 16px;">
                        <button class="btn" onclick="app.navigate('procurement-products')"><i class="fas fa-arrow-left"></i> 返回列表</button>
                        <h1 style="font-size: 24px; font-weight: 600; margin: 0;">${product.name}</h1>
                        <span class="status-badge status-${product.status}" style="padding: 4px 12px; border-radius: 4px; font-size: 12px;">${product.status === 'draft' ? 'DRAFT' : product.status === 'active' ? 'ACTIVE' : 'ARCHIVED'}</span>
                    </div>
                    <button class="btn btn-primary" onclick="app.saveProcurementProduct('${product.id}')"><i class="fas fa-save"></i> 儲存</button>
                </div>

                <!-- 基本資訊 -->
                <div class="proc-card" style="background: #fff; border-radius: 12px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                    <div class="proc-card-header" style="padding: 16px 24px; border-bottom: 1px solid #eee; display: flex; justify-content: space-between; align-items: center; cursor: pointer;" onclick="this.parentElement.classList.toggle('collapsed')">
                        <span style="font-weight: 600; color: #2196F3;">基本資訊</span>
                        <i class="fas fa-chevron-down"></i>
                    </div>
                    <div class="proc-card-body" style="padding: 24px; display: grid; grid-template-columns: 1fr 1fr; gap: 24px;">
                        <div>
                            <div class="form-group" style="margin-bottom: 16px;">
                                <label style="display: block; font-size: 14px; color: #666; margin-bottom: 6px;">商品代碼</label>
                                <input type="text" class="form-control" id="proc-edit-code" value="${displayCode}" disabled style="background: #f5f5f5; border: 1px solid #ddd; border-radius: 6px; padding: 10px 12px;">
                            </div>
                            <div class="form-group">
                                <label style="display: block; font-size: 14px; color: #666; margin-bottom: 6px;">商品名稱</label>
                                <input type="text" class="form-control" id="proc-edit-name" value="${product.name || ''}" style="border: 1px solid #ddd; border-radius: 6px; padding: 10px 12px;">
                            </div>
                        </div>
                        <div>
                            <div class="form-group" style="margin-bottom: 16px;">
                                <label style="display: block; font-size: 14px; color: #666; margin-bottom: 6px;">商品介紹 (限50字)</label>
                                <input type="text" class="form-control" id="proc-edit-intro" maxlength="50" value="${product.intro || ''}" placeholder="簡短介紹" style="border: 1px solid #ddd; border-radius: 6px; padding: 10px 12px;">
                            </div>
                            <div class="form-group">
                                <label style="display: block; font-size: 14px; color: #666; margin-bottom: 6px;">商品詳細介紹 (限200字)</label>
                                <textarea class="form-control" id="proc-edit-description" maxlength="200" rows="3" style="border: 1px solid #ddd; border-radius: 6px; padding: 10px 12px; width: 100%; resize: vertical;">${product.description || ''}</textarea>
                            </div>
                        </div>
                        <input type="hidden" id="proc-edit-image-url" value="${product.image_url || ''}">
                    </div>
                </div>

                <!-- 詳細規格 -->
                <div class="proc-card" style="background: #fff; border-radius: 12px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                    <div class="proc-card-header" style="padding: 16px 24px; border-bottom: 1px solid #eee; display: flex; justify-content: space-between; align-items: center; cursor: pointer;" onclick="this.parentElement.classList.toggle('collapsed')">
                        <span style="font-weight: 600; color: #2196F3;">詳細規格</span>
                        <i class="fas fa-chevron-down"></i>
                    </div>
                    <div class="proc-card-body" style="padding: 24px; display: grid; grid-template-columns: 1fr 1fr; gap: 24px;">
                        <div class="form-group">
                            <label style="display: block; font-size: 14px; color: #666; margin-bottom: 6px;">材質</label>
                            <input type="text" class="form-control" id="proc-edit-material" value="${product.spec?.material || ''}" style="border: 1px solid #ddd; border-radius: 6px; padding: 10px 12px;">
                        </div>
                        <div class="form-group">
                            <label style="display: block; font-size: 14px; color: #666; margin-bottom: 6px;">尺寸</label>
                            <input type="text" class="form-control" id="proc-edit-size" value="${product.spec?.size || ''}" style="border: 1px solid #ddd; border-radius: 6px; padding: 10px 12px;">
                        </div>
                        <div class="form-group">
                            <label style="display: block; font-size: 14px; color: #666; margin-bottom: 6px;">重量</label>
                            <input type="text" class="form-control" id="proc-edit-weight" value="${product.spec?.weight || ''}" style="border: 1px solid #ddd; border-radius: 6px; padding: 10px 12px;">
                        </div>
                        <div class="form-group">
                            <label style="display: block; font-size: 14px; color: #666; margin-bottom: 6px;">包裝</label>
                            <input type="text" class="form-control" id="proc-edit-packaging" value="${product.spec?.packaging || ''}" style="border: 1px solid #ddd; border-radius: 6px; padding: 10px 12px;">
                        </div>
                    </div>
                </div>

                <!-- 客製資訊 (測量系統) -->
                <div class="proc-card" style="background: #fff; border-radius: 12px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                    <div class="proc-card-header" style="padding: 16px 24px; border-bottom: 1px solid #eee; display: flex; justify-content: space-between; align-items: center; cursor: pointer;" onclick="this.parentElement.classList.toggle('collapsed')">
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <i class="fas fa-ruler-combined" style="color: #2196F3;"></i>
                            <span style="font-weight: 600; color: #2196F3;">客製位置與尺寸標註系統</span>
                        </div>
                        <i class="fas fa-chevron-down"></i>
                    </div>
                    <div class="proc-card-body" style="padding: 24px;">
                        <div style="display: grid; grid-template-columns: 280px 1fr; gap: 24px;">
                            <!-- 控制面板 -->
                            <div style="background: #f8f9fa; padding: 20px; border-radius: 12px; border: 1px solid #eee;">
                                <div class="form-group" style="margin-bottom: 20px;">
                                    <label style="display: block; font-size: 13px; font-weight: 600; color: #444; margin-bottom: 8px;">1. 上傳照片</label>
                                    <button class="btn btn-sm" style="width: 100%; justify-content: center; background: #fff; border: 1px solid #ddd;" onclick="document.getElementById('measure-file-input').click()">
                                        <i class="fas fa-upload"></i> 選擇檔案
                                    </button>
                                    <input type="file" id="measure-file-input" accept="image/*" style="display: none;" onchange="app.handleMeasurementFileUpload(event)">
                                    <div id="measure-file-name" style="font-size: 11px; color: #666; margin-top: 4px; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                                        載入中...
                                    </div>
                                </div>

                                <div style="margin-bottom: 24px;">
                                    <label style="display: block; font-size: 13px; font-weight: 600; color: #444; margin-bottom: 8px; display: flex; justify-content: space-between;">
                                        <span>2. 設定基準物尺寸</span>
                                        <i class="fas fa-info-circle" style="color: #999; cursor: help;" title="先於照片中框選基準物（如杯子），再輸入其真實寬高以建立比例。"></i>
                                    </label>
                                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px;">
                                        <div>
                                            <span style="font-size: 11px; color: #888;">寬 (cm)</span>
                                            <input type="number" step="0.1" id="proc-ref-w" class="form-control" value="${product.custom_box_positions ? JSON.parse(product.custom_box_positions).refWidth : 5.5}" onchange="app.measurementState.refWidth = this.value; app.drawMeasurementCanvas();" style="font-size: 13px;">
                                        </div>
                                        <div>
                                            <span style="font-size: 11px; color: #888;">高 (cm)</span>
                                            <input type="number" step="0.1" id="proc-ref-h" class="form-control" value="${product.custom_box_positions ? JSON.parse(product.custom_box_positions).refHeight : 8.0}" onchange="app.measurementState.refHeight = this.value; app.drawMeasurementCanvas();" style="font-size: 13px;">
                                        </div>
                                    </div>
                                    <button class="btn btn-sm" style="width: 100%; justify-content: center; background: #e3f2fd; color: #1976d2; border: 1px solid #bbdefb;" onclick="app.applyMeasurementReference()">
                                        <i class="fas fa-check-circle"></i> 套用比例並開始測量
                                    </button>
                                </div>

                                <div style="margin-bottom: 24px;">
                                    <label style="display: block; font-size: 13px; font-weight: 600; color: #444; margin-bottom: 12px;">3. 模式與工具</label>
                                    <div style="display: flex; flex-direction: column; gap: 8px;">
                                        <button id="btn-mode-ref" class="btn btn-sm ${this.measurementState.mode === 'reference' ? 'btn-primary' : ''}" style="width: 100%; justify-content: flex-start;" onclick="app.setMeasurementMode('reference')">
                                            <i class="fas fa-vector-square"></i> 設定基準物 (藍框)
                                        </button>
                                        <button id="btn-mode-measure" class="btn btn-sm ${this.measurementState.mode === 'measure' ? 'btn-primary' : ''}" style="width: 100%; justify-content: flex-start;" onclick="app.setMeasurementMode('measure')">
                                            <i class="fas fa-expand"></i> 標註客製區域 (紅框)
                                        </button>
                                        <button class="btn btn-sm" style="width: 100%; justify-content: flex-start; color: #f44336;" onclick="app.resetMeasurementTool()">
                                            <i class="fas fa-undo"></i> 重設所有標註
                                        </button>
                                    </div>
                                </div>

                                <div id="measure-list" style="max-height: 200px; overflow-y: auto;">
                                    <label style="display: block; font-size: 11px; font-weight: 600; color: #999; text-transform: uppercase; margin-bottom: 8px;">已標註區域</label>
                                    <div id="measure-items-container" style="display: flex; flex-direction: column; gap: 6px;">
                                        <!-- Items will be injected here -->
                                    </div>
                                </div>
                            </div>

                            <!-- 畫布區域 -->
                            <div style="position: relative; background: #222; border-radius: 12px; overflow: hidden; display: flex; align-items: center; justify-content: center; min-height: 500px; border: 4px solid #f8f9fa; box-shadow: inset 0 2px 10px rgba(0,0,0,0.2);">
                                <canvas id="measure-canvas" style="max-width: 100%; max-height: 100%; cursor: crosshair;"></canvas>
                                
                                <!-- 縮放按鈕組 -->
                                <div style="position: absolute; top: 20px; right: 20px; display: flex; flex-direction: column; gap: 8px; z-index: 10; user-select: none;">
                                    <button class="btn btn-sm btn-zoom-control" 
                                        onmousedown="app.startMeasurementZoom(0.3, true)" 
                                        onmouseup="app.stopMeasurementZoom()" 
                                        onmouseleave="app.stopMeasurementZoom()"
                                        style="background: rgba(255,255,255,0.9); border: 1px solid #ddd; width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.15); cursor: pointer; transition: all 0.1s; -webkit-user-select: none;">
                                        <i class="fas fa-plus"></i>
                                    </button>
                                    <button class="btn btn-sm btn-zoom-control" 
                                        onmousedown="app.startMeasurementZoom(-0.3, true)" 
                                        onmouseup="app.stopMeasurementZoom()" 
                                        onmouseleave="app.stopMeasurementZoom()"
                                        style="background: rgba(255,255,255,0.9); border: 1px solid #ddd; width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,0.15); cursor: pointer; transition: all 0.1s; -webkit-user-select: none;">
                                        <i class="fas fa-minus"></i>
                                    </button>
                                </div>

                                <div id="measure-hint" style="position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%); background: rgba(0,0,0,0.6); color: #fff; padding: 6px 16px; border-radius: 20px; font-size: 12px; pointer-events: none;">
                                    ${this.measurementState.mode === 'reference' ? '請拖曳框選「基準物」（如商品實體）' : '請拖曳框選「客製範圍」'}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 大貨階梯價格 & 價格設定 -->
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px;">
                    <!-- 大貨階梯價格 -->
                    <div class="proc-card" style="background: #fff; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                        <div class="proc-card-header" style="padding: 16px 24px; border-bottom: 1px solid #eee; display: flex; justify-content: space-between; align-items: center; cursor: pointer;" onclick="this.parentElement.classList.toggle('collapsed')">
                            <span style="font-weight: 600; color: #2196F3;">大貨階梯價格</span>
                            <i class="fas fa-chevron-down"></i>
                        </div>
                        <div class="proc-card-body" style="padding: 16px 24px;">
                            <div style="display: grid; grid-template-columns: 80px 90px 70px 70px 70px 80px; gap: 8px; font-size: 11px; color: #666; margin-bottom: 12px; padding: 0 4px; align-items: center;">
                                <span>最小購買數量</span><span>最大購買數量</span><span>折扣百分比</span><span>折扣價</span><span>交期天數</span>
                                <span style="color: #474747; cursor: pointer; font-weight: 600; text-align: center;" onclick="app.addProcurementTierRow()">+ 新增階梯</span>
                            </div>
                            <div id="proc-tiers-container" style="max-height: 300px; overflow-y: auto;">
                                ${this.renderTierRows(product.mass_tiers || [], product.pricing?.bulk?.lead_days || '')}
                            </div>
                        </div>
                    </div>

                    <!-- 價格設定 -->
                    <div class="proc-card" style="background: #fff; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
                        <div class="proc-card-header" style="padding: 16px 24px; border-bottom: 1px solid #eee; display: flex; justify-content: space-between; align-items: center; cursor: pointer;" onclick="this.parentElement.classList.toggle('collapsed')">
                            <span style="font-weight: 600; color: #2196F3;">價格設定</span>
                            <i class="fas fa-chevron-down"></i>
                        </div>
                        <div class="proc-card-body" style="padding: 16px 24px;">
                            <!-- 3x5 Grid Layout -->
                            <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px;">
                                <!-- Row 1: 空白樣價格 -->
                                <div class="price-cell">
                                    <label>空白樣價格</label>
                                    <input type="number" id="proc-edit-blank-price" value="${product.pricing?.blank_sample?.price || ''}">
                                </div>
                                <div class="price-cell">
                                    <label>空白樣品交期</label>
                                    <input type="number" id="proc-edit-blank-days" value="${product.pricing?.blank_sample?.lead_days || ''}">
                                </div>
                                <div class="price-cell">
                                    <label>下單數量區間最小值</label>
                                    <input type="number" id="proc-edit-qty-min-1" value="${product.pricing?.blank_sample?.min_qty || ''}">
                                </div>
                                <div class="price-cell">
                                    <label>下單數量區間最大值</label>
                                    <input type="number" id="proc-edit-qty-max-1" value="${product.pricing?.blank_sample?.max_qty || ''}">
                                </div>
                                <div class="price-cell">
                                    <label>數量遞減間隔</label>
                                    <input type="number" id="proc-edit-qty-step-1" value="${product.pricing?.blank_sample?.qty_step || ''}">
                                </div>

                                <!-- Row 2: 打樣費 -->
                                <div class="price-cell">
                                    <label>打樣費</label>
                                    <input type="number" id="proc-edit-proof-price" value="${product.pricing?.proofing?.price || ''}">
                                </div>
                                <div class="price-cell">
                                    <label>打樣時間</label>
                                    <input type="number" id="proc-edit-proof-days" value="${product.pricing?.proofing?.lead_days || ''}">
                                </div>
                                <div class="price-cell">
                                    <label>下單數量區間最小值</label>
                                    <input type="number" id="proc-edit-qty-min-2" value="${product.pricing?.proofing?.min_qty || ''}">
                                </div>
                                <div class="price-cell">
                                    <label>下單數量區間最大值</label>
                                    <input type="number" id="proc-edit-qty-max-2" value="${product.pricing?.proofing?.max_qty || ''}">
                                </div>
                                <div class="price-cell">
                                    <label>數量遞減間隔</label>
                                    <input type="number" id="proc-edit-qty-step-2" value="${product.pricing?.proofing?.qty_step || ''}">
                                </div>

                                <!-- Row 3: 大宗採購價格 -->
                                <div class="price-cell">
                                    <label>大宗採購價格</label>
                                    <input type="number" id="proc-edit-bulk-price" value="${product.pricing?.bulk?.price || ''}" oninput="app.updateTierPrice(this.value)">
                                </div>
                                <div class="price-cell">
                                    <label>大樣交貨時間</label>
                                    <input type="number" id="proc-edit-bulk-days" value="${product.pricing?.bulk?.lead_days || ''}" oninput="app.updateTierLeadDays(this.value)">
                                </div>
                                <div class="price-cell">
                                    <label>下單數量區間最小值</label>
                                    <input type="number" id="proc-edit-qty-min" value="${product.pricing?.bulk?.min_qty || ''}" oninput="app.updateTierMinQty(this.value)">
                                </div>
                                <div class="price-cell">
                                    <label>下單數量區間最大值</label>
                                    <input type="number" id="proc-edit-qty-max" value="${product.pricing?.bulk?.max_qty || ''}">
                                </div>
                                <div class="price-cell">
                                    <label>數量遞減間隔</label>
                                    <input type="number" id="proc-edit-qty-step" value="${product.pricing?.bulk?.qty_step || ''}">
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 匯率工具區域 -->
                <div class="exchange-section">
                    <!-- 左側：計算機 -->
                    <div class="proc-card" style="box-shadow: 0 1px 3px rgba(0,0,0,0.1); background: #fff;">
                        <div class="proc-card-header" style="padding: 16px 24px; border-bottom: 1px solid #eee; background: #fff; cursor: pointer; display: flex; justify-content: space-between; align-items: center;" onclick="this.parentElement.classList.toggle('collapsed')">
                            <span style="font-weight: 600; color: #2196F3;">匯率轉換計算機</span>
                            <i class="fas fa-chevron-down"></i>
                        </div>
                        <div class="proc-card-body calc-card-body" style="background: #fff; padding: 20px;">
                            <div class="calc-inputs" id="proc-calc-inputs">
                                <div class="calc-input-group">
                                    <span class="calc-input-label">NTD</span>
                                    <input type="number" id="calc-ntd" class="calc-field" value="" onclick="app.setSourceField(this)" oninput="app.syncCalculations(this)">
                                </div>
                                <div class="calc-input-group">
                                    <span class="calc-input-label">CNY</span>
                                    <input type="number" id="calc-cny" class="calc-field calculated" value="" onclick="app.setSourceField(this)" oninput="app.syncCalculations(this)">
                                </div>
                                <div class="calc-input-group">
                                    <span class="calc-input-label">HKD</span>
                                    <input type="number" id="calc-hkd" class="calc-field calculated" value="" onclick="app.setSourceField(this)" oninput="app.syncCalculations(this)">
                                </div>
                                <div class="calc-input-group">
                                    <span class="calc-input-label">USD</span>
                                    <input type="number" id="calc-usd" class="calc-field calculated" value="" onclick="app.setSourceField(this)" oninput="app.syncCalculations(this)">
                                </div>
                                <!-- 計算機顯示欄位 (取代原文字) -->
                                <div class="calc-input-group" style="margin-top: 10px; border-color: #d95f2e; background: #fffcfb;">
                                    <span class="calc-input-label" style="color: #d95f2e;">CALC</span>
                                    <input type="text" id="calc-expression-display" class="calc-field" placeholder="0" style="color: #d95f2e;" readonly>
                                </div>
                            </div>
                            <div class="calc-keypad">
                                <div class="calc-btn op" data-key="C">C</div>
                                <div class="calc-btn op" data-key="/">/</div>
                                <div class="calc-btn op" data-key="X">×</div>
                                <div class="calc-btn op" data-key="back">⌫</div>
                                <div class="calc-btn" data-key="7">7</div>
                                <div class="calc-btn" data-key="8">8</div>
                                <div class="calc-btn" data-key="9">9</div>
                                <div class="calc-btn op" data-key="-">-</div>
                                <div class="calc-btn" data-key="4">4</div>
                                <div class="calc-btn" data-key="5">5</div>
                                <div class="calc-btn" data-key="6">6</div>
                                <div class="calc-btn op" data-key="+">+</div>
                                <div class="calc-btn" data-key="1">1</div>
                                <div class="calc-btn" data-key="2">2</div>
                                <div class="calc-btn" data-key="3">3</div>
                                <div class="calc-btn equal" data-key="=">=</div>
                                <div class="calc-btn op" data-key="%">%</div>
                                <div class="calc-btn" data-key="0">0</div>
                                <div class="calc-btn" data-key=".">.</div>
                            </div>
                        </div>
                    </div>

                    <!-- 右側：即時匯率 -->
                    <div class="proc-card" style="box-shadow: 0 1px 3px rgba(0,0,0,0.1); background: #fff;">
                        <div class="proc-card-header" style="padding: 16px 24px; border-bottom: 1px solid #eee; background: #fff; cursor: pointer; display: flex; justify-content: space-between; align-items: center;" onclick="this.parentElement.classList.toggle('collapsed')">
                            <span style="font-weight: 600; color: #2196F3;">即時匯率顯示</span>
                            <i class="fas fa-chevron-down"></i>
                        </div>
                        <div class="proc-card-body" style="padding: 0; background: #fff;">
                            <table class="rate-table">
                                <thead>
                                    <tr>
                                        <th>幣別</th>
                                        <th style="text-align: right;">本行買入</th>
                                        <th style="text-align: right;">本行賣出</th>
                                    </tr>
                                </thead>
                                <tbody id="proc-rates-body">
                                    <tr>
                                        <td colspan="3" style="text-align: center; padding: 40px; color: #94a3b8;">
                                            <i class="fas fa-spinner fa-spin" style="margin-bottom: 8px;"></i><br>
                                            正在獲取台銀數據...
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                            <div id="proc-rate-update-time" class="rate-update-time"></div>
                        </div>
                    </div>
                </div>
            `;

            // Initialize interactions
            this.initMeasurementTool(product.custom_box_positions);
            this.initExchangeTool();
            this.initGlobalKeyEvents();

        } catch (e) {
            this.view.innerHTML = `<div class="card"><div class="card-body"><p>載入失敗: ${e.message}</p></div></div>`;
        }
    },

    // Helper: Generate 12-character alphanumeric code
    generateAlphanumericCode(length = 12) {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        for (let i = 0; i < length; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    },

    // Helper: Render tier rows with discount percentage calculation
    renderTierRows(tiers, defaultLeadDays) {
        if (!tiers || tiers.length === 0) {
            // 初始狀態顯示一列空白階梯
            tiers = [{ min_qty: '', max_qty: '', discount_price: '', lead_days: '' }];
        }
        const basePrice = tiers[0]?.discount_price || 0;
        return tiers.map((t, i) => {
            // 折扣百分比 = (基準價 - 當前價) / 基準價 × 100
            const discountPct = (basePrice > 0 && t.discount_price) ? Math.round((basePrice - t.discount_price) / basePrice * 100) : 0;
            const isFirst = i === 0;
            return `
                <div class="tier-row" style="display: grid; grid-template-columns: 80px 90px 70px 70px 70px 80px; gap: 8px; margin-bottom: 8px; align-items: center;">
                    <input type="number" class="form-control proc-tier-min" value="${t.min_qty || ''}" style="padding: 8px; font-size: 14px; text-align: center; ${isFirst ? 'background: #f5f5f5;' : ''}" ${isFirst ? 'readonly' : ''}>
                    <input type="number" class="form-control proc-tier-max" value="${t.max_qty || ''}" style="padding: 8px; font-size: 14px; text-align: center;">
                    <input type="text" class="form-control proc-tier-discount" value="${discountPct}" style="padding: 8px; font-size: 14px; text-align: center; background: #f5f5f5;" readonly>
                    <input type="number" class="form-control proc-tier-price" value="${t.discount_price || ''}" style="padding: 8px; font-size: 14px; text-align: center;" onchange="app.recalcTierDiscount(this)">
                    <input type="number" class="form-control proc-tier-days" value="${t.lead_days || (isFirst ? defaultLeadDays : '')}" style="padding: 8px; font-size: 14px; text-align: center; ${isFirst ? 'background: #f5f5f5;' : ''}" ${isFirst ? 'readonly' : ''}>
                    <button class="btn btn-sm" onclick="this.parentElement.remove()" style="padding: 6px; color: #ef4444; width: 100%;" title="刪除此階梯"><i class="fas fa-trash-alt"></i></button>
                </div>
            `;
        }).join('');
    },

    // Measurement Tool Logic
    initMeasurementTool(savedData) {
        const canvas = document.getElementById('measure-canvas');
        if (!canvas) return;

        this.measurementState.canvas = canvas;
        this.measurementState.ctx = canvas.getContext('2d');
        this.measurementState.img = new Image();
        this.measurementState.img.crossOrigin = 'anonymous';

        // Load saved data if exists
        if (savedData) {
            try {
                const data = JSON.parse(savedData);
                this.measurementState.ppmX = data.ppmX || null;
                this.measurementState.ppmY = data.ppmY || null;
                this.measurementState.rects = data.rects || [];
                this.measurementState.refWidth = data.refWidth || 5.5;
                this.measurementState.refHeight = data.refHeight || 8.0;
                this.measurementState.mode = data.ppmX ? 'measure' : 'reference';
                this.measurementState.scale = 1;
                this.measurementState.offset = { x: 0, y: 0 };
                this.measurementState.history = [JSON.stringify(this.measurementState.rects)];
            } catch (e) {
                console.error('Failed to parse saved measurement data', e);
            }
        }

        const url = document.getElementById('proc-edit-image-url').value;
        const fileNameEl = document.getElementById('measure-file-name');
        if (fileNameEl) {
            fileNameEl.textContent = url ? (url.startsWith('data:') ? '已上傳 Base64 檔案' : url.split('/').pop()) : '未選擇檔案';
        }

        if (url) {
            this.measurementState.img.onload = () => {
                canvas.width = this.measurementState.img.width;
                canvas.height = this.measurementState.img.height;
                this.drawMeasurementCanvas();
            };
            this.measurementState.img.src = url;
        }

        // Event Listeners
        canvas.onmousedown = (e) => this.handleCanvasMouseDown(e);
        window.onmousemove = (e) => this.handleCanvasMouseMove(e);
        window.onmouseup = () => this.handleCanvasMouseUp();
        canvas.oncontextmenu = (e) => e.preventDefault();

        this.renderMeasureList();
    },

    handleMeasurementFileUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            const dataUrl = e.target.result;

            // Update hidden input for saving
            const urlInput = document.getElementById('proc-edit-image-url');
            if (urlInput) urlInput.value = dataUrl;

            // Update file name display
            const nameEl = document.getElementById('measure-file-name');
            if (nameEl) nameEl.textContent = file.name;

            // Update canvas image
            if (this.measurementState.img) {
                this.measurementState.img.onload = () => {
                    this.measurementState.canvas.width = this.measurementState.img.width;
                    this.measurementState.canvas.height = this.measurementState.img.height;
                    this.drawMeasurementCanvas();
                };
                this.measurementState.img.src = dataUrl;
            }

            this.showToast('照片載入成功', 'success');
        };
        reader.readAsDataURL(file);
    },

    handleMeasurementZoom(delta) {
        const newScale = Math.min(Math.max(this.measurementState.scale + delta, 0.2), 10);
        if (newScale !== this.measurementState.scale) {
            this.measurementState.scale = newScale;
            this.drawMeasurementCanvas();
        }
    },

    startMeasurementZoom(delta, isInitial = false) {
        this.stopMeasurementZoom();

        // Immediate action for first click
        if (isInitial) {
            this.handleMeasurementZoom(delta);
        }

        // Setup continuous zoom after a short hold
        this.measurementState.zoomTimer = setTimeout(() => {
            const continuousDelta = delta > 0 ? 0.08 : -0.08;
            this.measurementState.zoomInterval = setInterval(() => {
                this.handleMeasurementZoom(continuousDelta);
            }, 30); // Higher frequency for smoothness
        }, 350); // Slightly longer wait to distinguish intentional hold
    },

    stopMeasurementZoom() {
        if (this.measurementState.zoomTimer) clearTimeout(this.measurementState.zoomTimer);
        if (this.measurementState.zoomInterval) clearInterval(this.measurementState.zoomInterval);
        this.measurementState.zoomTimer = null;
        this.measurementState.zoomInterval = null;
    },

    setMeasurementMode(mode) {
        this.measurementState.mode = mode;
        const btnRef = document.getElementById('btn-mode-ref');
        const btnMeasure = document.getElementById('btn-mode-measure');
        const hint = document.getElementById('measure-hint');

        if (btnRef) btnRef.className = `btn btn-sm ${mode === 'reference' ? 'btn-primary' : ''}`;
        if (btnMeasure) btnMeasure.className = `btn btn-sm ${mode === 'measure' ? 'btn-primary' : ''}`;
        if (hint) hint.textContent = mode === 'reference' ? '請拖曳框選「基準物」（如商品實體）' : '請拖曳框選「客製範圍」';
    },

    getMousePos(e) {
        const canvas = this.measurementState.canvas;
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        // Convert to internal coordinates (account for zoom and pan)
        return {
            x: ((e.clientX - rect.left) * scaleX - this.measurementState.offset.x) / this.measurementState.scale,
            y: ((e.clientY - rect.top) * scaleY - this.measurementState.offset.y) / this.measurementState.scale
        };
    },

    findRectAtPos(pos) {
        const rects = this.measurementState.rects;
        for (let i = rects.length - 1; i >= 0; i--) {
            const r = rects[i];
            const x_min = Math.min(r.x1, r.x2);
            const x_max = Math.max(r.x1, r.x2);
            const y_min = Math.min(r.y1, r.y2);
            const y_max = Math.max(r.y1, r.y2);
            if (pos.x >= x_min && pos.x <= x_max && pos.y >= y_min && pos.y <= y_max) return i;
        }
        return null;
    },

    handleCanvasMouseDown(e) {
        if (!this.measurementState.img.complete) return;

        // Panning (Middle click or Shift key or Right click)
        if (e.button === 1 || e.shiftKey || e.button === 2) {
            this.measurementState.isPanning = true;
            this.measurementState.lastMousePos = { x: e.clientX, y: e.clientY };
            return;
        }

        // Save history before change
        this.pushMeasurementHistory();

        const pos = this.getMousePos(e);
        const hitIdx = this.findRectAtPos(pos);

        if (hitIdx !== null) {
            this.measurementState.draggingIdx = hitIdx;
            const r = this.measurementState.rects[hitIdx];
            this.measurementState.dragOffset = { x: pos.x - r.x1, y: pos.y - r.y1 };
        } else {
            this.measurementState.currentRect = { x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y };
        }
    },

    pushMeasurementHistory() {
        if (!this.measurementState.history) this.measurementState.history = [];
        const state = JSON.stringify(this.measurementState.rects);
        // Only push if different from last state
        if (this.measurementState.history.length === 0 || this.measurementState.history[this.measurementState.history.length - 1] !== state) {
            this.measurementState.history.push(state);
            if (this.measurementState.history.length > 50) this.measurementState.history.shift();
        }
    },

    handleMeasurementUndo() {
        if (this.measurementState.history && this.measurementState.history.length > 0) {
            const lastState = JSON.stringify(this.measurementState.rects);
            let stateToRestore = this.measurementState.history.pop();

            // If current state is same as last history, pop again to actually go back
            if (stateToRestore === lastState && this.measurementState.history.length > 0) {
                stateToRestore = this.measurementState.history.pop();
            }

            this.measurementState.rects = JSON.parse(stateToRestore);

            // Re-calculate scales if needed (if reference was undone)
            const refRect = this.measurementState.rects.find(r => r.type === 'reference');
            if (refRect) {
                const w_px = Math.abs(refRect.x2 - refRect.x1);
                const h_px = Math.abs(refRect.y2 - refRect.y1);
                this.measurementState.ppmX = w_px / parseFloat(this.measurementState.refWidth);
                this.measurementState.ppmY = h_px / parseFloat(this.measurementState.refHeight);
            } else {
                this.measurementState.ppmX = null;
                this.measurementState.ppmY = null;
            }

            this.drawMeasurementCanvas();
            this.renderMeasureList();
            this.showToast('已回復上一步', 'info');
        }
    },

    initGlobalKeyEvents() {
        window.onkeydown = (e) => {
            // CMD+Z (Mac) or CTRL+Z (Windows)
            if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
                if (this.currentRoute === 'procurement-products-edit' || document.getElementById('measure-canvas')) {
                    e.preventDefault();
                    this.handleMeasurementUndo();
                }
            }
        };
    },

    handleCanvasMouseMove(e) {
        if (this.measurementState.isPanning) {
            const dx = e.clientX - this.measurementState.lastMousePos.x;
            const dy = e.clientY - this.measurementState.lastMousePos.y;
            this.measurementState.offset.x += dx;
            this.measurementState.offset.y += dy;
            this.measurementState.lastMousePos = { x: e.clientX, y: e.clientY };
            this.drawMeasurementCanvas();
            return;
        }

        const pos = this.getMousePos(e);

        if (this.measurementState.draggingIdx !== null) {
            const idx = this.measurementState.draggingIdx;
            const r = this.measurementState.rects[idx];
            const w = r.x2 - r.x1;
            const h = r.y2 - r.y1;
            const nx = pos.x - this.measurementState.dragOffset.x;
            const ny = pos.y - this.measurementState.dragOffset.y;

            this.measurementState.rects[idx] = { ...r, x1: nx, y1: ny, x2: nx + w, y2: ny + h };
            this.drawMeasurementCanvas();
        } else if (this.measurementState.currentRect) {
            this.measurementState.currentRect.x2 = pos.x;
            this.measurementState.currentRect.y2 = pos.y;
            this.drawMeasurementCanvas();
        } else {
            // Cursor interaction
            const hitIdx = this.findRectAtPos(pos);
            const canvas = this.measurementState.canvas;
            if (canvas) {
                if (hitIdx !== null && !this.measurementState.isPanning) {
                    canvas.style.cursor = 'move';
                } else if (this.measurementState.isPanning) {
                    canvas.style.cursor = 'grabbing';
                } else {
                    canvas.style.cursor = 'crosshair';
                }
            }
        }
    },

    handleCanvasMouseUp() {
        this.measurementState.isPanning = false;
        this.measurementState.draggingIdx = null;

        if (this.measurementState.currentRect) {
            const r = this.measurementState.currentRect;
            if (Math.abs(r.x2 - r.x1) > 2 && Math.abs(r.y2 - r.y1) > 2) {
                if (this.measurementState.mode === 'reference') {
                    const w_px = Math.abs(r.x2 - r.x1);
                    const h_px = Math.abs(r.y2 - r.y1);
                    this.measurementState.ppmX = w_px / parseFloat(this.measurementState.refWidth);
                    this.measurementState.ppmY = h_px / parseFloat(this.measurementState.refHeight);
                    this.measurementState.rects = [{ ...r, type: 'reference' }];
                    this.setMeasurementMode('measure');
                    this.showToast('比例標定成功，現在可以開始測量範圍', 'success');
                } else {
                    this.measurementState.rects.push({ ...r, type: 'measurement' });
                }
                this.pushMeasurementHistory();
                this.renderMeasureList();
            }
            this.measurementState.currentRect = null;
            this.drawMeasurementCanvas();
        }
    },

    applyMeasurementReference() {
        const refRect = this.measurementState.rects.find(r => r.type === 'reference');
        if (!refRect) {
            this.showToast('請先框選基準物', 'error');
            return;
        }
        const pixelW = Math.abs(refRect.x2 - refRect.x1);
        const pixelH = Math.abs(refRect.y2 - refRect.y1);
        this.measurementState.ppmX = pixelW / parseFloat(this.measurementState.refWidth);
        this.measurementState.ppmY = pixelH / parseFloat(this.measurementState.refHeight);
        this.setMeasurementMode('measure');
        this.drawMeasurementCanvas();
        this.showToast('比例標定成功，現在可以開始測量範圍', 'success');
    },

    resetMeasurementTool() {
        this.measurementState.rects = [];
        this.measurementState.ppmX = null;
        this.measurementState.ppmY = null;
        this.measurementState.scale = 1; // Reset zoom
        this.measurementState.offset = { x: 0, y: 0 }; // Reset pan
        this.setMeasurementMode('reference');
        this.drawMeasurementCanvas();
        this.renderMeasureList();
    },

    deleteMeasurementRect(index) {
        this.measurementState.rects.splice(index, 1);
        this.drawMeasurementCanvas();
        this.renderMeasureList();
    },

    renderMeasureList() {
        const container = document.getElementById('measure-items-container');
        if (!container) return;

        container.innerHTML = this.measurementState.rects.map((rect, idx) => {
            const isRef = rect.type === 'reference';
            const color = isRef ? '#3b82f6' : '#ef4444';
            const label = isRef ? '基準物' : `測量區域 ${idx + 1}`;

            let dimText = '';
            if (this.measurementState.ppmX && this.measurementState.ppmY) {
                const w = (Math.abs(rect.x2 - rect.x1) / this.measurementState.ppmX).toFixed(2);
                const h = (Math.abs(rect.y2 - rect.y1) / this.measurementState.ppmY).toFixed(2);
                dimText = `<span style="font-size: 11px; color: #666;">${w} x ${h} cm</span>`;
            }

            return `
                <div style="display: flex; align-items: center; justify-content: space-between; background: #fff; padding: 8px 12px; border-radius: 6px; border-left: 3px solid ${color}; shadow: 0 1px 2px rgba(0,0,0,0.05);">
                    <div style="display: flex; flex-direction: column;">
                        <span style="font-size: 12px; font-weight: 600;">${label}</span>
                        ${dimText}
                    </div>
                    <button class="btn-ghost-sm" onclick="app.deleteMeasurementRect(${idx})"><i class="fas fa-trash-alt" style="color: #999;"></i></button>
                </div>
            `;
        }).join('');
    },

    drawMeasurementCanvas() {
        const { ctx, canvas, img, rects, currentRect, scale, offset, ppmX, ppmY, refWidth, refHeight } = this.measurementState;
        if (!ctx || !img.complete) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.save();
        ctx.translate(offset.x, offset.y);
        ctx.scale(scale, scale);

        ctx.drawImage(img, 0, 0);

        const refRect = rects.find(r => r.type === 'reference');
        let refBounds = null;
        if (refRect) {
            refBounds = {
                left: Math.min(refRect.x1, refRect.x2),
                top: Math.min(refRect.y1, refRect.y2),
                right: Math.max(refRect.x1, refRect.x2),
                bottom: Math.max(refRect.y1, refRect.y2)
            };
        }

        rects.forEach((rect, idx) => {
            const isRef = rect.type === 'reference';
            const baseLineWidth = Math.max(img.width / 400, 1.5) / scale;

            ctx.lineWidth = baseLineWidth;
            ctx.strokeStyle = isRef ? '#2196F3' : '#F44336';

            const x = Math.min(rect.x1, rect.x2);
            const y = Math.min(rect.y1, rect.y2);
            const w = Math.abs(rect.x2 - rect.x1);
            const h = Math.abs(rect.y2 - rect.y1);

            ctx.strokeRect(x, y, w, h);

            // Text padding and font size
            const fontSize = Math.max(img.width / 60 / scale, 12);
            ctx.font = `bold ${fontSize}px sans-serif`;

            if (isRef) {
                ctx.fillStyle = '#2196F3';
                ctx.fillText(`基準: ${refWidth}x${refHeight}cm`, x, y - (10 / scale));
            } else if (ppmX && ppmY) {
                const w_cm = (w / ppmX).toFixed(2);
                const h_cm = (h / ppmY).toFixed(2);
                ctx.fillStyle = '#F44336';
                ctx.fillText(`${w_cm}x${h_cm}cm`, x, y - (10 / scale));

                // Draw guides
                if (refBounds) {
                    ctx.setLineDash([4 / scale, 4 / scale]);
                    ctx.lineWidth = baseLineWidth / 2;
                    ctx.strokeStyle = 'rgba(244, 67, 54, 0.4)';
                    ctx.fillStyle = 'rgba(244, 67, 54, 0.8)';
                    const guideFontSize = Math.max(img.width / 80 / scale, 10);
                    ctx.font = `${guideFontSize}px sans-serif`;

                    const centerX = x + w / 2;
                    const centerY = y + h / 2;

                    // Horizontal Guide (Left)
                    ctx.beginPath(); ctx.moveTo(refBounds.left, centerY); ctx.lineTo(x, centerY); ctx.stroke();
                    ctx.fillText(`${((x - refBounds.left) / ppmX).toFixed(2)}cm`, refBounds.left + 5 / scale, centerY - 5 / scale);

                    // Vertical Guide (Top)
                    ctx.beginPath(); ctx.moveTo(centerX, refBounds.top); ctx.lineTo(centerX, y); ctx.stroke();
                    ctx.fillText(`${((y - refBounds.top) / ppmY).toFixed(2)}cm`, centerX + 5 / scale, refBounds.top + 15 / scale);

                    ctx.setLineDash([]);
                }
            }
        });

        if (currentRect) {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = Math.max(img.width / 250, 2);
            ctx.setLineDash([5, 5]);
            ctx.strokeRect(
                Math.min(currentRect.x1, currentRect.x2),
                Math.min(currentRect.y1, currentRect.y2),
                Math.abs(currentRect.x2 - currentRect.x1),
                Math.abs(currentRect.y2 - currentRect.y1)
            );
            ctx.setLineDash([]);
        }
    },

    // Recalculate discount percentage when price changes
    recalcTierDiscount(input) {
        const row = input.closest('.tier-row');
        const priceInputs = document.querySelectorAll('.proc-tier-price');
        const basePrice = parseFloat(priceInputs[0]?.value) || 0;
        const currentPrice = parseFloat(input.value) || 0;

        // 折扣百分比 = (基準價 - 當前價) / 基準價 × 100
        // 第一列的折扣百分比永遠是 0
        const discountPct = basePrice > 0 ? Math.round((basePrice - currentPrice) / basePrice * 100) : 0;

        const discountInput = row.querySelector('.proc-tier-discount');
        if (discountInput) discountInput.value = discountPct;
    },

    // Update all tier lead days from pricing settings
    // 大樣交貨時間 → 第一階梯交期天數（僅連動第一列，其餘手動輸入）
    updateTierLeadDays(days) {
        const firstRowDays = document.querySelector('.tier-row .proc-tier-days');
        if (firstRowDays) {
            firstRowDays.value = days;
        }
    },

    // 大宗採購價格 → 第一階梯折扣價
    updateTierPrice(price) {
        const firstRowPrice = document.querySelector('.tier-row .proc-tier-price');
        if (firstRowPrice) {
            firstRowPrice.value = price;
            this.recalcTierDiscount(firstRowPrice);
        }
    },

    // 下單數量區間最小值 (大宗) → 第一階梯最小購買數量
    updateTierMinQty(minQty) {
        const firstRow = document.querySelector('.tier-row .proc-tier-min');
        if (firstRow) {
            firstRow.value = minQty;
        }
    },

    // 第一階梯最小購買數量變更時，同步更新下單數量區間最小值 (大宗)
    syncMinQtyFromTier() {
        const firstTierMin = document.querySelector('.tier-row .proc-tier-min');
        const qtyMinInput = document.getElementById('proc-edit-qty-min');
        if (firstTierMin && qtyMinInput) {
            qtyMinInput.value = firstTierMin.value;
        }
    },

    // 第一階梯交期天數變更時，同步更新大樣交貨時間
    syncLeadDaysFromTier() {
        const firstTierDays = document.querySelector('.tier-row .proc-tier-days');
        const bulkDaysInput = document.getElementById('proc-edit-bulk-days');
        if (firstTierDays && bulkDaysInput) {
            bulkDaysInput.value = firstTierDays.value;
        }
    },

    // Handle thumbnail upload
    handleThumbnailUpload(event) {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const preview = document.getElementById('proc-thumbnail-preview');
                if (preview) {
                    preview.src = e.target.result;
                    preview.style.display = 'block';
                    preview.nextElementSibling.style.display = 'none';
                }
                // Also update outline image
                const outlineImg = document.getElementById('proc-outline-img');
                if (outlineImg) outlineImg.src = e.target.result;
            };
            reader.readAsDataURL(file);
        }
    },

    // Handle image URL change
    // Handle Image URL Change and Sync (for Edit page)
    handleImageUrlChange(url) {
        // Update Basic Info Preview
        const preview = document.getElementById('proc-thumbnail-preview');
        if (preview) {
            preview.src = url || '';
            preview.style.display = url ? 'block' : 'none';
            if (preview.nextElementSibling) preview.nextElementSibling.style.display = url ? 'none' : 'flex';
        }
        // Update Custom Info Preview
        const outlineImg = document.getElementById('proc-outline-img');
        if (outlineImg) {
            outlineImg.src = url || '';
            outlineImg.style.display = url ? 'block' : 'none';
        }
    },

    // Handle Thumbnail Upload (for Create modal)
    handleCreateThumbnailUpload(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            const dataUrl = e.target.result;
            app.handleCreateImageUrlChange(dataUrl);
            const urlInput = document.getElementById('proc-new-image-url');
            if (urlInput) urlInput.value = dataUrl;
        };
        reader.readAsDataURL(file);
    },

    // Handle Image URL Change (for Create modal)
    handleCreateImageUrlChange(url) {
        const preview = document.getElementById('proc-create-thumbnail-preview');
        const placeholder = document.getElementById('proc-create-thumbnail-placeholder');
        if (preview && placeholder) {
            if (url) {
                preview.src = url;
                preview.style.display = 'block';
                placeholder.style.display = 'none';
            } else {
                preview.src = '';
                preview.style.display = 'none';
                placeholder.style.display = 'block';
            }
        }
    },

    // Remove Background using remove.bg API
    async removeBackground() {
        const img = document.getElementById('proc-outline-img');
        if (!img || !img.src || img.src.includes('placeholder')) {
            this.showToast('找不到有效的商品圖片', 'error');
            return;
        }

        const apiKey = 'hxhTuwJBmVXfoQaaUp9yE3yz';
        this.showToast('正在自動去背...', 'info');

        try {
            // First fetch the image as a blob
            const imgRes = await fetch(img.src);
            const imgBlob = await imgRes.blob();

            const formData = new FormData();
            formData.append('image_file', imgBlob, 'image.jpg');
            formData.append('size', 'auto');
            formData.append('format', 'png'); // Explicitly request PNG for transparency

            const response = await fetch('https://api.remove.bg/v1.0/removebg', {
                method: 'POST',
                headers: { 'X-Api-Key': apiKey },
                body: formData
            });

            if (response.ok) {
                const resultBlob = await response.blob();
                const reader = new FileReader();
                reader.onloadend = () => {
                    const dataUrl = reader.result;
                    // Update main customization preview
                    img.src = dataUrl;
                    img.style.opacity = '1';

                    // Update basic info thumbnail preview
                    const preview = document.getElementById('proc-thumbnail-preview');
                    if (preview) {
                        preview.src = dataUrl;
                        preview.style.display = 'block';
                        if (preview.nextElementSibling) preview.nextElementSibling.style.display = 'none';
                    }

                    // Update the hidden/text input that is used for saving
                    const urlInput = document.getElementById('proc-edit-image-url');
                    if (urlInput) {
                        urlInput.value = dataUrl;
                        // Trigger any linked updates if necessary
                    }

                    this.showToast('去背完成', 'success');
                };
                reader.readAsDataURL(resultBlob);
            } else {
                const errorData = await response.json().catch(() => ({}));
                console.error('Remove.bg error:', errorData);
                const msg = errorData.errors?.[0]?.title || '去背失敗';
                this.showToast(msg, 'error');
            }
        } catch (err) {
            console.error('Remove.bg failed:', err);
            this.showToast('去背出錯，請確認網路連線', 'error');
        }
    },

    // Exchange Tool Logic
    async initExchangeTool() {
        this.sourceField = document.getElementById('calc-cny');
        this.exchangeRatesData = null;

        await this.syncBOTRates();
        this.initKeypadListeners();

        // Auto-refresh rates every 5 mins
        setInterval(() => this.syncBOTRates(), 5 * 60 * 1000);
    },

    async syncBOTRates() {
        try {
            const res = await fetch('/api/exchange-rates');
            const data = await res.json();

            // Handle both structure formats (new: {lastUpdate, rates} vs old: {success, rates})
            const rates = data.rates || [];
            const timestamp = data.lastUpdate || data.timestamp || Date.now();

            this.exchangeRatesData = rates;
            this.renderRatesTable(rates);

            const timeEl = document.getElementById('proc-rate-update-time');
            if (timeEl && timestamp) {
                const date = new Date(timestamp);
                if (!isNaN(date.getTime())) {
                    timeEl.textContent = `最後更新：${date.toLocaleString()}`;
                } else {
                    timeEl.textContent = `最後更新：(更新中)`;
                }
            }
        } catch (e) {
            console.error('Failed to sync rates:', e);
        }
    },

    renderRatesTable(rates) {
        const tbody = document.getElementById('proc-rates-body');
        if (!tbody) return;

        // Match BOT currency names more reliably
        const currencyMap = [
            { keywords: ['美金', 'USD'], label: '美金 (USD)' },
            { keywords: ['人民幣', 'CNY'], label: '人民幣 (CNY)' },
            { keywords: ['港幣', 'HKD'], label: '港幣 (HKD)' },
            { keywords: ['歐元', 'EUR'], label: '歐元 (EUR)' },
            { keywords: ['日圓', 'JPY'], label: '日圓 (JPY)' }
        ];

        tbody.innerHTML = currencyMap.map(c => {
            const rate = rates.find(r => {
                const rName = (r.currency || '').toUpperCase();
                return c.keywords.some(kw => rName.includes(kw.toUpperCase()));
            });

            if (!rate) return `<tr><td>${c.label}</td><td colspan="2" style="text-align:center;color:#ccc">-</td></tr>`;

            const buyVal = (typeof rate.buy === 'number') ? rate.buy.toFixed(4) : (parseFloat(rate.buy) || 0).toFixed(4);
            const sellVal = (typeof rate.sell === 'number') ? rate.sell.toFixed(4) : (parseFloat(rate.sell) || 0).toFixed(4);

            return `
                <tr>
                    <td>${c.label}</td>
                    <td style="text-align: right; font-weight: 500;">${buyVal}</td>
                    <td style="text-align: right; font-weight: 500;">${sellVal}</td>
                </tr>
            `;
        }).join('');
    },

    setSourceField(el) {
        this.sourceField = el;
        document.querySelectorAll('.calc-input-group').forEach(group => {
            group.classList.remove('active');
        });
        el.parentElement.classList.add('active');
    },

    syncCalculations(source) {
        if (!this.exchangeRatesData || !source) return;

        const val = parseFloat(source.value) || 0;

        // Update active class on input groups
        document.querySelectorAll('.calc-input-group').forEach(group => {
            group.classList.remove('active');
        });
        source.parentElement.classList.add('active');

        const rates = {};
        this.exchangeRatesData.forEach(r => {
            if (r.currency.includes('美金')) rates.USD = r.sell;
            if (r.currency.includes('人民幣')) rates.CNY = r.sell;
            if (r.currency.includes('港幣')) rates.HKD = r.sell;
        });

        // Mapping relative to NTD
        const toNTD = {
            'calc-ntd': 1,
            'calc-cny': rates.CNY || 4.5,
            'calc-usd': rates.USD || 32,
            'calc-hkd': rates.HKD || 4.1
        };

        const ntdValue = val * toNTD[source.id];

        const fields = ['calc-ntd', 'calc-cny', 'calc-usd', 'calc-hkd'];
        fields.forEach(f => {
            const el = document.getElementById(f);
            if (!el) return;

            if (el !== source) {
                if (val === 0) {
                    el.value = '';
                } else {
                    const converted = ntdValue / toNTD[f];
                    el.value = (Math.round(converted * 100) / 100).toFixed(2);
                }
                el.classList.add('calculated');
            } else {
                el.classList.remove('calculated');
            }
        });
    },

    initKeypadListeners() {
        const btns = document.querySelectorAll('.calc-btn');
        btns.forEach(btn => {
            btn.onclick = () => {
                const key = btn.dataset.key;

                // Visual feedback
                btn.classList.add('active');
                setTimeout(() => btn.classList.remove('active'), 120);

                this.handleCalcKey(key);
            };
        });
    },

    handleCalcKey(key) {
        const display = document.getElementById('calc-expression-display');
        if (!display) return;

        if (key === 'C') {
            display.value = '';
        } else if (key === 'back') {
            display.value = display.value.slice(0, -1);
        } else if (key === '=') {
            try {
                // Ensure double dot is not evaluated incorrectly
                let expr = display.value.replace(/×/g, '*');
                if (!expr.trim()) return;

                const result = eval(expr);
                display.value = result.toString();

                // Apply result to current source field only on "="
                if (this.sourceField) {
                    this.sourceField.value = display.value;
                    this.syncCalculations(this.sourceField);
                }
            } catch (e) {
                this.showToast('計算錯誤', 'error');
            }
        } else if (key === 'X') {
            display.value += '×';
        } else if (key === '%') {
            try {
                let expr = display.value.replace(/×/g, '*');
                if (!expr.trim()) return;
                let current = eval(expr) || 0;
                display.value = (current / 100).toString();
            } catch (e) {
                display.value = '0';
            }
        } else {
            // Numbers, dot, operators
            display.value += key;
        }
    },

    addProcurementTierRow() {
        const container = document.getElementById('proc-tiers-container');
        const p = container.querySelector('p');
        if (p) p.remove();

        container.insertAdjacentHTML('beforeend', `
            <div class="tier-row" style="display: grid; grid-template-columns: 80px 90px 70px 70px 70px 80px; gap: 8px; margin-bottom: 8px; align-items: center;">
                <input type="number" class="form-control proc-tier-min" style="padding: 8px; font-size: 14px; text-align: center;">
                <input type="number" class="form-control proc-tier-max" style="padding: 8px; font-size: 14px; text-align: center;">
                <input type="text" class="form-control proc-tier-discount" value="" style="padding: 8px; font-size: 14px; text-align: center; background: #f5f5f5;" readonly>
                <input type="number" class="form-control proc-tier-price" style="padding: 8px; font-size: 14px; text-align: center;" onchange="app.recalcTierDiscount(this)">
                <input type="number" class="form-control proc-tier-days" style="padding: 8px; font-size: 14px; text-align: center;">
                <button class="btn btn-sm" onclick="this.parentElement.remove()" style="padding: 6px; color: #ef4444; width: 100%;" title="刪除此階梯"><i class="fas fa-trash-alt"></i></button>
            </div>
        `);
    },

    async saveProcurementProduct(id) {
        const payload = {
            name: document.getElementById('proc-edit-name')?.value,
            intro: document.getElementById('proc-edit-intro')?.value,
            description: document.getElementById('proc-edit-description')?.value,
            image_url: document.getElementById('proc-edit-image-url')?.value,
            spec: {
                material: document.getElementById('proc-edit-material')?.value,
                size: document.getElementById('proc-edit-size')?.value,
                weight: document.getElementById('proc-edit-weight')?.value,
                packaging: document.getElementById('proc-edit-packaging')?.value
            },
            custom: {
                positions_note: document.getElementById('proc-edit-positions-note')?.value,
                outline_image: document.getElementById('proc-edit-image-url')?.value,
                default_area: (() => {
                    const measureRect = this.measurementState.rects.find(r => r.type === 'measurement');
                    if (measureRect && this.measurementState.ppmX) {
                        return {
                            w_cm: parseFloat((Math.abs(measureRect.x2 - measureRect.x1) / this.measurementState.ppmX).toFixed(2)),
                            h_cm: parseFloat((Math.abs(measureRect.y2 - measureRect.y1) / this.measurementState.ppmY).toFixed(2)),
                            x_px: Math.min(measureRect.x1, measureRect.x2),
                            y_px: Math.min(measureRect.y1, measureRect.y2)
                        };
                    }
                    return { w_cm: null, h_cm: null, x_px: 0, y_px: 0 };
                })()
            },
            custom_box_positions: JSON.stringify({
                ppmX: this.measurementState.ppmX,
                ppmY: this.measurementState.ppmY,
                rects: this.measurementState.rects,
                refWidth: this.measurementState.refWidth,
                refHeight: this.measurementState.refHeight
            }),
            qty_range: {
                min: parseInt(document.getElementById('proc-edit-qty-min')?.value) || 1,
                max: parseInt(document.getElementById('proc-edit-qty-max')?.value) || null
            },
            pricing_blocks: [],
            mass_tiers: []
        };

        // Pricing blocks
        const blankPrice = document.getElementById('proc-edit-blank-price')?.value;
        const blankDays = document.getElementById('proc-edit-blank-days')?.value;
        const blankMin = document.getElementById('proc-edit-qty-min-1')?.value;
        const blankMax = document.getElementById('proc-edit-qty-max-1')?.value;
        const blankStep = document.getElementById('proc-edit-qty-step-1')?.value;
        if (blankPrice || blankDays || blankMin) {
            payload.pricing_blocks.push({
                type: 'blank_sample',
                price_amount: parseFloat(blankPrice) || null,
                lead_time_days: parseInt(blankDays) || null,
                min_qty: parseInt(blankMin) || null,
                max_qty: parseInt(blankMax) || null,
                qty_step: parseInt(blankStep) || null
            });
        }

        const proofPrice = document.getElementById('proc-edit-proof-price')?.value;
        const proofDays = document.getElementById('proc-edit-proof-days')?.value;
        const proofMin = document.getElementById('proc-edit-qty-min-2')?.value;
        const proofMax = document.getElementById('proc-edit-qty-max-2')?.value;
        const proofStep = document.getElementById('proc-edit-qty-step-2')?.value;
        if (proofPrice || proofDays || proofMin) {
            payload.pricing_blocks.push({
                type: 'proofing',
                price_amount: parseFloat(proofPrice) || null,
                lead_time_days: parseInt(proofDays) || null,
                min_qty: parseInt(proofMin) || null,
                max_qty: parseInt(proofMax) || null,
                qty_step: parseInt(proofStep) || null
            });
        }

        const bulkPrice = document.getElementById('proc-edit-bulk-price')?.value;
        const bulkDays = document.getElementById('proc-edit-bulk-days')?.value;
        const bulkMin = document.getElementById('proc-edit-qty-min')?.value;
        const bulkMax = document.getElementById('proc-edit-qty-max')?.value;
        const bulkStep = document.getElementById('proc-edit-qty-step')?.value;
        if (bulkPrice || bulkDays || bulkMin) {
            payload.pricing_blocks.push({
                type: 'bulk',
                price_amount: parseFloat(bulkPrice) || null,
                lead_time_days: parseInt(bulkDays) || null,
                min_qty: parseInt(bulkMin) || null,
                max_qty: parseInt(bulkMax) || null,
                qty_step: parseInt(bulkStep) || null
            });
        }

        // Mass tiers
        document.querySelectorAll('#proc-tiers-container .tier-row').forEach(row => {
            const min = row.querySelector('.proc-tier-min')?.value;
            const max = row.querySelector('.proc-tier-max')?.value;
            const price = row.querySelector('.proc-tier-price')?.value;
            const days = row.querySelector('.proc-tier-days')?.value;
            if (min || price) {
                payload.mass_tiers.push({
                    min_qty: parseInt(min) || 0,
                    max_qty: parseInt(max) || 0,
                    discount_price_amount: parseFloat(price) || 0,
                    lead_time_days: parseInt(days) || 0
                });
            }
        });

        try {
            const res = await fetch(`/api/procurement-products/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await res.json();
            if (result.success) {
                this.showToast('儲存成功', 'success');
            } else {
                this.showToast(result.error || '儲存失敗', 'error');
            }
        } catch (e) {
            this.showToast('儲存失敗: ' + e.message, 'error');
        }
    },

    showProcurementImportModal() {
        const modal = document.createElement('div');
        modal.id = 'proc-import-modal';
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 600px; background: #fff;">
                <div class="modal-header">
                    <h3><i class="fas fa-file-import"></i> CSV 匯入</h3>
                    <button onclick="document.getElementById('proc-import-modal').remove()" class="btn-ghost-sm">✕</button>
                </div>
                <div style="padding: 24px;">
                    <div class="info-box" style="margin-bottom: 16px;">
                        <p><strong>CSV 格式說明</strong></p>
                        <ul>
                            <li>必填欄位：code, name</li>
                            <li>選填欄位：series, max_order_qty, spec_material, spec_size...</li>
                            <li>大貨階梯：mass_tiers_str (格式：200-500@230@15|501-1000@220@20)</li>
                        </ul>
                    </div>
                    <input type="file" id="proc-csv-file" accept=".csv" class="form-control">
                    <div id="proc-import-preview" style="margin-top: 16px; max-height: 300px; overflow-y: auto;"></div>
                    <div style="display: flex; justify-content: flex-end; gap: 12px; margin-top: 24px;">
                        <button class="btn" onclick="document.getElementById('proc-import-modal').remove()">取消</button>
                        <button class="btn" onclick="app.validateProcurementCSV()">驗證</button>
                        <button class="btn btn-primary" id="proc-import-commit-btn" disabled onclick="app.commitProcurementCSV()">匯入</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    },

    procurementCSVRows: [],

    async validateProcurementCSV() {
        const fileInput = document.getElementById('proc-csv-file');
        const file = fileInput?.files?.[0];
        if (!file) {
            this.showToast('請選擇 CSV 檔案', 'error');
            return;
        }

        const text = await file.text();
        const lines = text.split('\n').filter(l => l.trim());
        if (lines.length < 2) {
            this.showToast('CSV 無有效資料', 'error');
            return;
        }

        const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
        const rows = [];
        for (let i = 1; i < lines.length; i++) {
            const values = lines[i].split(',');
            const obj = {};
            headers.forEach((h, idx) => { obj[h] = values[idx]?.trim(); });
            rows.push(obj);
        }

        try {
            const res = await fetch('/api/procurement-products/import/validate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ rows })
            });
            const result = await res.json();

            this.procurementCSVRows = rows;

            const preview = document.getElementById('proc-import-preview');
            preview.innerHTML = `
                <p>有效：${result.validCount}，無效：${result.invalidCount}</p>
                ${result.errors.length ? `<p style="color: var(--danger);">錯誤：</p><ul>${result.errors.map(e => `<li>行 ${e.row_index + 1}: ${e.field} - ${e.message}</li>`).join('')}</ul>` : ''}
            `;

            if (result.invalidCount === 0) {
                document.getElementById('proc-import-commit-btn').disabled = false;
            }
        } catch (e) {
            this.showToast('驗證失敗', 'error');
        }
    },

    async commitProcurementCSV() {
        if (!this.procurementCSVRows.length) return;

        try {
            const res = await fetch('/api/procurement-products/import/commit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ rows: this.procurementCSVRows })
            });
            const result = await res.json();

            document.getElementById('proc-import-modal')?.remove();
            this.showToast(`匯入完成：新增 ${result.created}，更新 ${result.updated}，失敗 ${result.failed}`, 'success');
            this.loadProcurementProducts();
        } catch (e) {
            this.showToast('匯入失敗', 'error');
        }
    }
};

app.init();
window.app = app;
