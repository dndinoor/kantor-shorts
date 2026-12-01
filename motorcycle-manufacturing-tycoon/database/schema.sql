-- GENERATED oleh `npm run db:schema` dari database/migrations/. Jangan diedit manual.
-- Untuk membuat database gunakan `npm run db:migrate`.

-- ===== 001_master_data.sql =====
-- MMT migration 001: Master Data + Save Game (v0.1 / v0.2)
-- Prinsip:
--  * Semua tabel data permainan membawa save_id (multi-save) dan ON DELETE CASCADE ke game_saves.
--  * Relasi antar-tabel memakai FOREIGN KEY KOMPOSIT (save_id, id) sehingga baris dari save A
--    tidak mungkin merujuk baris milik save B (dijaga oleh database, bukan hanya aplikasi).
--  * Uang & kuantitas = DECIMAL. Tidak ada FLOAT/DOUBLE.

CREATE TABLE game_saves (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(100) NOT NULL,
  game_date   DATE NOT NULL,
  day_number  INT UNSIGNED NOT NULL DEFAULT 1,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_game_saves_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE companies (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  save_id           INT UNSIGNED NOT NULL,
  name              VARCHAR(120) NOT NULL,
  industrial_estate VARCHAR(120) NOT NULL,
  cash_balance      DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_companies_save (save_id),
  CONSTRAINT fk_companies_save FOREIGN KEY (save_id) REFERENCES game_saves (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE products (
  id                    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  save_id               INT UNSIGNED NOT NULL,
  code                  VARCHAR(30) NOT NULL,
  name                  VARCHAR(120) NOT NULL,
  category              ENUM('underbone','scooter','sport') NOT NULL,
  engine_cc             SMALLINT UNSIGNED NOT NULL,
  manufacturing_cost    DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  selling_price         DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  max_defect_rate_pct   DECIMAL(5,2) NOT NULL DEFAULT 2.00,
  quality_spec          TEXT NULL,
  market_demand_monthly INT UNSIGNED NOT NULL DEFAULT 0,
  status                ENUM('development','active','discontinued') NOT NULL DEFAULT 'development',
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_products_code (save_id, code),
  UNIQUE KEY uq_products_save_id (save_id, id),
  KEY ix_products_category (save_id, category),
  CONSTRAINT fk_products_save FOREIGN KEY (save_id) REFERENCES game_saves (id) ON DELETE CASCADE,
  CONSTRAINT chk_products_price CHECK (selling_price >= 0 AND manufacturing_cost >= 0),
  CONSTRAINT chk_products_defect CHECK (max_defect_rate_pct BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE components (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  save_id          INT UNSIGNED NOT NULL,
  code             VARCHAR(30) NOT NULL,
  name             VARCHAR(120) NOT NULL,
  component_type   ENUM('raw_material','purchased_part','manufactured_part','sub_assembly','assembly') NOT NULL,
  sourcing         ENUM('make','buy','outsource') NOT NULL DEFAULT 'buy',
  uom              ENUM('pcs','set','kg','liter','meter','unit') NOT NULL DEFAULT 'pcs',
  standard_cost    DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  lead_time_days   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  safety_stock     DECIMAL(14,3) NOT NULL DEFAULT 0.000,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_components_code (save_id, code),
  UNIQUE KEY uq_components_save_id (save_id, id),
  KEY ix_components_type (save_id, component_type),
  CONSTRAINT fk_components_save FOREIGN KEY (save_id) REFERENCES game_saves (id) ON DELETE CASCADE,
  CONSTRAINT chk_components_nonneg CHECK (standard_cost >= 0 AND safety_stock >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE component_revisions (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  save_id        INT UNSIGNED NOT NULL,
  component_id   INT UNSIGNED NOT NULL,
  revision_code  VARCHAR(10) NOT NULL,
  effective_date DATE NOT NULL,
  change_note    VARCHAR(255) NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_component_revisions_code (component_id, revision_code),
  KEY ix_component_revisions_comp (save_id, component_id, effective_date),
  CONSTRAINT fk_revisions_component FOREIGN KEY (save_id, component_id)
    REFERENCES components (save_id, id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- BOM multi-level: induk = produk ATAU komponen (assembly/sub-assembly); anak = komponen.
CREATE TABLE product_boms (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  save_id             INT UNSIGNED NOT NULL,
  parent_product_id   INT UNSIGNED NULL,
  parent_component_id INT UNSIGNED NULL,
  child_component_id  INT UNSIGNED NOT NULL,
  quantity            DECIMAL(14,4) NOT NULL,
  uom                 ENUM('pcs','set','kg','liter','meter','unit') NOT NULL,
  scrap_allowance_pct DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  revision            VARCHAR(10) NOT NULL DEFAULT 'A',
  effective_from      DATE NOT NULL,
  effective_to        DATE NULL,
  alternative_group   VARCHAR(20) NULL,
  is_primary          TINYINT(1) NOT NULL DEFAULT 1,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_bom_parent_product (save_id, parent_product_id),
  KEY ix_bom_parent_component (save_id, parent_component_id),
  KEY ix_bom_child (save_id, child_component_id),
  CONSTRAINT fk_bom_parent_product FOREIGN KEY (save_id, parent_product_id)
    REFERENCES products (save_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_bom_parent_component FOREIGN KEY (save_id, parent_component_id)
    REFERENCES components (save_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_bom_child FOREIGN KEY (save_id, child_component_id)
    REFERENCES components (save_id, id) ON DELETE RESTRICT,
  CONSTRAINT chk_bom_one_parent CHECK ((parent_product_id IS NULL) <> (parent_component_id IS NULL)),
  CONSTRAINT chk_bom_qty CHECK (quantity > 0),
  CONSTRAINT chk_bom_scrap CHECK (scrap_allowance_pct >= 0 AND scrap_allowance_pct <= 100),
  CONSTRAINT chk_bom_dates CHECK (effective_to IS NULL OR effective_to >= effective_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE machine_types (
  id                       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  save_id                  INT UNSIGNED NOT NULL,
  code                     VARCHAR(30) NOT NULL,
  name                     VARCHAR(120) NOT NULL,
  process                  ENUM('cutting','bending','welding','grinding','painting','casting','cnc_machining',
                                'drilling','honing','washing','engine_assembly','injection_molding','trimming',
                                'inspection','tire_mounting','wheel_balancing','assembly','testing',
                                'material_handling','other') NOT NULL,
  purchase_price           DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  cycle_time_sec           DECIMAL(10,2) NOT NULL,
  operators_required       TINYINT UNSIGNED NOT NULL DEFAULT 1,
  power_kw                 DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  base_availability_pct    DECIMAL(5,2) NOT NULL DEFAULT 90.00,
  defect_rate_pct          DECIMAL(5,2) NOT NULL DEFAULT 1.00,
  maintenance_interval_days SMALLINT UNSIGNED NOT NULL DEFAULT 90,
  useful_life_years        TINYINT UNSIGNED NOT NULL DEFAULT 10,
  created_at               TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at               TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_machine_types_code (save_id, code),
  UNIQUE KEY uq_machine_types_save_id (save_id, id),
  CONSTRAINT fk_machine_types_save FOREIGN KEY (save_id) REFERENCES game_saves (id) ON DELETE CASCADE,
  CONSTRAINT chk_machine_types_pct CHECK (base_availability_pct BETWEEN 0 AND 100 AND defect_rate_pct BETWEEN 0 AND 100),
  CONSTRAINT chk_machine_types_cycle CHECK (cycle_time_sec > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE machines (
  id                    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  save_id               INT UNSIGNED NOT NULL,
  code                  VARCHAR(30) NOT NULL,
  name                  VARCHAR(120) NOT NULL,
  machine_type_id       INT UNSIGNED NOT NULL,
  status                ENUM('available','running','breakdown','maintenance','retired') NOT NULL DEFAULT 'available',
  condition_pct         DECIMAL(5,2) NOT NULL DEFAULT 100.00,
  purchase_date         DATE NOT NULL,
  purchase_cost         DECIMAL(18,2) NOT NULL DEFAULT 0.00,
  operating_hours       DECIMAL(10,1) NOT NULL DEFAULT 0.0,
  last_maintenance_date DATE NULL,
  location              VARCHAR(80) NULL,
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_machines_code (save_id, code),
  KEY ix_machines_type (save_id, machine_type_id),
  KEY ix_machines_status (save_id, status),
  CONSTRAINT fk_machines_type FOREIGN KEY (save_id, machine_type_id)
    REFERENCES machine_types (save_id, id) ON DELETE RESTRICT,
  CONSTRAINT chk_machines_condition CHECK (condition_pct BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

