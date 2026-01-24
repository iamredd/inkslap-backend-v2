import { AuthModule } from './auth.js';

export const UIModule = {
    renderLogin(app) {
        document.querySelector('.sidebar').style.display = 'none';
        document.querySelector('.header').style.display = 'none';
        const mainContent = document.querySelector('.main-content');
        mainContent.style.display = 'block';
        mainContent.style.marginLeft = '0';

        app.view.innerHTML = `
            <div id="login-overlay">
                <div class="login-container">
                    <div class="login-card" style="border-radius: 20px; overflow: hidden; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);">
                        <div style="background: white; padding: 40px;">
                            <div style="text-align: center; margin-bottom: 30px;">
                                <img src="assets/img/logo-text.svg" alt="INKSLAP" style="width: 160px; margin-bottom: 15px;">
                                <h2 style="font-weight: 800; color: var(--text-main); font-size: 1.5rem;">後台管理系統</h2>
                                <p style="color: var(--text-muted); font-size: 0.9rem;">請輸入您的帳號密碼以繼續</p>
                            </div>
                            
                            <div class="form-group" style="margin-bottom: 20px;">
                                <label style="font-weight: 600; color: var(--text-main); margin-bottom: 8px; display: block;">帳號 (Username)</label>
                                <div style="position: relative;">
                                    <i class="fas fa-user" style="position: absolute; left: 15px; top: 14px; color: var(--primary);"></i>
                                    <input type="text" id="login-username" class="form-control" placeholder="請輸入帳號" style="padding-left: 45px; height: 48px; border-radius: 12px; border: 1.5px solid #eee; background: #f8fafc;">
                                </div>
                            </div>
                            
                            <div class="form-group" style="margin-bottom: 30px;">
                                <label style="font-weight: 600; color: var(--text-main); margin-bottom: 8px; display: block;">密碼 (Password)</label>
                                <div style="position: relative;">
                                    <i class="fas fa-lock" style="position: absolute; left: 15px; top: 14px; color: var(--primary);"></i>
                                    <input type="password" id="login-password" class="form-control" placeholder="請輸入密碼" style="padding-left: 45px; height: 48px; border-radius: 12px; border: 1.5px solid #eee; background: #f8fafc;">
                                </div>
                            </div>
                            
                            <button class="btn btn-primary" id="btn-do-login" style="width: 100%; height: 50px; border-radius: 12px; font-weight: 700; font-size: 1rem; background: var(--gradient-1); border: none; box-shadow: 0 10px 15px -3px rgba(0, 153, 222, 0.3);">
                                登入帳號
                            </button>
                            
                            <div style="margin-top: 25px; text-align: center; font-size: 0.85rem; color: var(--text-muted);">
                                &copy; ${new Date().getFullYear()} INKSLAP - 刻制品. All rights reserved.
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.getElementById('btn-do-login').onclick = () => this.doLogin(app);
    },

    async doLogin(app) {
        const user = document.getElementById('login-username').value;
        const pass = document.getElementById('login-password').value;
        try {
            await AuthModule.login(user, pass);
            app.init(); // Re-init app to start
        } catch (e) {
            alert(e.message);
        }
    },

    renderSidebar(app) {
        const nav = document.getElementById('sidebar-nav');
        nav.innerHTML = app.sidebarItems.map(item => `
            <div class="nav-item ${app.currentRoute === item.id ? 'active' : ''}" onclick="app.navigate('${item.id}')">
                <i class="${item.icon}"></i>
                <span>${item.label}</span>
            </div>
        `).join('');
    },

    navigate(app, route, params = null) {
        app.currentRoute = route;

        // Ensure UI is visible after login
        document.querySelector('.sidebar').style.display = 'flex';
        document.querySelector('.header').style.display = 'flex';
        const mainContent = document.querySelector('.main-content');
        mainContent.style.display = 'block';
        mainContent.style.marginLeft = 'var(--sidebar-width)';

        // Reset Header State
        document.querySelectorAll('.custom-header-controls').forEach(el => el.remove());
        const breadcrumb = document.getElementById('breadcrumb');
        if (breadcrumb) breadcrumb.style.display = 'block';

        this.renderSidebar(app);

        // Update breadcrumb
        const item = app.sidebarItems.find(i => i.id === route);
        document.getElementById('breadcrumb').textContent = `首頁 / ${item ? item.label : route}`;

        switch (route) {
            case 'dashboard':
                app.renderDashboard();
                break;
            case 'products':
                app.renderProductList();
                break;
            case 'product-edit':
                app.renderProductEdit(params);
                break;
            case 'procurement-products':
                app.renderProcurementProducts();
                break;
            case 'procurement-product-edit':
                app.renderProcurementEdit(params);
                break;
            case 'orders':
                app.renderOrders();
                break;
            case 'members':
                app.renderMembers();
                break;
            case 'work-orders':
                app.renderWorkOrders();
                break;
            case 'logistics':
                app.renderLogistics();
                break;
            case 'marketing':
                app.view.innerHTML = `<div class="card"><div class="card-body"><h1>📣 行銷活動管理</h1><p>行銷模組正在重構中，將於下一版本上線。</p></div></div>`;
                break;
            case 'settings':
                app.renderSettings();
                break;
            // Add other routes here...
            default:
                app.view.innerHTML = `<h2>${route} 模組開發中...</h2>`;
        }
    }
};
