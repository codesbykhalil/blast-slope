import type { AxiosResponse } from 'axios';
import request from '~/utils/request';

// Long 类型定义：用于表示大整数，支持 string 和 bigint 类型
// 在实际使用中，主要使用 string 类型来保持精度，避免 JSON 序列化时丢失精度
type Long = string | bigint;

// 符合后端 HoleSyncDTO 的数据结构（根据接口文档）
// 注意：projectId 使用 Long 类型，因为大整数需要保持为字符串以避免精度丢失
interface UpsertItem {
  type: 'cutting' | 'surrounding' | 'auxiliary'; // 炮孔类型（必填）
  id: number | string | null; // 更新时必填（数字或long类型的字符串），新增时必须为null
  projectId: Long; // 必填：应与外层projectId一致（Long类型，支持大整数精度）
  x1: number; // 起点X坐标（必填，数字类型）
  y1: number; // 起点Y坐标（必填，数字类型）
  z1: number; // 起点Z坐标（必填，数字类型）
  x2: number; // 终点X坐标（必填，数字类型）
  y2: number; // 终点Y坐标（必填，数字类型）
  z2: number; // 终点Z坐标（必填，数字类型）
  isBottom?: number; // 仅周边孔需要（0=拱墙孔，1=底板孔，整数类型）
  shrinkNum?: number; // 仅辅助孔/内圈孔需要（0=内圈孔，>0=辅助孔，整数类型）
}

interface DeleteItem {
  type: 'cutting' | 'surrounding' | 'auxiliary'; // 炮孔类型（必填）
  ids: (number | string)[]; // 要删除的主键ID数组（必填，支持数字或long类型的字符串）
}

interface HoleSyncDTO {
  projectId: Long; // 必填：项目ID（Long类型，支持大整数精度，后端会正确解析）
  upserts: UpsertItem[]; // 新增或更新的条目（必填，可为空数组，根据接口文档示例）
  deletes: DeleteItem[]; // 要删除的条目（必填，可为空数组，根据接口文档示例）
}

// 响应数据结构
// 注意：新增和更新都使用 updated 字段统计
// - 新增时：id 为 null，后端会插入新记录
// - 更新时：id 有值，后端会更新现有记录
interface SyncResponse {
  code: number; // 1=成功，0=失败，2=数据过期
  msg: string | null; // 错误信息，成功时为null
  data: {
    updated: {
      cutting: number; // 新增和更新的掏槽孔总数
      surrounding: number; // 新增和更新的周边孔总数
      auxiliary: number; // 新增和更新的辅助孔总数
    };
    deleted: {
      cutting: number;
      surrounding: number;
      auxiliary: number;
    };
    newIds: {
      cutting: string[]; // 新增的掏槽孔ID数组
      surrounding: string[]; // 新增的周边孔ID数组
      auxiliary: string[]; // 新增的辅助孔ID数组
    };
  } | null;
}

