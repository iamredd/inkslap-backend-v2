# INKSLAP 後台商品管理改版（流程 A）＋ Ruleset 系統（Schema + Rules + UI + API）
> 供 AI Coding（antigravity）環境直接落地之完整開發文檔  
> 語言：繁體中文  
> 版本：v1.0（MVP：先完成後台可管理 CRUD + Ruleset 管理 + Area 綁定）  
> 核心要求：**商品 ID / 商品代碼（product_code）建立時自動產生，編輯者不可手動 key-in，且不可被更新**

---

## 0. 目的與範圍

### 0.1 目標
1. 將後台「商品管理」改為 **流程 A：先建立商品 → 再進入編輯頁**（最終落地）。
2. 商品代碼（`product_code`）由後端自動生成，確保：
   - 全域不重複（至少在同租戶下不重複）
   - 可讀、可追溯（含月份/序列）
   - 長期可擴充（租戶、多地區、多系統對接）
3. 新增可管理的 **Ruleset**（規則集合）系統：
   - 定義前台客製化編輯器可編輯範圍（editable areas）與限制（rules）
   - 支援 draft/active/archived 狀態與 clone 改版流程
4. 後台 UI：Ruleset 管理（列表/建立/編輯/啟用/封存/複製），並可在商品的 Area 綁定 Ruleset。

### 0.2 MVP 範圍
- ✅ Product CRUD（後台）
- ✅ 產品建立時自動生成 `product_id`、`product_code`（不可手動輸入）
- ✅ Product UI Config CRUD（保存前台客製化編輯器配置）
- ✅ Ruleset CRUD + Activate/Archive/Clone
- ✅ Area 綁定 Ruleset（P1，但建議與 MVP 同期）

### 0.3 非範圍（暫不做）
- ❌ 前台真正渲染引擎與編輯器實作（本文件只定義後台/規則/介面）
- ❌ 版本差異比較 diff viewer（可後續做）
- ❌ 多語系、權限角色（若現有 RBAC 另行接入）

---

## 1. 關鍵名詞

- **product_id**：系統內部主鍵（建議 UUIDv7 / ULID），不可變。
- **product_code**：對人顯示的商品代碼，**建立時自動生成**、不可變（immutable）。
- **UI Config**：商品在前台的編輯器配置（JSON），例如 Step0~StepN。
- **Area**：可編輯區域（例如 Logo、Text1），可綁定 Ruleset。
- **Ruleset**：規則集合（JSON），描述哪些圖層可編輯、限制、AI/輸出規則等。
- **流程 A**：後台新增商品 → 後端先建立 product（產生 product_code）→ 前端導頁到 edit page 進一步編輯。

---

## 2. 商品代碼（product_code）設計

### 2.1 格式建議（穩定、不重複、可擴充）
**格式：**  
`P-<TENANT>-<YYMM>-<SEQ6>-<CHK1>`

- `P`：固定前綴（Product）
- `TENANT`：租戶短碼（例：`TW`、`SG`、`US`），長度建議 2–8
- `YYMM`：年月（例：2026/01 → `2601`）
- `SEQ6`：該租戶該月份流水號，6 碼（`000001`～`999999`）
- `CHK1`：檢查碼（建議 Luhn mod10，減少人為抄寫錯誤）

**示例：** `P-TW-2601-000153-7`

### 2.2 不重複策略（高併發）
- 使用 `product_code_sequences` 表做「租戶 + 月份」序列
- 以 transaction + `SELECT ... FOR UPDATE` row lock 方式取號
- **生成 product_code 與寫入 products 必須在同一 transaction 完成**

### 2.3 不允許手動 key-in
- `POST /api/products`：若 request body 夾帶 `product_code` → 400（forbidden）
- `PUT /api/products/:id`：若 request body 夾帶 `product_code` → 400（immutable）
- `PUT /api/products/:id/ui-config`：若 payload 內含 `step0.code`（或同義）→ 後端忽略/覆寫為 `product_code`

