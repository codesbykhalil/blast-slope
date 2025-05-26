import { calculateApi } from '~/api/calculate';
import auxiliaryHolesApi from '~/api/auxiliaryHoles';
import cuttingApi from '~/api/cutting';
import surroundingHolesApi from '~/api/surroundingHoles';

// 导出所有API
export {
  calculateApi,
  auxiliaryHolesApi,
  cuttingApi,
  surroundingHolesApi
};

// 也可以重新导出API类型
export * from './types';
