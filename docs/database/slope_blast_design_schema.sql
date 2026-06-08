-- 边坡爆破设计数据库
-- Target: MySQL 8.x
-- Database: slope_blast_design

CREATE DATABASE IF NOT EXISTS `slope_blast_design`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_0900_ai_ci;

USE `slope_blast_design`;

-- 1. 项目主表
CREATE TABLE IF NOT EXISTS `slope_project` (
  `id` BIGINT NOT NULL COMMENT '项目ID，前端按字符串传输以避免JS精度丢失',
  `project_name` VARCHAR(200) NULL COMMENT '项目名称',
  `work_area` VARCHAR(200) NULL COMMENT '单位工程/工区名称',
  `tunnel_name` VARCHAR(200) NULL COMMENT '工点名称，沿用旧字段语义',
  `pile_number` VARCHAR(100) NULL COMMENT '桩号',
  `org_id` VARCHAR(100) NULL COMMENT '组织ID',
  `workface_id` BIGINT NULL COMMENT '工作面/云端保存ID',
  `excavation_code` VARCHAR(32) NULL COMMENT '开挖/布孔模板编码',
  `selected_template_id` VARCHAR(64) NULL COMMENT '前端模板ID',
  `is_machine` TINYINT NULL COMMENT '1=机械布孔/全机械钻孔装药，0=非机械',
  `charge_type` TINYINT NULL COMMENT '装药类型',
  `status` VARCHAR(32) NOT NULL DEFAULT 'active' COMMENT '项目状态',
  `created_by` VARCHAR(100) NULL COMMENT '创建人',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_project_org` (`org_id`),
  KEY `idx_slope_project_workface` (`workface_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='边坡项目主表';

-- 2. 项目快照，用于兼容当前前端 AllProjectData / SavedProjectMessage / OutlineTableData
CREATE TABLE IF NOT EXISTS `slope_project_snapshot` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `snapshot_type` VARCHAR(64) NOT NULL COMMENT 'ProjectData/SavedProjectMessage/AllProjectData/OutlineTableData等',
  `snapshot_json` JSON NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_snapshot_project` (`project_id`, `snapshot_type`),
  CONSTRAINT `fk_slope_snapshot_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='项目状态快照';

-- 3. 模型/导入文件
CREATE TABLE IF NOT EXISTS `slope_import_file` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `file_role` VARCHAR(64) NOT NULL COMMENT 'model/boundary/rock_image/strength_file/dosage_file/export等',
  `file_type` VARCHAR(32) NULL COMMENT 'ply/cad/csv/jpg/png/xlsx/dxf/pdf/docx等',
  `original_name` VARCHAR(255) NULL,
  `storage_path` VARCHAR(500) NULL,
  `file_size` BIGINT NULL,
  `mime_type` VARCHAR(120) NULL,
  `raw_result` JSON NULL COMMENT '识别/解析结果',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_import_project` (`project_id`, `file_role`),
  CONSTRAINT `fk_slope_import_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='导入和上传文件';

CREATE TABLE IF NOT EXISTS `slope_model_file` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `import_file_id` BIGINT NULL,
  `model_file_name` VARCHAR(255) NULL COMMENT 'currentModelFileName',
  `model_path` VARCHAR(500) NULL,
  `model_type` VARCHAR(32) NULL DEFAULT 'ply',
  `center_x` DECIMAL(18,6) NULL,
  `center_y` DECIMAL(18,6) NULL,
  `center_z` DECIMAL(18,6) NULL,
  `metadata` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_model_project` (`project_id`),
  CONSTRAINT `fk_slope_model_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_slope_model_import_file`
    FOREIGN KEY (`import_file_id`) REFERENCES `slope_import_file` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='边坡三维模型文件';

-- 4. 岩体和地质参数
CREATE TABLE IF NOT EXISTS `slope_rock_geology` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `rock_id` BIGINT NULL COMMENT '岩石类型ID',
  `rock_name` VARCHAR(100) NULL COMMENT '岩石名称',
  `ucs_pa` DECIMAL(20,4) NULL COMMENT '单轴抗压强度，Pa',
  `ucs_mpa` DECIMAL(12,4) NULL COMMENT '单轴抗压强度，MPa',
  `strength_label` VARCHAR(100) NULL,
  `strength_range_index` INT NULL,
  `structure_score` DECIMAL(10,4) NULL,
  `rock_classification` DECIMAL(10,4) NULL COMMENT '围岩等级',
  `cementing_score` DECIMAL(10,4) NULL COMMENT '结构面胶结程度评分',
  `roughness_score` DECIMAL(10,4) NULL COMMENT '结构面粗糙度评分',
  `weathering_score` DECIMAL(10,4) NULL COMMENT '结构面风化程度评分',
  `structural_plane_score` DECIMAL(10,4) NULL,
  `buried_deep_m` DECIMAL(12,4) NULL COMMENT '埋深/边坡相关深度，m',
  `initial_ground_stress_pa` DECIMAL(20,4) NULL COMMENT '初始地应力，Pa',
  `explosivity_index` DECIMAL(12,4) NULL COMMENT '可爆性指数',
  `explosibility_classification` VARCHAR(100) NULL COMMENT '可爆性分级',
  `raw_payload` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_slope_rock_project` (`project_id`),
  CONSTRAINT `fk_slope_rock_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='岩体与地质参数';

-- 5. 现场工况与爆破参数
CREATE TABLE IF NOT EXISTS `slope_blast_parameter` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `super_depth_m` DECIMAL(12,4) NULL COMMENT '超深',
  `slope_angle_deg` DECIMAL(10,4) NULL COMMENT '坡面/开挖面倾角',
  `hole_spacing_m` DECIMAL(12,4) NULL COMMENT '孔距',
  `row_spacing_m` DECIMAL(12,4) NULL COMMENT '排距',
  `min_resistance_line_m` DECIMAL(12,4) NULL COMMENT '最小抵抗线',
  `bench_height_m` DECIMAL(12,4) NULL COMMENT '台阶高度',
  `main_hole_diameter_mm` DECIMAL(12,4) NULL,
  `main_explosive_type` VARCHAR(100) NULL,
  `main_explosive_density` DECIMAL(12,4) NULL,
  `main_explosive_velocity` DECIMAL(12,4) NULL,
  `perimeter_hole_diameter_mm` DECIMAL(12,4) NULL,
  `perimeter_explosive_type` VARCHAR(100) NULL,
  `perimeter_explosive_density` DECIMAL(12,4) NULL,
  `perimeter_explosive_velocity` DECIMAL(12,4) NULL,
  `hole_diameter_m` DECIMAL(12,6) NULL COMMENT '兼容ProjectData.holeDiameter',
  `hole_length_m` DECIMAL(12,4) NULL COMMENT '循环进尺/设计孔长',
  `explosive_density` DECIMAL(12,4) NULL,
  `detonation_velocity` DECIMAL(12,4) NULL COMMENT '爆速',
  `charge_type` TINYINT NULL,
  `offset_x` DECIMAL(18,6) NULL DEFAULT 0,
  `offset_y` DECIMAL(18,6) NULL DEFAULT 0,
  `raw_payload` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_slope_blast_param_project` (`project_id`),
  CONSTRAINT `fk_slope_blast_param_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='现场工况与爆破参数';

-- 6. 爆区与边界
CREATE TABLE IF NOT EXISTS `slope_blast_area` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `area_name` VARCHAR(120) NULL,
  `area_type` VARCHAR(32) NOT NULL DEFAULT 'main' COMMENT 'main/manual/imported/generated',
  `boundary_config_signature` VARCHAR(255) NULL,
  `loop_signature` VARCHAR(255) NULL,
  `raw_payload` JSON NULL COMMENT 'coordTableData、slopeTopData等前端原始结构',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_area_project` (`project_id`),
  CONSTRAINT `fk_slope_area_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='边坡爆区';

CREATE TABLE IF NOT EXISTS `slope_boundary_point` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `blast_area_id` BIGINT NULL,
  `point_group` VARCHAR(64) NOT NULL COMMENT 'coord/slope_top/slope_bottom/upper_boundary/lower_boundary/loop_slope_top/loop_upper_boundary',
  `source` VARCHAR(32) NULL COMMENT 'manual/imported/detected/generated',
  `point_order` INT NOT NULL,
  `x` DECIMAL(18,6) NOT NULL,
  `y` DECIMAL(18,6) NOT NULL,
  `z` DECIMAL(18,6) NULL,
  `front_id` BIGINT NULL COMMENT '前端点ID',
  `boundary_type` ENUM('FREE_FACE','VARIABLE','PERMANENT') NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_boundary_project_group` (`project_id`, `point_group`),
  KEY `idx_slope_boundary_area` (`blast_area_id`),
  CONSTRAINT `fk_slope_boundary_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_slope_boundary_area`
    FOREIGN KEY (`blast_area_id`) REFERENCES `slope_blast_area` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='边坡边界点';

CREATE TABLE IF NOT EXISTS `slope_boundary_segment` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `blast_area_id` BIGINT NULL,
  `segment_order` INT NOT NULL,
  `start_point_id` BIGINT NULL,
  `end_point_id` BIGINT NULL,
  `boundary_type` ENUM('FREE_FACE','VARIABLE','PERMANENT') NOT NULL,
  `config_signature` VARCHAR(255) NULL,
  `raw_payload` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_segment_project` (`project_id`, `config_signature`),
  CONSTRAINT `fk_slope_segment_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_slope_segment_area`
    FOREIGN KEY (`blast_area_id`) REFERENCES `slope_blast_area` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='边坡边界分段类型';

-- 7. 布孔方案和炮孔
CREATE TABLE IF NOT EXISTS `slope_hole_layout` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `blast_area_id` BIGINT NULL,
  `layout_method` ENUM('row','adaptive','manual') NULL COMMENT '按排布孔/自适应布孔/手动',
  `row_count` INT NULL,
  `tolerance_threshold` DECIMAL(12,6) NULL,
  `adjustment_threshold` DECIMAL(12,6) NULL,
  `algorithm_endpoint` VARCHAR(120) NULL COMMENT '/api/variable/layout或/api/permanent/layout',
  `result_text` TEXT NULL,
  `raw_request` JSON NULL,
  `raw_result` JSON NULL,
  `is_active` TINYINT NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_layout_project` (`project_id`, `is_active`),
  CONSTRAINT `fk_slope_layout_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_slope_layout_area`
    FOREIGN KEY (`blast_area_id`) REFERENCES `slope_blast_area` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='边坡布孔方案';

CREATE TABLE IF NOT EXISTS `slope_hole` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `layout_id` BIGINT NULL,
  `front_id` VARCHAR(64) NULL COMMENT '前端或算法返回ID',
  `hole_code` VARCHAR(64) NULL COMMENT '孔编号',
  `hole_type` ENUM('cutting','surrounding','auxiliary','main','perimeter','buffer','unknown') NOT NULL DEFAULT 'unknown',
  `group_no` INT NULL COMMENT '分组编号',
  `row_no` INT NULL COMMENT '排号',
  `hole_index` INT NULL,
  `x1` DECIMAL(18,6) NOT NULL,
  `y1` DECIMAL(18,6) NOT NULL,
  `z1` DECIMAL(18,6) NOT NULL DEFAULT 0,
  `x2` DECIMAL(18,6) NOT NULL,
  `y2` DECIMAL(18,6) NOT NULL,
  `z2` DECIMAL(18,6) NOT NULL DEFAULT 0,
  `hole_length_m` DECIMAL(12,4) NULL,
  `is_bottom` TINYINT NULL COMMENT '周边孔：0=帮墙孔，1=底板孔',
  `shrink_num` INT NULL COMMENT '辅助孔内缩层数',
  `cutting_num` INT NULL COMMENT '掏槽孔级数',
  `explosive_amount_kg` DECIMAL(12,4) NULL,
  `cartridge_count` INT NULL,
  `firing_sequence` INT NULL,
  `blast_time_ms` DECIMAL(12,4) NULL,
  `raw_payload` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_hole_project` (`project_id`),
  KEY `idx_slope_hole_layout` (`layout_id`),
  KEY `idx_slope_hole_type_group` (`project_id`, `hole_type`, `group_no`),
  CONSTRAINT `fk_slope_hole_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_slope_hole_layout`
    FOREIGN KEY (`layout_id`) REFERENCES `slope_hole_layout` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='边坡炮孔坐标与参数';

-- 8. 起爆网络
CREATE TABLE IF NOT EXISTS `slope_network_design` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `layout_id` BIGINT NULL,
  `single_charge_limit_kg` DECIMAL(12,4) NULL,
  `blast_type` VARCHAR(32) NULL COMMENT 'wedge/straight/step',
  `step_type` VARCHAR(32) NULL COMMENT 'up/middle/down',
  `detonation_mode` VARCHAR(32) NULL COMMENT 'row/v/wave',
  `total_sequences` INT NULL,
  `total_holes` INT NULL,
  `total_charge_kg` DECIMAL(14,4) NULL,
  `max_single_charge_kg` DECIMAL(12,4) NULL,
  `time_min_ms` DECIMAL(12,4) NULL,
  `time_max_ms` DECIMAL(12,4) NULL,
  `preview_image_path` VARCHAR(500) NULL,
  `dxf_file_path` VARCHAR(500) NULL,
  `raw_request` JSON NULL,
  `raw_result` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_network_project` (`project_id`),
  CONSTRAINT `fk_slope_network_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_slope_network_layout`
    FOREIGN KEY (`layout_id`) REFERENCES `slope_hole_layout` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='起爆网络设计';

CREATE TABLE IF NOT EXISTS `slope_network_sequence` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `network_design_id` BIGINT NOT NULL,
  `hole_id` BIGINT NULL,
  `serial_num` INT NULL,
  `hole_type_label` VARCHAR(100) NULL,
  `firing_sequence` INT NOT NULL,
  `blast_time_ms` DECIMAL(12,4) NULL,
  `explosive_amount_kg` DECIMAL(12,4) NULL,
  `cartridge_count` INT NULL,
  `hole_length_m` DECIMAL(12,4) NULL,
  `x1` DECIMAL(18,6) NULL,
  `y1` DECIMAL(18,6) NULL,
  `z1` DECIMAL(18,6) NULL,
  `x2` DECIMAL(18,6) NULL,
  `y2` DECIMAL(18,6) NULL,
  `z2` DECIMAL(18,6) NULL,
  `raw_payload` JSON NULL,
  PRIMARY KEY (`id`),
  KEY `idx_slope_seq_design` (`network_design_id`, `firing_sequence`),
  CONSTRAINT `fk_slope_seq_design`
    FOREIGN KEY (`network_design_id`) REFERENCES `slope_network_design` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_slope_seq_hole`
    FOREIGN KEY (`hole_id`) REFERENCES `slope_hole` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='起爆顺序明细';

-- 9. 药量调整、成本、安全校核、优化建议
CREATE TABLE IF NOT EXISTS `slope_dosage_adjustment` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `hole_id` BIGINT NULL,
  `hole_type_label` VARCHAR(100) NULL,
  `original_dosage_kg` DECIMAL(12,4) NULL,
  `adjusted_dosage_kg` DECIMAL(12,4) NULL,
  `original_cartridge_count` INT NULL,
  `adjusted_cartridge_count` INT NULL,
  `cartridge_weight_kg` DECIMAL(12,4) NULL,
  `raw_payload` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_dosage_project` (`project_id`),
  CONSTRAINT `fk_slope_dosage_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_slope_dosage_hole`
    FOREIGN KEY (`hole_id`) REFERENCES `slope_hole` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='药量估算与调整';

CREATE TABLE IF NOT EXISTS `slope_cost` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `labor_cost` DECIMAL(14,4) NULL,
  `labor_count` DECIMAL(12,4) NULL,
  `labor_total_cost` DECIMAL(14,4) NULL,
  `explosive_cost` DECIMAL(14,4) NULL,
  `explosive_amount` DECIMAL(14,4) NULL,
  `explosive_total_cost` DECIMAL(14,4) NULL,
  `detonator_cost` DECIMAL(14,4) NULL,
  `detonator_count` DECIMAL(14,4) NULL,
  `detonator_total_cost` DECIMAL(14,4) NULL,
  `equipment_cost` DECIMAL(14,4) NULL,
  `equipment_days` DECIMAL(12,4) NULL,
  `equipment_total_cost` DECIMAL(14,4) NULL,
  `other_costs` DECIMAL(14,4) NULL,
  `total_cost` DECIMAL(14,4) NULL,
  `cost_per_cubic_meter` DECIMAL(14,4) NULL,
  `cost_breakdown` JSON NULL,
  `raw_payload` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_cost_project` (`project_id`),
  CONSTRAINT `fk_slope_cost_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='爆破成本';

CREATE TABLE IF NOT EXISTS `slope_safety_check` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `dosage_kg` DECIMAL(12,4) NULL,
  `allowed_velocity` DECIMAL(12,4) NULL,
  `diameter_mm` DECIMAL(12,4) NULL,
  `check_result` VARCHAR(64) NULL,
  `raw_payload` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_safety_project` (`project_id`),
  CONSTRAINT `fk_slope_safety_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='安全校核';

CREATE TABLE IF NOT EXISTS `slope_optimization` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `param1` VARCHAR(100) NULL,
  `param2` VARCHAR(100) NULL,
  `param3` VARCHAR(100) NULL,
  `param4` VARCHAR(100) NULL,
  `param5` VARCHAR(100) NULL,
  `param6` VARCHAR(100) NULL,
  `suggestions` JSON NULL,
  `optimized_params` JSON NULL,
  `raw_payload` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_optimization_project` (`project_id`),
  CONSTRAINT `fk_slope_optimization_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='爆破参数优化建议';

-- 10. 导出记录
CREATE TABLE IF NOT EXISTS `slope_export_record` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT NOT NULL,
  `export_type` VARCHAR(64) NOT NULL COMMENT 'blast_holes_table/blast_holes_layout/blast_manual/blast_plan/network_dxf等',
  `file_format` VARCHAR(32) NULL COMMENT 'xlsx/dxf/docx/pdf/png',
  `file_path` VARCHAR(500) NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'success',
  `raw_payload` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_slope_export_project` (`project_id`, `export_type`),
  CONSTRAINT `fk_slope_export_project`
    FOREIGN KEY (`project_id`) REFERENCES `slope_project` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='导出文件记录';

