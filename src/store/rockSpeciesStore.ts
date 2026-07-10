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

const getRockTypeCategory = (item: RockTypeItem): keyof RockTypeGroups | null => {
  if (item.type_code === ROCK_TYPE_CODES.igneous) return 'igneous';
  if (item.type_code === ROCK_TYPE_CODES.sedimentary) return 'sedimentary';
  if (item.type_code === ROCK_TYPE_CODES.metamorphic) return 'metamorphic';

  return null;
};

const groupRockTypes = (items: RockTypeItem[]): RockTypeGroups => {
  return items.reduce<RockTypeGroups>((groups, item) => {
    const category = getRockTypeCategory(item);
    if (category) {
      groups[category].push(toRockTypeOption(item));
    }
    return groups;
  }, {
    igneous: [],
    sedimentary: [],
    metamorphic: [],
  });
};

const hasRockTypeOptions = (rockType: RockTypeGroups) =>
  rockType.igneous.length > 0 || rockType.sedimentary.length > 0 || rockType.metamorphic.length > 0;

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
        const { rockType, rockTypeLoaded, rockTypeLoading } = useRockSpeciesStore.getState();
        if (!force && (rockTypeLoading || (rockTypeLoaded && hasRockTypeOptions(rockType)))) return;

        set({ rockTypeLoading: true, rockTypeError: null });
        try {
          const response = await rockTypeApi.getAll();
          if (![1, 200].includes(response.code)) {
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
      version: 1,
      migrate: (persistedState: any) => ({
        selectedRockType: persistedState?.selectedRockType ?? '',
        selectedRockTypeId: persistedState?.selectedRockTypeId ?? null,
        uploadedImage: persistedState?.uploadedImage ?? null,
        uploadedFileName: persistedState?.uploadedFileName ?? null,
      }),
      partialize: (state) => ({
        selectedRockType: state.selectedRockType,
        selectedRockTypeId: state.selectedRockTypeId,
        uploadedImage: state.uploadedImage,
        uploadedFileName: state.uploadedFileName,
      }),
    }
  )
); 
