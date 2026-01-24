import { API } from '../utils/api.js';

export const ProductEditorModule = {
    async renderProductEdit(app, params) {
        if (!params?.id) return app.navigate('products');

        try {
            const res = await API.get(`/api/products/${params.id}`);
            const product = await res.json();
            app.currentProduct = product;

            // Initialize UI config if empty
            if (!product.info.product_ui_config) {
                product.info.product_ui_config = this.getDefaultUIConfig(product.info);
            }

            app.view.innerHTML = `
                <div class="edit-header">
                    <div class="edit-header-container" style="display:flex; justify-content:space-between; align-items:center; padding:15px">
                        <div>
                            <h2 style="margin:0">${product.info.title || '新商品'}</h2>
                            <small>${product.info.product_code || product.info.id}</small>
                        </div>
                        <div style="display:flex; gap:12px">
                            <button class="btn btn-pill-blue" id="btn-validate"><i class="fas fa-shield-alt"></i> 全面檢查</button>
                            <button class="btn btn-pill-green" id="btn-publish"><i class="fas fa-rocket"></i> 發布變更</button>
                            <button class="btn" id="btn-cancel-edit">取消</button>
                        </div>
                    </div>
                </div>
                
                <div class="edit-content-grid" style="display: grid; grid-template-columns: 450px 1fr; gap: 24px; padding: 24px;">
                    <div class="step-editor-column">
                        ${this.renderStep0(app, product)}
                        ${this.renderStep1(app, product)}
                        ${this.renderStep2(app, product)}
                        ${this.renderStep3(app, product)}
                        <div id="validation-panel" class="card" style="margin-top:20px; display:none">
                            <div class="card-body">
                                <h4 id="validation-title">檢查結果</h4>
                                <ul id="validation-list" style="color:var(--danger)"></ul>
                            </div>
                        </div>
                    </div>
                    <div class="preview-column">
                        <div style="position:sticky; top:20px">
                            <div id="live-preview-area" class="card" style="min-height:500px; display:flex; align-items:center; justify-content:center; background:#f9f9f9">
                                <div style="text-align:center; color:#999">
                                    <i class="fas fa-eye" style="font-size:3rem; margin-bottom:15px"></i>
                                    <p>即時預覽載入中</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            // Bind events
            document.getElementById('btn-cancel-edit').onclick = () => app.navigate('products');
            document.getElementById('btn-validate').onclick = () => this.runValidation(app);
            document.getElementById('btn-publish').onclick = () => this.saveProduct(app, true);

            this.updateLivePreview(app);
        } catch (e) {
            app.view.innerHTML = `<div class="card"><div class="card-body">載入失敗: ${e.message}</div></div>`;
        }
    },

    renderStep0(app, product) {
        const config = product.info.product_ui_config.step0 || {};
        return `
            <div class="card step-box active" style="margin-bottom:15px">
                <div class="card-header">Step 0: 主資訊與素材</div>
                <div class="card-body">
                    <div class="form-group">
                        <label>商品標題</label>
                        <input type="text" class="form-control" id="s0-name" value="${config.name || product.info.title}" oninput="window.app.editor.syncPreview()">
                    </div>
                    <div class="form-group">
                        <label>Hero 視覺圖片 (URL)</label>
                        <input type="text" class="form-control" id="s0-hero" value="${config.hero_image_url || ''}" oninput="window.app.editor.syncPreview()">
                    </div>
                </div>
            </div>
        `;
    },

    renderStep1(app, product) {
        const config = product.info.product_ui_config.step1?.color_selector || { enabled: true, options: [] };
        return `
            <div class="card step-box" style="margin-bottom:15px">
                <div class="card-header">Step 1: 顏色配置</div>
                <div class="card-body">
                    <label><input type="checkbox" id="s1-enabled" ${config.enabled ? 'checked' : ''} onchange="window.app.editor.syncPreview()"> 啟用</label>
                    <div id="s1-colors-list" style="margin-top:10px">
                        ${(config.options || []).map((o, i) => `
                            <div style="display:flex; gap:8px; margin-bottom:5px">
                                <input type="text" class="form-control" value="${o.label}" placeholder="標籤">
                                <input type="text" class="form-control" value="${o.color_code}" placeholder="顏色代碼">
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    },

    renderStep2(app, product) {
        return `<div class="card step-box" style="margin-bottom:15px"><div class="card-header">Step 2: 規格組合</div><div class="card-body">配置中...</div></div>`;
    },

    renderStep3(app, product) {
        return `<div class="card step-box" style="margin-bottom:15px"><div class="card-header">Step 3: 編輯區域</div><div class="card-body">配置中...</div></div>`;
    },

    getDefaultUIConfig(product) {
        return {
            step0: { name: product.title, hero_image_url: '' },
            step1: { color_selector: { enabled: true, options: [] } },
            step2: { spec_selector: { enabled: true, options: [] } },
            step3: { customization: { enabled: true, areas: [] } }
        };
    },

    syncPreview() {
        this.updateLivePreview(window.app);
    },

    updateLivePreview(app) {
        const previewArea = document.getElementById('live-preview-area');
        if (!previewArea) return;
        const name = document.getElementById('s0-name')?.value || '未命名商品';
        const hero = document.getElementById('s0-hero')?.value || '';

        previewArea.innerHTML = `
            <div style="text-align:center; padding:20px">
                <h2 style="color:var(--primary)">${name}</h2>
                <div style="width:300px; height:300px; background:#ddd; margin:20px auto; border-radius:12px; display:flex; align-items:center; justify-content:center; overflow:hidden">
                    ${hero ? `<img src="${hero}" style="width:100%; height:100%; object-fit:cover">` : '<i class="fas fa-image" style="font-size:4rem; color:#bbb"></i>'}
                </div>
                <p style="color:#666">這是一個即時預覽展示</p>
                <div style="display:flex; justify-content:center; gap:10px; margin-top:20px">
                    <div style="width:30px; height:30px; border-radius:50%; background:#000"></div>
                    <div style="width:30px; height:30px; border-radius:50%; background:red"></div>
                    <div style="width:30px; height:30px; border-radius:50%; background:blue"></div>
                </div>
            </div>
        `;
    },

    async runValidation(app) {
        const panel = document.getElementById('validation-panel');
        const list = document.getElementById('validation-list');
        panel.style.display = 'block';
        list.innerHTML = '<li>檢查中...</li>';

        // Mock validation
        setTimeout(() => {
            const name = document.getElementById('s0-name').value;
            const hero = document.getElementById('s0-hero').value;
            list.innerHTML = '';
            if (!name) list.innerHTML += '<li>❌ 標題不得為空</li>';
            if (!hero) list.innerHTML += '<li>⚠️ 建議提供 Hero 主圖以提升轉換率</li>';
            if (list.innerHTML === '') list.innerHTML = '<li style="color:var(--success)">✅ 通過所有檢查</li>';
        }, 500);
    },

    async saveProduct(app, publish = false) {
        const data = {
            step0: {
                name: document.getElementById('s0-name').value,
                hero_image_url: document.getElementById('s0-hero').value
            }
            // ... add more steps
        };
        await API.put(`/api/products/${app.currentProduct.info.id}/ui-config`, data);
        alert(publish ? '發布成功！' : '草稿儲存成功');
    }
};
