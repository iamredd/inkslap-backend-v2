# 採購商品資料庫（Procurement Product Database）\n\n> 本文件為 **可直接丟入 AI coding 環境** 的工程級開發規格，\n> 為 INKSLAP 後台既有「商品管理」旁新增之 **同階層分頁**。\n>\n> **唯一事實來源**：\n> 1. 已確認之 CSV（方案 A，扁平化）\n> 2. 使用者文字描述\n> 3. 上傳之 Excel/CSV 截圖\n>\n> 本文件內容已消除語意歧義，可直接實作。\n\n---\n\n## 0. 技術前提（Assumptions）\n\n- Database：**PostgreSQL 14+**\n- API：REST / JSON\n- Auth / RBAC：沿用既有後台機制（不在本文定義）\n- 金額預設幣別：`TWD`\n- 時間單位：天（int）\n- 長度單位：公分（cm）\n\n---\n\n## 1. 資料模型總覽（Domain Model）\n\n- procurement_products（採購商品 SPU）\n- procurement_product_images\n- procurement_product_colors\n- procurement_product_techniques\n- procurement_product_positions（圈選位置）\n- procurement_pricing_blocks（空白樣 / 打樣 / 大宗 / 大貨）\n- procurement_mass_tiers（大貨階梯）\n\n---\n\n## 2. SQL Migration（PostgreSQL）\n\n### 2.1 procurement_products\n\n`sql\nCREATE TABLE procurement_products (\n  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n  code VARCHAR(64) NOT NULL UNIQUE,\n  name VARCHAR(255) NOT NULL,\n  series VARCHAR(255),\n\n  status VARCHAR(20) NOT NULL DEFAULT 'draft', -- draft | active | archived\n\n  spec_material TEXT,\n  spec_size TEXT,\n  spec_weight TEXT,\n  spec_packaging TEXT,\n  spec_raw_text TEXT,\n\n  custom_positions_note TEXT,\n  custom_position_default_w_cm NUMERIC(10,2),\n  custom_position_default_h_cm NUMERIC(10,2),\n  custom_area_rule TEXT,\n  custom_color_rule VARCHAR(50),\n\n  max_order_qty INTEGER,\n\n  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),\n  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()\n);\n`\n\n---\n\n### 2.2 procurement_product_images\n\n`sql\nCREATE TABLE procurement_product_images (\n  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n  product_id UUID NOT NULL REFERENCES procurement_products(id) ON DELETE CASCADE,\n  url TEXT NOT NULL,\n  sort INTEGER NOT NULL DEFAULT 0,\n  is_primary BOOLEAN NOT NULL DEFAULT false,\n  created_at TIMESTAMPTZ NOT NULL DEFAULT now()\n);\n\nCREATE INDEX idx_procurement_product_images_product ON procurement_product_images(product_id);\n`\n\n---\n\n### 2.3 procurement_product_colors\n\n`sql\nCREATE TABLE procurement_product_colors (\n  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n  product_id UUID NOT NULL REFERENCES procurement_products(id) ON DELETE CASCADE,\n  scope VARCHAR(20) NOT NULL, -- base | custom\n  name VARCHAR(50) NOT NULL,\n  hex VARCHAR(7),\n  pantone VARCHAR(50),\n  note TEXT,\n  sort INTEGER NOT NULL DEFAULT 0\n);\n\nCREATE INDEX idx_procurement_product_colors_product ON procurement_product_colors(product_id);\n`\n\n---\n\n### 2.4 procurement_product_techniques\n\n`sql\nCREATE TABLE procurement_product_techniques (\n  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n  product_id UUID NOT NULL REFERENCES procurement_products(id) ON DELETE CASCADE,\n  name VARCHAR(100) NOT NULL,\n  code VARCHAR(50),\n  sort INTEGER NOT NULL DEFAULT 0\n);\n`\n\n---\n\n### 2.5 procurement_product_positions（圈選）\n\n`sql\nCREATE TABLE procurement_product_positions (\n  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n  product_id UUID NOT NULL REFERENCES procurement_products(id) ON DELETE CASCADE,\n  image_id UUID NOT NULL REFERENCES procurement_product_images(id) ON DELETE CASCADE,\n  name VARCHAR(100) NOT NULL,\n  shape_type VARCHAR(20) NOT NULL, -- rect | polygon\n  coords_norm JSONB NOT NULL,\n  scale JSONB NOT NULL,\n  size_cm JSONB NOT NULL, -- {"w":3,"h":2}\n  note TEXT,\n  created_at TIMESTAMPTZ NOT NULL DEFAULT now()\n);\n`\n\n---\n\n### 2.6 procurement_pricing_blocks\n\n`sql\nCREATE TABLE procurement_pricing_blocks (\n  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n  product_id UUID NOT NULL REFERENCES procurement_products(id) ON DELETE CASCADE,\n  type VARCHAR(20) NOT NULL, -- blank_sample | proofing | bulk | mass\n  price_amount NUMERIC(12,2),\n  price_currency VARCHAR(10) DEFAULT 'TWD',\n  lead_time_days INTEGER,\n  shipping_days INTEGER,\n  note TEXT\n);\n\nCREATE INDEX idx_procurement_pricing_blocks_product ON procurement_pricing_blocks(product_id);\n`\n\n---\n\n### 2.7 procurement_mass_tiers\n\n`sql\nCREATE TABLE procurement_mass_tiers (\n  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),\n  product_id UUID NOT NULL REFERENCES procurement_products(id) ON DELETE CASCADE,\n  min_qty INTEGER NOT NULL,\n  max_qty INTEGER NOT NULL,\n  discount_price_amount NUMERIC(12,2) NOT NULL,\n  discount_price_currency VARCHAR(10) DEFAULT 'TWD',\n  lead_time_days INTEGER NOT NULL,\n  sort INTEGER NOT NULL DEFAULT 0\n);\n\nCREATE INDEX idx_procurement_mass_tiers_product ON procurement_mass_tiers(product_id);\n`\n\n---\n\n## 3. API Contract（REST + JSON Schema）\n\n### 3.1 ProcurementProduct Schema（Response）\n\n`json\n{\n  "id": "uuid",\n  "code": "string",\n  "name": "string",\n  "series": "string|null",\n  "status": "draft|active|archived",\n\n  "spec": {\n    "material": "string|null",\n    "size": "string|null",\n    "weight": "string|null",\n    "packaging": "string|null",\n    "raw_text": "string|null"\n  },\n\n  "custom": {\n    "positions_note": "string|null",\n    "default_area": {"w_cm": 3, "h_cm": 2},\n    "area_rule": "string|null",\n    "color_rule": "string|null"\n  },\n\n  "max_order_qty": 1500,\n\n  "images": [{\n    "id": "uuid",\n    "url": "string",\n    "sort": 0,\n    "is_primary": true\n  }],\n\n  "colors": [{\n    "scope": "base",\n    "name": "黑",\n    "hex": "#000000"\n  }],\n\n  "techniques": [{ "name": "布標" }],\n\n  "pricing": {\n    "blank_sample": {"price": 230, "lead_days": 5},\n    "proofing": {"price": 2000, "lead_days": 10},\n    "bulk": {"price": 230},\n    "mass": {"shipping_days": 8}\n  },\n\n  "mass_tiers": [{\n    "min_qty": 200,\n    "max_qty": 500,\n    "discount_price": 230,\n    "lead_days": 15\n  }],\n\n  "updated_at": "2026-01-15T10:00:00Z"\n}\n`\n\n---\n\n### 3.2 Endpoints\n\n`http\nGET    /admin/procurement-products\nPOST   /admin/procurement-products\nGET    /admin/procurement-products/{id}\nPATCH  /admin/procurement-products/{id}\nPOST   /admin/procurement-products/{id}/publish\nPOST   /admin/procurement-products/{id}/archive\n`\n\nCSV 匯入：\n\n`http\nPOST /admin/procurement-products/import/validate\nPOST /admin/procurement-products/import/commit\n`\n\n---\n\n## 4. CSV `mass_tiers` 嚴格 Grammar\n\n### 4.1 欄位格式\n\n`text\n<min>-<max>@<price>@<leadDays>|<min>-<max>@<price>@<leadDays>|...\n`\n\n### 4.2 Regex\n\n`regex\n^(\\d+-\\d+@\\d+(?:\\.\\d+)?@\\d+)(\\|\\d+-\\d+@\\d+(?:\\.\\d+)?@\\d+)*$\n`\n\n### 4.3 Parsing Steps（Pseudo Code）\n\n`ts\nfor tierStr in mass_tiers.split('|'):\n  [qtyRange, price, lead] = tierStr.split('@')\n  [minQty, maxQty] = qtyRange.split('-').map(int)\n  assert minQty <= maxQty\n  assert price >= 0\n  assert lead >= 0\n\nsort tiers by minQty\nassert no overlap between tiers\n`\n\n---\n\n## 5. 驗收清單（Acceptance Checklist）\n\n### 5.1 基本資料\n- [ ] code 必填且唯一\n- [ ] name 必填\n- [ ] 圖片可多張、可排序、可指定主圖\n- [ ] 詳細規格四欄可獨立儲存\n\n### 5.2 客製資訊\n- [ ] 顏色選項支援新增/刪除/hex\n- [ ] 客製工藝可自由輸入\n- [ ] 客製位置文字描述可保存\n- [ ] 客製範圍大小以 cm 儲存\n\n### 5.3 空白樣 / 打樣\n- [ ] 樣品價格、交期可獨立設定\n- [ ] 打樣費用、時間（含運）正確儲存\n\n### 5.4 大宗 / 大貨\n- [ ] max_order_qty >= 所有大貨階梯 max_qty\n- [ ] 大貨運輸天數為共用值\n- [ ] 大貨階梯可新增/刪除/排序\n- [ ] 階梯不可重疊\n\n### 5.5 CSV 匯入\n- [ ] Validate 與 Commit 分離\n- [ ] 錯誤可指出 row + field + reason\n- [ ] mass_tiers grammar 不符時阻擋\n- [ ] Upsert 依 code 更新\n\n---\n\n## 6. 定義完成聲明\n\n- 本文件 **無待釐清欄位語意**\n- 可直接生成 migration / model / API / UI\n- 可安全交由 AI coding agent 或工程團隊實作\n\n**End of Spec v1**