---

## 3. 資料模型（DB Schema）

> 假設 PostgreSQL + JSONB。若 MySQL，JSON 欄位以 JSON 型別或 TEXT + validation 替代。

### 3.1 product_code_sequences
用於取號。

```sql
CREATE TABLE IF NOT EXISTS product_code_sequences (
  tenant_code VARCHAR(8) NOT NULL,
  period CHAR(6) NOT NULL,                 -- YYYYMM
  last_seq INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_code, period)
);
3.2 products
sql
複製程式碼
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS product_id UUID,
  ADD COLUMN IF NOT EXISTS tenant_code VARCHAR(8) NOT NULL DEFAULT 'TW',
  ADD COLUMN IF NOT EXISTS product_code VARCHAR(32),
  ADD COLUMN IF NOT EXISTS status VARCHAR(16) NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS title TEXT,
  ADD COLUMN IF NOT EXISTS subtitle TEXT,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS category_id UUID;

CREATE UNIQUE INDEX IF NOT EXISTS ux_products_product_code ON products(product_code);
-- 回填完成後再設 NOT NULL（若是新系統可直接 NOT NULL）
建議：product_id 預設由 DB 產生（gen_random_uuid()）或由後端產生 UUIDv7/ULID（更利於排序）。

3.3 product_ui_configs（若你已有表，沿用）
sql
複製程式碼
CREATE TABLE IF NOT EXISTS product_ui_configs (
  product_id UUID PRIMARY KEY,
  ui_config JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
3.4 rulesets
sql
複製程式碼
CREATE TABLE IF NOT EXISTS rulesets (
  ruleset_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code VARCHAR(64),
  status VARCHAR(16) NOT NULL DEFAULT 'draft', -- draft/active/archived
  schema_version INT NOT NULL DEFAULT 1,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_rulesets_code ON rulesets(code) WHERE code IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_rulesets_status ON rulesets(status);
3.5 editor_areas（若你已有表，增加 ruleset_id）
sql
複製程式碼
ALTER TABLE editor_areas
  ADD COLUMN IF NOT EXISTS ruleset_id UUID;

ALTER TABLE editor_areas
  ADD CONSTRAINT fk_editor_areas_ruleset
  FOREIGN KEY (ruleset_id) REFERENCES rulesets(ruleset_id);
4. Ruleset Payload（JSON Schema v1）
目標：後台可管理「可編輯範圍與規則」，並可擴充。
這裡提供一個可落地的 v1 schema（MVP）。

4.1 Payload 結構（概念）
json
複製程式碼
{
  "allowed_layers": ["text", "image", "shape", "background"],
  "text": {
    "enabled": true,
    "min_font_size": 10,
    "max_font_size": 72,
    "allow_fonts": ["Noto Sans TC", "Inter"],
    "deny_fonts": [],
    "allow_colors": ["#000000", "#FFFFFF"],
    "deny_colors": []
  },
  "image": {
    "enabled": true,
    "max_file_mb": 10,
    "allow_formats": ["png", "jpg", "jpeg", "webp"],
    "min_width": 300,
    "min_height": 300
  },
  "ai": {
    "enabled": false,
    "prompt_templates": []
  },
  "output": {
    "export_modes": ["preview", "print"],
    "dpi": 300
  }
}
4.2 Cross-field 規則（必做）
若 allowed_layers 不含 text → text.enabled 不可為 true（且 text 區塊可要求不存在或忽略）

若 min_font_size > max_font_size → invalid

allow_formats 必須為 whitelist

dpi 合理範圍（例如 72–600）

4.3 Validator 行為
Create/Update draft：必須 schema 合法

Activate：必須 schema 合法 + cross-field 合法

Error 回應：422 RULESET_SCHEMA_INVALID，含 details（path/message）

5. API 設計（REST）
5.1 Products
5.1.1 建立商品（流程 A 的起點）
POST /api/products

Request Body（MVP 建議最小必填）：

title (required)

category_id (required)

tenant_code (optional, default TW)

Forbidden：

若 body 含 product_code → 400 PRODUCT_CODE_FORBIDDEN

Response 201：

json
複製程式碼
{
  "product_id": "uuid",
  "product_code": "P-TW-2601-000153-7",
  "status": "draft",
  "title": "...",
  "category_id": "uuid"
}
5.1.2 取得商品
GET /api/products/:product_id

5.1.3 更新商品（不可更新 product_code）
PUT /api/products/:product_id

Allowed fields（whitelist）：

title, subtitle, description, status, category_id

Forbidden：

若 body 含 product_code → 400 PRODUCT_CODE_IMMUTABLE

5.1.4 列表
GET /api/products?keyword=&status=&page=&page_size=

5.2 Product UI Config
5.2.1 取得 UI Config
GET /api/products/:product_id/ui-config

若不存在：可回 404 或回 default（建議 404，前端自行套 default）

5.2.2 更新 UI Config（保護 step0.code）
PUT /api/products/:product_id/ui-config

規則：

若 payload 內有 step0.code（或任何對應顯示商品代碼欄位）→ 後端忽略並覆寫為 products.product_code

Response 200：回存後的 ui_config（含已覆寫 step0.code）

5.3 Rulesets
5.3.1 列表
GET /api/rulesets?status=&keyword=&page=&page_size=

5.3.2 讀取
GET /api/rulesets/:ruleset_id

5.3.3 建立（draft）
POST /api/rulesets

Body：

name (required)

code (optional, unique if not null)

schema_version = 1

payload (required, valid)

Errors：

duplicate code → 409 RULESET_CODE_DUPLICATE

invalid payload → 422 RULESET_SCHEMA_INVALID

5.3.4 更新（draft only）
PUT /api/rulesets/:ruleset_id

行為：

status=draft：可更新 name/code/payload（payload 需驗證）

status=active：不可更新 payload（可選擇允許 name/code 或一併鎖定；MVP 建議全部鎖定，簡化）

Errors：

active update payload → 409 RULESET_ACTIVE_IMMUTABLE

5.3.5 啟用
POST /api/rulesets/:ruleset_id/activate

僅 draft 可 activate

需再驗證 payload + cross-field

5.3.6 封存
POST /api/rulesets/:ruleset_id/archive

draft/active 可封存 → archived

5.3.7 複製（改版的唯一正道）
POST /api/rulesets/:ruleset_id/clone

行為：

建立新 ruleset（draft）

name：加後綴 (Clone)

code：建議清空（避免 unique 衝突）

payload：深拷貝

Response：

json
複製程式碼
{ "ruleset_id": "new_uuid" }
5.4 Areas 綁定 Ruleset（若 Areas endpoint 已存在則擴充）
GET /api/rulesets?status=active（供 dropdown）

PUT /api/products/:product_id/areas

body: areas list，包含 ruleset_id

後端規則：

ruleset_id 必須存在

建議僅允許綁定 active ruleset（archived 不可綁）→ 409 RULESET_ARCHIVED_CANNOT_BIND

6. 後端實作（antigravity）落地指南
這裡以「Service/Repo/Controller」分層描述，方便 AI coding 套用。
若 antigravity 框架不同，仍以同等概念映射：route handler → service → db transaction。

6.1 模組分工（建議）
services/productCode.service

services/products.service

services/rulesets.service

validators/ruleset.schema.v1

controllers/products.controller

controllers/rulesets.controller

repos/*.repo（可選）

6.2 Product Code 生成器（transaction + lock）
核心：

period = YYYYMM、yymm = YYMM

SELECT ... FOR UPDATE 鎖 product_code_sequences row

seq = last_seq + 1

組 code + chk

UPDATE product_code_sequences

回 code

失敗處理：

seq > 999999 → 409 PRODUCT_CODE_SEQUENCE_OVERFLOW

檢查碼（Luhn mod10）

輸入可用 yymm + seq6（純數字字符串）

產出 0–9

6.3 POST /products（建立時生成 product_code）
驗證 request 不得包含 product_code

transaction：

產生 product_id（後端或 DB）

取得 product_code

insert product

response 201

6.4 PUT /products/:id（immutable product_code）
whitelist fields

若 body 出現 product_code → 400

6.5 PUT /products/:id/ui-config（覆寫 step0.code）
讀取 product.product_code

若 ui_config.step0.code 存在，覆寫

upsert ui_config

6.6 Ruleset Validator
JSON schema 驗證

cross-field 驗證（allowed_layers 與各區塊 enabled 的一致性等）

6.7 Ruleset 狀態機（draft → active → archived）
draft：可 edit

active：不可 edit payload（MVP 建議全部鎖）

archived：不可 activate；只能 clone

7. 前端（後台）改動：流程 A + 禁止手動輸入代碼
7.1 流程 A：新增商品
List page 點「+ 新增商品」→ 開 modal

modal 最小欄位：title、category

submit → POST /api/products

成功 → 導頁到 /products/edit/:product_id

7.2 Edit page：移除 isNew 分支
不再支援 /products/edit?isNew=1

只允許 /products/edit/:product_id

7.3 Step0（商品代碼顯示）
商品代碼欄位改為 readonly（純顯示 + copy）

顯示來源：GET /api/products/:id 回傳的 product_code

前端不得提供輸入框，也不得送入 update payload

7.4 UI Config 保存
前端送 PUT /ui-config 時：

不送 step0.code（即便送了也會被後端覆寫）

8. Ruleset 管理 UI（MVP Wireframe + API Mapping）
8.1 列表頁 /admin/rulesets
區塊：

Filter：Status dropdown、Keyword input、Search

Table：Name/Code/Status/Schema/Updated/Actions

CTA：New Ruleset

按鈕對應 API：

search → GET /api/rulesets

view/edit → GET /api/rulesets/:id

activate → POST /api/rulesets/:id/activate

archive → POST /api/rulesets/:id/archive

clone → POST /api/rulesets/:id/clone

8.2 建立頁 /admin/rulesets/new
Basic：name、code、schema_version=1、status=draft（readonly）

Allowed Layers：checkbox

Tab：Form Mode / JSON Mode

Save Draft → POST /api/rulesets

8.3 詳情頁 /admin/rulesets/:id
顯示 status badge

Draft：可 Save / Activate / Archive / Clone

Active：只可 Archive / Clone（payload locked）

Archived：只可 Clone

9. 驗收標準（Acceptance Criteria）
9.1 Product Code
建立商品一定會回 product_code，且符合格式

任意情況下不可由前端輸入/更新 product_code

高併發建立不會重複（至少 50 並發測試）

9.2 流程 A
新增商品必須先 POST /products 成功才可進 edit page

edit page 沒有 isNew 模式

9.3 UI Config
送入 step0.code 會被覆寫為 product_code

讀回 UI config 的 step0.code 與 product_code 一致

9.4 Ruleset
draft 可編輯 payload

active payload 不可編輯（必須 clone）

archived 不可 activate（必須 clone）

schema invalid 回 422 並有 details

9.5 Area 綁定
只能綁定存在的 ruleset

若規定只能綁 active：綁 archived 會 409

10. 測試案例（後端）
10.1 Product 建立與代碼
[OK] 不帶 product_code → 201，回傳 product_code

[ERR] 帶 product_code → 400 PRODUCT_CODE_FORBIDDEN

[OK] 併發 50 次 create → product_code 全 unique

[ERR] seq overflow → 409 PRODUCT_CODE_SEQUENCE_OVERFLOW

10.2 Product 更新
[OK] 更新 title → 200

[ERR] 更新 payload 含 product_code → 400 PRODUCT_CODE_IMMUTABLE

10.3 UI Config
[OK] 送 step0.code="HACK" → 200，讀回 step0.code==product_code

[OK] 不送 step0.code → 200，讀回 step0.code==product_code（若你設計為回填）

10.4 Ruleset
[OK] create draft payload valid → 201

[ERR] create payload invalid → 422 + details

[OK] activate draft valid → 200（status active）

[ERR] update active payload → 409

[OK] clone active → new draft

11. Jira 拆票（依賴 + 驗收摘要）
P0：必做才能完成流程 A + 代碼不可手動輸入 + Ruleset MVP
P1：Area 綁定、列表細節、UX

P0
A1 DB Migration：product_code_sequences + products 約束

A2 Service：product_code generator（txn + lock）

A3 API：POST /products（建立即產 code，禁止手動帶入）

A4 API：PUT /products/:id（禁止更新 code）

A5 API：PUT /products/:id/ui-config（覆寫/忽略 step0.code）

B1 DB Migration：rulesets 表

B2 Validator：ruleset schema v1 + cross-field

B3 API：rulesets list/read

B4 API：rulesets create/update（draft only）

B5 API：rulesets activate/archive

B6 API：rulesets clone

P1
C1 DB Migration：editor_areas 加 ruleset_id FK

C2 API：products/:id/areas 支援 ruleset_id + 綁定限制

FE1 後台 UI：流程 A（create modal + redirect）

FE2 編輯頁：移除 isNew + Step0 readonly 顯示 + whitelist 更新

12. main.js（或同層路由初始化）改動清單（概念 Diff）
由於 repo 未提供，以下以「功能性 diff」表示，AI coding 需依實際檔案定位替換。

12.1 列表頁新增商品：改為先 POST 再導頁
移除：navigate('/products/edit?isNew=1')

新增：

openCreateProductModal()

submitCreateProductModal() → POST /api/products → navigate('/products/edit/'+product_id)

12.2 編輯頁路由：刪除 isNew 分支
移除：/products/edit?isNew=1 相關 handler

保留：/products/edit/:product_id

12.3 Step0 code：移除可編輯輸入
移除：onChangeStep0Code

改為：readonly 顯示 product.product_code

12.4 更新商品：前端 whitelist
PUT /products/:id 僅送 allowed fields

禁止任何地方送 product_code

13. 錯誤碼（建議統一）
PRODUCT_CODE_FORBIDDEN (400)

PRODUCT_CODE_IMMUTABLE (400)

PRODUCT_CODE_SEQUENCE_OVERFLOW (409)

RULESET_SCHEMA_INVALID (422)

RULESET_CODE_DUPLICATE (409)

RULESET_ACTIVE_IMMUTABLE (409)

RULESET_ARCHIVED_IMMUTABLE (409)

RULESET_ARCHIVED_CANNOT_BIND (409)

RULESET_NOT_FOUND (404)

14. 最小交付檢核（Go/No-Go）
 新增商品流程 A 可用（create → edit）

 product_code 全程不可輸入、不可更新

 UI config 覆寫 step0.code 生效

 Ruleset CRUD + activate/archive/clone 可用

 Area 可綁 ruleset（若列入 MVP）

15. 附錄：Ruleset MVP 範例（可直接用來 seed）
json
複製程式碼
{
  "allowed_layers": ["text", "image"],
  "text": {
    "enabled": true,
    "min_font_size": 12,
    "max_font_size": 60,
    "allow_fonts": ["Noto Sans TC", "Inter"],
    "deny_fonts": [],
    "allow_colors": ["#000000", "#FFFFFF"],
    "deny_colors": []
  },
  "image": {
    "enabled": true,
    "max_file_mb": 10,
    "allow_formats": ["png", "jpg", "jpeg", "webp"],
    "min_width": 300,
    "min_height": 300
  },
  "ai": {
    "enabled": false,
    "prompt_templates": []
  },
  "output": {
    "export_modes": ["preview", "print"],
    "dpi": 300
  }
}