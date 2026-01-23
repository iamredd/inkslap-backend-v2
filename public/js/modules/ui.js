import { AuthModule } from './auth.js';

export const UIModule = {
    renderLogin(app) {
        document.querySelector('.sidebar').style.display = 'none';
        document.querySelector('.main-content').style.display = 'none';

        app.view.innerHTML = `
            <div class="login-container">
                <div class="login-card">
                    <img src="assets/img/logo-text.svg" alt="INKSLAP" style="width: 180px; margin-bottom: 30px;">
                    <h2 style="margin-bottom: 30px; font-weight: 700;">後台管理系統</h2>
                    <div class="form-group">
                        <label>帳號 (Username)</label>
                        <input type="text" id="login-username" class="form-control" placeholder="請輸入帳號">
                    </div>
                    <div class="form-group">
                        <label>密碼 (Password)</label>
                        <input type="password" id="login-password" class="form-control" placeholder="請輸入密碼">
                    </div>
                    <button class="btn btn-primary" id="btn-do-login" style="width: 100%; padding: 12px; margin-top: 20px;">
                        登入系統
                    </button>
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
        this.renderSidebar(app);

        // Update breadcrumb
        const item = app.sidebarItems.find(i => i.id === route);
        document.getElementById('breadcrumb').textContent = `首頁 / ${item ? item.label : route}`;

        switch (route) {
            case 'products':
                app.renderProductList();
                break;
            // Add other routes here...
            default:
                app.view.innerHTML = `<h2>${route} 模組開發中...</h2>`;
        }
    }
};