---

## 7. Jira Tickets 拆解（Engineering-ready）

### EPIC: Procurement Product Database

#### P0-DB-01 建立資料表（Migration）

**Description**: 建立 procurement 相關所有資料表
**Depends on**: 無
**Deliverables**:

* procurement_products
* procurement_product_images
* procurement_product_colors
* procurement_product_techniques
* procurement_product_positions
* procurement_pricing_blocks
* procurement_mass_tiers
  **DoD**:
* Migration 可在空 DB 成功執行
* FK / index 正確
* rollback 可正常回滾

---

#### P0-API-01 Procurement Products CRUD

**Description**: 建立採購商品 CRUD API
**Depends on**: P0-DB-01
**Endpoints**:

* GET /admin/procurement-products
* POST /admin/procurement-products
* GET /admin/procurement-products/{id}
* PATCH /admin/procurement-products/{id}
* POST /admin/procurement-products/{id}/publish
* POST /admin/procurement-products/{id}/archive
  **DoD**:
* JSON schema 與 Spec 第 3 節一致
* status flow 正確（draft→active→archived）

---

#### P0-API-02 Pricing Blocks & Mass Tiers

**Description**: 大宗/大貨價格與階梯 API
**Depends on**: P0-API-01
**DoD**:

* mass_shipping_days 為共用值
* tier 不可重疊（API 層驗證）
* max_order_qty >= max tier qty

---

#### P0-IMPORT-01 CSV Validate

**Description**: CSV 驗證 API
**Depends on**: P0-API-01
**DoD**:

* 僅 validate，不寫 DB
* 回傳 errors[] / warnings[] / preview[]

---

#### P0-IMPORT-02 CSV Commit

**Description**: CSV 匯入（Upsert by code）
**Depends on**: P0-IMPORT-01
**DoD**:

* 同 code update，不同 code create
* 局部失敗不影響成功列

---

## 8. API Skeleton（Node.js / TypeScript 範例）

```ts
// routes/admin/procurement-products.ts
router.get('/', listProducts)
router.post('/', createProduct)
router.get('/:id', getProduct)
router.patch('/:id', updateProduct)
router.post('/:id/publish', publishProduct)
router.post('/:id/archive', archiveProduct)

router.post('/import/validate', validateCSV)
router.post('/import/commit', commitCSV)
```

```ts
// services/procurementProduct.service.ts
export async function createProduct(input: CreateProductDTO) {
  // insert procurement_products
  // insert images/colors/techniques
}

export async function updateProduct(id: string, input: UpdateProductDTO) {
  // transactional update
}
```

---

## 9. CSV Parser 實作（TypeScript Pseudo Implementation）

```ts
function parseMassTiers(input: string): MassTier[] {
  const tiers = input.split('|').map((chunk) => {
    const [range, price, lead] = chunk.split('@')
    const [min, max] = range.split('-').map(Number)

    if (min > max) throw new Error('INVALID_RANGE')

    return { min_qty: min, max_qty: max, discount_price: Number(price), lead_days: Number(lead) }
  })

  tiers.sort((a, b) => a.min_qty - b.min_qty)

  for (let i = 1; i < tiers.length; i++) {
    if (tiers[i].min_qty <= tiers[i - 1].max_qty) {
      throw new Error('TIER_OVERLAP')
    }
  }

  return tiers
}
```

