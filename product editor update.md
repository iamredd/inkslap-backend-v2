# INKSLAP Backend System Specification v4  
## 商品管理「編輯商品」直覺化改版（Non-breaking Extension）

> 本文件為 v3（「三組收單系統擴張」）之**加掛改版**，目標是：  
> **在不調整其他功能與資料結構大方向的前提下**，把後台「商品管理 → 編輯商品」做成更直覺、可直接改到前台呈現內容的操作體驗。  
>
> 核心原則：  
> 1) **Non-breaking**：既有 API / DB 欄位不大改，必要新增均採「延伸表 / 延伸 JSON」方式。  
> 2) **所見即所得**：後台編輯的內容直接對應前台 Step1~Step5 與商品主視覺區塊。  
> 3) **縱向整合**：避免橫向 Tab 過多，採「Step-based 垂直流程」與「可折疊區塊」。  
> 4) **可擴充**：支援不同商品僅有部分情境（空白 / 打樣 / 大宗）且可開關。  
> 5) **不動訂單/收單流程**：本次僅優化商品編輯 UI/UX 與其對應資料模型（最小新增）。  

---

## 0. 迭代復盤（v3 缺失 → v4 補齊）

### 0.1 v3 的缺失（本次必補）
- 商品管理後台的編輯體驗未對應前台「Step1~Step5」結構，導致「改了不知道改到哪」。
- 缺少「直接操作前台元素」的對照層（例如：顏色按鈕、規格選項、印製方式下拉、三種訂購情境開關）。
- 商品編輯缺少「即時預覽」與「可印製範圍 / 蒙版 / 背景圖」的一致配置面板。
- 欄位多、分散，不符合電商 PM 常用的「主資訊 → 變體 → 定價 → 交期 → 素材/展示 → 客製編輯器」的操作路徑。

### 0.2 v4 補齊
- 以**前台元素為藍本**，把後台編輯改為「同構」的 Step-based 垂直編輯器。
- 新增「前台映射層（UI Mapping / ViewModel）」資料結構，用來**不動既有 DB**，但能快速生成前台需要的 Step UI。
- 新增「預覽/校驗/發布」三段式，讓內容可先保存草稿並檢查必填與依賴，再發布到前台。
- 所有新增欄位均採 **product_ui_config / product_editor_config** 延伸 JSON，避免大範圍 migration。

---

## 1. 目標（Definition of Done）

1) 後台「商品管理 → 編輯商品」能以 **Step1~Step5** 垂直方式編輯：  
- Step1 顏色  
- Step2 規格  
- Step3 設計製作（客製區塊 / 上傳 / AI 生成入口配置）  
- Step4 印製方式  
- Step5 訂購種類（空白/打樣/大宗 + 價格與交期）

2) 後台可直接修改下列前台呈現內容（所見即所得）：  
- 商品名稱 / 商品代碼 / 簡述  
- 主圖、輪播圖、縮圖排序  
- 顏色選項與圖示  
- 規格選項（顯示名稱、排序、預設值）  
- 印製方式顯示內容（名稱/圖/描述/可用狀態）  
- 三種訂購情境開關、價格、最小量、交期、顯示文案  
- 可印製範圍（mask / printable area label / 顏色框）  

3) 不調整其他模組功能：  
- 訂單模組、三組收單擴張（Factory/Processor/Logistics）不改。  
- 匯入（Full Bundle）流程不改，只加「可覆蓋 UI Config」能力（向下相容）。  

---

## 2. 後台 IA（不新增頂層模組）

### 2.1 既有 Sidebar 維持
- 商品管理
  - 一般商品
  - 衣服商品
  - 商品系列
  - 印製方式

### 2.2 本次僅調整「商品管理 → 商品編輯頁」內部結構
- 原本：多 Tab / 多頁散落（假設現況）  
- 改版：單頁垂直 Step + 折疊區塊 + 右側即時預覽

---

