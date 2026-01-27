import { API } from '../utils/api.js';
import { MeasurementModule } from './measurement.js';

export const ProcurementModule = {
    // Module state for exchange tool
    exchangeRatesData: null,
    sourceField: null,
    calcExpression: '',

    // B2B Spec Templates
    templates: {
        general: [
            { id: 'material', label: '材質', placeholder: '如: 不鏽鋼' },
            { id: 'size', label: '尺寸', placeholder: '如: 10x10cm' },
            { id: 'weight', label: '重量', placeholder: '如: 220', type: 'number', unit: 'g' },
            { id: 'packaging', label: '包裝', placeholder: '如: 禮盒' }
        ],
        textile: [
            { id: 'material', label: '材質', placeholder: '如: 100%棉' },
            { id: 'density', label: '紗支密度', placeholder: '如: 21支/32支' },
            { id: 'weight', label: '克重 (GSM)', placeholder: '如: 180', type: 'number', unit: 'g' },
            { id: 'size', label: '尺碼範圍', placeholder: '如: S-XXL' }
        ],
        electronics: [
            { id: 'battery', label: '電池容量', placeholder: '如: 5000mAh' },
            { id: 'interface', label: '介面類型', placeholder: '如: Type-C' },
            { id: 'input', label: '輸入參數', placeholder: '如: 5V/2A' },
            { id: 'weight', label: '淨重', placeholder: '數字', type: 'number', unit: 'g' }
        ],
        drinkware: [
            { id: 'material', label: '材質', placeholder: '如: 304不鏽鋼' },
            { id: 'capacity', label: '容量', placeholder: '如: 500ml' },
            { id: 'size', label: '尺寸', placeholder: '如: 22x7cm' },
            { id: 'weight', label: '單品重量', placeholder: '數字', type: 'number', unit: 'g' },
            { id: 'preservation', label: '保溫效力', placeholder: '如: 6-12小時' }
        ]
    },

    async listProducts(q = '', status = '', page = 1, pageSize = 20) {
        const params = new URLSearchParams({ q, status, page, pageSize });
        const res = await API.get(`/api/procurement-products?${params.toString()}`);
        return await res.json();
    },

    goBack() {
        if (this.app) this.app.navigate('procurement-products');
    },

    handleSave(id) {
        if (this.app) this.save(id, this.app);
    },

    handlePublish(id) {
        if (this.app) this.publish(id, this.app);
    },

    handleStatusChange(el) {
        const colors = { active: '#10b981', editing: '#f59e0b', draft: '#6b7280' };
        el.style.borderColor = colors[el.value] || '#6b7280';
    },

    async renderProcurementProducts(app) {
        const q = app.procurementFilters?.q || '';
        const status = app.procurementFilters?.status || '';

        app.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">商品資料庫</h1>
                <div>
                    <button class="btn btn-primary" id="btn-proc-create">
                        <i class="fas fa-plus"></i> 新增商品
                    </button>
                </div>
            </div>

            <div class="product-filters">
                <div class="form-group">
                    <label>搜尋</label>
                    <input type="text" id="proc-search" class="form-control" placeholder="代碼或名稱" value="${q}">
                </div>
                <div class="form-group">
                    <label>狀態</label>
                    <select id="proc-status-filter" class="form-control">
                        <option value="">全部</option>
                        <option value="draft" ${status === 'draft' ? 'selected' : ''}>草稿</option>
                        <option value="active" ${status === 'active' ? 'selected' : ''}>上架中</option>
                    </select>
                </div>
                <button class="btn btn-primary" id="btn-proc-search"><i class="fas fa-search"></i> 搜尋</button>
            </div>

            <div class="card" style="overflow-x: auto;">
                <table class="data-table" style="table-layout: fixed; width: 100%; min-width: 900px">
                    <thead>
                        <tr>
                            <th style="width: 80px; text-align: center">縮圖</th>
                            <th style="width: 150px">商品代碼</th>
                            <th style="width: 180px">商品名稱</th>
                            <th style="width: 100px">狀態</th>
                            <th style="width: 180px">同步時間</th>
                            <th style="width: 160px">操作</th>
                        </tr>
                    </thead>
                    <tbody id="proc-products-body">
                        <tr><td colspan="6" style="text-align: center; padding: 40px;">載入中...</td></tr>
                    </tbody>
                </table>
            </div>
        `;

        document.getElementById('btn-proc-search').onclick = () => {
            app.procurementFilters.q = document.getElementById('proc-search').value;
            app.procurementFilters.status = document.getElementById('proc-status-filter').value;
            this.loadProducts(app);
        };

        document.getElementById('btn-proc-create').onclick = () => this.showCreateModal(app);

        await this.loadProducts(app);
    },

    showCreateModal(app) {
        // Remove existing modal if any
        const existing = document.getElementById('proc-create-modal');
        if (existing) existing.remove();

        const modal = document.createElement('div');
        modal.id = 'proc-create-modal';
        modal.style.cssText = 'position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; z-index:9999';
        modal.innerHTML = `
            <div style="background:white; padding:25px; border-radius:12px; width:450px; box-shadow:0 4px 20px rgba(0,0,0,0.15)">
                <h3 style="margin:0 0 20px 0; font-size:1.2rem; color:#333">新增商品</h3>
                <div style="margin-bottom:15px">
                    <label style="display:block; margin-bottom:5px; font-size:0.9rem; color:#666">商品名稱</label>
                    <input type="text" id="new-proc-name" class="form-control" style="width:100%" placeholder="輸入商品名稱">
                </div>
                <div style="margin-bottom:15px">
                     <label style="display:block; margin-bottom:5px; font-size:0.9rem; color:#666">商品代碼</label>
                     <input type="text" class="form-control" style="width:100%; background:#f5f5f5; color:#999" value="系統自動生成" disabled>
                </div>
                <div style="margin-bottom:15px">
                    <label style="display:block; margin-bottom:5px; font-size:0.9rem; color:#666">商品縮圖 (URL 或上傳)</label>
                    <div style="display:flex; gap:10px; margin-bottom:8px">
                         <input type="text" id="new-proc-img-url" class="form-control" style="flex:1" placeholder="輸入網址">
                         <button class="btn" style="border:1px solid #ddd; background:#f8fafc" onclick="document.getElementById('new-proc-file').click()">上傳</button>
                         <input type="file" id="new-proc-file" style="display:none" accept="image/*">
                    </div>
                    <div style="height:120px; background:#f9f9f9; display:flex; align-items:center; justify-content:center; border:1px dashed #ddd; border-radius:6px; overflow:hidden">
                        <img id="new-proc-preview" style="max-height:100%; max-width:100%; display:none" src="">
                        <span id="new-proc-placeholder" style="color:#ccc; font-size:12px">圖片預覽</span>
                    </div>
                </div>
                 <div style="margin-bottom:20px">
                    <label style="display:block; margin-bottom:5px; font-size:0.9rem; color:#666">最小起定 (MOQ)</label>
                    <input type="number" id="new-proc-moq" class="form-control" style="width:100%" placeholder="0">
                </div>
                <div style="display:flex; justify-content:flex-end; gap:10px">
                    <button class="btn" id="btn-cancel-create" style="padding:8px 16px; border:1px solid #ddd; background:white; border-radius:6px; cursor:pointer">取消</button>
                    <button class="btn btn-primary" id="btn-confirm-create" style="padding:8px 16px; background:#0ea5e9; color:white; border:none; border-radius:6px; cursor:pointer">確認建立</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const inputName = document.getElementById('new-proc-name');
        const inputImg = document.getElementById('new-proc-img-url');
        const inputFile = document.getElementById('new-proc-file');
        const imgPreview = document.getElementById('new-proc-preview');
        const imgPlaceholder = document.getElementById('new-proc-placeholder');
        const inputMoq = document.getElementById('new-proc-moq');

        setTimeout(() => inputName.focus(), 100);

        const updatePreview = (src) => {
            if (src) {
                imgPreview.src = src;
                imgPreview.style.display = 'block';
                imgPlaceholder.style.display = 'none';
            } else {
                imgPreview.style.display = 'none';
                imgPlaceholder.style.display = 'block';
            }
        };

        inputImg.oninput = () => updatePreview(inputImg.value);

        inputFile.onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const formData = new FormData();
            formData.append('logo', file);

            try {
                imgPlaceholder.textContent = '上傳中...';
                const rawRes = await fetch('/api/design/upload-asset', { method: 'POST', body: formData });
                const parseRes = await rawRes.json();

                if (parseRes.success && parseRes.files && parseRes.files.logo) {
                    const url = `/uploads/${parseRes.files.logo[0].filename}`;
                    inputImg.value = url;
                    updatePreview(url);
                } else {
                    alert('上傳失敗');
                    imgPlaceholder.textContent = '圖片預覽';
                }
            } catch (err) {
                console.error(err);
                alert('上傳發生錯誤');
                imgPlaceholder.textContent = '圖片預覽';
            }
        };

        const close = () => modal.remove();
        document.getElementById('btn-cancel-create').onclick = close;

        const confirm = () => {
            const name = inputName.value.trim();
            if (!name) return alert('請輸入名稱');

            const payload = {
                name,
                image_url: inputImg.value.trim(),
                moq: parseInt(inputMoq.value) || 0
            };

            close();
            this.createProduct(payload, app);
        };

        document.getElementById('btn-confirm-create').onclick = confirm;
        inputName.onkeydown = (e) => {
            if (e.key === 'Enter') confirm();
            if (e.key === 'Escape') close();
        };

        // Close on background click
        modal.onclick = (e) => {
            if (e.target === modal) close();
        };
    },

    async createProduct(param, app) {
        try {
            const payload = typeof param === 'string' ? { name: param } : param;
            const res = await API.post('/api/procurement-products', payload);
            const data = await res.json();
            if (data.id) {
                app.navigate('procurement-product-edit', { id: data.id });
            }
        } catch (e) {
            alert('建立失敗: ' + e.message);
        }
    },

    async loadProducts(app) {
        const tbody = document.getElementById('proc-products-body');
        const f = app.procurementFilters;
        try {
            const result = await this.listProducts(f.q, f.status, f.page, f.pageSize);
            const items = result.items || [];

            if (items.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 40px;">暫無資料</td></tr>';
                return;
            }

            tbody.innerHTML = items.map(p => `
                <tr class="product-row" style="cursor:pointer">
                    <td onclick="app.navigate('procurement-product-edit', {id:'${p.id}'})" style="text-align: center">
                        <img src="${p.image_url || '/assets/img/' + p.code + '.png'}" style="width:40px;height:40px;object-fit:cover;border-radius:4px;margin:auto" onerror="if(this.src.endsWith('.png')){this.src=this.src.replace('.png','.jpg')}else{this.onerror=null;this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'100\' height=\'100\' viewBox=\'0 0 100 100\'%3E%3Crect fill=\'%23f1f5f9\' width=\'100\' height=\'100\'/%3E%3Ctext fill=\'%2394a3b8\' font-family=\'sans-serif\' font-size=\'12\' dy=\'4\' x=\'50\' y=\'50\' text-anchor=\'middle\'%3EImg%3C/text%3E%3C/svg%3E'}">
                    </td>
                    <td onclick="app.navigate('procurement-product-edit', {id:'${p.id}'})"><code>${p.code}</code></td>
                    <td onclick="app.navigate('procurement-product-edit', {id:'${p.id}'})">${p.name}</td>
                    <td>
                        <span class="status-badge" style="background:${p.status === 'active' ? '#10b981' : p.status === 'editing' ? '#f59e0b' : '#6b7280'}; color:white; padding: 2px 8px; border-radius: 12px; font-size: 11px;">
                            ${p.status === 'active' ? '已發佈' : p.status === 'editing' ? '編輯中' : '已建檔'}
                        </span>
                    </td>
                    <td>${new Date(p.updated_at).toLocaleString()}</td>
                    <td>
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <button class="btn btn-sm btn-edit" onclick="app.navigate('procurement-product-edit', {id:'${p.id}'})">編輯</button>
                            <button class="btn btn-sm btn-outline" style="color:var(--danger); border-color: rgba(246, 91, 19, 0.3);" onclick="event.stopPropagation(); window.ProcurementModule.deleteProduct('${p.id}', app)">刪除</button>
                        </div>
                    </td>
                </tr>
            `).join('');

            if (result.totalCount !== undefined) {
                this.renderPagination(app, result);
            }
        } catch (e) {
            console.error('Failed to load procurement products:', e);
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:red">載入失敗: ${e.message}</td></tr>`;
        }
    },

    renderPagination(app, data) {
        let paginationEl = document.getElementById('proc-pagination');
        if (!paginationEl) {
            paginationEl = document.createElement('div');
            paginationEl.id = 'proc-pagination';
            paginationEl.className = 'pagination';
            paginationEl.style.cssText = 'margin-top:20px; display:flex; justify-content:center; gap:10px; align-items:center;';
            document.querySelector('.card').appendChild(paginationEl);
        }

        const totalPages = Math.ceil(data.totalCount / data.pageSize);
        paginationEl.innerHTML = `
            <button class="btn btn-sm" ${app.procurementFilters.page <= 1 ? 'disabled' : ''} id="proc-prev">上一頁</button>
            <span>第 ${data.page} / ${totalPages || 1} 頁 (共 ${data.totalCount} 筆)</span>
            <button class="btn btn-sm" ${app.procurementFilters.page >= totalPages ? 'disabled' : ''} id="proc-next">下一頁</button>
        `;

        document.getElementById('proc-prev').onclick = () => {
            app.procurementFilters.page--;
            this.loadProducts(app);
        };
        document.getElementById('proc-next').onclick = () => {
            app.procurementFilters.page++;
            this.loadProducts(app);
        };
    },

    async deleteProduct(id, app) {
        if (!confirm('確定要刪除此商品嗎？此操作無法復原。')) return;
        try {
            await API.delete(`/api/procurement-products/${id}`);
            alert('已刪除');
            this.loadProducts(app);
        } catch (e) {
            alert('刪除失敗: ' + e.message);
        }
    },

    updateGlobalHeader(p) {
        const headerLeft = document.querySelector('.header-left');
        const header = document.querySelector('.header');
        const breadcrumb = document.getElementById('breadcrumb');
        const userProfile = document.querySelector('.user-profile');

        if (breadcrumb) breadcrumb.style.display = 'none';

        // Custom Left Controls (Back, Title, Status)
        const leftControls = document.createElement('div');
        leftControls.className = 'custom-header-controls';
        leftControls.style.cssText = 'display:flex; align-items:center; gap:15px';
        leftControls.innerHTML = `
            <button class="btn" id="btn-back-proc" onclick="window.ProcurementModule.goBack()"><i class="fas fa-arrow-left"></i> 返回</button>
            <h2 style="margin:0; font-size:24px">${p.name}</h2>
            <select id="proc-status-select" class="form-control" 
                onchange="window.ProcurementModule.handleStatusChange(this)" 
                style="width: auto; padding: 0 10px; height: 32px; font-size: 13px; border-radius: 20px; background: #fff; font-weight: bold; border: 2px solid ${p.status === 'active' ? '#10b981' : p.status === 'editing' ? '#f59e0b' : '#6b7280'}">
                <option value="active" ${p.status === 'active' ? 'selected' : ''}>已發佈</option>
                <option value="editing" ${p.status === 'editing' ? 'selected' : ''}>編輯中</option>
                <option value="draft" ${p.status === 'draft' ? 'selected' : ''}>已建檔</option>
            </select>
        `;
        if (headerLeft) headerLeft.appendChild(leftControls);

        // Custom Right Actions (Publish, Save)
        const rightActions = document.createElement('div');
        rightActions.className = 'custom-header-controls';
        rightActions.style.cssText = 'display:flex; gap:10px; margin-right: 20px; margin-left: auto';

        rightActions.innerHTML = `
            ${p.status === 'draft' ? `<button class="btn btn-primary" style="background:#10b981; border-color:#10b981" onclick="window.ProcurementModule.handlePublish('${p.id}')"><i class="fas fa-rocket"></i> 發布至商品管理</button>` : ''}
            <button class="btn btn-primary" onclick="window.ProcurementModule.handleSave('${p.id}')"><i class="fas fa-save"></i> 儲存變更</button>
        `;

        if (header && userProfile) {
            header.insertBefore(rightActions, userProfile);
        }
    },

    async renderEdit(app, params) {
        this.app = app;
        if (!params?.id) return app.navigate('procurement-products');

        try {
            const res = await API.get(`/api/procurement-products/${params.id}`);
            if (!res.ok) throw new Error('無法獲取商品資料');
            const p = await res.json();

            this.updateGlobalHeader(p);

            // Transform pricing_blocks array to pricing object for easier access
            const pricing = {};
            if (p.pricing_blocks) {
                p.pricing_blocks.forEach(pb => {
                    pricing[pb.type] = {
                        price: pb.price_amount,
                        lead_days: pb.lead_time_days,
                        min_qty: pb.min_qty,
                        max_qty: pb.max_qty,
                        qty_step: pb.qty_step
                    };
                });
            }

            app.view.innerHTML = `
            <div class="proc-edit-grid" style="display:grid; grid-template-columns:1fr 1fr; gap:20px; margin-top:20px">
                <!-- Left Column -->
                <div class="proc-left-col">
                    <div class="card" style="margin-bottom:20px">
                        <div class="card-body">
                            <h4 style="color:var(--primary); margin-bottom:15px">基本資訊</h4>
                            <div style="display:grid; grid-template-columns: 2.5fr 1fr; gap:25px">
                                <!-- Left fields -->
                                <div style="display:flex; flex-direction:column; gap:15px">
                                    <div class="form-group">
                                        <label>代碼</label>
                                        <input class="form-control" value="${p.code}" readonly disabled style="background:#f5f5f5">
                                    </div>
                                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:15px">
                                        <div class="form-group">
                                            <label>名稱</label>
                                            <input id="proc-name" class="form-control" value="${p.name || ''}">
                                        </div>
                                        <div class="form-group">
                                            <label>簡介 (限50字)</label>
                                            <input id="proc-intro" class="form-control" value="${p.intro || ''}" maxlength="50">
                                        </div>
                                    </div>
                                    <div class="form-group">
                                        <label>詳細描述</label>
                                        <textarea id="proc-desc" class="form-control" rows="4">${p.description || ''}</textarea>
                                    </div>
                                </div>

                                <!-- Right Thumbnail -->
                                <div style="display:flex; flex-direction:column; align-items:flex-start">
                                    <label style="font-size:0.85rem; color:var(--text-muted); font-weight:500; margin-bottom:8px">商品列表縮圖</label>
                                    <div id="proc-thumb-upload-area" style="width:180px; height:180px; border:2px dashed var(--border); border-radius:12px; display:flex; flex-direction:column; align-items:center; justify-content:center; background:var(--bg); cursor:pointer; transition:all 0.2s; position:relative; overflow:hidden">
                                        <img id="proc-thumb-preview" src="${p.image_url || ''}" style="width:100%; height:100%; object-fit:cover; display:${p.image_url ? 'block' : 'none'}">
                                        <div id="proc-thumb-placeholder" style="display:${p.image_url ? 'none' : 'flex'}; flex-direction:column; align-items:center; color:var(--text-muted)">
                                            <i class="fas fa-image" style="font-size:2rem; margin-bottom:10px"></i>
                                            <span style="font-size:0.8rem">點擊上傳縮圖</span>
                                        </div>
                                        <div class="thumb-hover-overlay" style="position:absolute; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.4); display:none; align-items:center; justify-content:center; color:white; font-size:0.8rem">
                                            <i class="fas fa-camera"></i>&nbsp;更換圖片
                                        </div>
                                    </div>
                                    <input type="file" id="proc-thumb-input" style="display:none" accept="image/*">
                                    <input type="hidden" id="proc-image-url" value="${p.image_url || ''}">
                                    <p style="font-size:11px; color:var(--text-muted); margin-top:8px">建議尺寸 400x400 (px)</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="card" style="margin-bottom:20px">
                        <div class="card-body">
                            <!-- AI Smart Entry -->
                            <div class="ai-smart-entry">
                                <h6><i class="fas fa-magic"></i> AI 智能規格提取</h6>
                                <textarea id="ai-raw-text" class="form-control mb-3" rows="3" placeholder="請貼上工廠原始描述 (如: 304不鏽鋼, 重300g, 500ml...)"></textarea>
                                <button type="button" class="btn btn-primary btn-sm" onclick="window.ProcurementModule.runAIExtraction()">
                                    <i class="fas fa-bolt"></i> 智能填入
                                </button>
                                <button type="button" class="btn btn-outline-primary btn-sm ms-2" onclick="document.getElementById('ai-file-input').click()">
                                    <i class="fas fa-file-upload"></i> 上傳檔案
                                </button>
                                <input type="file" id="ai-file-input" style="display:none" accept=".pdf,.doc,.docx,.xlsx,.jpg,.jpeg,.png" onchange="window.ProcurementModule.handleAIFileUpload(this)">
                                <div id="ai-status" style="display:none; margin-top:10px; font-size:12px; color:#64748b">
                                    <i class="fas fa-spinner fa-spin"></i> AI 正在努力解析中...
                                </div>
                            </div>

                            <!-- Template Selector -->
                            <div class="template-selector-container">
                                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                                    <label style="margin:0"><i class="fas fa-layer-group"></i> 載入品類模板 (Category Template)</label>
                                    <button type="button" class="btn btn-link btn-sm text-muted" onclick="window.ProcurementModule.resetTemplateFields()" style="text-decoration:none; font-size:12px">
                                        <i class="fas fa-undo"></i> 重置欄位 (Reset)
                                    </button>
                                </div>
                                <select id="spec-template-select" class="form-select" onchange="window.ProcurementModule.handleTemplateChange(this.value)">
                                    <option value="general">通用禮贈品模板</option>
                                    <option value="textile">紡織禮品 (T-shirt、毛巾)</option>
                                    <option value="electronics">電子產品 (行動電源、耳機)</option>
                                    <option value="drinkware">杯壺容器 (保溫杯、餐具)</option>
                                </select>
                            </div>

                            <h4 style="color:var(--primary); margin-bottom:15px; display: flex; align-items: center; gap: 8px;">
                                <i class="fas fa-boxes"></i> 規格屬性與客製化設定
                            </h4>

                            <p class="text-muted" style="font-size: 0.85rem; border-left: 3px solid var(--primary); padding-left: 8px; margin-bottom: 12px;">基礎物理規格</p>
                            <div id="dynamic-spec-grid" style="display:grid; grid-template-columns:1fr 1fr; gap:15px; margin-bottom: 25px;">
                                <!-- Dynamic fields rendered by handleTemplateChange -->
                            </div>

                            <p class="text-muted" style="font-size: 0.85rem; border-left: 3px solid #28a745; padding-left: 8px; margin-bottom: 12px;">跨境貿易與客製化</p>
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:15px; background: #fcfcfc; padding: 15px; border: 1px solid #eee; border-radius: 8px;">
                                <div class="form-group">
                                    <label>Logo 工藝 (Logo Methods)</label>
                                    <select id="proc-spec-logo" class="form-control" multiple style="height: 100px;">
                                        ${(function () {
                    let savedLogo = [];
                    try {
                        const parsed = JSON.parse(p.logo_methods);
                        if (Array.isArray(parsed)) savedLogo = parsed;
                    } catch (e) { }
                    const options = ["絲網印 (Silk Screen)", "雷射雕刻 (Laser)", "刺繡 (Embroidery)", "熱轉印 (Heat Transfer)"];
                    return options.map(opt => `<option value="${opt}" ${savedLogo.includes(opt) ? 'selected' : ''}>${opt}</option>`).join('');
                })()}
                                    </select>
                                    <small class="form-text text-muted">可按住 Ctrl/Cmd 多選</small>
                                </div>
                                <div class="form-group">
                                    <label>HS Code (海關編碼)</label>
                                    <input id="proc-hs-code" class="form-control" placeholder="6-10 位數字" value="${p.hs_code || ''}" onblur="window.ProcurementModule.validateHSCode(this)">
                                </div>
                                <div class="form-group">
                                    <label>打樣交期 (Sample Lead Time)</label>
                                    <div class="input-group">
                                        <input id="proc-spec-sample-time" type="number" class="form-control" value="${p.sample_lead_time || 7}">
                                        <span class="input-group-text">天</span>
                                    </div>
                                </div>
                                <div class="form-group">
                                    <label>認證標籤 (Certifications)</label>
                                    <input id="proc-spec-cert" class="form-control" placeholder="如: CE, FDA, RoHS" value="${p.certifications || ''}">
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Right Column -->
                <div class="proc-right-col">
                    <div class="card" style="margin-bottom:20px">
                        <div class="card-body">
                            <h4 style="color:var(--primary); margin-bottom:15px">定價區塊 (Pricing Blocks)</h4>
                            <div id="pricing-blocks-container">
                                ${this.renderPricingBlocks(p.pricing_blocks)}
                            </div>
                        </div>
                    </div>

                    <div class="card" style="margin-bottom:20px">
                        <div class="card-body">
                            <h4 style="color:var(--primary); margin-bottom:15px; display:flex; justify-content:space-between">
                                階梯定價 (Mass Tiers)
                                <button class="btn btn-sm btn-primary" onclick="window.ProcurementModule.addTierRow()"><i class="fas fa-plus"></i> 新增</button>
                            </h4>
                            <div id="tier-header" style="display:grid; grid-template-columns:1fr 1fr 80px 1fr 1fr 40px; gap:8px; font-size:11px; color:#666; margin-bottom:8px; padding:0 4px">
                                <span>最小數量</span><span>最大數量</span><span>折扣%</span><span>折扣價</span><span>交期(天)</span><span></span>
                            </div>
                            <div id="proc-tiers-container">
                                ${this.renderTierRows(p.mass_tiers, pricing?.bulk?.lead_days)}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 客製尺寸標註系統 -->
            <div class="card" style="margin-bottom:20px">
                <div class="card-body">
                    <h4 style="color:var(--primary); margin-bottom:15px"><i class="fas fa-ruler"></i> 客製尺寸標註系統</h4>
                    <div style="display:grid; grid-template-columns: 300px 1fr; gap:25px; background:#f5f5f5; padding:20px; border-radius:12px">
                        <div>
                            <p style="font-size:0.9rem; color:#666">1. 上傳測量照片</p>
                            <button class="btn btn-sm" style="width:100%" onclick="document.getElementById('measure-input').click()">選擇檔案</button>
                            <input type="file" id="measure-input" style="display:none" onchange="window.ProcurementModule.handleFile(event)">
                            <div style="margin-top:20px; padding:15px; background:white; border-radius:8px; border:1px solid #ddd">
                                <p style="font-size:0.8rem; font-weight:bold; color:var(--primary); margin-bottom:10px">2. 設定基準物尺寸 (cm)</p>
                                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px">
                                    <div class="form-group">
                                        <label style="font-size:11px">寬度</label>
                                        <input type="number" id="ref-w" class="form-control" value="${p.custom_box_positions ? JSON.parse(p.custom_box_positions).refWidth : 10}">
                                    </div>
                                    <div class="form-group">
                                        <label style="font-size:11px">高度</label>
                                        <input type="number" id="ref-h" class="form-control" value="${p.custom_box_positions ? JSON.parse(p.custom_box_positions).refHeight : 10}">
                                    </div>
                                </div>
                                <button class="btn btn-sm btn-primary" style="width:100%; margin-top:10px" id="btn-apply-measure">
                                    <i class="fas fa-check-circle"></i> 完成標定校準
                                </button>
                                <button class="btn btn-sm btn-outline-secondary" style="width:100%; margin-top:8px; display:none" id="btn-re-calibrate">
                                    <i class="fas fa-redo"></i> 重新校準比例
                                </button>
                            </div>
                            <div id="measure-instructions" style="margin-top:15px; font-size:11px; color:#666; padding:10px; border-left:3px solid var(--primary); background:#fff">
                                <i class="fas fa-info-circle"></i> <b>提示：</b> 在「標定模式」下，請縮放/平移照片使基準物填滿藍框。
                            </div>
                            <input type="hidden" id="proc-measure-image-url" value="${p.measure_image_url || ''}">
                        </div>
                        <div style="background:white; border-radius:8px; display:flex; align-items:center; justify-content:center; min-height:400px; border:2px dashed #ddd; overflow:auto; position:relative">
                            <canvas id="measure-canvas" style="max-width:100%"></canvas>
                            ${p.measure_image_url ? '' : '<p id="canvas-msg" style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); color:#999; margin:0">請先上傳照片以開始測量</p>'}
                        </div>
                    </div>
                </div>
            </div>
            <!-- 貿易與規格配置系統 -->
            <div class="card" style="margin-bottom:20px">
                <div class="card-body">
                    <h4 style="color:var(--primary); margin-bottom:15px"><i class="fas fa-globe"></i> 貿易與規格配置系統</h4>
                    <div style="display:grid; grid-template-columns: 1fr 1.5fr; gap:30px">
                        <!-- Left: Trade Info -->
                        <div style="background:#f8fafc; padding:20px; border-radius:12px; border:1px solid #e2e8f0">
                            <h5 style="font-size:14px; margin-bottom:15px; color:#334155">物流與貿易維度</h5>
                            <div style="display:grid; grid-template-columns:1fr; gap:15px; margin-bottom:15px">
                                <div class="form-group">
                                    <label>MOQ</label>
                                    <input type="number" id="trade-moq" class="form-control" placeholder="最小起訂" value="${p.moq || 1}">
                                </div>
                            </div>
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:15px; margin-bottom:15px">
                                <div class="form-group">
                                    <label>單位淨重 (kg)</label>
                                    <input type="number" id="trade-net-weight" class="form-control" step="0.001" value="${p.unit_weight_net || 0}">
                                </div>
                                <div class="form-group">
                                    <label>單位毛重 (kg)</label>
                                    <input type="number" id="trade-gross-weight" class="form-control" step="0.001" value="${p.unit_weight_gross || 0}">
                                </div>
                            </div>
                            <div class="form-group">
                                <label>Incoterms</label>
                                <select id="trade-incoterm" class="form-control">
                                    <option value="FOB" ${p.default_incoterm === 'FOB' ? 'selected' : ''}>FOB (Free On Board)</option>
                                    <option value="EXW" ${p.default_incoterm === 'EXW' ? 'selected' : ''}>EXW (Ex Works)</option>
                                    <option value="CIF" ${p.default_incoterm === 'CIF' ? 'selected' : ''}>CIF (Cost, Insurance & Freight)</option>
                                    <option value="DDP" ${p.default_incoterm === 'DDP' ? 'selected' : ''}>DDP (Delivered Duty Paid)</option>
                                </select>
                            </div>
                        </div>

                        <!-- Right: Logistics & Container Calculation -->
                        <div style="background:#fff; padding:20px; border-radius:12px; border:1px solid #e2e8f0">
                            <h5 style="font-size:14px; margin-bottom:15px; color:#334155">包裝維度與裝櫃計算</h5>
                            <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:12px; margin-bottom:20px">
                                <div class="form-group"><label>裝箱數 (pcs)</label><input type="number" id="trade-pcs-per-ctn" class="form-control" value="${p.pcs_per_carton || 1}" oninput="window.ProcurementModule.recalcTradeLogistics()"></div>
                                <div class="form-group"><label>箱長 (cm)</label><input type="number" id="trade-carton-l" class="form-control" value="${p.carton_l || 0}" oninput="window.ProcurementModule.recalcTradeLogistics()"></div>
                                <div class="form-group"><label>箱寬 (cm)</label><input type="number" id="trade-carton-w" class="form-control" value="${p.carton_w || 0}" oninput="window.ProcurementModule.recalcTradeLogistics()"></div>
                                <div class="form-group"><label>箱高 (cm)</label><input type="number" id="trade-carton-h" class="form-control" value="${p.carton_h || 0}" oninput="window.ProcurementModule.recalcTradeLogistics()"></div>
                            </div>

                            <div style="display:grid; grid-template-columns: 1.2fr 1.2fr 1.2fr; gap:15px; background:#f1f5f9; padding:20px; border-radius:8px">
                                <div>
                                    <p style="font-size:11px; color:#64748b; margin-bottom:5px">外箱體積 (CBM)</p>
                                    <h3 id="display-cbm" style="color:var(--primary); margin:0">0.000</h3>
                                    <span style="font-size:10px; color:#94a3b8">(L×W×H)/10⁶</span>
                                </div>
                                <div style="border-left:1px solid #cbd5e1; padding-left:15px">
                                    <p style="font-size:11px; color:#64748b; margin-bottom:5px">20GP 預估裝載</p>
                                    <h3 id="display-20gp" style="margin:0; font-size:1.2rem">0 <small style="font-size:10px; color:#64748b">pcs</small></h3>
                                    <span id="detail-20gp" style="font-size:10px; color:#94a3b8">0 ctns × 0</span>
                                </div>
                                <div style="border-left:1px solid #cbd5e1; padding-left:15px">
                                    <p style="font-size:11px; color:#64748b; margin-bottom:5px">40HQ 預估裝載</p>
                                    <h3 id="display-40hq" style="margin:0; font-size:1.2rem">0 <small style="font-size:10px; color:#64748b">pcs</small></h3>
                                    <span id="detail-40hq" style="font-size:10px; color:#94a3b8">0 ctns × 0</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 匯率工具區域 -->
            <div class="exchange-section" style="display:grid; grid-template-columns:1fr 1fr; gap:20px; margin-bottom:20px">
                <!-- 左側：計算機 -->
                <div class="card">
                    <div class="card-body">
                        <h4 style="color:var(--primary); margin-bottom:15px"><i class="fas fa-calculator"></i> 匯率轉換計算機</h4>
                        <div class="calc-inputs" id="proc-calc-inputs" style="display:flex; flex-direction:column; gap:8px; margin-bottom:15px">
                            <div class="calc-input-group" style="display:flex; align-items:center; gap:10px; padding:8px 12px; border:1px solid #e5e7eb; border-radius:8px; background:#fff">
                                <span class="calc-input-label" style="width:50px; font-weight:600; color:#666">NTD</span>
                                <input type="number" id="calc-ntd" class="calc-field" style="flex:1; border:none; font-size:16px; outline:none" placeholder="0" onfocus="window.ProcurementModule.setSourceField(this)" oninput="window.ProcurementModule.syncCalculations(this)">
                            </div>
                            <div class="calc-input-group" style="display:flex; align-items:center; gap:10px; padding:8px 12px; border:1px solid #e5e7eb; border-radius:8px">
                                <span class="calc-input-label" style="width:50px; font-weight:600; color:#666">CNY</span>
                                <input type="number" id="calc-cny" class="calc-field" style="flex:1; border:none; font-size:16px; outline:none" placeholder="0" onfocus="window.ProcurementModule.setSourceField(this)" oninput="window.ProcurementModule.syncCalculations(this)">
                            </div>
                            <div class="calc-input-group" style="display:flex; align-items:center; gap:10px; padding:8px 12px; border:1px solid #e5e7eb; border-radius:8px">
                                <span class="calc-input-label" style="width:50px; font-weight:600; color:#666">HKD</span>
                                <input type="number" id="calc-hkd" class="calc-field" style="flex:1; border:none; font-size:16px; outline:none" placeholder="0" onfocus="window.ProcurementModule.setSourceField(this)" oninput="window.ProcurementModule.syncCalculations(this)">
                            </div>
                            <div class="calc-input-group" style="display:flex; align-items:center; gap:10px; padding:8px 12px; border:1px solid #e5e7eb; border-radius:8px">
                                <span class="calc-input-label" style="width:50px; font-weight:600; color:#666">USD</span>
                                <input type="number" id="calc-usd" class="calc-field" style="flex:1; border:none; font-size:16px; outline:none" placeholder="0" onfocus="window.ProcurementModule.setSourceField(this)" oninput="window.ProcurementModule.syncCalculations(this)">
                            </div>
                            <div class="calc-input-group" style="display:flex; align-items:center; gap:10px; padding:8px 12px; border:1px solid #d95f2e; border-radius:8px; background:#fffcfb">
                                <span class="calc-input-label" style="width:50px; font-weight:600; color:#d95f2e">CALC</span>
                                <input type="text" id="calc-expression-display" class="calc-field" style="flex:1; border:none; font-size:16px; outline:none; color:#d95f2e; background:transparent" placeholder="0" readonly>
                            </div>
                        </div>
                        <div class="calc-keypad" id="calc-keypad" style="display:grid; grid-template-columns:repeat(4, 1fr); gap:8px">
                            <div class="calc-btn op" data-key="C" style="padding:12px; text-align:center; background:#f5f5f5; border-radius:8px; cursor:pointer; font-weight:600">C</div>
                            <div class="calc-btn op" data-key="/" style="padding:12px; text-align:center; background:#f5f5f5; border-radius:8px; cursor:pointer; font-weight:600">/</div>
                            <div class="calc-btn op" data-key="X" style="padding:12px; text-align:center; background:#f5f5f5; border-radius:8px; cursor:pointer; font-weight:600">×</div>
                            <div class="calc-btn op" data-key="back" style="padding:12px; text-align:center; background:#f5f5f5; border-radius:8px; cursor:pointer; font-weight:600">⌫</div>
                            <div class="calc-btn" data-key="7" style="padding:12px; text-align:center; background:#fff; border:1px solid #eee; border-radius:8px; cursor:pointer">7</div>
                            <div class="calc-btn" data-key="8" style="padding:12px; text-align:center; background:#fff; border:1px solid #eee; border-radius:8px; cursor:pointer">8</div>
                            <div class="calc-btn" data-key="9" style="padding:12px; text-align:center; background:#fff; border:1px solid #eee; border-radius:8px; cursor:pointer">9</div>
                            <div class="calc-btn op" data-key="-" style="padding:12px; text-align:center; background:#f5f5f5; border-radius:8px; cursor:pointer; font-weight:600">-</div>
                            <div class="calc-btn" data-key="4" style="padding:12px; text-align:center; background:#fff; border:1px solid #eee; border-radius:8px; cursor:pointer">4</div>
                            <div class="calc-btn" data-key="5" style="padding:12px; text-align:center; background:#fff; border:1px solid #eee; border-radius:8px; cursor:pointer">5</div>
                            <div class="calc-btn" data-key="6" style="padding:12px; text-align:center; background:#fff; border:1px solid #eee; border-radius:8px; cursor:pointer">6</div>
                            <div class="calc-btn op" data-key="+" style="padding:12px; text-align:center; background:#f5f5f5; border-radius:8px; cursor:pointer; font-weight:600">+</div>
                            <div class="calc-btn" data-key="1" style="padding:12px; text-align:center; background:#fff; border:1px solid #eee; border-radius:8px; cursor:pointer">1</div>
                            <div class="calc-btn" data-key="2" style="padding:12px; text-align:center; background:#fff; border:1px solid #eee; border-radius:8px; cursor:pointer">2</div>
                            <div class="calc-btn" data-key="3" style="padding:12px; text-align:center; background:#fff; border:1px solid #eee; border-radius:8px; cursor:pointer">3</div>
                            <div class="calc-btn equal" data-key="=" style="padding:12px; text-align:center; background:var(--primary); color:#fff; border-radius:8px; cursor:pointer; font-weight:600; grid-row: span 2">=</div>
                            <div class="calc-btn op" data-key="%" style="padding:12px; text-align:center; background:#f5f5f5; border-radius:8px; cursor:pointer; font-weight:600">%</div>
                            <div class="calc-btn" data-key="0" style="padding:12px; text-align:center; background:#fff; border:1px solid #eee; border-radius:8px; cursor:pointer">0</div>
                            <div class="calc-btn" data-key="." style="padding:12px; text-align:center; background:#fff; border:1px solid #eee; border-radius:8px; cursor:pointer">.</div>
                        </div>
                    </div>
                </div>

                <!-- 右側：即時匯率 -->
                <div class="card">
                    <div class="card-body">
                        <h4 style="color:var(--primary); margin-bottom:15px"><i class="fas fa-chart-line"></i> 即時匯率顯示</h4>
                        <table class="rate-table" style="width:100%; border-collapse:collapse">
                            <thead>
                                <tr style="border-bottom:2px solid #eee">
                                    <th style="text-align:left; padding:10px 0; color:#666">幣別</th>
                                    <th style="text-align:right; padding:10px 0; color:#666">本行買入</th>
                                    <th style="text-align:right; padding:10px 0; color:#666">本行賣出</th>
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
                        <div id="proc-rate-update-time" style="text-align:right; font-size:11px; color:#999; margin-top:10px"></div>
                    </div>
                </div>
            </div>
        `;



            // Initialize Measurement System
            this.initMeasurementSystem(p);

            // Initialize calculator source field (fix for detached DOM elements)
            const calcNtd = document.getElementById('calc-ntd');
            if (calcNtd) {
                this.setSourceField(calcNtd);
                this.calcExpression = ''; // Reset expression
                const display = document.getElementById('calc-expression-display');
                if (display) display.value = '0';
            }

            // Initialize exchange tool
            this.initExchangeTool();

            // Initialize Thumbnail Upload
            this.initThumbnailUpload();

            // Trigger initial calculations
            this.recalcTradeLogistics();

            // Default to 'General' template on load
            this.handleTemplateChange('general', p);
        } catch (err) {
            console.error('Render Edit Error:', err);
            alert('載入編輯頁面失敗: ' + err.message);
            app.navigate('procurement-products');
        }
    },

    initMeasurementSystem(p) {
        if (typeof MeasurementModule === 'undefined') {
            console.error('MeasurementModule not loaded');
            return;
        }

        MeasurementModule.init('measure-canvas');

        let config = { refWidth: 10, refHeight: 10 };
        try {
            if (p.custom_box_positions) {
                const parsed = JSON.parse(p.custom_box_positions);
                if (parsed && typeof parsed === 'object') config = parsed;
            }
        } catch (e) { }

        MeasurementModule.state.refWidth = config.refWidth || 10;
        MeasurementModule.state.refHeight = config.refHeight || 10;

        if (p.measure_image_url) {
            MeasurementModule.loadImage(p.measure_image_url);
        }

        const btnApply = document.getElementById('btn-apply-measure');
        const btnReCalib = document.getElementById('btn-re-calibrate');
        const inst = document.getElementById('measure-instructions');

        if (btnApply) {
            btnApply.onclick = () => {
                const w = document.getElementById('ref-w').value;
                const h = document.getElementById('ref-h').value;
                MeasurementModule.setRefSize(w, h);
                MeasurementModule.confirmCalibration();

                btnApply.style.display = 'none';
                btnReCalib.style.display = 'block';
                inst.innerHTML = '<i class="fas fa-check-circle text-success"></i> <b>校準完成：</b> 現在可以直接在照片上拉框進行測量。';
                inst.style.borderLeftColor = 'var(--success)';
            };
        }

        if (btnReCalib) {
            btnReCalib.onclick = () => {
                MeasurementModule.setMode('calibrate');
                btnApply.style.display = 'block';
                btnReCalib.style.display = 'none';
                inst.innerHTML = '<i class="fas fa-info-circle"></i> <b>提示：</b> 在「標定模式」下，請縮放/平移照片使基準物填滿藍框。';
                inst.style.borderLeftColor = 'var(--primary)';
            };
        }
    },

    initThumbnailUpload() {
        const area = document.getElementById('proc-thumb-upload-area');
        const input = document.getElementById('proc-thumb-input');
        const preview = document.getElementById('proc-thumb-preview');
        const placeholder = document.getElementById('proc-thumb-placeholder');
        const hiddenUrl = document.getElementById('proc-image-url');
        const overlay = area.querySelector('.thumb-hover-overlay');

        area.onclick = () => input.click();

        area.onmouseenter = () => { if (preview.style.display === 'block') overlay.style.display = 'flex'; };
        area.onmouseleave = () => { overlay.style.display = 'none'; };

        input.onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const formData = new FormData();
            formData.append('logo', file);

            try {
                const oldText = placeholder.innerHTML;
                placeholder.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span style="font-size:0.8rem">上傳中...</span>';
                placeholder.style.display = 'flex';
                preview.style.display = 'none';

                const res = await fetch('/api/design/upload-asset', { method: 'POST', body: formData });
                const result = await res.json();

                if (result.success && result.files && result.files.logo) {
                    const url = `/uploads/${result.files.logo[0].filename}`;
                    hiddenUrl.value = url;
                    preview.src = url;
                    preview.style.display = 'block';
                    placeholder.style.display = 'none';
                } else {
                    alert('上傳失敗');
                    placeholder.innerHTML = oldText;
                }
            } catch (err) {
                console.error(err);
                alert('上傳發生錯誤');
            }
        };
    },

    renderPricingBlocks(blocks = []) {
        const types = [
            { id: 'blank_sample', label: '空白樣品' },
            { id: 'proofing', label: '打樣' },
            { id: 'bulk', label: '大宗採購' }
        ];

        return types.map(t => {
            const b = blocks.find(x => x.type === t.id) || {};
            return `
                <div class="pricing-block" style="background:#f9fafb; border:1px solid #e5e7eb; border-radius:8px; padding:15px; margin-bottom:10px">
                    <h5>${t.label}</h5>
                    <div style="display:grid; grid-template-columns:100px 100px 100px 100px; gap:15px; margin-top:10px">
                        <div class="form-group"><label>單價</label><input class="form-control block-price" data-type="${t.id}" value="${b.price_amount || ''}" type="number"></div>
                        <div class="form-group"><label>交期 (天)</label><input class="form-control block-days" data-type="${t.id}" value="${b.lead_time_days || ''}" type="number"></div>
                        <div class="form-group"><label>起訂量</label><input class="form-control block-min" data-type="${t.id}" value="${b.min_qty || ''}" type="number"></div>
                        <div class="form-group"><label>最大量</label><input class="form-control block-max" data-type="${t.id}" value="${b.max_qty || ''}" type="number"></div>
                    </div>
                </div>
            `;
        }).join('');
    },

    renderTierRows(tiers = [], defaultLeadDays = '') {
        if (!tiers || tiers.length === 0) {
            return '<div id="no-tiers-msg" style="text-align:center; color:#999; padding:10px">尚無階梯定價</div>';
        }
        const basePrice = tiers[0]?.discount_price_amount || 0;
        return tiers.map((t, i) => {
            const discountPct = (basePrice > 0 && t.discount_price_amount) ? Math.round((basePrice - t.discount_price_amount) / basePrice * 100) : 0;
            return `
            <div class="tier-row" style="display:grid; grid-template-columns:1fr 1fr 80px 1fr 1fr 40px; gap:8px; margin-bottom:8px; align-items:center">
                <input class="form-control tier-min" value="${t.min_qty || ''}" placeholder="最小" type="number" style="padding:8px; text-align:center">
                <input class="form-control tier-max" value="${t.max_qty || ''}" placeholder="最大" type="number" style="padding:8px; text-align:center">
                <input class="form-control tier-discount" value="${discountPct}" style="padding:8px; text-align:center; background:#f5f5f5" readonly>
                <input class="form-control tier-price" value="${t.discount_price_amount || ''}" placeholder="單價" type="number" style="padding:8px; text-align:center" onchange="window.ProcurementModule.recalcTierDiscount()">
                <input class="form-control tier-days" value="${t.lead_time_days || defaultLeadDays}" placeholder="天數" type="number" style="padding:8px; text-align:center">
                <button class="btn btn-sm" onclick="this.parentElement.remove()" style="padding:6px; color:#ef4444"><i class="fas fa-trash-alt"></i></button>
            </div>
        `;
        }).join('');
    },

    addTierRow() {
        const container = document.getElementById('proc-tiers-container');
        const noMsg = document.getElementById('no-tiers-msg');
        if (noMsg) noMsg.remove();

        const div = document.createElement('div');
        div.className = 'tier-row';
        div.style.cssText = 'display:grid; grid-template-columns:1fr 1fr 80px 1fr 1fr 40px; gap:8px; margin-bottom:8px; align-items:center';
        div.innerHTML = `
            <input class="form-control tier-min" placeholder="最小" type="number" style="padding:8px; text-align:center">
            <input class="form-control tier-max" placeholder="最大" type="number" style="padding:8px; text-align:center">
            <input class="form-control tier-discount" value="0" style="padding:8px; text-align:center; background:#f5f5f5" readonly>
            <input class="form-control tier-price" placeholder="單價" type="number" style="padding:8px; text-align:center" onchange="window.ProcurementModule.recalcTierDiscount()">
            <input class="form-control tier-days" placeholder="天數" type="number" style="padding:8px; text-align:center">
            <button class="btn btn-sm" onclick="this.parentElement.remove()" style="padding:6px; color:#ef4444"><i class="fas fa-trash-alt"></i></button>
        `;
        container.appendChild(div);
    },

    recalcTierDiscount() {
        const rows = document.querySelectorAll('.tier-row');
        if (rows.length === 0) return;
        const basePrice = parseFloat(rows[0].querySelector('.tier-price')?.value) || 0;
        rows.forEach(row => {
            const priceInput = row.querySelector('.tier-price');
            const discountInput = row.querySelector('.tier-discount');
            if (priceInput && discountInput) {
                const price = parseFloat(priceInput.value) || 0;
                const pct = basePrice > 0 ? Math.round((basePrice - price) / basePrice * 100) : 0;
                discountInput.value = pct;
            }
        });
    },

    async handleFile(e) {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (event) => {
            const dataUrl = event.target.result;
            document.getElementById('proc-measure-image-url').value = dataUrl;
            await MeasurementModule.loadImage(dataUrl);
            const msg = document.getElementById('canvas-msg');
            if (msg) msg.style.display = 'none';
        };
        reader.readAsDataURL(file);
    },

    // initCanvas is now handled by MeasurementModule

    handleTemplateChange(category, p = null) {
        const grid = document.getElementById('dynamic-spec-grid');
        if (!grid) return;

        const fields = this.templates[category] || this.templates.general;

        // Parse spec_attributes if it exists
        let savedAttributes = {};
        try {
            if (p && p.spec_attributes) {
                savedAttributes = JSON.parse(p.spec_attributes);
            }
        } catch (e) { }

        grid.innerHTML = fields.map(field => {
            let val = field.default || '';
            let unit = field.unit || '';

            // 1. Try to get from savedAttributes (dynamic storage)
            if (savedAttributes[field.id]) {
                const attr = savedAttributes[field.id];
                if (typeof attr === 'object' && attr !== null) {
                    val = attr.value;
                    unit = attr.unit;
                } else {
                    val = attr;
                }
            }
            // 2. Previously there was a fallback to standard columns here. 
            // Removed to ensure fields start empty (Placeholders only) as requested.
            // Data will only populate from spec_attributes or AI extraction.

            return `
                <div class="form-group">
                    <label>${field.label}</label>
                    ${field.unit || field.id === 'weight' ? `
                        <div class="input-group">
                            <input id="proc-spec-${field.id}" type="${field.type || 'text'}" class="form-control" value="${val}" placeholder="${field.placeholder}">
                            <select id="proc-spec-${field.id}-unit" class="form-select" style="max-width: 80px;">
                                <option value="g" ${unit === 'g' ? 'selected' : ''}>g</option>
                                <option value="kg" ${unit === 'kg' ? 'selected' : ''}>kg</option>
                            </select>
                        </div>
                    ` : `
                        <input id="proc-spec-${field.id}" type="${field.type || 'text'}" class="form-control" value="${val}" placeholder="${field.placeholder}">
                    `}
                </div>
            `;
        }).join('');
    },

    resetTemplateFields() {
        if (!confirm("確定要重置所有規格欄位嗎？(這將清除所有已填寫的規格資訊)")) return;
        const grid = document.getElementById('dynamic-spec-grid');
        if (!grid) return;

        const inputs = grid.querySelectorAll('input, select');
        inputs.forEach(el => {
            if (el.tagName === 'SELECT' && el.id.endsWith('-unit')) {
                // Keep default units if needed, or reset to first option
                el.selectedIndex = 0;
            } else {
                el.value = '';
            }
            el.classList.remove('spec-field-highlight');
        });
    },

    async handleAIFileUpload(input) {
        const file = input.files[0];
        if (!file) return;

        const statusEl = document.getElementById('ai-status');
        if (statusEl) {
            statusEl.innerText = `🔄 正在解析檔案: ${file.name}...`;
            statusEl.style.display = 'block';
        }

        const formData = new FormData();
        formData.append('file', file);

        try {
            const res = await fetch('/api/procurement-products/extract-spec-file', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('inkslap_token')}`
                },
                body: formData
            });

            const result = await res.json();
            if (!result.success) throw new Error(result.error || '解析失敗');

            this.fillSpecFields(result.data);
            alert("檔案解析完成！規格已自動填入。");
        } catch (err) {
            console.error('File Upload Error:', err);
            alert('檔案解析錯誤: ' + err.message);
        } finally {
            if (statusEl) {
                statusEl.style.display = 'none';
                statusEl.innerText = '✨ AI 正在努力解析中...';
            }
            input.value = ''; // Reset input
        }
    },

    fillSpecFields(data) {
        Object.keys(data).forEach(key => {
            const input = document.getElementById(`proc-spec-${key}`);
            const unitSelect = document.getElementById(`proc-spec-${key}-unit`);

            if (input && data[key]) {
                input.value = data[key];
                input.classList.add('spec-field-highlight');
                setTimeout(() => input.classList.remove('spec-field-highlight'), 2000);
            }

            if (unitSelect && data[`${key}_unit`]) {
                unitSelect.value = data[`${key}_unit`];
            }
        });
    },

    async runAIExtraction() {
        const textArea = document.getElementById('ai-raw-text');
        const text = textArea.value.trim();
        const statusEl = document.getElementById('ai-status');

        if (!text) return alert("請貼上文字描述");

        try {
            if (statusEl) statusEl.style.display = 'block';
            textArea.disabled = true;

            const res = await API.post('/api/procurement-products/extract-spec', { text });
            const result = await res.json();

            if (!result.success) throw new Error(result.error || 'AI 解析失敗');

            this.fillSpecFields(result.data);
            alert("AI 已完成提取！請確認欄位數值。");
        } catch (err) {
            console.error('AI Extraction Error:', err);
            alert('AI 解析錯誤: ' + err.message);
        } finally {
            if (statusEl) statusEl.style.display = 'none';
            textArea.disabled = false;
        }
    },

    validateHSCode(input) {
        const val = input.value.trim();
        if (val && !/^\d{6,10}$/.test(val)) {
            alert('HS Code 格式錯誤：請輸入 6-10 位純數字');
            input.style.borderColor = '#dc3545';
        } else {
            input.style.borderColor = '#ced4da';
        }
    },

    recalcTradeLogistics() {
        const l = parseFloat(document.getElementById('trade-carton-l')?.value) || 0;
        const w = parseFloat(document.getElementById('trade-carton-w')?.value) || 0;
        const h = parseFloat(document.getElementById('trade-carton-h')?.value) || 0;
        const pcsPerCtn = parseInt(document.getElementById('trade-pcs-per-ctn')?.value) || 1;

        const cbm = (l * w * h) / 1000000;
        const displayCbm = document.getElementById('display-cbm');
        if (displayCbm) {
            // If very small, use more decimals
            displayCbm.innerText = cbm < 0.001 && cbm > 0 ? cbm.toFixed(5) : cbm.toFixed(3);
        }

        const display20gp = document.getElementById('display-20gp');
        const display40hq = document.getElementById('display-40hq');
        const detail20gp = document.getElementById('detail-20gp');
        const detail40hq = document.getElementById('detail-40hq');

        if (cbm > 0) {
            const cartons20gp = Math.floor(28 / cbm);
            const cartons40hq = Math.floor(68 / cbm);

            // Show Total PCS (Cartons * Items per Carton)
            if (display20gp) display20gp.innerHTML = `${(cartons20gp * pcsPerCtn).toLocaleString()} <small style="font-size:10px; color:#64748b">pcs</small>`;
            if (display40hq) display40hq.innerHTML = `${(cartons40hq * pcsPerCtn).toLocaleString()} <small style="font-size:10px; color:#64748b">pcs</small>`;

            if (detail20gp) detail20gp.innerText = `${cartons20gp.toLocaleString()} ctns × ${pcsPerCtn}`;
            if (detail40hq) detail40hq.innerText = `${cartons40hq.toLocaleString()} ctns × ${pcsPerCtn}`;
        } else {
            if (display20gp) display20gp.innerHTML = `0 <small style="font-size:10px; color:#64748b">pcs</small>`;
            if (display40hq) display40hq.innerHTML = `0 <small style="font-size:10px; color:#64748b">pcs</small>`;
            if (detail20gp) detail20gp.innerText = `0 ctns × ${pcsPerCtn}`;
            if (detail40hq) detail40hq.innerText = `0 ctns × ${pcsPerCtn}`;
        }
    },

    // =====================
    // Exchange Rate Tool
    // =====================
    async initExchangeTool() {
        this.sourceField = document.getElementById('calc-cny');
        this.exchangeRatesData = null;
        this.calcExpression = '';

        await this.syncBOTRates();
        this.initKeypadListeners();

        // Auto-refresh rates every 5 mins
        this.rateRefreshInterval = setInterval(() => this.syncBOTRates(), 5 * 60 * 1000);
    },

    async syncBOTRates() {
        try {
            const res = await fetch('/api/exchange-rates');
            const data = await res.json();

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
            const fallbackRates = [
                { currency: 'USD', buy: '31.52', sell: '31.62' },
                { currency: 'CNY', buy: '4.43', sell: '4.53' },
                { currency: 'HKD', buy: '4.01', sell: '4.06' },
                { currency: 'JPY', buy: '0.21', sell: '0.22' },
                { currency: 'EUR', buy: '34.20', sell: '34.60' }
            ];
            this.exchangeRatesData = fallbackRates;
            this.renderRatesTable(fallbackRates);

            const timeEl = document.getElementById('proc-rate-update-time');
            if (timeEl) timeEl.textContent = '最後更新：(備用數據)';
        }
    },

    renderRatesTable(rates) {
        const tbody = document.getElementById('proc-rates-body');
        if (!tbody) return;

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
                <tr style="border-bottom:1px solid #eee">
                    <td style="padding:12px 0">${c.label}</td>
                    <td style="text-align: right; padding:12px 0; font-weight: 500;">${buyVal}</td>
                    <td style="text-align: right; padding:12px 0; font-weight: 500;">${sellVal}</td>
                </tr>
            `;
        }).join('');
    },

    setSourceField(el) {
        this.sourceField = el;
        document.querySelectorAll('.calc-input-group').forEach(group => {
            group.style.background = '#fff';
            group.style.borderColor = '#e5e7eb';
        });
        if (el.parentElement) {
            el.parentElement.style.background = '#e3f2fd';
            el.parentElement.style.borderColor = '#2196F3';
        }
    },

    syncCalculations(source) {
        if (!this.exchangeRatesData || !source) return;

        const val = parseFloat(source.value) || 0;

        // Update active class on input groups
        document.querySelectorAll('.calc-input-group').forEach(group => {
            group.style.background = '#fff';
            group.style.borderColor = '#e5e7eb';
        });
        if (source.parentElement) {
            source.parentElement.style.background = '#e3f2fd';
            source.parentElement.style.borderColor = '#2196F3';
        }

        const rates = {};
        this.exchangeRatesData.forEach(r => {
            const cName = (r.currency || '').toUpperCase();
            const sell = typeof r.sell === 'number' ? r.sell : parseFloat(r.sell);

            if (cName.includes('USD') || cName.includes('美金')) rates.USD = sell;
            if (cName.includes('CNY') || cName.includes('人民幣')) rates.CNY = sell;
            if (cName.includes('HKD') || cName.includes('港幣')) rates.HKD = sell;
        });

        // Mapping relative to NTD
        const toNTD = {
            'calc-ntd': 1,
            'calc-cny': rates.CNY || 4.5,
            'calc-usd': rates.USD || 32.5,
            'calc-hkd': rates.HKD || 4.1
        };

        const ntdValue = val * toNTD[source.id];

        const fields = ['calc-ntd', 'calc-cny', 'calc-usd', 'calc-hkd'];
        fields.forEach(f => {
            if (f === source.id) return; // Skip source field
            const el = document.getElementById(f);
            if (el && toNTD[f]) {
                el.value = (ntdValue / toNTD[f]).toFixed(2);
            }
        });
    },

    initKeypadListeners() {
        const keypad = document.getElementById('calc-keypad');
        if (!keypad) return;

        keypad.querySelectorAll('.calc-btn').forEach(btn => {
            btn.onclick = () => {
                const key = btn.dataset.key;
                this.handleCalcKey(key);
            };
        });
    },

    handleCalcKey(key) {
        const display = document.getElementById('calc-expression-display');
        if (!display) return;

        if (key === 'C') {
            this.calcExpression = '';
            display.value = '0';
        } else if (key === 'back') {
            this.calcExpression = this.calcExpression.slice(0, -1);
            display.value = this.calcExpression || '0';
        } else if (key === '=') {
            try {
                let expr = this.calcExpression.replace(/X/g, '*').replace(/×/g, '*');
                const result = eval(expr);
                display.value = result;
                this.calcExpression = String(result);

                // Push result to source field
                if (this.sourceField) {
                    this.sourceField.value = result;
                    this.syncCalculations(this.sourceField);
                }
            } catch (e) {
                display.value = 'Error';
            }
        } else if (key === '%') {
            try {
                const result = parseFloat(this.calcExpression) / 100;
                display.value = result;
                this.calcExpression = String(result);
                if (this.sourceField) {
                    this.sourceField.value = result;
                    this.syncCalculations(this.sourceField);
                }
            } catch (e) {
                display.value = 'Error';
            }
        } else {
            this.calcExpression += key;
            display.value = this.calcExpression;
            // 如果輸入的是純數字(無運算符)，即時更新欄位
            if (this.sourceField && !/[+\-X\/]/.test(this.calcExpression)) {
                this.sourceField.value = this.calcExpression;
                this.syncCalculations(this.sourceField);
            }
        }
    },

    async save(id, app) {
        const selectedTemplate = document.getElementById('spec-template-select')?.value || 'general';
        const fields = this.templates[selectedTemplate] || this.templates.general;

        const spec_attributes = {};

        // Dynamic spec collection
        fields.forEach(f => {
            const input = document.getElementById(`proc-spec-${f.id}`);
            const unitSelect = document.getElementById(`proc-spec-${f.id}-unit`);
            if (input) {
                if (unitSelect) {
                    spec_attributes[f.id] = { value: input.value, unit: unitSelect.value };
                } else {
                    spec_attributes[f.id] = input.value;
                }
            }
        });

        const data = {
            name: document.getElementById('proc-name').value,
            status: document.getElementById('proc-status-select').value,
            intro: document.getElementById('proc-intro').value,
            description: document.getElementById('proc-desc').value,
            image_url: document.getElementById('proc-image-url').value,
            measure_image_url: document.getElementById('proc-measure-image-url').value,
            spec: {
                material: document.getElementById('proc-spec-material')?.value || '',
                size: document.getElementById('proc-spec-size')?.value || '',
                weight: JSON.stringify({
                    value: parseFloat(document.getElementById('proc-spec-weight')?.value) || 0,
                    unit: document.getElementById('proc-spec-weight-unit')?.value || 'g'
                }),
                packaging: document.getElementById('proc-spec-packaging')?.value || ''
            },
            spec_attributes: JSON.stringify(spec_attributes),
            logo_methods: JSON.stringify(Array.from(document.getElementById('proc-spec-logo')?.selectedOptions || []).map(opt => opt.value)),
            hs_code: document.getElementById('proc-hs-code')?.value || '',
            moq: parseInt(document.getElementById('trade-moq')?.value) || 1,
            unit_weight_net: parseFloat(document.getElementById('trade-net-weight')?.value) || 0,
            unit_weight_gross: parseFloat(document.getElementById('trade-gross-weight')?.value) || 0,
            default_incoterm: document.getElementById('trade-incoterm')?.value || 'FOB',
            pcs_per_carton: parseInt(document.getElementById('trade-pcs-per-ctn')?.value) || 1,
            carton_l: parseFloat(document.getElementById('trade-carton-l')?.value) || 0,
            carton_w: parseFloat(document.getElementById('trade-carton-w')?.value) || 0,
            carton_h: parseFloat(document.getElementById('trade-carton-h')?.value) || 0,
            sample_lead_time: parseInt(document.getElementById('proc-spec-sample-time')?.value) || 7,
            certifications: document.getElementById('proc-spec-cert')?.value || '',
            pricing_blocks: Array.from(document.querySelectorAll('.pricing-block')).map(el => ({
                type: el.querySelector('.block-price').dataset.type,
                price_amount: parseFloat(el.querySelector('.block-price').value) || 0,
                lead_time_days: parseInt(el.querySelector('.block-days').value) || 0,
                min_qty: parseInt(el.querySelector('.block-min').value) || 0,
                max_qty: parseInt(el.querySelector('.block-max')?.value) || 0
            })),
            mass_tiers: Array.from(document.querySelectorAll('.tier-row')).map(el => ({
                min_qty: parseInt(el.querySelector('.tier-min')?.value) || 0,
                max_qty: parseInt(el.querySelector('.tier-max')?.value) || 0,
                discount_price_amount: parseFloat(el.querySelector('.tier-price')?.value) || 0,
                lead_time_days: parseInt(el.querySelector('.tier-days')?.value) || 0
            })),
            custom_box_positions: JSON.stringify({
                refWidth: MeasurementModule.state.refWidth,
                refHeight: MeasurementModule.state.refHeight,
                ppm: MeasurementModule.state.ppm,
                rects: MeasurementModule.state.rects
            })
        };

        // Validate Mass Tiers
        const tiers = data.mass_tiers;
        for (let i = 0; i < tiers.length - 1; i++) {
            if (tiers[i].min_qty >= tiers[i + 1].min_qty) {
                alert(`階梯定價錯誤：第 ${i + 1} 階梯的最小數量 (${tiers[i].min_qty}) 必須小於第 ${i + 2} 階梯的最小數量 (${tiers[i + 1].min_qty})`);
                return;
            }
        }

        try {
            const btn = document.querySelector('.btn-primary i.fa-save')?.parentElement;
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 儲存中...';
            }

            const res = await API.put(`/api/procurement-products/${id}`, data);
            const result = await res.json();

            if (result.success) {
                if (result.sync_error) {
                    alert('商品資料已儲存，但同步至上架管理時發生錯誤: ' + result.sync_error);
                } else {
                    alert('儲存成功');
                }
                app.navigate('procurement-products');
            } else {
                alert('儲存失敗: ' + (result.error || '未知錯誤'));
            }
        } catch (e) {
            alert('連線失敗: ' + e.message);
        } finally {
            const btn = document.querySelector('.btn-primary i.fa-spinner')?.parentElement;
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-save"></i> 儲存變更';
            }
        }
    },

    async publish(id, app) {
        if (!confirm('發布後此商品將在「一般商品管理」中可見，並更新至上架狀態。是否繼續？')) return;
        try {
            const res = await API.post(`/api/procurement-products/${id}/publish`);
            const data = await res.json();
            if (data.success) {
                alert('發布完成！');
                app.navigate('products');
            } else {
                alert('發布失敗: ' + (data.error || '未定義錯誤'));
            }
        } catch (e) {
            alert('連線失敗: ' + e.message);
        }
    }
};

// Expose to window for onclick handlers
window.ProcurementModule = ProcurementModule;