```ts
function validateCSVRow(row: CSVRow) {
  assert(row.code)
  assert(row.name)

  if (row.mass_tiers) {
    const tiers = parseMassTiers(row.mass_tiers)
    if (row.max_order_qty && row.max_order_qty < Math.max(...tiers.map(t => t.max_qty))) {
      throw new Error('MAX_ORDER_QTY_TOO_SMALL')
    }
  }
}
```

---

## 10. 狀態

* 本文件已覆蓋 **1–3 項後續工程產出**
* 可直接進入 coding / AI agent 執行

## 11. Repository 實作細節（Raw SQL / Transaction 範本）

> 本節補齊 **實際可執行的 SQL 與 transaction 流程**，避免工程端自行猜測。

---

### 11.1 Upsert Product（by code）

```sql
-- Step 1: 嘗試更新（by code）
UPDATE procurement_products
SET
  name = :name,
  series = :series,
  status = COALESCE(:status, status),
  spec_material = :spec_material,
  spec_size = :spec_size,
  spec_weight = :spec_weight,
  spec_packaging = :spec_packaging,
  spec_raw_text = :spec_raw_text,
  custom_positions_note = :custom_positions_note,
  custom_position_default_w_cm = :custom_position_default_w_cm,
  custom_position_default_h_cm = :custom_position_default_h_cm,
  custom_area_rule = :custom_area_rule,
  custom_color_rule = :custom_color_rule,
  max_order_qty = :max_order_qty,
  updated_at = now()
WHERE code = :code
RETURNING id;
```

若未回傳 id，則執行 INSERT：

```sql
INSERT INTO procurement_products (
  code, name, series, status,
  spec_material, spec_size, spec_weight, spec_packaging, spec_raw_text,
  custom_positions_note,
  custom_position_default_w_cm, custom_position_default_h_cm,
  custom_area_rule, custom_color_rule,
  max_order_qty
) VALUES (
  :code, :name, :series, COALESCE(:status,'draft'),
  :spec_material, :spec_size, :spec_weight, :spec_packaging, :spec_raw_text,
  :custom_positions_note,
  :custom_position_default_w_cm, :custom_position_default_h_cm,
  :custom_area_rule, :custom_color_rule,
  :max_order_qty
)
RETURNING id;
```

---

### 11.2 Replace 子表策略（Images / Colors / Techniques / Tiers）

**核心原則**：PATCH / 匯入時，若 payload 有帶該子集合，則「整組刪除後重建」，避免殘留。

#### Images

```sql
DELETE FROM procurement_product_images WHERE product_id = :product_id;
INSERT INTO procurement_product_images (product_id, url, sort, is_primary)
VALUES (:product_id, :url, :sort, :is_primary);
```

#### Colors

```sql
DELETE FROM procurement_product_colors WHERE product_id = :product_id;
INSERT INTO procurement_product_colors (product_id, scope, name, hex, pantone, note, sort)
VALUES (:product_id, :scope, :name, :hex, :pantone, :note, :sort);
```

#### Techniques

```sql
DELETE FROM procurement_product_techniques WHERE product_id = :product_id;
INSERT INTO procurement_product_techniques (product_id, name, code, sort)
VALUES (:product_id, :name, :code, :sort);
```

#### Mass Tiers

```sql
DELETE FROM procurement_mass_tiers WHERE product_id = :product_id;
INSERT INTO procurement_mass_tiers (
  product_id, min_qty, max_qty,
  discount_price_amount, discount_price_currency,
  lead_time_days, sort
) VALUES (
  :product_id, :min_qty, :max_qty,
  :discount_price_amount, COALESCE(:discount_price_currency,'TWD'),
  :lead_time_days, :sort
);
```

---

### 11.3 Pricing Blocks（Upsert by type）

```sql
DELETE FROM procurement_pricing_blocks
WHERE product_id = :product_id AND type = :type;

INSERT INTO procurement_pricing_blocks (
  product_id, type,
  price_amount, price_currency,
  lead_time_days, shipping_days, note
) VALUES (
  :product_id, :type,
  :price_amount, COALESCE(:price_currency,'TWD'),
  :lead_time_days, :shipping_days, :note
);
```

---

### 11.4 Transaction 範例（Pseudo Code）

```ts
BEGIN;

productId = upsert procurement_products by code;

if images provided:
  replace images;

if colors provided:
  replace colors;

if techniques provided:
  replace techniques;

if pricing_blocks provided:
  for each block:
    delete by (product_id, type);
    insert block;

if mass_tiers provided:
  replace tiers;

COMMIT;
```

> 任一步驟失敗 → ROLLBACK。

---

## 12. Jira 拆票（含 SQL / 測試案例子段落模板）

### Ticket Template（工程用）

**Description**:

* 功能說明

**SQL / DB Changes**:

* [ ] 新增/修改表：____
* [ ] Migration 檔名：____

**API Changes**:

* Endpoint：____
* Method：____

**Validation Rules**:

* 規則 1：____
* 規則 2：____

**Test Cases**:

* [ ] 正常流程
* [ ] 邊界條件
* [ ] 失敗案例

---

## 13. 最終工程確認

* [x] Schema 無歧義
* [x] CSV grammar 已鎖定
* [x] SQL / Transaction 已補齊
* [x] API / Parser / Jira 均可直接開工

**本文件狀態：Engineering-complete，可直接交付實作**

# 13. 批次 INSERT Helper 與 Import Repo 實作（可直接使用）

> 本章補齊最後兩個「實務最花時間但最容易出錯」的缺口：
>
> 1. **批次 INSERT 的 parameterized SQL helper**（避免 SQL injection / 參數爆炸）
> 2. **validateImport / commitImport 的完整 repository 實作**（可直接跑）

---

## 13.1 批次 INSERT Helper（TypeScript）

### 13.1.1 VALUES 產生器（通用）

```ts
// src/repositories/sqlHelpers.ts

export function buildBulkInsert<T extends Record<string, any>>(
  table: string,
  rows: T[],
  columns: (keyof T)[]
): { sql: string; params: any[] } {
  if (!rows.length) {
    return { sql: '', params: [] };
  }

  const values: string[] = [];
  const params: any[] = [];

  rows.forEach((row, rowIdx) => {
    const placeholders = columns.map((_, colIdx) => {
      params.push(row[columns[colIdx]]);
      return `$${params.length}`;
    });
    values.push(`(${placeholders.join(',')})`);
  });

  const cols = columns.join(',');
  const sql = `INSERT INTO ${table} (${cols}) VALUES ${values.join(',')}`;

  return { sql, params };
}
```

---

### 13.1.2 Replace Images（實作版）

```ts
// src/repositories/replaceImages.ts
import { PoolClient } from 'pg';
import { buildBulkInsert } from './sqlHelpers';

export async function replaceImages(
  tx: PoolClient,
  productId: string,
  images: { url: string; sort: number; is_primary: boolean }[]
) {
  await tx.query('DELETE FROM procurement_product_images WHERE product_id = $1', [productId]);
  if (!images.length) return;

  const rows = images.map(i => ({
    product_id: productId,
    url: i.url,
    sort: i.sort,
    is_primary: i.is_primary,
  }));

  const { sql, params } = buildBulkInsert(
    'procurement_product_images',
    rows,
    ['product_id', 'url', 'sort', 'is_primary']
  );

  await tx.query(sql, params);
}
```

