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

            // High-fidelity Fullscreen Editor Layout
            app.view.innerHTML = `
                <div class="premium-editor-container">
                    <!-- Left: Editor Controls -->
                    <div class="editor-controls-panel">
                        <div class="editor-panel-header">
                            <div style="display:flex; justify-content:space-between; align-items:flex-start">
                                <div>
                                    <h2>${product.info.title || '商品配置'}</h2>
                                    <p style="font-size:0.75rem; color:#64748b">ID: ${product.info.id}</p>
                                </div>
                                <button class="btn btn-sm" onclick="app.navigate('products')" style="background:rgba(255,255,255,0.05); color:#fff">
                                    <i class="fas fa-times"></i>
                                </button>
                            </div>
                        </div>

                        <div class="editor-panel-scroll">
                            <!-- Step 0: Base Info -->
                            ${this.renderStepSection(0, '主視覺與產品標題', this.renderStep0Form(product))}
                            
                            <!-- Step 1: Color Configuration -->
                            ${this.renderStepSection(1, '外觀顏色配置', this.renderStep1Form(product))}

                            <!-- Step 2: Spec Options -->
                            ${this.renderStepSection(2, '規格與材質選擇', this.renderStep2Form(product))}

                            <!-- Step 3: Action & Footer -->
                            <div style="margin-top:40px; border-top:1px solid rgba(255,255,255,0.1); padding-top:20px">
                                <button class="btn btn-primary" id="btn-publish-all" style="width:100%; justify-content:center; height:45px; font-weight:700">
                                    <i class="fas fa-rocket"></i> 同步並發布變更
                                </button>
                                <p style="font-size:11px; color:#64748b; text-align:center; margin-top:12px">
                                    <i class="fas fa-info-circle"></i> 所有變更將即時反映在右側預覽中
                                </p>
                            </div>
                        </div>
                    </div>

                    <!-- Right: Advanced Simulator -->
                    <div class="simulator-panel">
                        <div class="simulator-device-frame">
                            <div id="simulator-viewport" class="simulator-screen">
                                <!-- Live dynamic frontend simulation -->
                            </div>
                        </div>
                    </div>
                </div>
            `;

            // Bind Events
            document.getElementById('btn-publish-all').onclick = () => this.saveProduct(app, true);

            // Realtime Sync initial call
            this.syncPreview();

        } catch (e) {
            console.error(e);
            app.view.innerHTML = `<div class="card"><div class="card-body">載入失敗: ${e.message}</div></div>`;
        }
    },

    renderStepSection(index, title, content) {
        return `
            <div class="editor-step-card ${index === 0 ? 'active' : ''}">
                <div class="step-card-header" onclick="this.parentElement.classList.toggle('active')">
                    <div class="step-number">${index}</div>
                    <span>${title}</span>
                    <i class="fas fa-chevron-down" style="margin-left:auto; font-size:0.75rem; opacity:0.5"></i>
                </div>
                <div class="step-card-body">
                    ${content}
                </div>
            </div>
        `;
    },

    renderStep0Form(product) {
        const config = product.info.product_ui_config.step0 || {};
        return `
            <div class="dark-form-group">
                <label>頁面顯示標題</label>
                <input type="text" class="form-control dark-input" id="s0-title" 
                    value="${config.name || product.info.title}" 
                    oninput="window.app.editor.syncPreview()">
            </div>
            <div class="dark-form-group">
                <label>主視覺圖片 URL (Hero Image)</label>
                <input type="text" class="form-control dark-input" id="s0-hero" 
                    value="${config.hero_image_url || product.info.image_url || ''}" 
                    placeholder="https://..."
                    oninput="window.app.editor.syncPreview()">
            </div>
        `;
    },

    renderStep1Form(product) {
        const config = product.info.product_ui_config.step1?.color_selector || { enabled: true, options: [] };
        // Default colors if none
        if (config.options.length === 0) {
            config.options = [
                { label: '經典黑', color_code: '#000000' },
                { label: '質感白', color_code: '#ffffff' },
                { label: '烈焰紅', color_code: '#ef4444' }
            ];
        }
        return `
            <div class="dark-form-group">
                <label style="display:flex; align-items:center; gap:8px; cursor:pointer">
                    <input type="checkbox" id="s1-active" ${config.enabled ? 'checked' : ''} onchange="window.app.editor.syncPreview()"> 啟用顏色選擇器
                </label>
            </div>
            <div id="s1-color-items">
                ${config.options.map((opt, i) => `
                    <div style="display:grid; grid-template-columns:1fr 1fr 40px; gap:10px; margin-bottom:10px">
                        <input type="text" class="form-control dark-input s1-label" value="${opt.label}" oninput="window.app.editor.syncPreview()">
                        <input type="color" class="form-control dark-input s1-value" value="${opt.color_code}" style="padding:4px; height:36px" oninput="window.app.editor.syncPreview()">
                        <button class="btn btn-sm" style="color:#ef4444" onclick="this.parentElement.remove(); window.app.editor.syncPreview()"><i class="fas fa-trash"></i></button>
                    </div>
                `).join('')}
            </div>
            <button class="btn btn-sm" style="width:100%; background:rgba(255,255,255,0.05); color:#fff" onclick="window.app.editor.addColorRow()">
                <i class="fas fa-plus"></i> 新增顏色選項
            </button>
        `;
    },

    renderStep2Form(product) {
        return `
            <div class="dark-form-group">
                <label>材質描述</label>
                <input type="text" class="form-control dark-input" id="s2-material" 
                    value="${product.info.spec_material || ''}" readonly style="opacity:0.6">
                <p style="font-size:11px; margin-top:5px; color:#64748b">同步自採購數據，不可直接修改</p>
            </div>
            <div class="dark-form-group">
                <label>自定義提示文字 (Subtitle)</label>
                <input type="text" class="form-control dark-input" id="s2-subtitle" 
                    value="${product.info.subtitle || ''}" 
                    oninput="window.app.editor.syncPreview()">
            </div>
        `;
    },

    addColorRow() {
        const container = document.getElementById('s1-color-items');
        const div = document.createElement('div');
        div.style.cssText = 'display:grid; grid-template-columns:1fr 1fr 40px; gap:10px; margin-bottom:10px';
        div.innerHTML = `
            <input type="text" class="form-control dark-input s1-label" value="新顏色" oninput="window.app.editor.syncPreview()">
            <input type="color" class="form-control dark-input s1-value" value="#0099de" style="padding:4px; height:36px" oninput="window.app.editor.syncPreview()">
            <button class="btn btn-sm" style="color:#ef4444" onclick="this.parentElement.remove(); window.app.editor.syncPreview()"><i class="fas fa-trash"></i></button>
        `;
        container.appendChild(div);
        this.syncPreview();
    },

    syncPreview() {
        const viewport = document.getElementById('simulator-viewport');
        if (!viewport) return;

        // Collect Current State
        const title = document.getElementById('s0-title')?.value || '未命名商品';
        const hero = document.getElementById('s0-hero')?.value || '';
        const subtitle = document.getElementById('s2-subtitle')?.value || '';
        const colorsEnabled = document.getElementById('s1-active')?.checked;

        const colors = Array.from(document.querySelectorAll('#s1-color-items > div')).map(div => ({
            label: div.querySelector('.s1-label').value,
            code: div.querySelector('.s1-value').value
        }));

        // Render Professional Frontend Simulator
        viewport.innerHTML = `
            <div class="sim-nav">
                <i class="fas fa-chevron-left"></i>
                <div style="font-weight:700">INKSLAP STORE</div>
                <i class="fas fa-shopping-bag"></i>
            </div>

            <div class="sim-hero">
                ${hero ? `<img src="${hero}" style="width:100%; height:100%; object-fit:cover; transition: opacity 0.3s">` : '<i class="far fa-image" style="font-size:3rem; color:#e2e8f0"></i>'}
            </div>

            <div style="padding:24px">
                <h1 style="font-size:1.5rem; font-weight:800; margin-bottom:8px">${title}</h1>
                <p style="color:#64748b; font-size:0.9rem; margin-bottom:24px">${subtitle}</p>

                ${colorsEnabled ? `
                    <div style="margin-bottom:24px">
                        <label style="display:block; font-size:0.8rem; font-weight:700; color:#94a3b8; margin-bottom:12px; text-transform:uppercase">選擇顏色</label>
                        <div style="display:flex; gap:15px">
                            ${colors.map((c, i) => `
                                <div class="sim-color-dot ${i === 0 ? 'active' : ''}" style="background:${c.code}" title="${c.label}"></div>
                            `).join('')}
                        </div>
                    </div>
                ` : ''}

                <div style="padding:20px 0; border-top:1px solid #f1f5f9">
                    <label style="display:block; font-size:0.8rem; font-weight:700; color:#94a3b8; margin-bottom:12px; text-transform:uppercase">商品規格</label>
                    <div style="display:flex; gap:10px">
                        <div style="padding:10px 15px; border:1px solid #e2e8f0; border-radius:10px; font-size:0.85rem; font-weight:600">標準款</div>
                        <div style="padding:10px 15px; border:1px solid #e2e8f0; border-radius:10px; font-size:0.85rem; opacity:0.4">加厚款</div>
                    </div>
                </div>
            </div>

            <div style="height:100px"></div>

            <div class="sim-price-bar">
                <div>
                    <div style="font-size:0.75rem; color:#94a3b8">預估單價</div>
                    <div style="font-size:1.25rem; font-weight:800">NT$ 2,580</div>
                </div>
                <div class="sim-buy-btn">立即客製</div>
            </div>
        `;
    },

    getDefaultUIConfig(product) {
        return {
            step0: { name: product.title, hero_image_url: product.image_url || '' },
            step1: { color_selector: { enabled: true, options: [] } },
            step2: { spec_selector: { enabled: true, options: [] } },
            step3: { customization: { enabled: true, areas: [] } }
        };
    },

    async saveProduct(app, publish = false) {
        const title = document.getElementById('s0-title').value;
        const hero = document.getElementById('s0-hero').value;
        const subtitle = document.getElementById('s2-subtitle').value;

        const colors = Array.from(document.querySelectorAll('#s1-color-items > div')).map(div => ({
            label: div.querySelector('.s1-label').value,
            color_code: div.querySelector('.s1-value').value
        }));

        const uiConfig = {
            step0: { name: title, hero_image_url: hero },
            step1: { color_selector: { enabled: document.getElementById('s1-active').checked, options: colors } }
        };

        try {
            const btn = document.getElementById('btn-publish-all');
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 正在發布並更新前台...';

            await API.put(`/api/products/${app.currentProduct.info.id}/ui-config`, {
                product_ui_config: uiConfig,
                subtitle: subtitle
            });

            alert('發布完成！前台已同步更新。');
            app.navigate('products');
        } catch (e) {
            alert('儲存失敗: ' + e.message);
        } finally {
            const btn = document.getElementById('btn-publish-all');
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="fas fa-rocket"></i> 同步並發布變更';
            }
        }
    }
};
