import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ROCK_TYPE_CODES, rockTypeApi, type RockTypeItem } from '~/api/rockType';

export interface RockTypeOption {
  id: string | number;
  name: string;
  foreign_name: string;
  type_code: string;
  type_code_name?: string;
  label: string;
}

interface RockTypeGroups {
  igneous: RockTypeOption[];
  sedimentary: RockTypeOption[];
  metamorphic: RockTypeOption[];
}

const emptyRockTypeGroups: RockTypeGroups = {
  igneous: [],
  sedimentary: [],
  metamorphic: [],
};

const toRockTypeOption = (item: RockTypeItem): RockTypeOption => ({
  ...item,
  label: item.foreign_name ? `${item.name}（${item.foreign_name}）` : item.name,
});

const groupRockTypes = (items: RockTypeItem[]): RockTypeGroups => ({
  igneous: items.filter((item) => item.type_code === ROCK_TYPE_CODES.igneous).map(toRockTypeOption),
  sedimentary: items.filter((item) => item.type_code === ROCK_TYPE_CODES.sedimentary).map(toRockTypeOption),
  metamorphic: items.filter((item) => item.type_code === ROCK_TYPE_CODES.metamorphic).map(toRockTypeOption),
});

interface RockSpeciesState {
  selectedRockType: string;
  selectedRockTypeId: string | number | null;
  uploadedImage: string | null;
  uploadedFileName: string | null;
  rockType: RockTypeGroups;
  rockTypeLoading: boolean;
  rockTypeLoaded: boolean;
  rockTypeError: string | null;
  setSelectedRockType: (type: string) => void;
  setSelectedRockTypeId: (id: string | number | null) => void;
  setUploadedImage: (image: string | null) => void;
  setUploadedFileName: (filename: string | null) => void;
  setRockType: (rockType: RockTypeGroups) => void;
  loadRockTypes: (force?: boolean) => Promise<void>;
  resetState: () => void;
}

// 创建持久化的store
export const useRockSpeciesStore = create<RockSpeciesState>()(
  persist(
    (set) => ({
      selectedRockType: '',
      selectedRockTypeId: null,
      uploadedImage: null,
      uploadedFileName: null,
      rockType: emptyRockTypeGroups,
      rockTypeLoading: false,
      rockTypeLoaded: false,
      rockTypeError: null,
      setSelectedRockType: (type) => set({ selectedRockType: type }),
      setSelectedRockTypeId: (id) => set({ selectedRockTypeId: id }),
      setUploadedImage: (image) => set({ uploadedImage: image }),
      setUploadedFileName: (filename) => set({ uploadedFileName: filename }),
      setRockType: (rockType) => set({ rockType, rockTypeLoaded: true, rockTypeError: null }),
      loadRockTypes: async (force = false) => {
        const { rockTypeLoaded, rockTypeLoading } = useRockSpeciesStore.getState();
        if (!force && (rockTypeLoaded || rockTypeLoading)) return;

        set({ rockTypeLoading: true, rockTypeError: null });
        try {
          const response = await rockTypeApi.getAll();
          if (response.code !== 1) {
            throw new Error(response.msg || '获取岩石种类失败');
          }

          set({
            rockType: groupRockTypes(response.data),
            rockTypeLoaded: true,
            rockTypeLoading: false,
            rockTypeError: null,
          });
        } catch (error: any) {
          set({
            rockTypeLoading: false,
            rockTypeError: error?.message || '获取岩石种类失败',
          });
        }
      },
      resetState: () => set({
        selectedRockType: '',
        selectedRockTypeId: null,
        uploadedImage: null,
        uploadedFileName: null
      })
    }),
    {
      name: 'rock-species', // sessionStorage中的键名
      getStorage: () => sessionStorage, // 使用sessionStorage作为存储
    }
  )
); 