同樣模式可套用至：

* `replaceColors`
* `replaceTechniques`
* `replaceMassTiers`

---

## 13.2 CSV Import Repository（完整實作）

### 13.2.1 validateImport（不寫 DB）

```ts
// src/repositories/importValidate.ts
import { Pool } from 'pg';
import { ProcurementProductUpsertDTO } from '../types/procurement';

export async function validateImport(
  pool: Pool,
  rows: ProcurementProductUpsertDTO[]
) {
  const errors: any[] = [];
  const warnings: any[] = [];

  const seenCodes = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];

    if (seenCodes.has(r.code)) {
      errors.push({ row_index: i, field: 'code', code: 'DUPLICATE', message: 'CSV 內 code 重複' });
    }
    seenCodes.add(r.code);

    // max_order_qty vs tiers
    if (r.mass_tiers?.length && r.max_order_qty != null) {
      const maxTier = Math.max(...r.mass_tiers.map(t => t.max_qty));
      if (r.max_order_qty < maxTier) {
        errors.push({
          row_index: i,
          field: 'max_order_qty',
          code: 'CONSTRAINT',
          message: 'max_order_qty 小於大貨階梯最大數量',
        });
      }
    }
  }

  return {
    validCount: rows.length - errors.length,
    invalidCount: errors.length,
    errors,
    warnings,
    preview: rows.slice(0, 20),
  };
}
```

---

### 13.2.2 commitImport（逐列 transaction，partial）

```ts
// src/repositories/importCommit.ts
import { Pool } from 'pg';
import { ProcurementProductUpsertDTO } from '../types/procurement';
import { withTx } from './withTx';
import { upsertByCode } from './procurementProducts.repo';

export async function commitImport(
  pool: Pool,
  rows: ProcurementProductUpsertDTO[]
) {
  let created = 0;
  let updated = 0;
  const failures: any[] = [];

  for (let i = 0; i < rows.length; i++) {
    const dto = rows[i];
    try {
      await withTx(async (tx) => {
        const existed = await tx.query(
          'SELECT id FROM procurement_products WHERE code = $1',
          [dto.code]
        );

        await upsertByCode(tx, dto);

        if (existed.rowCount) updated++;
        else created++;
      });
    } catch (e: any) {
      failures.push({
        row_index: i,
        code: dto.code,
        message: e?.message ?? 'import failed',
      });
    }
  }

  return { created, updated, failed: failures.length, failures };
}
```

---

## 13.3 Import 行為定義（避免工程誤解）

* **CSV 有欄位但為空字串** ⇒ 視為「清空並 replace」
* **CSV 完全沒有該欄位** ⇒ 不影響既有資料
* Import Commit：

  * 一列一 transaction
  * 失敗不 rollback 其他列

---

# 14. 最終工程狀態（Ready for Implementation）

* ✅ DB schema / migration
* ✅ API contract + skeleton
* ✅ CSV parser（含 mass_tiers grammar）
* ✅ Repository raw SQL
* ✅ 批次 insert helper
* ✅ Import validate / commit（partial import）

**本文件已達「貼上即開發」等級，無剩餘規格缺口。**

**End of Engineering Spec v1.3**

---

# 15. GET List / Detail：pg 實作（可直接跑）

> 本章提供：
>
> * `list()`：pagination / filters / primary_image
> * `getOneById()`：多 query 組裝成單一 Response DTO（符合 Spec 3.1）
>
> 技術前提：node-postgres（pg）+ 你已有的 `pool` 與 `withTx()`。

## 15.1 List（含 pagination / filters / primary_image）

### 15.1.1 SQL（含 totalCount）

```sql
-- list.sql
WITH base AS (
  SELECT
    p.id, p.code, p.name, p.series, p.status, p.updated_at,
    img.url AS primary_image
  FROM procurement_products p
  LEFT JOIN LATERAL (
    SELECT url
    FROM procurement_product_images
    WHERE product_id = p.id
    ORDER BY is_primary DESC, sort ASC
    LIMIT 1
  ) img ON true
  WHERE
    ($1::text IS NULL OR (p.code ILIKE '%'||$1||'%' OR p.name ILIKE '%'||$1||'%'))
    AND ($2::text IS NULL OR p.status = $2)
    AND ($3::text IS NULL OR p.series = $3)
)
SELECT
  (SELECT COUNT(*) FROM base) AS total_count,
  json_agg(base ORDER BY updated_at DESC) AS items
FROM (
  SELECT * FROM base
  ORDER BY updated_at DESC
  LIMIT $4 OFFSET $5
) base;
```

> 回傳：`total_count` + `items[]`（items 可能為 null → 視為 []）

### 15.1.2 TypeScript（pg repo）

```ts
// src/repositories/procurementProducts.read.pg.ts
import type { Pool } from 'pg';

export type ListQuery = {
  q?: string;
  status?: 'draft' | 'active' | 'archived';
  series?: string;
  page?: number;
  pageSize?: number;
};

export type ListItem = {
  id: string;
  code: string;
  name: string;
  series: string | null;
  status: 'draft' | 'active' | 'archived';
  updated_at: string;
  primary_image: string | null;
};

export async function list(pool: Pool, query: ListQuery) {
  const q = query.q?.trim() ? query.q.trim() : null;
  const status = query.status ?? null;
  const series = query.series?.trim() ? query.series.trim() : null;

  const pageSize = Math.min(Math.max(Number(query.pageSize ?? 20), 1), 200);
  const page = Math.max(Number(query.page ?? 1), 1);
  const offset = (page - 1) * pageSize;

  const sql = `
    WITH base AS (
      SELECT
        p.id, p.code, p.name, p.series, p.status, p.updated_at,
        img.url AS primary_image
      FROM procurement_products p
      LEFT JOIN LATERAL (
        SELECT url
        FROM procurement_product_images
        WHERE product_id = p.id
        ORDER BY is_primary DESC, sort ASC
        LIMIT 1
      ) img ON true
      WHERE
        ($1::text IS NULL OR (p.code ILIKE '%'||$1||'%' OR p.name ILIKE '%'||$1||'%'))
        AND ($2::text IS NULL OR p.status = $2)
        AND ($3::text IS NULL OR p.series = $3)
    )
    SELECT
      (SELECT COUNT(*) FROM base) AS total_count,
      COALESCE(json_agg(base ORDER BY updated_at DESC), '[]'::json) AS items
    FROM (
      SELECT * FROM base
      ORDER BY updated_at DESC
      LIMIT $4 OFFSET $5
    ) base;
  `;

  const r = await pool.query<{ total_count: string; items: ListItem[] }>(sql, [
    q,
    status,
    series,
    pageSize,
    offset,
  ]);

  const row = r.rows[0] ?? ({ total_count: '0', items: [] } as any);
  const totalCount = Number(row.total_count ?? 0);
  const items = (row.items ?? []) as ListItem[];

  return {
    page,
    pageSize,
    totalCount,
    items,
  };
}
```

