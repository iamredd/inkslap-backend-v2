import { API } from '../utils/api.js';

export const ProductEditorModule = {
    async renderProductEdit(app, params) {
        if (!params?.id) return app.navigate('products');

        try {
            const res = await API.get(`/api/products/${params.id}`);
            const product = await res.json();
            app.currentProduct = product;
            window.app.editor = this; // Ensure global access for event handlers

            // Initialize UI config if empty
            if (!product.info.product_ui_config) {
                product.info.product_ui_config = this.getDefaultUIConfig(product.info);
            }

            // New Light Professional Layout
            app.view.innerHTML = `
                <style>
                    .upload-area {
                        border: 2px dashed #e2e8f0;
                        border-radius: 8px;
                        padding: 20px;
                        text-align: center;
                        cursor: pointer;
                        transition: all 0.2s;
                        background: #f8fafc;
                        color: #64748b;
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        gap: 8px;
                    }
                    .upload-area:hover {
                        border-color: #0099de;
                        background: #f0f9ff;
                        color: #0099de;
                    }
                    .upload-area.mini {
                        padding: 12px;
                        font-size: 12px;
                    }
                    .upload-area i {
                        font-size: 1.5rem;
                    }
                    .upload-area.mini i {
                        font-size: 1.1rem;
                    }
                </style>
                <div class="editor-v2-container">
                    <header class="editor-v2-header">
                        <div class="header-left">
                            <h1 class="product-title">${product.info.title || '商品配置'}</h1>
                            <div class="header-actions">
                                <a onclick="app.editor.saveProduct(app, false)"><i class="far fa-save"></i> 存檔草稿</a>
                                <a onclick="app.navigate('products')">取消</a>
                            </div>
                        </div>
                        <div class="header-right">
                            <div class="status-badge">ACTIVE</div>
                            <button class="btn btn-primary btn-sm" style="background:#0099de">啟動全面檢查</button>
                            <button class="btn btn-success btn-sm" id="btn-publish-all" style="background:#2ecc71">
                                <i class="fas fa-paper-plane"></i> 發布變更
                            </button>
                        </div>
                    </header>

                    <div class="editor-v2-main">
                        <!-- Sidebar: Configuration Steps -->
                        <aside class="editor-v2-sidebar">
                            ${this.renderStepSection(0, '主視覺與預覽素材 (Step 0)', this.renderStep0Form(product), true)}
                            ${this.renderStepSection(1, '顏色選擇系統 (Step 1)', this.renderStep1Form(product))}
                            ${this.renderStepSection(2, '規格與組合 (Step 2)', this.renderStep2Form(product))}
                            ${this.renderStepSection(3, '設計製作配置 (Step 3)', this.renderStep3Form(product))}
                            ${this.renderStepSection(4, '印刷工藝選擇 (Step 4)', this.renderStep4Form(product))}
                            ${this.renderStepSection(5, '訂購情境與定價 (Step 5)', this.renderStep5Form(product))}
                        </aside>

                        <!-- Right Panel: High-fidelity Preview -->
                        <main class="editor-v2-preview">
                            <div id="preview-area">
                                <!-- Rendered by syncPreview() -->
                            </div>
                        </main>
                    </div>
                </div>
            `;

            // Bind Events
            document.getElementById('btn-publish-all').onclick = () => this.saveProduct(app, true);

            // Initial Preview Sync
            this.syncPreview();

        } catch (e) {
            console.error(e);
            app.view.innerHTML = `<div class="card"><div class="card-body">載入失敗: ${e.message}</div></div>`;
        }
    },

    renderStepSection(index, title, content, isActive = false) {
        return `
            <div class="sidebar-step ${isActive ? 'active' : ''}" id="step-${index}">
                <div class="step-header" onclick="this.parentElement.classList.toggle('active')">
                    <div class="step-title">
                        <span style="color:#94a3b8; font-weight:700">${index}</span>
                        ${title}
                    </div>
                    <i class="fas fa-chevron-down" style="font-size:0.8rem; color:#94a3b8"></i>
                </div>
                <div class="step-content">
                    ${content}
                </div>
            </div>
        `;
    },

    renderStep0Form(product) {
        const config = product.info.product_ui_config.step0 || {};
        const product_images = config.product_images || ['', ''];
        return `
            <div class="v2-form-group">
                <label>商品標題</label>
                <input type="text" class="v2-input" id="s0-title" 
                    value="${config.name || product.info.title}" 
                    oninput="window.app.editor.syncPreview()">
            </div>
            <div class="v2-form-group">
                <label>商品代碼</label>
                <input type="text" class="v2-input" id="s0-code" value="${product.info.product_code || ''}" readonly style="background:#f8fafc">
            </div>
            <div class="v2-form-group">
                <label>短評描述</label>
                <textarea class="v2-input" id="s0-desc" rows="3" oninput="window.app.editor.syncPreview()">${product.info.subtitle || product.info.intro || ''}</textarea>
            </div>
            
            <div class="v2-form-group">
                <label>客製化對位圖</label>
                <div class="upload-area" id="area-hero" onclick="document.getElementById('file-hero').click()">
                    ${config.hero_image_url || product.info.image_url ?
                `<img src="${config.hero_image_url || product.info.image_url}" class="upload-preview-img">` :
                '<i class="fas fa-cloud-upload-alt"></i>'}
                    <span id="label-hero">${config.hero_image_url ? '已選擇對位圖' : '點擊上傳對位圖'}</span>
                    <input type="file" id="file-hero" hidden accept="image/*" onchange="window.app.editor.handleFile(this, 's0-hero')">
                    <input type="hidden" id="s0-hero" value="${config.hero_image_url || product.info.image_url || ''}">
                </div>
            </div>

            <div class="v2-form-group">
                <label>商品圖</label>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px">
                    <div class="upload-area mini" id="area-img1" onclick="document.getElementById('file-img1').click()">
                        ${product_images[0] ? `<img src="${product_images[0]}" class="upload-preview-img">` : '<i class="fas fa-image"></i>'}
                        <span id="label-img1" style="font-size:11px">${product_images[0] ? '圖1 已上傳' : '上傳圖1'}</span>
                        <input type="file" id="file-img1" hidden accept="image/*" onchange="window.app.editor.handleFile(this, 's0-img1')">
                        <input type="hidden" id="s0-img1" value="${product_images[0] || ''}">
                    </div>
                    <div class="upload-area mini" id="area-img2" onclick="document.getElementById('file-img2').click()">
                        ${product_images[1] ? `<img src="${product_images[1]}" class="upload-preview-img">` : '<i class="fas fa-image"></i>'}
                        <span id="label-img2" style="font-size:11px">${product_images[1] ? '圖2 已上傳' : '上傳圖2'}</span>
                        <input type="file" id="file-img2" hidden accept="image/*" onchange="window.app.editor.handleFile(this, 's0-img2')">
                        <input type="hidden" id="s0-img2" value="${product_images[1] || ''}">
                    </div>
                </div>
            </div>
        `;
    },

    handleFile(input, targetId) {
        if (input.files && input.files[0]) {
            const reader = new FileReader();
            reader.onload = (e) => {
                document.getElementById(targetId).value = e.target.result;
                this.updateSidebarUI(targetId);
                this.syncPreview();
            };
            reader.readAsDataURL(input.files[0]);
        }
    },

    updateSidebarUI(targetId) {
        const value = document.getElementById(targetId).value;
        const areaId = targetId.replace('s0-', 'area-');
        const area = document.getElementById(areaId);
        if (!area) return;

        // Clear existing
        const oldIcon = area.querySelector('i');
        const oldImg = area.querySelector('img');
        if (oldIcon) oldIcon.remove();
        if (oldImg) oldImg.remove();

        if (value) {
            const img = document.createElement('img');
            img.src = value;
            img.className = 'upload-preview-img';
            area.prepend(img);
        } else {
            const icon = document.createElement('i');
            icon.className = targetId === 's0-hero' ? 'fas fa-cloud-upload-alt' : 'fas fa-image';
            area.prepend(icon);
        }

        const labelId = targetId.replace('s0-', 'label-');
        const label = document.getElementById(labelId);
        if (label) {
            if (value) {
                if (targetId === 's0-hero') label.innerText = '已選擇對位圖';
                else if (targetId === 's0-img1') label.innerText = '圖1 已上傳';
                else if (targetId === 's0-img2') label.innerText = '圖2 已上傳';
            } else {
                if (targetId === 's0-hero') label.innerText = '點擊上傳對位圖';
                else if (targetId === 's0-img1') label.innerText = '上傳圖1';
                else if (targetId === 's0-img2') label.innerText = '上傳圖2';
            }
        }
    },

    removeFile(targetId) {
        const input = document.getElementById(targetId);
        if (!input) return;
        input.value = '';
        this.updateSidebarUI(targetId);
        this.syncPreview();
    },

    swapImages(id1, id2) {
        const input1 = document.getElementById(id1);
        const input2 = document.getElementById(id2);
        if (!input1 || !input2) return;

        const temp = input1.value;
        input1.value = input2.value;
        input2.value = temp;

        this.updateSidebarUI(id1);
        this.updateSidebarUI(id2);
        this.syncPreview();
    },

    renderStep1Form(product) {
        const config = product.info.product_ui_config.step1?.color_selector || { enabled: true, options: [] };
        // Default colors if none
        if (config.options.length === 0) {
            config.options = [
                { label: '經典黑', color_code: '#000000' },
                { label: '質感白', color_code: '#ffffff' }
            ];
        }
        return `
            <div class="v2-checkbox-group">
                <input type="checkbox" id="s1-active" ${config.enabled ? 'checked' : ''} onchange="window.app.editor.syncPreview()">
                <span>啟用顏色選擇器</span>
            </div>
            <div id="s1-color-items">
                ${config.options.map((opt, i) => `
                    <div style="display:grid; grid-template-columns:1fr 1fr 40px; gap:10px; margin-bottom:10px">
                        <input type="text" class="v2-input s1-label" value="${opt.label}" oninput="window.app.editor.syncPreview()">
                        <input type="color" class="v2-input s1-value" value="${opt.color_code}" style="padding:2px; height:38px" oninput="window.app.editor.syncPreview()">
                        <button class="btn btn-link btn-sm" style="color:#ef4444" onclick="this.parentElement.remove(); window.app.editor.syncPreview()"><i class="fas fa-trash"></i></button>
                    </div>
                `).join('')}
            </div>
            <button class="btn btn-sm btn-outline-primary" style="width:100%" onclick="window.app.editor.addColorRow()">+ 新增顏色</button>
        `;
    },

    renderStep2Form(product) {
        const config = product.info.product_ui_config.step2?.spec_selector || { enabled: true, options: [] };
        return `
            <div class="v2-checkbox-group">
                <input type="checkbox" id="s2-active" ${config.enabled ? 'checked' : ''} onchange="window.app.editor.syncPreview()">
                <span>啟用規格選擇器</span>
            </div>
            <div id="s2-spec-items">
                <!-- Specs content -->
            </div>
            <button class="btn btn-sm btn-outline-primary" style="width:100%">+ 新增規格</button>
        `;
    },

    renderStep3Form(product) {
        return `
            <div class="v2-checkbox-group">
                <input type="checkbox" id="s3-active" checked onchange="window.app.editor.syncPreview()">
                <span>啟用客製化編輯器</span>
            </div>
            <button class="btn btn-sm btn-outline-primary" style="width:100%"><i class="fas fa-expand"></i> 新增編輯區域 (Area)</button>
        `;
    },

    renderStep4Form(product) {
        return `
            <div class="v2-form-group">
                <label>預設印製方式</label>
                <select class="v2-input">
                    <option>-- 請選擇 --</option>
                    <option>絲印</option>
                    <option>雷刻</option>
                    <option>UV彩印</option>
                </select>
            </div>
            <div class="v2-checkbox-group">
                <input type="checkbox">
                <span>允許前台切換印製方式</span>
            </div>
        `;
    },

    renderStep5Form(product) {
        const pricingBlocks = product.pricing_blocks || [];
        const massTiers = product.mass_tiers || [];

        const blankSample = pricingBlocks.find(p => p.type === 'blank_sample') || {};
        const proofing = pricingBlocks.find(p => p.type === 'proofing') || {};
        const bulk = pricingBlocks.find(p => p.type === 'bulk' || p.type === 'mass') || {};

        // Get enabled states from product_ui_config
        const uiConfig = product.info?.product_ui_config || {};
        const step5Config = uiConfig.step5 || {};
        const blankEnabled = step5Config.blank_sample_enabled !== false;
        const proofEnabled = step5Config.proofing_enabled !== false;
        const bulkEnabled = step5Config.bulk_enabled !== false;

        return `
            <div style="font-size:12px; color:#64748b; margin-bottom:15px">設定不同訂購情境的預設價格與交期</div>
            
            <!-- Blank Sample -->
            <div class="v2-form-group" style="background:#f8fafc; padding:12px; border-radius:8px; margin-bottom:12px">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px">
                    <div style="font-weight:700; font-size:13px; color:#0099de">空白樣品</div>
                    <label style="display:flex; align-items:center; gap:6px; margin:0; cursor:pointer">
                        <input type="checkbox" id="s5-blank-enabled" ${blankEnabled ? 'checked' : ''} onchange="window.app.editor.syncPreview()">
                        <span style="font-size:11px; color:#64748b">啟用</span>
                    </label>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px">
                    <div>
                        <label style="font-size:11px">單價 (TWD)</label>
                        <input type="number" class="v2-input" id="s5-blank-price" value="${blankSample.price_amount || 0}" min="0">
                    </div>
                    <div>
                        <label style="font-size:11px">交期 (天)</label>
                        <input type="number" class="v2-input" id="s5-blank-days" value="${blankSample.lead_time_days || 0}" min="0">
                    </div>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px">
                    <div>
                        <label style="font-size:11px">最小訂購量</label>
                        <input type="number" class="v2-input" id="s5-blank-min" value="${blankSample.min_qty || 1}" min="1">
                    </div>
                    <div>
                        <label style="font-size:11px">最大訂購量</label>
                        <input type="number" class="v2-input" id="s5-blank-max" value="${blankSample.max_qty || 100}">
                    </div>
                </div>
            </div>

            <!-- Proofing -->
            <div class="v2-form-group" style="background:#f8fafc; padding:12px; border-radius:8px; margin-bottom:12px">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px">
                    <div style="font-weight:700; font-size:13px; color:#2ecc71">客製打樣</div>
                    <label style="display:flex; align-items:center; gap:6px; margin:0; cursor:pointer">
                        <input type="checkbox" id="s5-proof-enabled" ${proofEnabled ? 'checked' : ''} onchange="window.app.editor.syncPreview()">
                        <span style="font-size:11px; color:#64748b">啟用</span>
                    </label>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px">
                    <div>
                        <label style="font-size:11px">單價 (TWD)</label>
                        <input type="number" class="v2-input" id="s5-proof-price" value="${proofing.price_amount || 0}" min="0">
                    </div>
                    <div>
                        <label style="font-size:11px">交期 (天)</label>
                        <input type="number" class="v2-input" id="s5-proof-days" value="${proofing.lead_time_days || 0}" min="0">
                    </div>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px">
                    <div>
                        <label style="font-size:11px">最小訂購量</label>
                        <input type="number" class="v2-input" id="s5-proof-min" value="${proofing.min_qty || 1}" min="1">
                    </div>
                    <div>
                        <label style="font-size:11px">最大訂購量</label>
                        <input type="number" class="v2-input" id="s5-proof-max" value="${proofing.max_qty || 100}">
                    </div>
                </div>
            </div>

            <!-- Bulk Purchase -->
            <div class="v2-form-group" style="background:#f8fafc; padding:12px; border-radius:8px; margin-bottom:12px">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px">
                    <div style="font-weight:700; font-size:13px; color:#f59e0b">大宗採購</div>
                    <label style="display:flex; align-items:center; gap:6px; margin:0; cursor:pointer">
                        <input type="checkbox" id="s5-bulk-enabled" ${bulkEnabled ? 'checked' : ''} onchange="window.app.editor.syncPreview()">
                        <span style="font-size:11px; color:#64748b">啟用</span>
                    </label>
                </div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px">
                    <div>
                        <label style="font-size:11px">基礎單價 (TWD)</label>
                        <input type="number" class="v2-input" id="s5-bulk-price" value="${bulk.price_amount || 0}" min="0">
                    </div>
                    <div>
                        <label style="font-size:11px">交期 (天)</label>
                        <input type="number" class="v2-input" id="s5-bulk-days" value="${bulk.lead_time_days || 0}" min="0">
                    </div>
                </div>
                
                <div style="margin-top:15px; padding-top:15px; border-top:1px solid #e2e8f0">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px">
                        <label style="font-size:12px; font-weight:600; margin:0">階梯定價</label>
                        <button class="btn btn-sm btn-outline-primary" onclick="window.app.editor.addTierRow()" style="font-size:11px; padding:4px 8px">+ 新增階梯</button>
                    </div>
                    <div id="s5-tier-items">
                        ${massTiers.map((tier, i) => `
                            <div class="tier-row" style="display:grid; grid-template-columns:80px 80px 100px 30px; gap:8px; margin-bottom:8px; align-items:end">
                                <div>
                                    <label style="font-size:10px; color:#64748b">最小量</label>
                                    <input type="number" class="v2-input tier-min" value="${tier.min_qty}" min="1" style="font-size:12px; padding:6px">
                                </div>
                                <div>
                                    <label style="font-size:10px; color:#64748b">最大量</label>
                                    <input type="number" class="v2-input tier-max" value="${tier.max_qty}" min="1" style="font-size:12px; padding:6px">
                                </div>
                                <div>
                                    <label style="font-size:10px; color:#64748b">單價 (TWD)</label>
                                    <input type="number" class="v2-input tier-price" value="${tier.discount_price_amount}" min="0" style="font-size:12px; padding:6px">
                                </div>
                                <button class="btn btn-link btn-sm" style="color:#ef4444; padding:6px" onclick="this.parentElement.remove(); window.app.editor.syncPreview()">
                                    <i class="fas fa-trash" style="font-size:11px"></i>
                                </button>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>

            <div style="font-size:11px; color:#94a3b8; margin-top:15px; padding:10px; background:#fff; border-radius:6px; border:1px solid #f1f5f9">
                <i class="fas fa-info-circle"></i> 定價資訊會自動同步到商品資料庫，並即時反映在右側預覽中
            </div>
        `;
    },

    addColorRow() {
        const container = document.getElementById('s1-color-items');
        if (!container) return;
        const div = document.createElement('div');
        div.style.cssText = 'display:grid; grid-template-columns:1fr 1fr 40px; gap:10px; margin-bottom:10px';
        div.innerHTML = `
            <input type="text" class="v2-input s1-label" value="新顏色" oninput="window.app.editor.syncPreview()">
            <input type="color" class="v2-input s1-value" value="#0099de" style="padding:2px; height:38px" oninput="window.app.editor.syncPreview()">
            <button class="btn btn-link btn-sm" style="color:#ef4444" onclick="this.parentElement.remove(); window.app.editor.syncPreview()"><i class="fas fa-trash"></i></button>
        `;
        container.appendChild(div);
        this.syncPreview();
    },

    addTierRow() {
        const container = document.getElementById('s5-tier-items');
        if (!container) return;

        const div = document.createElement('div');
        div.className = 'tier-row';
        div.style.cssText = 'display:grid; grid-template-columns:80px 80px 100px 30px; gap:8px; margin-bottom:8px; align-items:end';
        div.innerHTML = `
            <div>
                <label style="font-size:10px; color:#64748b">最小量</label>
                <input type="number" class="v2-input tier-min" value="100" min="1" style="font-size:12px; padding:6px" oninput="window.app.editor.syncPreview()">
            </div>
            <div>
                <label style="font-size:10px; color:#64748b">最大量</label>
                <input type="number" class="v2-input tier-max" value="499" min="1" style="font-size:12px; padding:6px" oninput="window.app.editor.syncPreview()">
            </div>
            <div>
                <label style="font-size:10px; color:#64748b">單價 (TWD)</label>
                <input type="number" class="v2-input tier-price" value="0" min="0" style="font-size:12px; padding:6px" oninput="window.app.editor.syncPreview()">
            </div>
            <button class="btn btn-link btn-sm" style="color:#ef4444; padding:6px" onclick="this.parentElement.remove(); window.app.editor.syncPreview()">
                <i class="fas fa-trash" style="font-size:11px"></i>
            </button>
        `;
        container.appendChild(div);
    },

    syncPreview() {
        const area = document.getElementById('preview-area');
        if (!area) return;

        const product = window.app.currentProduct;
        if (!product) return;

        // Collect State
        const title = document.getElementById('s0-title')?.value || '商品標題';
        const code = document.getElementById('s0-code')?.value || 'P0000000';
        const desc = document.getElementById('s0-desc')?.value || '';
        const hero = document.getElementById('s0-hero')?.value || '';
        const img1 = document.getElementById('s0-img1')?.value || '';
        const img2 = document.getElementById('s0-img2')?.value || '';

        const colorsEnabled = document.getElementById('s1-active')?.checked;
        const colors = Array.from(document.querySelectorAll('#s1-color-items > div')).map(div => ({
            label: div.querySelector('.s1-label').value,
            code: div.querySelector('.s1-value').value
        }));

        // Get pricing data
        const pricingBlocks = product.pricing_blocks || [];
        const massTiers = Array.from(document.querySelectorAll('#s5-tier-items .tier-row')).map(row => ({
            min_qty: parseInt(row.querySelector('.tier-min').value),
            max_qty: parseInt(row.querySelector('.tier-max').value),
            discount_price_amount: parseFloat(row.querySelector('.tier-price').value)
        })) || product.mass_tiers || [];

        const blankSample = pricingBlocks.find(p => p.type === 'blank_sample') || {};
        const proofing = pricingBlocks.find(p => p.type === 'proofing') || {};
        const bulk = pricingBlocks.find(p => p.type === 'bulk' || p.type === 'mass') || {};

        // Visibility toggles
        const blankEnabled = document.getElementById('s5-blank-enabled')?.checked !== false;
        const proofEnabled = document.getElementById('s5-proof-enabled')?.checked !== false;
        const bulkEnabled = document.getElementById('s5-bulk-enabled')?.checked !== false;

        // Default quantities (from inputs or defaults)
        const blankQty = parseInt(document.getElementById('blank-qty')?.value || '1');
        const proofQty = parseInt(document.getElementById('proof-qty')?.value || '1');
        const bulkQty = parseInt(document.getElementById('bulk-qty')?.value || '100');

        const calculateDeliveryDate = (days) => {
            if (!days) return '未設定';
            const date = new Date();
            date.setDate(date.getDate() + parseInt(days));
            return date.toISOString().split('T')[0];
        };

        const getTierPrice = (qty) => {
            if (!massTiers.length) return parseFloat(document.getElementById('s5-bulk-price')?.value || bulk.price_amount || 0);
            const tier = massTiers.find(t => qty >= t.min_qty && qty <= t.max_qty);
            return tier ? tier.discount_price_amount : parseFloat(document.getElementById('s5-bulk-price')?.value || bulk.price_amount || 0);
        };

        // Determine selected type (auto-fallback if current is disabled)
        let selectedType = document.querySelector('input[name="order-type"]:checked')?.value || 'blank_sample';
        if (selectedType === 'blank_sample' && !blankEnabled) {
            selectedType = proofEnabled ? 'proofing' : (bulkEnabled ? 'bulk' : '');
        } else if (selectedType === 'proofing' && !proofEnabled) {
            selectedType = blankEnabled ? 'blank_sample' : (bulkEnabled ? 'bulk' : '');
        } else if (selectedType === 'bulk' && !bulkEnabled) {
            selectedType = blankEnabled ? 'blank_sample' : (proofEnabled ? 'proofing' : '');
        }

        if (!selectedType && (blankEnabled || proofEnabled || bulkEnabled)) {
            selectedType = blankEnabled ? 'blank_sample' : (proofEnabled ? 'proofing' : 'bulk');
        }

        let currentPrice = 0;
        let currentQty = 1;
        let currentDelivery = '';

        if (selectedType === 'blank_sample') {
            currentPrice = parseFloat(document.getElementById('s5-blank-price')?.value || blankSample.price_amount || 0);
            currentQty = blankQty;
            currentDelivery = calculateDeliveryDate(document.getElementById('s5-blank-days')?.value || blankSample.lead_time_days);
        } else if (selectedType === 'proofing') {
            currentPrice = parseFloat(document.getElementById('s5-proof-price')?.value || proofing.price_amount || 0);
            currentQty = proofQty;
            currentDelivery = calculateDeliveryDate(document.getElementById('s5-proof-days')?.value || proofing.lead_time_days);
        } else if (selectedType === 'bulk') {
            currentPrice = getTierPrice(bulkQty);
            currentQty = bulkQty;
            currentDelivery = calculateDeliveryDate(document.getElementById('s5-bulk-days')?.value || bulk.lead_time_days);
        }

        const totalAmount = currentPrice * currentQty;

        // Render Step 5 options
        let step5HtmlLabels = '';
        if (blankEnabled) {
            step5HtmlLabels += `
                <div style="margin-bottom:20px">
                    <label style="display:flex; align-items:center; gap:8px; text-transform:none; color:#1e293b; font-weight:600; font-size:14px; margin:0 0 12px 0; cursor:pointer">
                        <input type="radio" name="order-type" value="blank_sample" ${selectedType === 'blank_sample' ? 'checked' : ''} onchange="window.app.editor.syncPreview()"> 空白樣品
                    </label>
                    ${selectedType === 'blank_sample' ? `
                        <div style="padding-left:28px; display:grid; grid-template-columns:1fr 1fr; gap:12px; font-size:13px">
                            <div>
                                <div style="color:#64748b; margin-bottom:4px">訂購數量</div>
                                <div style="display:flex; align-items:center; gap:8px">
                                    <button class="btn btn-sm" style="width:30px; height:30px; padding:0" onclick="window.app.editor.adjustQty('blank', -1)">-</button>
                                    <input type="number" id="blank-qty" value="${blankQty}" min="1" style="width:60px; text-align:center; border:1px solid #e2e8f0; border-radius:4px; padding:4px" onchange="window.app.editor.syncPreview()">
                                    <button class="btn btn-sm" style="width:30px; height:30px; padding:0" onclick="window.app.editor.adjustQty('blank', 1)">+</button>
                                </div>
                            </div>
                            <div>
                                <div style="color:#64748b; margin-bottom:4px">樣品單價</div>
                                <div style="font-weight:700; color:#0099de">NT$ ${currentPrice}</div>
                            </div>
                            <div style="grid-column:1/-1">
                                <div style="color:#64748b; margin-bottom:4px">到貨時間</div>
                                <div style="font-weight:600">${currentDelivery}</div>
                            </div>
                        </div>
                    ` : ''}
                </div>`;
        }

        if (proofEnabled) {
            step5HtmlLabels += `
                <div style="margin-bottom:20px">
                    <label style="display:flex; align-items:center; gap:8px; text-transform:none; color:#1e293b; font-weight:600; font-size:14px; margin:0 0 12px 0; cursor:pointer">
                        <input type="radio" name="order-type" value="proofing" ${selectedType === 'proofing' ? 'checked' : ''} onchange="window.app.editor.syncPreview()"> 客製打樣
                    </label>
                    ${selectedType === 'proofing' ? `
                        <div style="padding-left:28px; display:grid; grid-template-columns:1fr 1fr; gap:12px; font-size:13px">
                            <div>
                                <div style="color:#64748b; margin-bottom:4px">訂購數量</div>
                                <div style="display:flex; align-items:center; gap:8px">
                                    <button class="btn btn-sm" style="width:30px; height:30px; padding:0" onclick="window.app.editor.adjustQty('proof', -1)">-</button>
                                    <input type="number" id="proof-qty" value="${proofQty}" min="1" style="width:60px; text-align:center; border:1px solid #e2e8f0; border-radius:4px; padding:4px" onchange="window.app.editor.syncPreview()">
                                    <button class="btn btn-sm" style="width:30px; height:30px; padding:0" onclick="window.app.editor.adjustQty('proof', 1)">+</button>
                                </div>
                            </div>
                            <div>
                                <div style="color:#64748b; margin-bottom:4px">樣品單價</div>
                                <div style="font-weight:700; color:#0099de">NT$ ${currentPrice}</div>
                            </div>
                            <div style="grid-column:1/-1">
                                <div style="color:#64748b; margin-bottom:4px">到貨時間</div>
                                <div style="font-weight:600">${currentDelivery}</div>
                            </div>
                        </div>
                    ` : ''}
                </div>`;
        }

        if (bulkEnabled) {
            step5HtmlLabels += `
                <div style="margin-bottom:20px">
                    <label style="display:flex; align-items:center; gap:8px; text-transform:none; color:#1e293b; font-weight:600; font-size:14px; margin:0 0 12px 0; cursor:pointer">
                        <input type="radio" name="order-type" value="bulk" ${selectedType === 'bulk' ? 'checked' : ''} onchange="window.app.editor.syncPreview()"> 大宗採購
                    </label>
                    ${selectedType === 'bulk' ? `
                        <div style="padding-left:28px; display:grid; grid-template-columns:1fr 1fr; gap:12px; font-size:13px">
                            <div>
                                <div style="color:#64748b; margin-bottom:4px">訂購數量</div>
                                <div style="display:flex; align-items:center; gap:8px">
                                    <button class="btn btn-sm" style="width:30px; height:30px; padding:0" onclick="window.app.editor.adjustQty('bulk', -10)">-</button>
                                    <input type="number" id="bulk-qty" value="${bulkQty}" min="1" style="width:60px; text-align:center; border:1px solid #e2e8f0; border-radius:4px; padding:4px" onchange="window.app.editor.syncPreview()">
                                    <button class="btn btn-sm" style="width:30px; height:30px; padding:0" onclick="window.app.editor.adjustQty('bulk', 10)">+</button>
                                </div>
                            </div>
                            <div>
                                <div style="color:#64748b; margin-bottom:4px">商品單價</div>
                                <div style="font-weight:700; color:#0099de">NT$ ${currentPrice}</div>
                            </div>
                            <div style="grid-column:1/-1">
                                <div style="color:#64748b; margin-bottom:8px">批量折扣</div>
                                <div style="background:#f8fafc; border-radius:6px; padding:8px; font-size:12px">
                                    ${massTiers.length > 0 ? massTiers.map(tier => `
                                        <div style="display:flex; justify-content:space-between; padding:4px 0; ${bulkQty >= tier.min_qty && bulkQty <= tier.max_qty ? 'color:#0099de; font-weight:700' : ''}">
                                            <span>${tier.min_qty}-${tier.max_qty} 件</span>
                                            <span>NT$ ${tier.discount_price_amount}</span>
                                        </div>
                                    `).join('') : '<div style="color:#94a3b8">未設定階梯定價</div>'}
                                </div>
                            </div>
                        </div>
                    ` : ''}
                </div>`;
        }

        area.innerHTML = `
            <div class="preview-card">
                <div class="preview-visuals">
                    <div class="main-image-box">
                        <i class="fas fa-search-plus zoom-icon"></i>
                        ${hero ? `
                            <img src="${hero}" style="width:100%; height:100%; object-fit:contain">
                            <button class="delete-img-btn" onclick="event.stopPropagation(); window.app.editor.removeFile('s0-hero')" title="刪除照片">
                                <i class="fas fa-times"></i>
                            </button>
                        ` : '<i class="far fa-image" style="font-size:3rem; color:#e2e8f0"></i>'}
                    </div>
                    <div class="thumbnail-strip">
                        <div class="thumb-item ${img1 ? 'active' : ''}" onclick="window.app.editor.swapImages('s0-hero', 's0-img1')">
                            ${img1 ? `
                                <img src="${img1}" style="width:100%; height:100%; object-fit:cover">
                                <button class="delete-img-btn mini" onclick="event.stopPropagation(); window.app.editor.removeFile('s0-img1')" title="刪除照片">
                                    <i class="fas fa-times"></i>
                                </button>
                            ` : '<i class="far fa-image" style="color:#cbd5e1; font-size:1.2rem; display:flex; justify-content:center; align-items:center; height:100%"></i>'}
                        </div>
                        <div class="thumb-item ${img2 ? 'active' : ''}" onclick="window.app.editor.swapImages('s0-hero', 's0-img2')">
                            ${img2 ? `
                                <img src="${img2}" style="width:100%; height:100%; object-fit:cover">
                                <button class="delete-img-btn mini" onclick="event.stopPropagation(); window.app.editor.removeFile('s0-img2')" title="刪除照片">
                                    <i class="fas fa-times"></i>
                                </button>
                            ` : '<i class="far fa-image" style="color:#cbd5e1; font-size:1.2rem; display:flex; justify-content:center; align-items:center; height:100%"></i>'}
                        </div>
                    </div>
                </div>

                <div class="preview-details">
                    <h1 style="margin:0 0 4px 0; font-family:'Noto Sans TC', sans-serif; font-weight:700; font-size:24px; color:#1e293b">${title}</h1>
                    <div style="color:#64748b; font-size:14px; margin-bottom:12px">${code}</div>
                    <div style="color:#475569; font-size:14px; line-height:1.6; margin-bottom:15px">${desc}</div>
                    
                    <div class="preview-step-block">
                        <label>STEP 1 選擇商品顏色</label>
                        ${colorsEnabled ? `
                            <div class="color-options">
                                ${colors.map((c, i) => `
                                    <div class="color-circle ${i === 0 ? 'active' : ''}" style="background:${c.code}" title="${c.label}"></div>
                                `).join('')}
                            </div>
                        ` : '<div style="font-size:13px; color:#94a3b8">請新增顏色</div>'}
                    </div>

                    <div class="preview-step-block">
                        <label>STEP 5 訂購種類</label>
                        ${step5HtmlLabels || '<div style="color:#94a3b8; font-size:13px">請至少啟用一種訂購種類</div>'}
                    </div>

                    <div style="margin-top:auto; padding-top:20px; border-top:1px solid #f1f5f9; display:flex; justify-content:space-between; align-items:center">
                        <div style="text-align:right; width:100%">
                            <span style="font-size:13px; color:#64748b">總額(未稅)</span>
                            <span style="font-size:24px; font-weight:700; color:#0099de; margin-left:8px">NT$ ${totalAmount.toLocaleString()}</span>
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns:1fr 1.5fr; gap:12px; margin-top:20px">
                        <button class="btn btn-outline-secondary" style="border-radius:8px; font-weight:600; height:48px">直接購買</button>
                        <button class="btn btn-primary" style="background:#1e293b; border:none; border-radius:8px; font-weight:600; height:48px; display:flex; align-items:center; justify-content:center; gap:8px">
                            <i class="fas fa-shopping-cart"></i> 加入購物車
                        </button>
                    </div>
                </div>
            </div>
        `;
    },

    adjustQty(type, delta) {
        const id = type === 'blank' ? 'blank-qty' : (type === 'proof' ? 'proof-qty' : 'bulk-qty');
        const input = document.getElementById(id);
        if (input) {
            input.value = Math.max(1, parseInt(input.value) + delta);
            this.syncPreview();
        }
    },

    getDefaultUIConfig(product) {
        return {
            step0: {
                name: product.title,
                hero_image_url: product.image_url || '',
                product_images: ['', '']
            },
            step1: { color_selector: { enabled: true, options: [] } },
            step5: { blank_sample_enabled: true, proofing_enabled: true, bulk_enabled: true }
        };
    },

    async saveProduct(app, publish = false) {
        const title = document.getElementById('s0-title').value;
        const hero = document.getElementById('s0-hero').value;
        const img1 = document.getElementById('s0-img1').value;
        const img2 = document.getElementById('s0-img2').value;
        const desc = document.getElementById('s0-desc').value;

        const colors = Array.from(document.querySelectorAll('#s1-color-items > div')).map(div => ({
            label: div.querySelector('.s1-label').value,
            color_code: div.querySelector('.s1-value').value
        }));

        // Collect Step 5 toggles
        const blankEnabled = document.getElementById('s5-blank-enabled').checked;
        const proofEnabled = document.getElementById('s5-proof-enabled').checked;
        const bulkEnabled = document.getElementById('s5-bulk-enabled').checked;

        // Collect Step 5 pricing data
        const pricingData = {
            blank_sample: {
                price_amount: parseFloat(document.getElementById('s5-blank-price')?.value || 0),
                lead_time_days: parseInt(document.getElementById('s5-blank-days')?.value || 0),
                min_qty: parseInt(document.getElementById('s5-blank-min')?.value || 1),
                max_qty: parseInt(document.getElementById('s5-blank-max')?.value || 100)
            },
            proofing: {
                price_amount: parseFloat(document.getElementById('s5-proof-price')?.value || 0),
                lead_time_days: parseInt(document.getElementById('s5-proof-days')?.value || 0),
                min_qty: parseInt(document.getElementById('s5-proof-min')?.value || 1),
                max_qty: parseInt(document.getElementById('s5-proof-max')?.value || 100)
            },
            bulk: {
                price_amount: parseFloat(document.getElementById('s5-bulk-price')?.value || 0),
                lead_time_days: parseInt(document.getElementById('s5-bulk-days')?.value || 0)
            },
            mass_tiers: Array.from(document.querySelectorAll('#s5-tier-items .tier-row')).map(row => ({
                min_qty: parseInt(row.querySelector('.tier-min').value),
                max_qty: parseInt(row.querySelector('.tier-max').value),
                discount_price_amount: parseFloat(row.querySelector('.tier-price').value)
            }))
        };

        const uiConfig = {
            step0: {
                name: title,
                hero_image_url: hero,
                product_images: [img1, img2]
            },
            step1: { color_selector: { enabled: document.getElementById('s1-active').checked, options: colors } },
            step5: {
                blank_sample_enabled: blankEnabled,
                proofing_enabled: proofEnabled,
                bulk_enabled: bulkEnabled
            }
        };

        try {
            const btn = document.getElementById('btn-publish-all');
            if (publish) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 正在發布...';
            }

            // Save UI config and subtitle
            await API.put(`/api/products/${app.currentProduct.info.id}/ui-config`, {
                product_ui_config: uiConfig,
                subtitle: desc
            });

            // Save pricing data if procurement_product_id exists
            if (app.currentProduct.info.procurement_product_id) {
                await API.put(`/api/procurement-products/${app.currentProduct.info.procurement_product_id}/pricing`, pricingData);
            }

            if (publish) {
                alert('發布完成！');
                app.navigate('products');
            } else {
                alert('草稿已儲存');
                // Sync internal object to reflect saved state
                app.currentProduct.info.product_ui_config = uiConfig;
                this.syncPreview();
            }
        } catch (e) {
            alert('操作失敗: ' + e.message);
        } finally {
            const btn = document.getElementById('btn-publish-all');
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-paper-plane"></i> 發布變更';
            }
        }
    }
};
