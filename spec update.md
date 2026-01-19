# INKSLAP Backend System Specification v3  
## 三組收單系統擴張版（Non-breaking Extension）

> 本文件為 INKSLAP B2B 客製化企業贈禮平台後台系統之 **延伸開發規格書**。  
>  
> ⚠️ **重要說明（請先閱讀）**  
> - 本次開發並非推翻既有後台架構  
> - 以「不大幅改動原有設定」為前提  
> - 針對 **三組收單單位（工廠 / 加工廠 / 物流）** 進行系統能力擴張  
> - 所有功能皆以 **新增模組 / 擴充資料結構 / 延伸流程** 的方式實作  
> - 既有商品管理、編輯器、訂單、匯入流程皆可無痛延續

---

## 0. 開發背景與目的（Why This Extension）

INKSLAP 原系統以「單一訂單 → 單一履約流程」為設計前提，  
適用於一般電商或單一供應商模式。

隨著 INKSLAP 實際營運模式明確化，平台需同時協調：

- **企業客戶**（下單、付款、確認成品）
- **製造工廠**（基礎生產）
- **加工廠**（客製印製、工藝處理）
- **物流商**（配送、追蹤、簽收）

因此本次開發的核心目標為：

> **在不破壞既有系統的情況下，  
> 讓一筆客戶訂單可以對應多個「責任收單單位」並依序流轉。**

---

## 1. 系統角色與收單單位定義（Settlement Domains）

### 1.1 系統角色（不新增帳號體系，僅新增角色語意）

- Client：企業客戶  
  - 例：群龍股份有限公司
- Factory：製造工廠  
  - 例：恒運玻璃制品有限公司
- Processor：加工廠  
  - 例：鑫仁玻璃科技有限公司
- Logistics：物流商  
  - 例：全球物流（初期暫代）
- INKSLAP：平台中樞與協調者

---

### 1.2 收單單位的核心概念（本次擴張重點）

> **一筆客戶訂單，對外仍是「一張訂單」；  
> 對內則會衍生多張「責任型收單單」。**

CustomerOrder（原有，維持）
├─ FactoryWorkOrder（新增）
├─ ProcessorWorkOrder（新增）
└─ LogisticsOrder（新增）

markdown
複製程式碼

- CustomerOrder：  
  - 客戶、前台、付款、對帳的唯一來源
- WorkOrder / LogisticsOrder：  
  - 僅存在於後台  
  - 作為「內部履約與責任拆分」使用  
  - 不影響前台顯示與既有訂單 API

---

## 2. 後台模組 IA（延伸而非重組）

> 既有 Sidebar 結構 **不變**，僅於模組內新增子功能

### 2.1 原有模組（維持）
- 會員模組
- 商品管理
- 訂單模組
- 客服中心
- 基本設定
- 帳號管理

### 2.2 擴張方式
- 不新增頂層模組
- 於「訂單模組 / 基本設定」中擴充子頁與子資料

---

## 3. 商品管理（完全不破壞，僅作延伸支援）

### 3.1 原有商品設定（維持）
- 商品基本資訊
- 變體（SKU）
- 訂購情境（Blank / Sample / Bulk）
- 印製方式
- 客製化編輯器（Template / Area / Ruleset）
- 批次匯入（Full Bundle）

### 3.2 與三組收單相關的「隱性影響」

商品設定將 **間接影響** 是否建立多組收單單位：

- 是否需要加工廠：
  - 取決於印製方式 / 工藝類型
- 是否需要物流單：
  - 取決於訂單是否完成並可出貨
- 商品本身 **不需新增欄位**
- 拆單邏輯由訂單流程層負責

---

## 4. 訂單模組（Non-breaking 擴張）

### 4.1 原有 CustomerOrder（維持）

```ts
CustomerOrder {
  id
  client_id
  total_amount
  payment_status
  order_status
  created_at
}
既有 API / DB 結構可維持

前台、客服、對帳不受影響

4.2 新增：責任型收單單（Work Orders）
ts
複製程式碼
WorkOrder {
  id
  order_id          // 對應 CustomerOrder
  role              // factory | processor
  vendor_id
  status
  expected_finish_date
  created_at
}
ts
複製程式碼
LogisticsOrder {
  id
  order_id
  provider
  tracking_number
  status
}
特性說明：

僅後台可見

不影響客戶端訂單顯示

可分別指派給不同公司

4.3 訂單建立時的擴張流程
arduino
複製程式碼
Client Checkout
→ Create CustomerOrder（原有）
→ 判斷商品是否需要製造 / 加工 / 出貨
→ 建立 FactoryWorkOrder（如需要）
→ 建立 ProcessorWorkOrder（如需要）
→ 建立 LogisticsOrder（如需要）
若商品不需要某一角色，該收單單位不建立
（確保彈性與向下相容）

5. 工廠 / 加工廠製令系統（新增模組）
5.1 製令單用途
作為工廠 / 加工廠的唯一工作依據

對應你提供的「商品細節表＋客製資訊＋成品示意圖」

5.2 製令單內容
商品基本資訊（唯讀）

客製圖檔（Editor Render Output）

工藝類型

尺寸 / 顏色 / 位置

預計完成日

製程狀態回報

5.3 權限原則
工廠 / 加工廠：

不可修改價格

不可修改客戶原始設計

僅可回報製程狀態

6. 客製化編輯器 → 製程輸出（延伸用途）
原本僅供前台預覽
本次擴張為「製程資料來源」

輸出類型：

客戶預覽圖

工廠生產用圖（含 DPI / 裁切）

加工廠工藝用圖（分層）

不需修改原編輯器設定，僅擴充輸出對象。

7. 物流模組（Adapter 形式新增）
7.1 系統定位
INKSLAP 不直接實作物流

僅提供物流狀態接入與訂單關聯

7.2 抽象介面
ts
複製程式碼
interface LogisticsProvider {
  createShipment()
  getTracking()
  cancelShipment()
}
初期：Global Logistics（Mock）

後續可替換黑貓 / DHL / 順豐

8. 客服中心（能力延伸，不改流程）
客服可查看：

CustomerOrder

Factory / Processor 製程狀態

Logistics 配送狀態

限制：

不可直接修改製令或物流

僅能協助協調與回覆客戶

9. 批次匯入（Full Bundle）與三組收單的關係
匯入商品設定

匯入印製方式 / 工藝

間接影響：

訂單是否需要拆分為多組收單

匯入流程本身 不需修改

錯誤仍可阻擋訂單建立，確保資料完整

10. 本次開發影響範圍總覽
項目	影響程度
商品管理	無破壞
編輯器	無破壞（僅延伸輸出）
訂單模組	擴張
工廠 / 加工廠	新增
物流	新增
客服中心	延伸
匯入系統	無破壞

11. 結論
本次開發為 「供應鏈導向的後台能力擴張」：

不推翻既有設計

不影響前台與客戶操作

以最小變動成本，支援實際營運中的三組收單角色

為 INKSLAP 從「電商平台」進化為「B2B 客製化供應鏈中樞」奠定基礎

yaml
複製程式碼

---

這一份就是你現在 **可以直接 commit、讓工程照著做的文件**。  
不需要再翻譯、不需要再補註解。

等你下一次說「可以繼續」，我們可以直接往下做：

- 拆單條件判斷表（Rule Matrix）
- WorkOrder 狀態機
- Factory / Processor / Logistics API contract