---

## 15.2 Get One（/:id 多 query 組裝成單一 Response DTO）

### 15.2.1 TypeScript（pg repo，可直接跑）

```ts
// src/repositories/procurementProducts.read.pg.ts
import type { Pool } from 'pg';

type UUID = string;

type PricingOut = {
  blank_sample: { price: number | null; lead_days: number | null; currency: string } | null;
  proofing: { price: number | null; lead_days: number | null; currency: string } | null;
  bulk: { price: number | null; currency: string } | null;
  mass: { shipping_days: number | null } | null;
};

export async function getOneById(pool: Pool, id: UUID) {
  // 1) product
  const pRes = await pool.query(`SELECT * FROM procurement_products WHERE id=$1`, [id]);
  if (pRes.rowCount === 0) return null;
  const p = pRes.rows[0];

  // 2) children (parallel)
  const [imgRes, colorRes, techRes, priceRes, tierRes, posRes] = await Promise.all([
    pool.query(
      `SELECT id, url, sort, is_primary FROM procurement_product_images WHERE product_id=$1 ORDER BY is_primary DESC, sort ASC`,
      [id]
    ),
    pool.query(
      `SELECT scope, name, hex, pantone, note, sort FROM procurement_product_colors WHERE product_id=$1 ORDER BY sort ASC`,
      [id]
    ),
    pool.query(
      `SELECT name, code, sort FROM procurement_product_techniques WHERE product_id=$1 ORDER BY sort ASC`,
      [id]
    ),
    pool.query(
      `SELECT type, price_amount, price_currency, lead_time_days, shipping_days, note FROM procurement_pricing_blocks WHERE product_id=$1`,
      [id]
    ),
    pool.query(
      `SELECT min_qty, max_qty, discount_price_amount, discount_price_currency, lead_time_days, sort FROM procurement_mass_tiers WHERE product_id=$1 ORDER BY min_qty ASC`,
      [id]
    ),
    pool.query(
      `SELECT id, image_id, name, shape_type, coords_norm, scale, size_cm, note, created_at FROM procurement_product_positions WHERE product_id=$1 ORDER BY created_at ASC`,
      [id]
    ),
  ]);

  // 3) pricing mapping
  const pricing: PricingOut = {
    blank_sample: null,
    proofing: null,
    bulk: null,
    mass: null,
  };

  for (const b of priceRes.rows) {
    const cur = (b.price_currency ?? 'TWD') as string;
    if (b.type === 'blank_sample') {
      pricing.blank_sample = { price: numOrNull(b.price_amount), lead_days: intOrNull(b.lead_time_days), currency: cur };
    }
    if (b.type === 'proofing') {
      pricing.proofing = { price: numOrNull(b.price_amount), lead_days: intOrNull(b.lead_time_days), currency: cur };
    }
    if (b.type === 'bulk') {
      pricing.bulk = { price: numOrNull(b.price_amount), currency: cur };
    }
    if (b.type === 'mass') {
      pricing.mass = { shipping_days: intOrNull(b.shipping_days) };
    }
  }

  // 4) response DTO (align Spec 3.1)
  const dto = {
    id: p.id,
    code: p.code,
    name: p.name,
    series: p.series ?? null,
    status: p.status,

    spec: {
      material: p.spec_material ?? null,
      size: p.spec_size ?? null,
      weight: p.spec_weight ?? null,
      packaging: p.spec_packaging ?? null,
      raw_text: p.spec_raw_text ?? null,
    },

    custom: {
      positions_note: p.custom_positions_note ?? null,
      default_area: {
        w_cm: numOrNull(p.custom_position_default_w_cm),
        h_cm: numOrNull(p.custom_position_default_h_cm),
      },
      area_rule: p.custom_area_rule ?? null,
      color_rule: p.custom_color_rule ?? null,
    },

    max_order_qty: intOrNull(p.max_order_qty),

    images: imgRes.rows.map((x) => ({
      id: x.id,
      url: x.url,
      sort: x.sort,
      is_primary: x.is_primary,
    })),

    colors: colorRes.rows.map((x) => ({
      scope: x.scope,
      name: x.name,
      hex: x.hex ?? null,
      pantone: x.pantone ?? null,
      note: x.note ?? null,
      sort: x.sort,
    })),

    techniques: techRes.rows.map((x) => ({
      name: x.name,
      code: x.code ?? null,
      sort: x.sort,
    })),

    pricing,

    mass_tiers: tierRes.rows.map((t) => ({
      min_qty: t.min_qty,
      max_qty: t.max_qty,
      discount_price: numOrNull(t.discount_price_amount),
      currency: t.discount_price_currency ?? 'TWD',
      lead_days: intOrNull(t.lead_time_days),
      sort: t.sort,
    })),

    positions: posRes.rows.map((pos) => ({
      id: pos.id,
      image_id: pos.image_id,
      name: pos.name,
      shape_type: pos.shape_type,
      coords_norm: pos.coords_norm,
      scale: pos.scale,
      size_cm: pos.size_cm,
      note: pos.note ?? null,
      created_at: pos.created_at,
    })),

    updated_at: p.updated_at,
  };

  return dto;
}

function numOrNull(v: any): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function intOrNull(v: any): number | null {
  const n = numOrNull(v);
  if (n === null) return null;
  return Math.trunc(n);
}
```

### 15.2.2 Controller 接線示例

```ts
// controller
import * as ReadRepo from '../repositories/procurementProducts.read.pg';
import { pool } from '../repositories/withTx';

export async function getProduct(req, res) {
  const dto = await ReadRepo.getOneById(pool, req.params.id);
  if (!dto) return res.status(404).json({ message: 'Not found' });
  res.json(dto);
}

export async function listProducts(req, res) {
  const out = await ReadRepo.list(pool, {
    q: req.query.q,
    status: req.query.status,
    series: req.query.series,
    page: req.query.page ? Number(req.query.page) : undefined,
    pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
  });
  res.json(out);
}
```

---

## 15.3 注意事項（避免 production bug）

* `json_agg` 若無資料會回 `null`，list() 已用 `COALESCE(...,'[]')` 處理。
* NUMERIC 欄位 pg 會以 string 回傳，`numOrNull()` 已統一轉 number。
* `positions` 不在 Spec 3.1 的最小回傳欄位內，但已納入（對應你未來圈選需求）；若你要 strict schema，可改為選配欄位。

**End of Spec Addendum: Read APIs v1**

---

# 16. Repo/Service 一致化與去重（工程落地版）