## 3. 商品編輯頁（新 UX：Step-based 垂直整合）

> 參考前台結構（你提供的 productsDetail Step1~5），後台編輯頁亦採同樣 Step 命名。  
> **左側：可編輯欄位（垂直 Step）**  
> **右側：前台即時預覽（Preview）**  
> 上方固定工具列：Save Draft / Validate / Publish / Rollback

### 3.1 頁面骨架（Layout）
- Header：商品名稱、商品代碼、狀態（Draft/Published/Archived）、最後發布時間
- Sticky Action Bar：
  - 儲存草稿（Save Draft）
  - 驗證（Validate）
  - 發布（Publish）
  - 回復上一版（Rollback to last published）
- Body：
  - Left: Step Editor（可折疊）
  - Right: Live Preview（模擬前台區塊：主圖/輪播/顏色/規格/設計/印製/訂購/價格）

---

## 4. Step 編輯規格：欄位清單 + 必填規則 + 依賴關係

> 註：為降低橫向 Tab，所有區塊以「Step」為主，Step 內再用「折疊小節」控制密度。

---

### Step0（商品主資訊 / 預覽素材）
對應前台：
- 商品標題（h2）
- 商品代碼（P20250012）
- 商品簡述（des）
- 主圖/輪播（左側圖片）

#### 欄位
| 欄位 | Key | 型別 | 必填 | 說明 |
|---|---|---|---|---|
| 商品名稱 | name | string | Y | 前台標題 |
| 商品代碼 | code | string | Y | 前台 code |
| 商品簡述 | short_description | string | N | 前台 des |
| 商品詳細頁連結文字 | standard_cta_text | string | N | 例如：查看完整商品資訊 |
| 主圖（背景圖） | hero_image_url | string(url) | Y | 前台 Canvas 背景 |
| 輪播圖列表 | gallery[] | array | Y(>=1) | 前台輪播與縮圖 |
| 下載檔案（可選） | downloadable_assets[] | array | N | 前台雲下載按鈕對應 |

#### 依賴
- hero_image_url 必須存在，否則 Step3 的 mask/preview 不可視覺驗證。
- gallery 至少一張，且可標記 default_index。

---

### Step1（選擇商品顏色）
對應前台：
- ColorButton（以圖片顯示的顏色按鈕）

#### 欄位
| 欄位 | Key | 型別 | 必填 | 說明 |
|---|---|---|---|---|
| 啟用顏色選擇 | color_selector.enabled | boolean | Y | 若 false，前台 Step1 可隱藏或顯示單一預設 |
| 顏色列表 | color_selector.options[] | array | 條件 | enabled=true 時必填 >=1 |
| 預設顏色 | color_selector.default_option_id | string | 條件 | enabled=true 時必填 |

#### color_selector.options[] 結構
| 欄位 | Key | 型別 | 必填 | 說明 |
|---|---|---|---|---|
| option_id | id | string | Y | 唯一 |
| 顯示名稱 | label | string | Y | 後台顯示與可能 tooltip |
| 顏色縮圖 | swatch_image_url | string(url) | Y | 前台按鈕 background-image |
| 排序 | sort | number | Y | 小到大 |
| 是否上架 | is_active | boolean | Y | 可快速下架 |

#### 依賴
- 若 enabled=false：系統需指定單一 default_option_id（或由 SKU default color 推導），前台不顯示多顏色按鈕。

---

### Step2（選擇商品規格）
對應前台：
- size-select（list，例如：單一規格/1組）

#### 欄位
| 欄位 | Key | 型別 | 必填 | 說明 |
|---|---|---|---|---|
| 啟用規格選擇 | spec_selector.enabled | boolean | Y | false 時前台顯示單一規格 |
| 規格列表 | spec_selector.options[] | array | 條件 | enabled=true 時必填 >=1 |
| 預設規格 | spec_selector.default_option_id | string | 條件 | enabled=true 時必填 |

