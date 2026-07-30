/**
 * 项目数据统一管理工具
 * 将所有项目相关数据统一存储在 sessionStorage 的 ProjectData 中
 * 并提供实时更新机制
 */

// ProjectData 接口定义
export interface ProjectData {
  // 开挖方式
  excavationCode?: string; // 开挖方式代码，来自 SelectModel 模块
  // 可选值：
  // "001001" - 全断面楔形掏槽
  // "001002" - 全断面直孔掏槽
  // "001003" - 分台阶法楔形掏槽
  // "001004" - 分台阶法直孔掏槽

  // 岩石相关
  rockId?: number; // 岩石种类ID，来自岩石种类模块
  ucs?: number; // 岩石强度（Pa），来自岩石强度模块
  structureScore?: number; // 岩体结构分值，来自岩体结构模块
  rockClassification?: number; // 围岩等级，来自岩体结构模块
  structuralPlaneScore?: number; // 岩体结构面分值，来自岩石结构面模块
  internalFrictionAngle?: number; // 内摩擦角（度），来自岩石可爆性模块
  cohesion?: number; // 粘聚力（MPa），来自岩石可爆性模块

  // 地应力相关
  buriedDeep?: number; // 隧道埋深（米），来自隧道地应力模块
  initialGroundStress?: number; // 初始地应力（Pa），来自隧道地应力模块

  // 钻孔与炸药相关（来自现场工况与参数设计模块）
  stepHeight?: number; // 台阶高度（米）
  drillingAngle?: number; // 钻孔倾角（deg）
  throwStrengthType?: string; // 抛掷强度类型
  unitConsumption?: number | null; // 炸药单耗（kg/m³）
  holeDiameter?: number; // 炮孔直径（米）
  holeSpacing?: number; // 孔距（米）
  rowSpacing?: number; // 排距（米）
  holeLength?: number; // 循环进尺（米），来自设计进尺
  explosiveDensity?: number; // 炸药密度（kg/m³）
  d?: number; // 炸药爆速（m/s）
  chargeType?: number; // 装药类型
  // 1 = 40乳化炸药
  // 2 = 32乳化炸药
  // 3 = 装药台车装药

  // 项目基本信息
  id?: string | number; // 项目ID（projectId）
  adminProjectId?: string | number; // 管理员工程ID，来自创建新项目
  adminProjectName?: string; // 管理员工程名称，来自创建新项目
  subprojectId?: string | number; // 分项工程ID，来自创建新项目
  subprojectName?: string; // 分项工程名称，来自创建新项目
  workAreaId?: string | number; // 工区ID，来自创建新项目
  projectName?: string; // 标段项目名称，来自创建新项目
  workArea?: string; // 单位工程名称，来自创建新项目
  tunnelName?: string; // 工点名称，来自创建新项目
  pileNumber?: string; // 桩号，来自创建新项目

  // 可爆性相关（来自岩石可爆性模块）
  explosivityIndex?: number; // 可爆性指数
  explosibility_lassification?: string; // 可爆性分级

  // 组织信息
  orgId?: string; // 组织ID，从 getInfo 接口返回的 user 的 orgId 获取

  // 开挖轮廓线相关
  offsetX?: number; // X坐标偏移量，来自开挖轮廓线模块的中心点坐标
  offsetY?: number; // Y坐标偏移量，来自开挖轮廓线模块的中心点坐标

  // 工法选择
  isMachine?: number; // 是否机器布孔
  // 1 = 机器布孔（全机械钻孔装药）
  // 0 = 不是（台架装药）

  // 爆破成本计算相关
  totalAmountDetonators?: number; // 雷管总用量，来自爆破成本计算的"雷管"的"工作量或消耗量"
  cost?: number; // 成本，来自爆破成本计算模块的成本合计

  // 爆破效果评估相关
  actualHolelength?: number; // 实际进尺，来自爆破效果评估模块的实际现场情况
  actualExplosiveAmount?: number; // 实际药量，来自爆破效果评估模块的实际现场情况

  // 保存云端文件相关
  workfaceId?: string | number; // 保存云端文件得到（即 workFace 的值）
}