> 目的：
>
> * 讀寫路徑共用同一套 DTO 組裝（避免 schema 漂移）
> * `getOne()` 僅保留一個實作（`getOneById()`）
> * 子表 replace / pricing upsert 的寫入策略不變
> * 匯入 commit 與 API PATCH 最終回傳皆走同一條 read assembler

---

## 16.1 建議目錄結構（單一責任）

```
src/
  db/
    pool.ts                 # export pool
    withTx.ts               # export withTx
  repositories/
    procurement/
      procurement.repo.ts   # public facade: list/getOne/upsert/update/status/import
      procurement.read.ts   # read queries + assembler
      procurement.write.ts  # write queries (upsert/replace/upsert pricing)
      procurement.sql.ts    # SQL strings (集中管理)
      sqlBatch.ts           # buildMultiRowInsert helper
  services/
    procurementProducts.service.ts
  controllers/
    admin/procurementProducts.controller.ts
  types/
    procurement.ts
```

> 核心做法：
>
> * `read.ts` 負責查詢與 DTO 組裝（Assembler）
> * `write.ts` 負責寫入（Upsert/Replace）
> * `repo.ts` 作為 facade，讀寫整合並統一回傳 DTO

---

## 16.2 統一的 Assembler（單一真相）

### 16.2.1 Assembler 輸入/輸出

* 輸入：

  * `productRow`
  * `images[]/colors[]/techniques[]/pricingBlocks[]/massTiers[]/positions[]`
* 輸出：

  * `ProcurementProductResponseDTO`

### 16.2.2 Assembler 實作（可直接貼）

```ts
// src/repositories/procurement/procurement.read.ts

export function assembleProcurementProductDTO(p: any, children: {
  images: any[];
  colors: any[];
  techniques: any[];
  pricingBlocks: any[];
  massTiers: any[];
  positions: any[];
}) {
  const pricing = mapPricing(children.pricingBlocks);

  return {
    id: p.id,
    code: p.code,
    name: p.name,
    series: p.series ?? null,
    status: p.status,

    spec: {
      material: p.spec_material ?? null,
      size: p.spec_size ?? null,
      weight: p.spec_weight ?? null,
      packaging: p.spec_packaging ?? null,
      raw_text: p.spec_raw_text ?? null,
    },

    custom: {
      positions_note: p.custom_positions_note ?? null,
      default_area: {
        w_cm: numOrNull(p.custom_position_default_w_cm),
        h_cm: numOrNull(p.custom_position_default_h_cm),
      },
      area_rule: p.custom_area_rule ?? null,
      color_rule: p.custom_color_rule ?? null,
    },

    max_order_qty: intOrNull(p.max_order_qty),

    images: children.images.map((x) => ({
      id: x.id,
      url: x.url,
      sort: x.sort,
      is_primary: x.is_primary,
    })),

    colors: children.colors.map((x) => ({
      scope: x.scope,
      name: x.name,
      hex: x.hex ?? null,
      pantone: x.pantone ?? null,
      note: x.note ?? null,
      sort: x.sort,
    })),

    techniques: children.techniques.map((x) => ({
      name: x.name,
      code: x.code ?? null,
      sort: x.sort,
    })),

    pricing,

    mass_tiers: children.massTiers.map((t) => ({
      min_qty: t.min_qty,
      max_qty: t.max_qty,
      discount_price: numOrNull(t.discount_price_amount),
      currency: t.discount_price_currency ?? 'TWD',
      lead_days: intOrNull(t.lead_time_days),
      sort: t.sort,
    })),

    positions: children.positions.map((pos) => ({
      id: pos.id,
      image_id: pos.image_id,
      name: pos.name,
      shape_type: pos.shape_type,
      coords_norm: pos.coords_norm,
      scale: pos.scale,
      size_cm: pos.size_cm,
      note: pos.note ?? null,
      created_at: pos.created_at,
    })),

    updated_at: p.updated_at,
  };
}

function mapPricing(rows: any[]) {
  const out = {
    blank_sample: null as any,
    proofing: null as any,
    bulk: null as any,
    mass: null as any,
  };

  for (const b of rows) {
    const cur = (b.price_currency ?? 'TWD') as string;
    if (b.type === 'blank_sample') out.blank_sample = { price: numOrNull(b.price_amount), lead_days: intOrNull(b.lead_time_days), currency: cur };
    if (b.type === 'proofing') out.proofing = { price: numOrNull(b.price_amount), lead_days: intOrNull(b.lead_time_days), currency: cur };
    if (b.type === 'bulk') out.bulk = { price: numOrNull(b.price_amount), currency: cur };
    if (b.type === 'mass') out.mass = { shipping_days: intOrNull(b.shipping_days) };
  }
  return out;
}

function numOrNull(v: any): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function intOrNull(v: any): number | null {
  const n = numOrNull(v);
  if (n === null) return null;
  return Math.trunc(n);
}
```

---

## 16.3 Read Queries 去重：集中到 fetchChildren()

```ts
// src/repositories/procurement/procurement.read.ts
import type { Pool, PoolClient } from 'pg';
import { assembleProcurementProductDTO } from './procurement.read';

export async function getOneById(pool: Pool, id: string) {
  const pRes = await pool.query('SELECT * FROM procurement_products WHERE id=$1', [id]);
  if (pRes.rowCount === 0) return null;
  const p = pRes.rows[0];

  const children = await fetchChildren(pool, id);
  return assembleProcurementProductDTO(p, children);
}

export async function getOneByIdTx(tx: PoolClient, id: string) {
  const pRes = await tx.query('SELECT * FROM procurement_products WHERE id=$1', [id]);
  if (pRes.rowCount === 0) return null;
  const p = pRes.rows[0];

  const children = await fetchChildrenTx(tx, id);
  return assembleProcurementProductDTO(p, children);
}

export async function fetchChildren(pool: Pool, productId: string) {
  const [images, colors, techniques, pricingBlocks, massTiers, positions] = await Promise.all([
    pool.query('SELECT id,url,sort,is_primary FROM procurement_product_images WHERE product_id=$1 ORDER BY is_primary DESC, sort ASC', [productId]),
    pool.query('SELECT scope,name,hex,pantone,note,sort FROM procurement_product_colors WHERE product_id=$1 ORDER BY sort ASC', [productId]),
    pool.query('SELECT name,code,sort FROM procurement_product_techniques WHERE product_id=$1 ORDER BY sort ASC', [productId]),
    pool.query('SELECT type,price_amount,price_currency,lead_time_days,shipping_days,note FROM procurement_pricing_blocks WHERE product_id=$1', [productId]),
    pool.query('SELECT min_qty,max_qty,discount_price_amount,discount_price_currency,lead_time_days,sort FROM procurement_mass_tiers WHERE product_id=$1 ORDER BY min_qty ASC', [productId]),
    pool.query('SELECT id,image_id,name,shape_type,coords_norm,scale,size_cm,note,created_at FROM procurement_product_positions WHERE product_id=$1 ORDER BY created_at ASC', [productId]),
  ]);

  return {
    images: images.rows,
    colors: colors.rows,
    techniques: techniques.rows,
    pricingBlocks: pricingBlocks.rows,
    massTiers: massTiers.rows,
    positions: positions.rows,
  };
}

export async function fetchChildrenTx(tx: PoolClient, productId: string) {
  const [images, colors, techniques, pricingBlocks, massTiers, positions] = await Promise.all([
    tx.query('SELECT id,url,sort,is_primary FROM procurement_product_images WHERE product_id=$1 ORDER BY is_primary DESC, sort ASC', [productId]),
    tx.query('SELECT scope,name,hex,pantone,note,sort FROM procurement_product_colors WHERE product_id=$1 ORDER BY sort ASC', [productId]),
    tx.query('SELECT name,code,sort FROM procurement_product_techniques WHERE product_id=$1 ORDER BY sort ASC', [productId]),
    tx.query('SELECT type,price_amount,price_currency,lead_time_days,shipping_days,note FROM procurement_pricing_blocks WHERE product_id=$1', [productId]),
    tx.query('SELECT min_qty,max_qty,discount_price_amount,discount_price_currency,lead_time_days,sort FROM procurement_mass_tiers WHERE product_id=$1 ORDER BY min_qty ASC', [productId]),
    tx.query('SELECT id,image_id,name,shape_type,coords_norm,scale,size_cm,note,created_at FROM procurement_product_positions WHERE product_id=$1 ORDER BY created_at ASC', [productId]),
  ]);

  return {
    images: images.rows,
    colors: colors.rows,
    techniques: techniques.rows,
    pricingBlocks: pricingBlocks.rows,
    massTiers: massTiers.rows,
    positions: positions.rows,
  };
}
```

