import { AuthModule } from './modules/auth.js';
import { UIModule } from './modules/ui.js';
import { ProductModule } from './modules/products.js';
import { ProcurementModule } from './modules/procurement.js';
import { DashboardModule } from './modules/dashboard.js';
import { OrdersModule } from './modules/orders.js';
import { MembersModule } from './modules/members.js';
import { WorkOrdersModule } from './modules/workOrders.js';
import { LogisticsModule } from './modules/logistics.js';
import { SettingsModule } from './modules/settings.js';
import { ProductEditorModule } from './modules/productEditor.js';
import { SIDEBAR_ITEMS, CATEGORY_MAP, PRINTING_METHODS } from './constants.js';

class InkslapApp {
    constructor() {
        this.view = document.getElementById('main-view');
        this.editor = ProductEditorModule;
        this.currentRoute = 'dashboard';
        this.currentUser = null;
        this.sidebarItems = SIDEBAR_ITEMS;
        this.categoryMap = CATEGORY_MAP;
        this.printingMethods = PRINTING_METHODS;

        // State
        this.productFilters = { keyword: '', category_id: '', date_start: '', date_end: '', color: '', spec: '' };
        this.productSort = { field: 'created_at', order: 'DESC' };
        this.procurementFilters = { q: '', status: '', page: 1, pageSize: 20 };
        this.woRoleFilter = '';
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
        this.navigate('dashboard');
    }

    renderUserHeader() {
        const userInfo = document.querySelector('.user-info');
        if (userInfo && this.currentUser) {
            userInfo.innerHTML = `
                <div style="font-weight: 600; font-size: 0.9rem">${this.currentUser.display_name}</div>
                <div style="font-size: 0.75rem; color: var(--text-muted)">${this.currentUser.role}</div>
            `;
        }
    }

    logout() { AuthModule.logout(); }
    renderLogin() { UIModule.renderLogin(this); }
    renderSidebar() { UIModule.renderSidebar(this); }
    navigate(route, params = null) { UIModule.navigate(this, route, params); }

    // Module Bridges
    async renderDashboard() { await DashboardModule.renderDashboard(this); }
    async renderProductList() {
        const products = await ProductModule.listProducts(this.productFilters, this.productSort);
        ProductModule.renderProductList(this, products);
    }
    async renderProcurementProducts() { await ProcurementModule.renderProcurementProducts(this); }
    async renderProcurementEdit(params) { await ProcurementModule.renderEdit(this, params); }
    async renderProductEdit(params) { await ProductEditorModule.renderProductEdit(this, params); }
    async renderOrders() { await OrdersModule.renderOrders(this); }
    async renderMembers() { await MembersModule.renderMembers(this); }
    async renderWorkOrders() { await WorkOrdersModule.renderWorkOrders(this); }
    async renderLogistics() { await LogisticsModule.renderLogistics(this); }
    renderSettings() { SettingsModule.renderSettings(this); }
}

window.app = new InkslapApp();
window.app.init();