const STORAGE_KEY = 'ProjectData';
const BLAST_LEVEL_STORAGE_KEY = 'blast-level';

export interface BlastLevelStorage {
  value: string;
  source?: string;
  updatedAt?: string;
  inputs?: Record<string, unknown>;
}

export function parseBlastLevelValue(rawValue: string | null | undefined): string {
  if (!rawValue) return '';

  try {
    const parsed = JSON.parse(rawValue);
    if (typeof parsed !== 'object' || parsed === null) {
      return String(parsed);
    }

    const value =
      parsed?.value
      ?? parsed?.blastLevel
      ?? parsed?.selectedLevel
      ?? parsed?.explosibilityClassification
      ?? parsed?.state?.blastLevel
      ?? parsed?.state?.selectedLevel
      ?? parsed?.state?.explosibilityClassification;

    return value === undefined || value === null ? '' : String(value);
  } catch {
    return rawValue;
  }
}

export function readStoredBlastLevel(): string {
  try {
    return parseBlastLevelValue(sessionStorage.getItem(BLAST_LEVEL_STORAGE_KEY));
  } catch (error) {
    console.error('读取 blast-level 失败:', error);
    return '';
  }
}

export function saveBlastLevel(value: string, extras: Omit<BlastLevelStorage, 'value' | 'updatedAt'> = {}): void {
  const level = value.trim();
  if (!level) return;

  try {
    const storageValue: BlastLevelStorage = {
      ...extras,
      value: level,
      updatedAt: new Date().toISOString(),
    };
    sessionStorage.setItem(BLAST_LEVEL_STORAGE_KEY, JSON.stringify(storageValue));
    updateProjectData({ explosibility_lassification: level });
  } catch (error) {
    console.error('保存 blast-level 失败:', error);
  }
}

/**
 * 获取 ProjectData
 */
export function getProjectData(): ProjectData {
  try {
    const data = sessionStorage.getItem(STORAGE_KEY);
    if (data) {
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('读取 ProjectData 失败:', error);
  }
  return {};
}

/**
 * 更新 ProjectData（部分更新）
 * @param updates 要更新的字段
 */
export function updateProjectData(updates: Partial<ProjectData>): void {
  try {
    const currentData = getProjectData();
    const newData = { ...currentData, ...updates };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(newData));
  } catch (error) {
    console.error('更新 ProjectData 失败:', error);
  }
}

/**
 * 设置 ProjectData（完全替换）
 * @param data 完整的 ProjectData
 */
export function setProjectData(data: ProjectData): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error('设置 ProjectData 失败:', error);
  }
}

/**
 * 清除 ProjectData
 */
export function clearProjectData(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('清除 ProjectData 失败:', error);
  }
}

/**
 * 打印当前 ProjectData 的内容（用于调试）
 */
export function logProjectData(): void {
  const data = getProjectData();
  console.log('📋 [ProjectData] 当前数据:', data);
}

/**
 * 初始化 ProjectData（在创建新项目时调用）
 */
export function initProjectData(initialData: Partial<ProjectData> = {}): void {
  // 从 methodStore 读取当前工法选择，如果不存在则使用默认值
  // 工法选择模块默认是 'daJi'（全机械钻孔装药），对应 isMachine = 1
  let isMachine = 1; // 默认值：全机械钻孔装药
  try {
    const methodData = sessionStorage.getItem('method-store');
    if (methodData) {
      const parsed = JSON.parse(methodData);
      if (parsed.state?.workMethod) {
        isMachine = parsed.state.workMethod === 'daJi' ? 1 : 0;
      }
    }
  } catch (e) {
    console.warn('读取工法选择数据失败，使用默认值:', e);
  }
  
  const defaultData: ProjectData = {
    excavationCode: '001001',
    isMachine: isMachine, // 根据工法选择模块的默认值设置为 1
    chargeType: 1,
    offsetX: 0,
    offsetY: 0,
    ...initialData
  };
  setProjectData(defaultData);
}

/**
 * 从各个 Store 同步数据到 ProjectData
 * 用于在数据变化时自动更新
 */
