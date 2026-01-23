import { AuthModule } from './modules/auth.js';
import { UIModule } from './modules/ui.js';
import { ProductModule } from './modules/products.js';
import { SIDEBAR_ITEMS, CATEGORY_MAP, PRINTING_METHODS } from './constants.js';

class InkslapApp {
    constructor() {
        this.view = document.getElementById('main-view');
        this.currentRoute = 'products';
        this.currentUser = null;
        this.sidebarItems = SIDEBAR_ITEMS;
        this.categoryMap = CATEGORY_MAP;
        this.printingMethods = PRINTING_METHODS;
        this.productFilters = { keyword: '', category_id: '', date_start: '', date_end: '', color: '', spec: '' };
        this.productSort = { field: 'created_at', order: 'DESC' };
    }

    async init() {
        const data = await AuthModule.verifyToken();
        if (data) {
            this.currentUser = data.user;
            this.startApp();
        } else {
            this.renderLogin();
        }
    }

    startApp() {
        document.querySelector('.sidebar').style.display = 'flex';
        document.querySelector('.main-content').style.display = 'block';
        this.renderUserHeader();
        this.renderSidebar();
        this.navigate('products');
    }

    renderUserHeader() {
        const userInfo = document.querySelector('.user-info');
        if (userInfo && this.currentUser) {
            userInfo.innerHTML = `
                <div style="font-weight: 600; font-size: 0.9rem">${this.currentUser.display_name}</div>
                <div style="font-size: 0.75rem; color: var(--text-muted)">系統管理員</div>
            `;
        }
    }

    logout() { AuthModule.logout(); }
    renderLogin() { UIModule.renderLogin(this); }
    renderSidebar() { UIModule.renderSidebar(this); }
    navigate(route, params = null) { UIModule.navigate(this, route, params); }

    // Product Module Bridge
    async renderProductList() {
        const products = await ProductModule.listProducts(this.productFilters, this.productSort);
        ProductModule.renderProductList(this, products);
    }
}

window.app = new InkslapApp();
window.app.init();
