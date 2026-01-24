import { API } from '../utils/api.js';

export const MembersModule = {
    async renderMembers(app) {
        app.view.innerHTML = `
            <div class="header-actions">
                <h1 class="page-title">會員管理</h1>
                <div style="display:flex;gap:12px">
                    <input type="text" id="member-search" class="form-control" placeholder="搜尋公司/聯絡人...">
                    <button class="btn btn-primary" id="btn-add-member"><i class="fas fa-plus"></i> 新增會員</button>
                </div>
            </div>
            <div class="card">
                <table class="data-table">
                    <thead><tr><th>ID</th><th>公司名稱</th><th>聯絡人</th><th>Email</th><th>電話</th><th>狀態</th><th>操作</th></tr></thead>
                    <tbody id="members-body"><tr><td colspan="7">載入中...</td></tr></tbody>
                </table>
            </div>
        `;

        document.getElementById('member-search').onkeyup = () => this.loadMembers();
        document.getElementById('btn-add-member').onclick = () => this.showMemberModal();

        await this.loadMembers();
    },

    async loadMembers() {
        const search = document.getElementById('member-search')?.value || '';
        const res = await API.get(`/api/members?search=${encodeURIComponent(search)}`);
        const members = await res.json();
        const tbody = document.getElementById('members-body');
        if (!tbody) return;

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
                    <button class="btn btn-sm" id="edit-member-${m.id}"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-sm" style="color:var(--danger)" id="delete-member-${m.id}"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `).join('');

        members.forEach(m => {
            document.getElementById(`edit-member-${m.id}`).onclick = () => this.showMemberModal(m.id);
            document.getElementById(`delete-member-${m.id}`).onclick = () => this.deleteMember(m.id);
        });
    },

    async showMemberModal(id = null) {
        let m = { company_name: '', contact_name: '', email: '', phone: '', address: '', tax_id: '', notes: '', status: 'active' };
        if (id) {
            const res = await API.get(`/api/members/${id}`);
            m = await res.json();
        }

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal">
                <div class="modal-header"><h3>${id ? '編輯' : '新增'}會員</h3><button class="btn" id="close-member-modal">✕</button></div>
                <div class="modal-body">
                    <div class="form-group"><label>公司名稱 *</label><input id="m-company" class="form-control" value="${m.company_name || ''}"></div>
                    <div class="form-group"><label>Email *</label><input id="m-email" class="form-control" value="${m.email || ''}"></div>
                    <div class="form-group"><label>聯絡人</label><input id="m-contact" class="form-control" value="${m.contact_name || ''}"></div>
                </div>
                <div class="modal-footer"><button class="btn btn-primary" id="save-member">儲存</button></div>
            </div>
        `;
        document.body.appendChild(modal);
        document.getElementById('close-member-modal').onclick = () => modal.remove();
        document.getElementById('save-member').onclick = async () => {
            const data = {
                company_name: document.getElementById('m-company').value,
                email: document.getElementById('m-email').value,
                contact_name: document.getElementById('m-contact').value
            };
            if (!data.company_name || !data.email) return alert('必填');
            if (id) await API.put(`/api/members/${id}`, data);
            else await API.post('/api/members', data);
            modal.remove();
            this.loadMembers();
        };
    },

    async deleteMember(id) {
        if (!confirm('確定刪除?')) return;
        await API.delete(`/api/members/${id}`);
        this.loadMembers();
    }
};