#### spec_selector.options[] 結構
| 欄位 | Key | 型別 | 必填 | 說明 |
|---|---|---|---|---|
| option_id | id | string | Y | 唯一 |
| 顯示名稱 | label | string | Y | 前台 li 文字 |
| 排序 | sort | number | Y | 小到大 |
| 是否上架 | is_active | boolean | Y | 可快速下架 |

#### 依賴
- Step5（訂購情境）中的價格/最小量可依 spec 定義階梯（若需），但 v4 不強迫，採可選擴充（見 6.2）。

---

### Step3（設計製作：客製化編輯器）
對應前台：
- EditableAreaControl（上傳區 + AI 生成入口 + 可印製範圍）

> 本次不改動既有編輯器引擎，只把「可編輯範圍定義」與「前台顯示」整合到商品編輯頁，並提供更直覺的配置。

#### 欄位（總）
| 欄位 | Key | 型別 | 必填 | 說明 |
|---|---|---|---|---|
| 啟用客製化 | customization.enabled | boolean | Y | false 時 Step3 可隱藏 |
| 可印製範圍標籤文字 | customization.printable_area_label | string | N | 前台「可印製範圍」 |
| 可印製範圍標籤框色 | customization.printable_area_border_color | string(hex) | N | 對應 color-block 邊框 |
| 背景圖（可覆蓋 Step0 hero） | customization.canvas_bg_override | string(url) | N | 用於不同顏色/規格切換時 |
| 蒙版（Mask） | customization.mask_image_url | string(url) | 條件 | enabled=true 且需 mask 時必填 |
| 客製區塊列表 | customization.areas[] | array | 條件 | enabled=true 時必填 >=1 |
| 上傳規則 | customization.upload_rules | object | N | 檔案格式/大小/尺寸等 |

#### customization.areas[]（對應 A1/A2）
| 欄位 | Key | 型別 | 必填 | 說明 |
|---|---|---|---|---|
| area_id | id | string | Y | e.g. LASER_A1 |
| 前台顯示名稱 | display_name | string | Y | e.g. 雷射雕刻A1 |
| 上傳允許副檔名 | allowed_ext[] | array | Y | e.g. [".png"] |
| 是否啟用 AI 生成 | ai_enabled | boolean | Y | 對應輸入框與進階生成入口 |
| 最大上傳大小 | max_file_mb | number | N | 預設繼承全域 |
| 位置/尺寸定義 | geometry | object | Y | 編輯器可用範圍定義 |
| 輸出規格 | outputs | object | N | 生產/加工用輸出設定（不影響前台） |
| 排序 | sort | number | Y | |

