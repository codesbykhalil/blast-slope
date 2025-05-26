import request from '~/utils/request';

// API 的基础路径
const api_name = 'http://111.229.115.234:8099/project'; // 修改为新的基础路径

/**
 * 计算 API 对象，包含获取爆破等级的方法
 */
export const calculateApi = {
    /**
     * 异步获取爆破等级的方法
     * @param data - 请求数据对象
     * @param data.rockId - 岩石 ID
     * @param data.ucs - 单轴抗压强度
     * @param data.structureScore - 结构得分
     * @param data.structuralPlaneScore - 结构面得分
     * @param data.rockLEvel - 岩石等级
     * @returns 返回一个 Promise，解析为请求的响应结果
     */
    getBlastlevel: (data: {
        rockId: string;
        ucs: number;
        structureScore: string;
        structuralPlaneScore: number;
        rockLEvel: string;
    }) => {
        console.log(data)
        try {
            return request({
                url: `${api_name}/get_exp_class`, // 修改请求的具体路径
                method: 'post',
                data,
            });
        } catch (error) {
            console.error('获取爆破等级时发生错误:', error);
            throw error;
        }
    },
};