export default {
  // 更新/保存炮孔坐标（符合后端 HoleSyncDTO 格式）
  updateCoordinates: (data: HoleSyncDTO): Promise<AxiosResponse<SyncResponse>> => {
    // 在 API 层也添加日志，确保数据正确传递
    console.log('=== API 层：发送请求 ===');
    console.log('请求 URL:', `/project/sync`);
    console.log('请求方法: POST');
    console.log('请求体数据（原始）:', data);
    console.log('projectId（原始）:', data.projectId, '类型:', typeof data.projectId);
    
    // 对于大整数 projectId，需要特殊处理以避免精度丢失
    // 问题：JavaScript 的 Number 类型无法精确表示超出安全范围的大整数（> 2^53 - 1）
    // 解决方案：
    // 1. 将 projectId 统一转换为字符串（避免任何 Number 转换导致精度丢失）
    // 2. 手动构建 JSON 字符串，确保 projectId 在 JSON 中表现为数字格式（不带引号）
    // 3. 使用 fetch 直接发送 JSON 字符串，避免 JSON.parse 导致精度丢失
    
    // 关键步骤1：确保所有 projectId 字段都是字符串类型（避免精度丢失）
    const originalProjectId = String(data.projectId);
    console.log('=== 确保 projectId 为字符串 ===');
    console.log('原始 projectId:', data.projectId, '类型:', typeof data.projectId);
    console.log('转换后的 projectId（字符串）:', originalProjectId);
    
    // 关键步骤2：直接操作原始数据，避免 JSON.parse(JSON.stringify) 导致精度丢失
    // 创建数据副本，但保持 projectId 为字符串
    const dataCopy: any = {
      projectId: originalProjectId, // 保持字符串
      upserts: data.upserts?.map((item: any) => ({
        ...item,
        projectId: String(item.projectId || originalProjectId) // 确保每个 upsert 的 projectId 也是字符串
      })) || [],
      deletes: data.deletes || []
    };
    
    console.log('处理后的数据（所有 projectId 都是字符串）:', dataCopy);
    
    // 关键步骤3：手动构建 JSON 字符串，避免 JSON.stringify 对大整数的自动转换
    // 这样可以完全控制 projectId 在 JSON 中的格式
    let jsonString = JSON.stringify(dataCopy, (key, value) => {
      // 对于 projectId 字段，保持字符串形式（后面会用正则替换为数字格式）
      if (key === 'projectId' && typeof value === 'string') {
        return value; // 保持字符串，以便后续用正则替换
      }
      return value;
    });
    console.log('JSON 序列化后（projectId 为字符串形式）:', jsonString.substring(0, 500));
    
    // 关键步骤4：手动替换字符串形式的 projectId 为数字格式（去掉引号）
    // 这样在 JSON 中 projectId 表现为数字，但不会丢失精度（因为我们直接操作字符串）
    
    // 替换所有 projectId 字段（包括外层和 upserts 中的）
    // 使用更精确的正则，确保只匹配 projectId 字段
    jsonString = jsonString.replace(
      /"projectId"\s*:\s*"(\d+)"/g,
      (match, numberStr) => {
        // 验证精度：确保替换后的值与原始值完全一致
        if (numberStr !== originalProjectId) {
          console.warn(`⚠️ 警告：projectId 可能不一致 - 原始: ${originalProjectId}, 匹配: ${numberStr}`);
        }
        console.log(`✅ 替换 projectId: "${numberStr}" -> ${numberStr} (数字格式，保持精度)`);
        return `"projectId":${numberStr}`;
      }
    );
    
    // 验证是否所有 projectId 都已正确替换
    const remainingStringProjectIds = jsonString.match(/"projectId"\s*:\s*"[^"]+"/g);
    if (remainingStringProjectIds && remainingStringProjectIds.length > 0) {
      console.warn('⚠️ 仍有 projectId 为字符串格式:', remainingStringProjectIds);
    }
    
    // 替换 upserts 和 deletes 中的 id 字段（但 null 保持不变）
    jsonString = jsonString.replace(
      /"id"\s*:\s*"(\d+)"/g,
      (match, numberStr) => {
        console.log(`✅ 替换 id: "${numberStr}" -> ${numberStr} (数字格式，保持精度)`);
        return `"id":${numberStr}`;
      }
    );
    
    // 替换 deletes 中的 ids 数组中的字符串数字
    jsonString = jsonString.replace(
      /"ids"\s*:\s*\[([^\]]+)\]/g,
      (match, idsContent) => {
        // 将数组中的字符串数字替换为数字
        const replaced = idsContent.replace(/"(\d+)"/g, (_m: string, num: string) => {
          console.log(`✅ 替换 ids 数组中的: "${num}" -> ${num} (数字格式)`);
          return num;
        });
        return `"ids":[${replaced}]`;
      }
    );
    
    console.log('=== 最终 JSON 字符串（已处理大整数） ===');
    console.log(jsonString);
    console.log('projectId 在 JSON 中的格式:', jsonString.match(/"projectId"\s*:\s*(\d+)/)?.[0]);
    
    // 关键步骤5：验证 JSON 字符串中的 projectId 是否保持精度
    const allProjectIdMatches = jsonString.match(/"projectId"\s*:\s*(\d+)/g);
    if (allProjectIdMatches) {
      console.log('=== 精度验证 ===');
      console.log('原始 projectId (sessionStorage):', originalProjectId);
      console.log('JSON 中所有 projectId 字段数量:', allProjectIdMatches.length);
      
      let hasPrecisionLoss = false;
      allProjectIdMatches.forEach((match, index) => {
        const jsonProjectId = match.match(/(\d+)/)?.[1];
        if (jsonProjectId && jsonProjectId !== originalProjectId) {
          console.error(`❌ projectId[${index}] 精度丢失！`);
          console.error(`  原始值: ${originalProjectId}`);
          console.error(`  JSON中的值: ${jsonProjectId}`);
          try {
            const diff = BigInt(originalProjectId) - BigInt(jsonProjectId);
            console.error(`  差异: ${diff.toString()}`);
          } catch (e) {
            console.error(`  无法计算差异（可能超出范围）`);
          }
          hasPrecisionLoss = true;
        }
      });
      
      if (!hasPrecisionLoss) {
        console.log('✅ 所有 projectId 字段精度保持完整');
      } else {
        throw new Error(`projectId 精度丢失：原始值 ${originalProjectId} 与 JSON 中的值不一致`);
      }
    } else {
      console.warn('⚠️ 未找到任何 projectId 字段');
    }
    
    // 直接使用 fetch API 发送 JSON 字符串，避免 axios 可能的二次序列化
    // 这样可以确保发送的数据完全是我们构建的 JSON 字符串，不会丢失精度
    console.log('=== 使用 fetch API 直接发送 JSON 字符串 ===');
    
    // 最终验证已经在步骤5中完成，这里不再重复验证
    
    console.log('发送的 JSON 字符串（前300字符）:', jsonString.substring(0, 300));
    console.log('发送的 JSON 字符串（完整）:', jsonString);
    console.log('projectId 在发送的字符串中:', jsonString.match(/"projectId"\s*:\s*(\d+)/)?.[0]);
    
    // 验证 JSON 字符串的完整性（尝试解析，但不使用解析后的数据）
    // 注意：JSON.parse 可能会丢失大整数的精度，但这不影响实际发送的 JSON 字符串
    try {
      const testParse = JSON.parse(jsonString);
      console.log('✅ JSON 字符串格式正确');
      // 注意：这里不比较 parsedProjectId，因为 JSON.parse 可能会丢失精度
      // 但实际发送的 JSON 字符串是正确的（字符串格式，精度完整）
    } catch (e) {
      console.error('❌ JSON 字符串格式错误:', e);
      throw e;
    }
    
    console.log('=== 发送请求（统一 request 实例）===');
    console.log('URL:', `/project/sync`);
    console.log('Method: POST');
    console.log('Body 类型:', typeof jsonString);
    console.log('Body 长度:', jsonString.length);
    console.log('Body 中的 projectId:', jsonString.match(/"projectId"\s*:\s*(\d+)/)?.[0]);
    
    return request({
      url: '/project/sync',
      method: 'post',
      data: jsonString,
      // 直接传递已经构建好的 JSON 字符串，避免 axios 再次序列化导致精度问题
      transformRequest: [(payload) => payload]
    }).then((response) => {
      console.log('=== API 层：收到响应 ===');
      console.log('响应状态码:', response.status);
      console.log('响应数据:', response.data);
      
      if (response?.data?.data && typeof response.data.data === 'object') {
        const responseProjectId = (response.data.data as any).projectId;
        if (responseProjectId !== undefined) {
          const responseProjectIdStr = String(responseProjectId);
          if (responseProjectIdStr !== originalProjectId) {
            console.warn('⚠️ 警告：响应中的 projectId 与发送的 projectId 不一致');
            console.warn(`  发送的 projectId: ${originalProjectId}`);
            console.warn(`  响应的 projectId: ${responseProjectIdStr}`);
            console.warn(`  注意：这可能是 JSON.parse 导致的精度丢失，不影响实际保存的数据`);
            console.warn(`  应使用 sessionStorage 中的原始 projectId，而不是响应中的 projectId`);
          }
        }
      }
      
      return response;
    }).catch(error => {
      console.error('=== API 层：请求失败 ===');
      console.error('错误信息:', error);
      throw error;
    });
  }
}

// 导出类型供其他模块使用
export type { Long, HoleSyncDTO, UpsertItem, DeleteItem, SyncResponse };