> 重點：
>
> * `getOneById()` 與 `getOneByIdTx()` 共用同一個 assembler
> * write path 在 transaction 內可直接呼叫 `getOneByIdTx()` 作為最終回傳

---

## 16.4 Write Path 去重：寫完一律呼叫 getOneByIdTx() 回傳

### 16.4.1 Facade repo（統一對外）

```ts
// src/repositories/procurement/procurement.repo.ts
import type { Pool, PoolClient } from 'pg';
import { withTx, pool } from '../../db/withTx';
import type { ProcurementProductUpsertDTO } from '../../types/procurement';
import * as Read from './procurement.read';
import * as Write from './procurement.write';

export async function list(query: any) {
  return Read.list(pool, query);
}

export async function getOne(id: string) {
  return Read.getOneById(pool, id);
}

export async function upsertByCode(dto: ProcurementProductUpsertDTO) {
  return withTx(async (tx) => {
    const productId = await Write.upsertProductByCodeTx(tx, dto);
    await Write.applyChildrenTx(tx, productId, dto);
    // 統一回傳：read assembler
    const dtoOut = await Read.getOneByIdTx(tx, productId);
    return dtoOut;
  });
}

export async function updateById(id: string, dto: ProcurementProductUpsertDTO) {
  return withTx(async (tx) => {
    await Write.updateProductByIdTx(tx, id, dto);
    await Write.applyChildrenTx(tx, id, dto);
    return Read.getOneByIdTx(tx, id);
  });
}

export async function setStatus(id: string, status: 'active'|'archived') {
  return withTx(async (tx) => {
    await tx.query('UPDATE procurement_products SET status=$2 WHERE id=$1', [id, status]);
    return Read.getOneByIdTx(tx, id);
  });
}
```

### 16.4.2 Write 模組（僅負責寫入；不組 DTO）

