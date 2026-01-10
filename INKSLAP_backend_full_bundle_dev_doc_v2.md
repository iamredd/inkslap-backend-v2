INKSLAP 後台系統開發文檔（v2）

本文件為 INKSLAP B2B 客製化企業贈禮平台之後台系統規格書
適用對象：產品經理、前後端工程師、資料工程師
使用方式：可直接置入 IDE 作為長期維護之系統規格文件

0. 設計原則（來自《電商產品經理寶典》）
0.1 後台 ≠ 前台映射

後台是「業務與資料工作流」，不是前台畫面的翻版。

0.2 三大核心任務

配置（Configuration）：商品、價格、規則、模板

作業（Operation）：訂單、製程、客服

治理（Governance）：權限、稽核、批次、回溯

0.3 INKSLAP 特殊性

B2B

客製化編輯器

多情境報價（空白 / 打樣 / 大宗）

非即時庫存，而是 製程導向

1. 後台整體 IA（對齊現行 Sidebar）
1.1 會員模組

會員

標識（Logos / Brand Assets）

1.2 商品管理（核心）

一般商品

衣服商品（可視為商品 subtype）

商品系列

印製方式

1.3 訂單模組

訂單

1.4 客服中心

聯絡表格

1.5 基本設定

運費設定

1.6 帳號管理

帳號

角色 / 權限（建議補齊）

2. 商品管理模組（核心設計）

商品是 配置中心，不是單純資料 CRUD

2.1 商品資料模型（Domain 拆解）
Product
├─ Variants（顏色 / 規格 / 組數）
├─ Scenarios（Blank / Sample / Bulk）
├─ Pricing Rules（Fixed / Tiered / Quote）
├─ Printing Methods
├─ Customization Editor
│   ├─ Template
│   ├─ Editable Areas
│   └─ Rulesets
└─ Assets / Guidelines

3. 商品編輯頁（縱向整合設計）
段落 A：商品基本資訊

用途：定義「這是什麼商品」

欄位：

title（必填）

status：draft / active / archived（必填）

category_id

subtitle

description

規則：

status = active → 必須通過發布檢查

段落 B：商品變體（Variants）

用途：對應前台 Step1 / Step2

欄位（表格）：

sku（唯一）

顏色 / 規格 / 組數

is_active

已啟用情境（icon）

是否綁定模板

規則：

is_active = true → 至少一個情境啟用

段落 C：訂購情境與價格（核心）

三張卡片（可開關）：

C1. 空白樣品（Blank）

is_enabled

pricing_model（fixed / tiered）

moq

unit_price / tiers

C2. 客製打樣（Sample）

is_enabled

pricing_model（通常 quote_only）

sampling_fee / setup_fee

打樣交期

C3. 大宗採購（Bulk）

is_enabled

pricing_model（tiered / quote_only）

moq

tiers / 詢價說明

通用規則：

僅啟用一種 → 前台隱藏訂購種類 Step

quote_only → 必須提供詢價說明

段落 D：印製方式與交期

預設印製方式

可選印製方式

各情境交期（天）

依賴：

印製限制需與編輯器規則相容

段落 E：客製化編輯器（INKSLAP 核心）
E1. 編輯器總開關

enable_editor

template_id（published）

E2. 可編輯區域（Editable Areas）

每個 Area 定義：

area_key（穩定鍵，供前台/匯入使用）

display_name

is_required

ruleset_id

geometry（x,y,w,h,rotation）

mask_asset_id

規則：

sample / bulk 啟用 → required area 必須完成才可結帳

段落 F：資產與示意

商品圖

編輯器背景

Logo Library 範圍

設計指南文案

段落 G：發布檢查

自動校驗：

至少一個 variant

至少一個 scenario

價格規則合法

編輯器設定完整（如啟用）

4. 客製化編輯器規則引擎（Ruleset）

Ruleset 定義「能不能做」，Template 定義「做在哪」

{
  "allowedContentTypes": ["image", "text"],
  "upload": {
    "formats": ["png"],
    "minDpi": 300,
    "transparentRequired": true
  },
  "aiGeneration": {
    "enabled": true,
    "maxGenerations": 10,
    "needsModeration": true
  }
}

5. 批次匯入 / 修改系統（Import Center）
5.1 支援格式

.csv

.xlsx

5.2 Full Bundle（整包匯入）

單一檔案、單一表格、不分段落

每列用 row_type 決定目標：

row_type	說明
product	商品
variant	變體
scenario_pricing	價格
editor_area	編輯區域
5.3 處理流程

上傳檔案

欄位映射

Dry-run 驗證

顯示逐列錯誤

Apply 套用

產生 ChangeSet（可追溯）

6. Full Bundle CSV 範例
row_type,product_id,title,status,sku,variant_name,scenario,pricing_model,unit_price,area_key,ruleset_id,x,y,w,h
product,,客製瓶身烤花,draft,,,,,,,,,
variant,UUID-123,,,"SKU-RED","紅色 1組",,,,,,
scenario_pricing,UUID-123,,,,"",blank,fixed,1950000,,,
editor_area,UUID-123,,,,,,,,"bottle_A1",RULESET-UUID,120,80,600,900

7. 錯誤碼表（Import / Validation）
Code	說明
IMP-ROW-REQUIRED	必填欄位缺失
IMP-INVALID-ENUM	Enum 值錯誤
IMP-DUPLICATE-SKU	SKU 重複
IMP-INVALID-TIERS	價格階梯錯誤
IMP-INVALID-GEOMETRY	編輯區域尺寸錯誤
IMP-ID-NOT-FOUND	關聯 ID 不存在
8. 前端欄位映射 UI（概念）
{
  sourceColumn: "unit_price",
  targetPath: "scenario.unit_price",
  transform: ["to_number"],
  requiredWhen: {
    pricing_model: "fixed"
  }
}

9. 訂單模組（簡述）

訂單應包含：

情境（blank/sample/bulk）

最終 render 檔案

製程狀態（待確認 / 生產中 / 已完成）

客服備註

10. 客服中心

聯絡表格

關聯會員 / 訂單

狀態流轉（open / processing / closed）

11. 基本設定

運費規則

稅金 / 幣別（未來）

12. 帳號管理

使用者

角色（Admin / Ops / CS）

權限（Module / Action 級）

13. 版本與迭代原則

所有規則與模板需版本化

匯入必須可回溯

商品 active 前必須通過自動校驗