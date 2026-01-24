import { API } from '../utils/api.js';

export const DashboardModule = {
    async renderDashboard(app) {
        app.view.innerHTML = `
            <div style="padding: 40px; text-align: center;">
                <i class="fas fa-circle-notch fa-spin" style="font-size: 2rem; color: var(--primary);"></i>
                <p>數據分佈與營運總覽讀取中...</p>
            </div>
        `;

        try {
            const [statsRes, progressRes] = await Promise.all([
                API.get('/api/stats'),
                API.get('/api/dashboard/all-products-progress')
            ]);

            const stats = await statsRes.json();
            const progressData = await progressRes.json();
            const productsProgress = progressData.products || [];

            const roleNames = {
                admin: '管理員', procurement: '採購', designer: '設計',
                cs: '客服', production: '生管', logistics: '物流'
            };

            app.view.innerHTML = `
                <div class="header-actions">
                    <h1 class="page-title">營運數據總覽</h1>
                    <div style="font-size: 0.85rem; color: var(--text-muted)">最後更新: ${new Date().toLocaleTimeString()}</div>
                </div>

                <!-- Top Stats Grid -->
                <div class="stats-grid" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 30px;">
                    <div class="stat-card" style="background: white; border-radius: 16px; padding: 20px; box-shadow: var(--shadow); border: 1px solid var(--border);">
                        <div style="display: flex; align-items: center; gap: 15px;">
                            <div style="width: 48px; height: 48px; border-radius: 12px; background: #e0f2fe; color: #0284c7; display: flex; align-items: center; justify-content: center; font-size: 1.2rem;">
                                <i class="fas fa-dollar-sign"></i>
                            </div>
                            <div>
                                <div style="font-size: 0.8rem; color: var(--text-muted);">累積銷售額</div>
                                <div style="font-size: 1.4rem; font-weight: 800; color: #1e293b;">$${(stats.orders?.revenue || 0).toLocaleString()}</div>
                            </div>
                        </div>
                    </div>
                    <div class="stat-card" style="background: white; border-radius: 16px; padding: 20px; box-shadow: var(--shadow); border: 1px solid var(--border);">
                        <div style="display: flex; align-items: center; gap: 15px;">
                            <div style="width: 48px; height: 48px; border-radius: 12px; background: #fef3c7; color: #d97706; display: flex; align-items: center; justify-content: center; font-size: 1.2rem;">
                                <i class="fas fa-shopping-cart"></i>
                            </div>
                            <div>
                                <div style="font-size: 0.8rem; color: var(--text-muted);">待處理訂單</div>
                                <div style="font-size: 1.4rem; font-weight: 800; color: #1e293b;">${stats.orders?.pending || 0}</div>
                            </div>
                        </div>
                    </div>
                    <div class="stat-card" style="background: white; border-radius: 16px; padding: 20px; box-shadow: var(--shadow); border: 1px solid var(--border);">
                        <div style="display: flex; align-items: center; gap: 15px;">
                            <div style="width: 48px; height: 48px; border-radius: 12px; background: #fee2e2; color: #dc2626; display: flex; align-items: center; justify-content: center; font-size: 1.2rem;">
                                <i class="fas fa-exclamation-triangle"></i>
                            </div>
                            <div>
                                <div style="font-size: 0.8rem; color: var(--text-muted);">逾期製令</div>
                                <div style="font-size: 1.4rem; font-weight: 800; color: #1e293b;">${stats.supply_chain?.overdue || 0}</div>
                            </div>
                        </div>
                    </div>
                    <div class="stat-card" style="background: white; border-radius: 16px; padding: 20px; box-shadow: var(--shadow); border: 1px solid var(--border);">
                        <div style="display: flex; align-items: center; gap: 15px;">
                            <div style="width: 48px; height: 48px; border-radius: 12px; background: #dcfce7; color: #16a34a; display: flex; align-items: center; justify-content: center; font-size: 1.2rem;">
                                <i class="fas fa-truck"></i>
                            </div>
                            <div>
                                <div style="font-size: 0.8rem; color: var(--text-muted);">待出貨包裹</div>
                                <div style="font-size: 1.4rem; font-weight: 800; color: #1e293b;">${stats.logistics_pending || 0}</div>
                            </div>
                        </div>
                    </div>
                </div>

                <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 24px;">
                    <!-- Workflow Progress -->
                    <div class="card" style="margin-bottom: 24px;">
                        <div class="card-body">
                            <h3 style="margin-bottom: 25px; font-weight: 800; display: flex; justify-content: space-between; align-items: center;">
                                <span><i class="fas fa-stream" style="color: var(--primary); margin-right: 10px;"></i>商品工作流程進度</span>
                                <button class="btn btn-sm" onclick="app.navigate('products')" style="font-weight: normal; font-size: 0.75rem;">查看全部 <i class="fas fa-chevron-right"></i></button>
                            </h3>
                            
                            <div style="display: grid; gap: 20px;">
                                ${productsProgress.length === 0 ? '<div style="text-align:center; padding:40px; color:#999;">目前無進行中的商品</div>' :
                    productsProgress.map(p => `
                                        <div style="background: #f8fafc; border-radius: 16px; padding: 20px; border: 1px solid #edf2f7; transition: transform 0.2s;" onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform='none'">
                                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                                                <div>
                                                    <span style="font-weight: 700; font-size: 1rem;">${p.title}</span>
                                                    <span style="font-size: 0.7rem; color: #94a3b8; margin-left:10px;">${p.product_id}</span>
                                                </div>
                                                <div style="font-weight: 800; color: var(--primary); font-size: 1.1rem;">${p.percent}%</div>
                                            </div>
                                            
                                            <div style="position: relative; height: 12px; background: #e2e8f0; border-radius: 6px; margin: 15px 0 25px; overflow: hidden;">
                                                <div style="width: ${p.percent}%; height: 100%; background: linear-gradient(90deg, #3b82f6, #6366f1); border-radius: 6px; transition: width 0.8s ease-out;"></div>
                                            </div>

                                            <div style="display: flex; justify-content: space-between; padding: 0 5px;">
                                                ${p.stages.map((s, idx) => `
                                                    <div style="text-align: center; flex: 1; position: relative;">
                                                        <div style="width: 12px; height: 12px; border-radius: 50%; margin: 0 auto 8px; background: ${s.status === 'completed' ? '#22c55e' : s.status === 'in_progress' ? '#3b82f6' : '#cbd5e1'}; box-shadow: 0 0 0 4px ${s.status === 'in_progress' ? 'rgba(59,130,246,0.2)' : 'transparent'};"></div>
                                                        <div style="font-size: 0.65rem; color: ${s.status === 'completed' ? '#1e293b' : '#94a3b8'}; font-weight: ${s.status === 'in_progress' ? '700' : '400'}; white-space: nowrap;">${s.name}</div>
                                                    </div>
                                                `).join('')}
                                            </div>
                                        </div>
                                    `).join('')
                }
                            </div>
                        </div>
                    </div>

                    <!-- Side Stats -->
                    <div style="display: flex; flex-direction: column; gap: 24px;">
                        <!-- Supply Chain Load -->
                        <div class="card">
                            <div class="card-body">
                                <h3 style="margin-bottom: 20px; font-weight: 800;">供應鏈產能負荷</h3>
                                
                                <div style="margin-bottom: 30px;">
                                    <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                                        <span style="font-size: 0.9rem; font-weight: 600;">🏭 工廠生產線</span>
                                        <span style="font-weight: 800; color: var(--primary);">${stats.supply_chain?.factory_load || 0} <small style="font-weight:400; color:#94a3b8">PCS</small></span>
                                    </div>
                                    <div style="height: 10px; background: #f1f5f9; border-radius: 5px; overflow: hidden;">
                                        <div style="width: ${Math.min(100, (stats.supply_chain?.factory_load || 0) * 10)}%; height: 100%; background: var(--primary); border-radius: 5px;"></div>
                                    </div>
                                </div>

                                <div style="margin-bottom: 30px;">
                                    <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                                        <span style="font-size: 0.9rem; font-weight: 600;">🎨 加工印製線</span>
                                        <span style="font-weight: 800; color: #10b981;">${stats.supply_chain?.processor_load || 0} <small style="font-weight:400; color:#94a3b8">PCS</small></span>
                                    </div>
                                    <div style="height: 10px; background: #f1f5f9; border-radius: 5px; overflow: hidden;">
                                        <div style="width: ${Math.min(100, (stats.supply_chain?.processor_load || 0) * 20)}%; height: 100%; background: #10b981; border-radius: 5px;"></div>
                                    </div>
                                </div>

                                <div style="background: #fff7ed; padding: 15px; border-radius: 12px; border: 1px dashed #fdba74; font-size: 0.8rem; color: #9a3412; line-height: 1.6;">
                                    <i class="fas fa-lightbulb" style="margin-right: 5px;"></i>
                                    目前產能狀態為<strong>${(stats.supply_chain?.factory_load || 0) > 8 ? '飽和' : '穩定'}</strong>。
                                    建議處理逾期項目 ${stats.supply_chain?.overdue || 0} 件。
                                </div>
                            </div>
                        </div>

                        <!-- Weekly Trend Chart Placeholder -->
                        <div class="card">
                            <div class="card-body">
                                <h3 style="margin-bottom: 20px; font-weight: 800;">週銷售趨勢分析</h3>
                                <div style="height: 180px; display: flex; align-items: flex-end; justify-content: space-between; padding: 0 10px;">
                                    ${[40, 60, 50, 90, 70, 85, 100].map((h, i) => `
                                        <div style="width: 25px; height: ${h}%; background: ${i === 6 ? 'var(--primary)' : '#e2e8f0'}; border-radius: 4px 4px 0 0; position: relative;">
                                            <div style="position: absolute; bottom: -25px; left: 50%; transform: translateX(-50%); font-size: 0.7rem; color: #94a3b8;">${['一', '二', '三', '四', '五', '六', '日'][i]}</div>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        } catch (e) {
            console.error('Dashboard Render Error:', e);
            app.view.innerHTML = `<div class="card"><div class="card-body"><h3>數據載入失敗</h3><p>${e.message}</p></div></div>`;
        }
    }
};
