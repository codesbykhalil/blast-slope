import { nanoid } from "nanoid";
import { SaveProjectMessage, HoleData, SectionKey } from "../types";

// 初始项目状态
export const initialProjectState: SaveProjectMessage = {
  chargeType: '1',
  burstSpeed: '',
  diameter: ''
};

// 初始孔数据
export const initialHoleData: HoleData = {
  id: nanoid(),
  x1: 0,
  y1: 0,
  x2: 0,
  y2: 0
};

// 初始展开的部分
export const initialExpandedSections: Record<SectionKey | string, boolean> = {
  drilling: true,
  cutting: true,
  surrounding: true,
  explosive: true,
  help: true,
  hole: true
};

// 初始钻孔状态
export const initialDrillingState = {
  diameter: '50',
  advance: '4.8',
  radio: '1',
  density: '1100',
  burstSpeed: '4100',
};

// 初始掏槽状态
export const initialCuttingState = {
  cuttingDc: '40',
  cuttingNum: '5',
  cuttingRow: '4',
  cuttingN: '1',
  emptyCuttingDc: '',
  emptyHoles: '',
  radio1: '1',
  adjustFactor: '0.5',
  radio2: '1',
  radio3: '2',
  machineLength: '0',
  minAngle: '0',
  firstAngle: '0',
  radio4: '1',
  FSTC: '15',
  FSTC_depth: '15',
  duplexLength: '15'
};

// 初始周边状态
export const initialSurroundingState = {
  surDc: '40',
  heterodyneAngle: '5',
  surHoleSpacing: '',
  blastThick: ''
};

// 初始辅助状态
export const initialAuxiliaryState = {
  auxDc: '40',
  ratioRow: '0.8',
  ratioSpacing: '0.8'
};

// 初始孔数据状态
export const initialHoleDataState = {
  holeData: [],
  showTable: false,
  holeArrangement: []
}; 