export function syncProjectDataFromStores(): void {
  try {
    // 1. 开挖方式（从 localStorage）
    const selectedTemplate = localStorage.getItem('selectedTemplate');
    if (selectedTemplate) {
      try {
        const template = JSON.parse(selectedTemplate);
        const excavationCodeMap: Record<string, string> = {
          'full-wedge-1': '001001',
          'full-wedge-2': '001001',
          'full-straight-1': '001002',
          'full-straight-2': '001002',
          'partial-wedge-1': '001003',
          'partial-wedge-2': '001003',
          'partial-straight-1': '001004',
          'partial-straight-2': '001004',
        };
        const excavationCode = excavationCodeMap[template.id] || '001001';
        updateProjectData({ excavationCode });
      } catch (e) {
        console.warn('解析 selectedTemplate 失败:', e);
      }
    }

    // 2. 岩石种类（从 rockSpeciesStore）
    try {
      const rockSpeciesData = sessionStorage.getItem('rock-species');
      if (rockSpeciesData) {
        const parsed = JSON.parse(rockSpeciesData);
        if (parsed.state?.selectedRockTypeId !== undefined && parsed.state.selectedRockTypeId !== null) {
          const rockId = typeof parsed.state.selectedRockTypeId === 'string' 
            ? parseFloat(parsed.state.selectedRockTypeId) 
            : parsed.state.selectedRockTypeId;
          updateProjectData({ rockId });
        }
      }
    } catch (e) {
      console.warn('读取岩石种类数据失败:', e);
    }

    // 3. 岩石强度（从 rockStrengthStore）
    try {
      const rockStrengthData = sessionStorage.getItem('rock-strength');
      if (rockStrengthData) {
        const parsed = JSON.parse(rockStrengthData);
        
        // 从 selectedStrength 解析 rockStrength（与项目中其他地方的逻辑保持一致）
        let rockStrength: number | null = null;
        if (parsed.state?.selectedStrength) {
          const rockStrengthStr = parsed.state.selectedStrength;
          rockStrength = parseFloat(rockStrengthStr.replace(/[^\d.-]/g, '')) || null;
        }
        
        // 如果解析失败，尝试使用 ucs 值
        if (rockStrength === null && parsed.state?.ucs !== undefined && parsed.state.ucs !== null) {
          rockStrength = parsed.state.ucs;
        }
        
        if (rockStrength !== null && !isNaN(rockStrength)) {
          // 转换为 Pa（后端存储单位）
          const ucsInPa = rockStrength * 1000000;
          updateProjectData({ ucs: ucsInPa });
          
          // 🔧 自动计算可爆性指数：rockStrength (MPa) / 10
          const explosivityIndex = rockStrength / 10;
          updateProjectData({ explosivityIndex });
        }
      }
    } catch (e) {
      console.warn('读取岩石强度数据失败:', e);
    }

    // 4. 岩体结构（从 rockStructureStore）
    try {
      const rockStructureData = sessionStorage.getItem('rock-structure');
      if (rockStructureData) {
        const parsed = JSON.parse(rockStructureData);
        if (parsed.state?.selectedScore !== undefined && parsed.state.selectedScore !== '') {
          updateProjectData({ structureScore: parseFloat(parsed.state.selectedScore) });
        }
        if (parsed.state?.rockClassification !== undefined && parsed.state.rockClassification !== '') {
          updateProjectData({ rockClassification: parseFloat(parsed.state.rockClassification) });
        }
      }
    } catch (e) {
      console.warn('读取岩体结构数据失败:', e);
    }

    // 5. 岩石结构面（从 rockStructureFaceStore）
    try {
      const rockStructureFaceData = sessionStorage.getItem('rock-structure-face');
      if (rockStructureFaceData) {
        const parsed = JSON.parse(rockStructureFaceData);
        if (parsed.state?.selectedValues) {
          const { cementing = 0, roughness = 0, weathering = 0 } = parsed.state.selectedValues;
          const structuralPlaneScore = cementing + roughness + weathering;
          updateProjectData({ structuralPlaneScore });
        }
      }
    } catch (e) {
      console.warn('读取岩石结构面数据失败:', e);
    }

    // 6. 隧道地应力（从 groundStressStore）
    try {
      const blastLevel = readStoredBlastLevel();
      if (blastLevel) {
        updateProjectData({ explosibility_lassification: blastLevel });
      }
    } catch (e) {
      console.warn('读取 blast-level 数据失败:', e);
    }

    try {
      const groundStressData = sessionStorage.getItem('ground-stress');
      if (groundStressData) {
        const parsed = JSON.parse(groundStressData);
        if (parsed.state?.tunnelDepthValue) {
          const buriedDeep = parseFloat(parsed.state.tunnelDepthValue);
          if (!isNaN(buriedDeep)) {
            updateProjectData({ buriedDeep });
          }
        }
        if (parsed.state?.stressValue) {
          // 转换为 Pa（后端存储单位）
          const stressInPa = parseFloat(parsed.state.stressValue) * 1000000;
          if (!isNaN(stressInPa)) {
            updateProjectData({ initialGroundStress: stressInPa });
          }
        }
      }
    } catch (e) {
      console.warn('读取隧道地应力数据失败:', e);
    }

    // 7. 工法选择（从 methodStore）
    try {
      const methodData = sessionStorage.getItem('method-store');
      if (methodData) {
        const parsed = JSON.parse(methodData);
        if (parsed.state?.workMethod) {
          const isMachine = parsed.state.workMethod === 'daJi' ? 1 : 0;
          updateProjectData({ isMachine });
        }
      }
    } catch (e) {
      console.warn('读取工法选择数据失败:', e);
    }

    // 8. 项目ID
    const projectId = sessionStorage.getItem('projectId');
    if (projectId) {
      updateProjectData({ id: projectId });
    }

    // 9. workFace
    const workFace = sessionStorage.getItem('workFace');
    if (workFace) {
      updateProjectData({ workfaceId: workFace });
    }

    // 10. 组织信息（从登录会话缓存）
    try {
      const userStorage = localStorage.getItem('user-storage');
      if (userStorage) {
        const parsed = JSON.parse(userStorage);
        const orgId = parsed.state?.currentUser?.orgId || parsed.state?.userInfo?.map?.orgId;
        if (orgId) {
          updateProjectData({ orgId: String(orgId) });
        }
      }
    } catch (e) {
      console.warn('读取用户组织信息失败:', e);
    }

    // 11. 现场工况与参数设计（从 SavedProjectMessage）
    try {
      const savedProjectMessage = sessionStorage.getItem('SavedProjectMessage');
      if (savedProjectMessage) {
        const parsed = JSON.parse(savedProjectMessage);
        if (parsed.DrillingData) {
          const drilling = parsed.DrillingData;
          const updates: any = {};
          
          // 炮孔直径（mm 转换为 m）
          if (drilling.diameter) {
            updates.holeDiameter = parseFloat(drilling.diameter) / 1000;
          }
          // 设计进尺
          if (drilling.advance) {
            updates.holeLength = parseFloat(drilling.advance);
          }
          // 炸药密度
          if (drilling.density) {
            updates.explosiveDensity = parseFloat(drilling.density);
          }
          // 炸药爆速
          if (drilling.burstSpeed) {
            updates.d = parseFloat(drilling.burstSpeed);
          }
          // 装药类型（从 radio 或 chargeType）
          if (drilling.radio) {
            updates.chargeType = Number(drilling.radio);
          } else if (drilling.chargeType !== undefined && drilling.chargeType !== null) {
            updates.chargeType = Number(drilling.chargeType);
          }
          // 坐标偏移量
          if (drilling.offsetX !== undefined && drilling.offsetX !== '' && drilling.offsetX !== null) {
            updates.offsetX = parseFloat(drilling.offsetX) || 0;
          }
          if (drilling.offsetY !== undefined && drilling.offsetY !== '' && drilling.offsetY !== null) {
            updates.offsetY = parseFloat(drilling.offsetY) || 0;
          }
          
          if (Object.keys(updates).length > 0) {
            updateProjectData(updates);
          }
        }
      }
    } catch (e) {
      console.warn('读取现场工况与参数设计数据失败:', e);
    }
  } catch (error) {
    console.error('同步 ProjectData 失败:', error);
  }
}