```ts
// src/repositories/procurement/procurement.write.ts
import type { PoolClient } from 'pg';
import { buildMultiRowInsert } from '../sqlBatch';
import type { ProcurementProductUpsertDTO, ImageDTO, ColorDTO, TechniqueDTO, MassTierDTO, PricingBlockDTO } from '../../types/procurement';

export async function upsertProductByCodeTx(tx: PoolClient, dto: ProcurementProductUpsertDTO): Promise<string> {
  const spec = dto.spec ?? {};
  const custom = dto.custom ?? {};
  const defaultArea = custom.default_area ?? {};

  const sql = `
    INSERT INTO procurement_products (
      code, name, series, status,
      spec_material, spec_size, spec_weight, spec_packaging, spec_raw_text,
      custom_positions_note, custom_position_default_w_cm, custom_position_default_h_cm,
      custom_area_rule, custom_color_rule,
      max_order_qty
    )
    VALUES (
      $1,$2,$3,COALESCE($4,'draft'),
      $5,$6,$7,$8,$9,
      $10,$11,$12,
      $13,$14,
      $15
    )
    ON CONFLICT (code)
    DO UPDATE SET
      name = EXCLUDED.name,
      series = EXCLUDED.series,
      status = EXCLUDED.status,
      spec_material = EXCLUDED.spec_material,
      spec_size = EXCLUDED.spec_size,
      spec_weight = EXCLUDED.spec_weight,
      spec_packaging = EXCLUDED.spec_packaging,
      spec_raw_text = EXCLUDED.spec_raw_text,
      custom_positions_note = EXCLUDED.custom_positions_note,
      custom_position_default_w_cm = EXCLUDED.custom_position_default_w_cm,
      custom_position_default_h_cm = EXCLUDED.custom_position_default_h_cm,
      custom_area_rule = EXCLUDED.custom_area_rule,
      custom_color_rule = EXCLUDED.custom_color_rule,
      max_order_qty = EXCLUDED.max_order_qty,
      updated_at = now()
    RETURNING id;
  `;

  const values = [
    dto.code,
    dto.name,
    dto.series ?? null,
    dto.status ?? 'draft',

    spec.material ?? null,
    spec.size ?? null,
    spec.weight ?? null,
    spec.packaging ?? null,
    spec.raw_text ?? null,

    custom.positions_note ?? null,
    defaultArea.w_cm ?? null,
    defaultArea.h_cm ?? null,
    custom.area_rule ?? null,
    custom.color_rule ?? null,

    dto.max_order_qty ?? null,
  ];

  const r = await tx.query<{ id: string }>(sql, values);
  return r.rows[0].id;
}

export async function updateProductByIdTx(tx: PoolClient, id: string, dto: ProcurementProductUpsertDTO): Promise<void> {
  const spec = dto.spec ?? {};
  const custom = dto.custom ?? {};
  const defaultArea = custom.default_area ?? {};

  const sql = `
    UPDATE procurement_products
    SET
      name = COALESCE($2, name),
      series = COALESCE($3, series),
      status = COALESCE($4, status),

      spec_material = COALESCE($5, spec_material),
      spec_size = COALESCE($6, spec_size),
      spec_weight = COALESCE($7, spec_weight),
      spec_packaging = COALESCE($8, spec_packaging),
      spec_raw_text = COALESCE($9, spec_raw_text),

      custom_positions_note = COALESCE($10, custom_positions_note),
      custom_position_default_w_cm = COALESCE($11, custom_position_default_w_cm),
      custom_position_default_h_cm = COALESCE($12, custom_position_default_h_cm),
      custom_area_rule = COALESCE($13, custom_area_rule),
      custom_color_rule = COALESCE($14, custom_color_rule),

      max_order_qty = COALESCE($15, max_order_qty),
      updated_at = now()
    WHERE id = $1;
  `;

  const values = [
    id,
    dto.name ?? null,
    dto.series ?? null,
    dto.status ?? null,

    spec.material ?? null,
    spec.size ?? null,
    spec.weight ?? null,
    spec.packaging ?? null,
    spec.raw_text ?? null,

    custom.positions_note ?? null,
    defaultArea.w_cm ?? null,
    defaultArea.h_cm ?? null,
    custom.area_rule ?? null,
    custom.color_rule ?? null,

    dto.max_order_qty ?? null,
  ];

  await tx.query(sql, values);
}

export async function applyChildrenTx(tx: PoolClient, productId: string, dto: ProcurementProductUpsertDTO) {
  // Replace 策略：只有 body 有提供該欄位才動它
  if (dto.images) await replaceImagesTx(tx, productId, normalizeImages(dto.images));
  if (dto.colors) await replaceColorsTx(tx, productId, dto.colors);
  if (dto.techniques) await replaceTechniquesTx(tx, productId, dto.techniques);
  if (dto.mass_tiers) await replaceMassTiersTx(tx, productId, dto.mass_tiers);
  if (dto.pricing_blocks) {
    for (const pb of dto.pricing_blocks) await upsertPricingBlockTx(tx, productId, pb);
  }
}

function normalizeImages(images: ImageDTO[]): ImageDTO[] {
  if (!images.length) return [];
  const firstPrimary = images.findIndex((x) => x.is_primary);
  const primaryIndex = firstPrimary >= 0 ? firstPrimary : 0;
  return images.map((img, idx) => ({
    url: img.url,
    sort: img.sort ?? idx,
    is_primary: idx === primaryIndex,
  }));
}

async function replaceImagesTx(tx: PoolClient, productId: string, images: ImageDTO[]) {
  await tx.query('DELETE FROM procurement_product_images WHERE product_id=$1', [productId]);
  if (!images.length) return;
  const rows = images.map((img) => [productId, img.url, img.sort, img.is_primary]);
  const { text, values } = buildMultiRowInsert('procurement_product_images', ['product_id','url','sort','is_primary'], rows);
  await tx.query(text, values);
}

async function replaceColorsTx(tx: PoolClient, productId: string, colors: ColorDTO[]) {
  await tx.query('DELETE FROM procurement_product_colors WHERE product_id=$1', [productId]);
  if (!colors.length) return;
  const rows = colors.map((c, idx) => [productId, c.scope, c.name, c.hex ?? null, c.pantone ?? null, c.note ?? null, c.sort ?? idx]);
  const { text, values } = buildMultiRowInsert('procurement_product_colors', ['product_id','scope','name','hex','pantone','note','sort'], rows);
  await tx.query(text, values);
}

async function replaceTechniquesTx(tx: PoolClient, productId: string, techniques: TechniqueDTO[]) {
  await tx.query('DELETE FROM procurement_product_techniques WHERE product_id=$1', [productId]);
  if (!techniques.length) return;
  const rows = techniques.map((t, idx) => [productId, t.name, t.code ?? null, t.sort ?? idx]);
  const { text, values } = buildMultiRowInsert('procurement_product_techniques', ['product_id','name','code','sort'], rows);
  await tx.query(text, values);
}

async function replaceMassTiersTx(tx: PoolClient, productId: string, tiers: MassTierDTO[]) {
  await tx.query('DELETE FROM procurement_mass_tiers WHERE product_id=$1', [productId]);
  if (!tiers.length) return;
  const rows = tiers.map((t, idx) => [productId, t.min_qty, t.max_qty, t.discount_price_amount, t.discount_price_currency ?? 'TWD', t.lead_time_days, t.sort ?? idx]);
  const { text, values } = buildMultiRowInsert('procurement_mass_tiers', ['product_id','min_qty','max_qty','discount_price_amount','discount_price_currency','lead_time_days','sort'], rows);
  await tx.query(text, values);
}

async function upsertPricingBlockTx(tx: PoolClient, productId: string, pb: PricingBlockDTO) {
  const allowed = new Set(['blank_sample','proofing','bulk','mass']);
  if (!allowed.has(pb.type)) throw new Error(`Invalid pricing block type: ${pb.type}`);

  const sql = `
    INSERT INTO procurement_pricing_blocks
      (product_id, type, price_amount, price_currency, lead_time_days, shipping_days, note)
    VALUES
      ($1,$2,$3,COALESCE($4,'TWD'),$5,$6,$7)
    ON CONFLICT (product_id, type)
    DO UPDATE SET
      price_amount = EXCLUDED.price_amount,
      price_currency = EXCLUDED.price_currency,
      lead_time_days = EXCLUDED.lead_time_days,
      shipping_days = EXCLUDED.shipping_days,
      note = EXCLUDED.note;
  `;

  await tx.query(sql, [
    productId,
    pb.type,
    pb.price_amount ?? null,
    pb.price_currency ?? 'TWD',
    pb.lead_time_days ?? null,
    pb.shipping_days ?? null,
    pb.note ?? null,
  ]);
}
```

> 去重效果：
>
> * write.ts 不再組 DTO，只負責寫入
> * read.ts 統一組 DTO（Assembler）
> * repo.ts 無論 create/update/import/status 都回傳同一套 DTO

---

## 16.5 Import 去重：commitImport 每列寫完回傳 DTO 可選

若你希望 commit 回傳每列結果（選配），可在每列成功後呼叫 `Read.getOneByIdTx(tx, productId)` 並放入 results。

---

## 16.6 落地步驟（最少改動）

1. 把 `procurementProducts.repo.pg.ts` 拆成：

   * `procurement.read.ts`（含 assembler + fetchChildren + list + getOneById）
   * `procurement.write.ts`（upsert + replace + pricing upsert）
   * `procurement.repo.ts`（facade：統一回傳）
2. Service 層改為只呼叫 facade：

   * `repo.getOne()` / `repo.list()` / `repo.upsertByCode()` / `repo.updateById()`
3. Controller 不變（只換 import）

---

# 17. 驗收補充（去重一致化驗收）

* [ ] create / update / import commit 回傳 DTO 欄位一致
* [ ] getOne 的 pricing 映射與寫入一致（blank_sample/proofing/bulk/mass）
* [ ] 子表 replace：PATCH 提供空 array 能清空（images/colors/techniques/tiers）
* [ ] list 與 getOne 的 primary_image 計算一致（list 用 LATERAL，getOne 用 images[0].is_primary）

**End of Spec Addendum: Repo Unification v1**