#### geometry（示意）
```json
{
  "type": "rect",
  "x": 120,
  "y": 220,
  "width": 360,
  "height": 180,
  "rotation": 0,
  "units": "px",
  "anchor": "top-left"
}
依賴
customization.enabled=true：

areas 至少 1 個

geometry 必填

若前台採 mask 顯示可印製範圍：mask_image_url 必填

Step4（印製方式）可能決定 areas 的命名、輸出規格、是否需要 Processor（但訂單拆單邏輯不在本次範圍）。

Step4（印製方式）
對應前台：

sampling-select dropdown（顯示圖/標題/描述）

欄位
欄位	Key	型別	必填	說明
印製方式選擇模式	printing.mode	enum	Y	single / multi（v4 先支援 single）
預設印製方式	printing.default_method_id	string	Y	對應 printing-methods 資料表
可選印製方式列表	printing.available_method_ids[]	array	N	若不填，表示僅 default 可用
前台是否可切換	printing.frontend_selectable	boolean	Y	true：下拉可切換；false：鎖定顯示

依賴
printing.default_method_id 必須存在且為有效 method。

若 frontend_selectable=true：available_method_ids 必須 >=1，且包含 default。

Step5（訂購種類：空白/打樣/大宗）
對應前台：

radio：空白樣品 / 客製打樣 / 大宗採購

每個情境有價格、數量、交期與顯示內容

前台直接顯示價格

欄位（核心）
欄位	Key	型別	必填	說明
啟用空白樣品	order_modes.blank.enabled	boolean	Y	可開關
啟用客製打樣	order_modes.sample.enabled	boolean	Y	可開關
啟用大宗採購	order_modes.bulk.enabled	boolean	Y	可開關
預設情境	order_modes.default_mode	enum	條件	至少一個 enabled 時必填
前台交期顯示基準	lead_time.display_mode	enum	Y	by_days / by_date（v4 推 by_date）

每個 mode 的欄位（blank/sample/bulk 通用）
欄位	Key	型別	必填	說明
前台顯示名稱	label	string	Y	e.g. 空白樣品
最小訂購量	min_qty	number	條件	enabled=true 時必填
最大訂購量	max_qty	number	N	可空
單價	unit_price	number	條件	enabled=true 時必填（前台直接顯示）
幣別	currency	string	Y	"TWD"
預估交期天數	lead_time_days	number	N	與交期日期二擇一
交期日期偏移規則	lead_time_rule	object	N	e.g. 加上工作天
額外說明	note	string	N	前台可顯示或 tooltip

依賴（強制校驗）
至少一個情境 enabled=true

default_mode 必須是 enabled 的其中之一

若 enabled=true：min_qty 與 unit_price 必填

lead_time_days 與 lead_time_rule 可擇一；若都空則前台交期以全域預設（basic setting）計算

5. 後台「即時預覽」規格（Preview）
5.1 預覽區塊與資料來源
前台區塊	後台來源
商品名稱/代碼/描述	Step0
主圖 Canvas 背景	Step0.hero_image_url（或 Step3 override）
輪播縮圖	Step0.gallery
Step1 顏色按鈕	Step1.color_selector
Step2 規格選項	Step2.spec_selector
Step3 可印製範圍（mask）	Step3.customization.mask_image_url
Step4 印製方式下拉	Step4.printing
Step5 訂購種類與價格	Step5.order_modes

5.2 Preview 的非功能要求
不呼叫真實前台服務；後台以同構資料渲染（避免耦合）

預覽允許「模擬切換」：顏色 / 規格 / 訂購情境 / 印製方式（若可切換）

預覽中顯示校驗錯誤（紅框 + 錯誤碼）

6. 資料結構（DB/JSON）調整：最小新增
原則：不大改既有 Product 表；新增兩個 JSON 欄位（或延伸表）

product_ui_config：對應前台 Step UI 組態（本次重點）

product_editor_config：對應客製化編輯器區域定義（若既有已存在，則沿用，不重複）

6.1 Product（新增欄位）
Option A：DB JSON 欄位（推薦）

products.product_ui_config JSONB NULL

products.product_editor_config JSONB NULL（若已存在，沿用）

Option B：延伸表（若 DB 不偏好 JSON）

product_ui_configs(product_id PK, config JSONB, updated_at)

product_editor_configs(product_id PK, config JSONB, updated_at)

v4 建議採 Option A，因為本次需求偏「前台映射層」，JSON 更適合快速迭代。

6.2 product_ui_config（前端欄位映射 UI 的資料結構）
json
複製程式碼
{
  "version": 1,
  "step0": {
    "name": "電鍍圓珠筆",
    "code": "P20250012",
    "short_description": "兼具金屬的高級與塑料的輕盈。",
    "standard_cta_text": "查看完整商品資訊",
    "hero_image_url": "https://.../products/xxx.jpg",
    "gallery": [
      { "id": "img1", "url": "https://.../1.jpg", "sort": 1, "is_default": true },
      { "id": "img2", "url": "https://.../2.png", "sort": 2, "is_default": false }
    ],
    "downloadable_assets": [
      { "id": "spec_pdf", "label": "規格書", "url": "https://.../spec.pdf" }
    ]
  },
  "step1": {
    "color_selector": {
      "enabled": true,
      "default_option_id": "c1",
      "options": [
        { "id": "c1", "label": "銀", "swatch_image_url": "https://.../c1.png", "sort": 1, "is_active": true },
        { "id": "c2", "label": "金", "swatch_image_url": "https://.../c2.png", "sort": 2, "is_active": true }
      ]
    }
  },
  "step2": {
    "spec_selector": {
      "enabled": true,
      "default_option_id": "s1",
      "options": [
        { "id": "s1", "label": "單一規格", "sort": 1, "is_active": true }
      ]
    }
  },
  "step3": {
    "customization": {
      "enabled": true,
      "printable_area_label": "可印製範圍",
      "printable_area_border_color": "#878787",
      "canvas_bg_override": null,
      "mask_image_url": "https://.../mask.png",
      "upload_rules": { "max_file_mb": 20, "min_dpi": 300 },
      "areas": [
        {
          "id": "LASER_A1",
          "display_name": "雷射雕刻A1",
          "allowed_ext": [".png"],
          "ai_enabled": true,
          "max_file_mb": 20,
          "geometry": { "type": "rect", "x": 120, "y": 220, "width": 360, "height": 180, "rotation": 0, "units": "px", "anchor": "top-left" },
          "outputs": { "factory": { "format": "png", "dpi": 300 }, "processor": { "format": "png", "dpi": 600 } },
          "sort": 1
        },
        {
          "id": "LASER_A2",
          "display_name": "雷射雕刻A2",
          "allowed_ext": [".png"],
          "ai_enabled": true,
          "max_file_mb": 20,
          "geometry": { "type": "rect", "x": 520, "y": 220, "width": 360, "height": 180, "rotation": 0, "units": "px", "anchor": "top-left" },
          "outputs": { "factory": { "format": "png", "dpi": 300 }, "processor": { "format": "png", "dpi": 600 } },
          "sort": 2
        }
      ]
    }
  },
  "step4": {
    "printing": {
      "mode": "single",
      "default_method_id": "pm_uv",
      "available_method_ids": ["pm_uv"],
      "frontend_selectable": false
    }
  },
  "step5": {
    "order_modes": {
      "default_mode": "blank",
      "blank": { "enabled": true, "label": "空白樣品", "min_qty": 1, "max_qty": 10, "unit_price": 20, "currency": "TWD", "lead_time_days": 7, "note": null },
      "sample": { "enabled": true, "label": "客製打樣", "min_qty": 1, "max_qty": 5, "unit_price": 300, "currency": "TWD", "lead_time_days": 14, "note": "需上傳圖檔" },
      "bulk": { "enabled": true, "label": "大宗採購", "min_qty": 100, "max_qty": null, "unit_price": 12, "currency": "TWD", "lead_time_days": 21, "note": "數量越大單價越低" }
    },
    "lead_time": { "display_mode": "by_date" }
  }
}
7. API（不改舊端點，新增最小端點支援草稿/發布/校驗）
既有 products CRUD 保留。
新增「Config 管理」與「發布工作流」的端點，避免前台/後台互相污染。

7.1 讀取
GET /admin/products/:id

回傳：既有 product 欄位 + product_ui_config + product_editor_config

7.2 儲存草稿（Draft Save）
PUT /admin/products/:id/ui-config

body: product_ui_config

行為：只存草稿，不發布

7.3 校驗（Validate）
POST /admin/products/:id/ui-config/validate

回傳：{ ok: boolean, errors: [{ code, path, message }] }

7.4 發布（Publish）
POST /admin/products/:id/ui-config/publish

行為：

再次 validate（必做）

通過後將 draft 標為 published

寫入 published_at / published_version

生成快取（如有）

7.5 回復上一版（Rollback）
POST /admin/products/:id/ui-config/rollback

行為：回到 last_published

備註：若你們目前沒有 draft/publish 概念，也可簡化為：

PUT 直接覆蓋 + validate 即時擋下
但 v4 建議保留 draft/publish，以免後台改壞立即影響前台。

8. 錯誤碼表（Validation Error Codes）
Code	說明	Path 範例
PUI_0001	缺少商品名稱	step0.name
PUI_0002	缺少商品代碼	step0.code
PUI_0003	缺少主圖	step0.hero_image_url
PUI_0004	輪播圖至少需 1 張	step0.gallery
PUI_0101	顏色選擇啟用但無 options	step1.color_selector.options
PUI_0102	顏色預設值不在 options 中	step1.color_selector.default_option_id
PUI_0201	規格選擇啟用但無 options	step2.spec_selector.options
PUI_0202	規格預設值不在 options 中	step2.spec_selector.default_option_id
PUI_0301	客製化啟用但無 areas	step3.customization.areas
PUI_0302	area 缺 geometry	step3.customization.areas[i].geometry
PUI_0303	需要 mask 但缺 mask_image_url	step3.customization.mask_image_url
PUI_0401	缺預設印製方式	step4.printing.default_method_id
PUI_0402	可切換但 available_method_ids 不合法	step4.printing.available_method_ids
PUI_0501	三種訂購情境至少啟用一種	step5.order_modes
PUI_0502	default_mode 不在 enabled 情境中	step5.order_modes.default_mode
PUI_0503	enabled 情境缺 min_qty 或 unit_price	step5.order_modes.<mode>
PUI_9001	JSON schema version 不支援	version

9. 後台 UI 元件映射（Admin → Front UI Mapping）
目的：讓後台的欄位名稱與前台元件一一對應，降低溝通成本。

9.1 元件映射表
前台元件	前台區塊	後台來源（product_ui_config）
productsDetail_title	商品名稱	step0.name
productsDetail_code	商品代碼	step0.code
productsDetail_des	簡述	step0.short_description
Canvas_wrap 背景	主圖	step0.hero_image_url
productsDetail_products-carousel	輪播	step0.gallery
ColorButton	Step1 顏色	step1.color_selector.options
size-select li	Step2 規格	step2.spec_selector.options
EditableAreaControl	Step3	step3.customization.areas
Canvas_mask	可印製範圍	step3.customization.mask_image_url
sampling-select dropdown	Step4 印製方式	step4.printing.* + printing_methods 表
order-type radio	Step5 訂購種類	step5.order_modes.*
final price	總價/單價顯示	step5.order_modes.<mode>.unit_price

10. 與三組收單系統擴張（v3）的關係：不改流程、僅補資料可讀性
v3 的 Factory/Processor/Logistics 拆單邏輯不變

v4 的商品編輯改版帶來的增益：

Step4 印製方式 / Step3 outputs 可提供「推導加工需求」的資料來源（未在本次實作範圍，但資料已備妥）

Step5 lead_time 可作為 WorkOrder 預估完成日的輸入（同樣不強制）

結論：v4 僅提升商品資料的「可操作性與一致性」，不影響 v3 的收單擴張。

11. 非功能需求（品質與維運）
所有 config 變更需記錄 audit log（誰、何時、改了什麼 path）

publish 行為需寫入 version（便於 rollback）

validate 必須在 publish 前必過

後台表單預設以「最少必填」讓商品可以先存草稿，再逐步補齊

12. 最小實作清單（工程切分建議）
Admin 商品編輯頁改版（Step-based UI + Preview）

新增 product_ui_config 存取（DB JSONB 或延伸表）

Validate service + 錯誤碼表

Draft/Publish/Rollback（若不做，至少 Validate + Save）

Full Bundle 匯入：可選擇覆蓋 product_ui_config（向下相容，不破壞原匯入）

markdown
複製程式碼

如果你要我把這份 v4 **直接合併進你上一份「三組收單擴張」完整文件**（變成單一總檔、且標示哪些段落是 v4 新增/修改），