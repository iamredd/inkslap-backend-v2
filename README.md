# INKSLAP Backend ReDesign v1 🚀

這是 INKSLAP B2B 企業禮品平台的全新後台介面開發版本。本次重新設計專注於提升使用者體驗 (UX)、視覺美感 (UI) 以及操作流程的效率。

## 🌟 核心更新亮點

### 1. 現代化佈局 (Modern Layout)
- **摺疊式側邊欄 (Collapsible Sidebar)**：支援「Mini 模式」，在縮小後仍保有圖示辨識度，最大化內容操作空間。
- **摺疊動畫 (Folding Transitions)**：創新的頁面翻摺進入動畫，提升介面的高級感。
- **1400px 最佳實踐**：內容區域限制最大寬度並居中，確保在大螢幕顯示器下仍具備優良的閱讀性。

### 2. 數據總覽儀表板 (Dashboard)
- **五大核心指標卡片**：包含銷售額、訂單數、商品數、會員數及平均客單價，支援即時狀態更新。
- **交互式卡片**：所有卡片均可點擊跳轉至相對應的管理模組或數據分析頁。
- **週銷售趨勢分析圖表**：優化了圖表間距與標籤排版，提供直觀的數據視覺化。

### 3. 高級商品管理系統 (Advanced Product Mgmt)
- **A~G 七大分段式配置**：將複雜的商品設定拆解為引導式的操作體驗。
  - **A. 核心資訊**：自動 ID 生成、狀態管理。
  - **B. 商品變體**：SKU 階層式表格、規格圖示化。
  - **C. 訂購情境**：支持空白、打樣、大宗三類情境與階梯定價設定。
  - **D. 印製方式**：工藝清單管理。
  - **E. 編輯器畫布**：2D 編輯器座標與 Ruleset 深度配置。
  - **F. 多媒體資產**：圖片拖拽上傳區、設計規範文案管理。
  - **G. 全面發布檢查**：自動化的業務規則校驗，確保商品資訊完整性。

## 🛠 技術棧
- **Frontend**: Vanilla Javascript (ES6+), Modern CSS3 (Variables, Flexbox, Grid), FontAwesome Pro Icons.
- **Backend**: Node.js, Express.js.
- **Database**: SQLite3 (File-based database).
- **Automation**: Nodemon for development.

## 🚀 快速啟動

### 1. 安裝環境需求
請確保您的電腦已安裝 [Node.js](https://nodejs.org/)。

### 2. 安裝依賴
在專案根目錄執行：
```bash
npm install
```

### 3. 啟動開發伺服器
```bash
npm run dev
```
啟動後，請訪問 `http://localhost:8080`。

## 📁 專案結構建議
- `/public`: 前端靜態資源、核心邏輯 (main.js) 與樣式 (index.css)。
- `/uploads`: 存放商品圖片與相關資產。
- `server.js`: 後端 API 與數據處理邏輯。
- `database`: 數據庫文件存放處。

---
*Developed by INKSLAP Engineering Team*
