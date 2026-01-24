export const SettingsModule = {
    renderSettings(app) {
        app.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">帳號與系統設定</h1>
            </div>
            <div class="card" style="max-width: 600px;">
                <div class="card-body">
                    <h3>個人資訊</h3>
                    <div style="margin:20px 0">
                        <p><strong>帳號:</strong> ${app.currentUser?.username}</p>
                        <p><strong>名稱:</strong> ${app.currentUser?.display_name}</p>
                        <p><strong>角色:</strong> ${app.currentUser?.role}</p>
                    </div>
                    <hr>
                    <button class="btn btn-primary" onclick="alert('功能開發中')">修改密碼</button>
                    <button class="btn" style="color:var(--danger)" onclick="app.logout()">登出系統</button>
                </div>
            </div>
        `;
    }
};
