# INKSLAP 後台系統開發任務清單

## 階段 1：完善商品管理核心 ✅

### 段落 B：商品變體 (Variants)
- [x] 建立變體 CRUD API (`POST/PUT/DELETE /api/products/:id/variants`)
- [x] 實作前端變體新增 Modal
- [x] 實作前端變體編輯功能
- [x] 實作前端變體刪除功能
- [x] 整合 metadata JSON (顏色/規格/組數)

### 段落 C：訂購情境與價格 (Scenarios)
- [x] 建立情境 CRUD API (`POST/PUT /api/products/:id/scenarios`)
- [x] 實作前端情境開關與儲存
- [x] 實作價格模型選擇 (fixed/tiered/quote_only)
- [x] 實作價格階梯編輯 UI
- [x] 串接 MOQ、交期等欄位

### 段落 G：發布檢查
- [x] 實作後端校驗 API (`GET /api/products/:id/validate`)
- [x] 校驗規則：至少一個變體
- [x] 校驗規則：至少一個情境啟用
- [x] 校驗規則：價格規則合法
- [x] 前端顯示即時校驗結果

---

## 階段 2：補齊商品編輯頁 ✅

### 段落 D：印製方式與交期
- [x] 新增 Tab UI
- [x] 建立印製方式 CRUD API
- [x] 實作預設/可選印製方式選擇
- [x] 實作各情境交期設定

### 段落 E：編輯區域 (Editor Areas)
- [x] 建立編輯區域 CRUD API
- [x] 實作區域新增 Modal
- [x] 實作區域編輯功能
- [x] 實作 Ruleset 選擇器

### 段落 F：資產與示意
- [x] 建立圖片上傳 API
- [x] 實作商品圖片上傳 UI
- [x] 實作編輯器背景上傳
- [x] 實作設計指南文案編輯

---

## 階段 3：其他模組骨架 ✅

### 訂單模組
- [x] 建立訂單資料表
- [x] 建立訂單 CRUD API
- [x] 實作訂單列表頁
- [x] 實作訂單詳情頁
- [x] 實作製程狀態流轉

### 會員模組
- [x] 建立會員資料表
- [x] 建立會員 CRUD API
- [x] 實作會員列表頁
- [x] 實作會員詳情/編輯頁

### 匯入中心
- [x] 實作 CSV 上傳與解析
- [x] 實作欄位映射 UI
- [x] 實作 Dry-run 預覽
- [x] 實作錯誤顯示
- [x] 實作 Apply 套用
