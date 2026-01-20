// 侧边栏图标
import { Import, BlastArea, RockSpecies, Strength, RockStructure, RockStructureFace, BlastLevel, SiteCondition, AutoHole, Network, DrillPath, Reference, SafetyCheck, Cost, Export, Optimization } from './sidebar'

// 工具栏图标
import { Undo, Redo, Delete, Duplicate, Search, Download, Compress, Expand, Refresh, Add, CopyStyle } from './toolbar'

// 对齐图标
import { AlignLeft, AlignCenter, AlignRight, AlignTop, AlignMiddle, AlignBottom, BringToFront, SendToBack } from './align'

// 文本排版图标
import { Bold, Italic, Underline, TextColor, TextAlignLeft, TextAlignCenter, TextAlignRight, TextAlignJustify, LetterCase, Spacing } from './text'

// 通用图标
import { AngleDoubleLeft, Locked, Unlocked, Opacity, FlipHorizontal, FlipVertical, CloudCheck, Logo, AddCircleOutline, RemoveCircleOutline, EyeCrossed, TimePast, InformationCircleOutline, SwapHorizontal, ArrowBackOutline, ArrowDownOutline, Background, Presentation } from './common'

// 统一导出类（兼容旧代码）
class Icons {
  // 侧边栏图标
  static Import = Import
  static BlastArea = BlastArea
  static RockSpecies = RockSpecies
  static Strength = Strength
  static RockStructure = RockStructure
  static RockStructureFace = RockStructureFace
  static BlastLevel = BlastLevel
  static SiteCondition = SiteCondition
  static AutoHole = AutoHole
  static Network = Network
  static DrillPath = DrillPath
  static Reference = Reference
  static SafetyCheck = SafetyCheck
  static Cost = Cost
  static Export = Export
  static Optimization = Optimization
  
  // 工具栏图标
  static Undo = Undo
  static Redo = Redo
  static Delete = Delete
  static Duplicate = Duplicate
  static Search = Search
  static Download = Download
  static Compress = Compress
  static Expand = Expand
  static Refresh = Refresh
  static Add = Add
  static CopyStyle = CopyStyle
  
  // 对齐图标
  static AlignLeft = AlignLeft
  static AlignCenter = AlignCenter
  static AlignRight = AlignRight
  static AlignTop = AlignTop
  static AlignMiddle = AlignMiddle
  static AlignBottom = AlignBottom
  static BringToFront = BringToFront
  static SendToBack = SendToBack
  
  // 文本排版图标
  static Bold = Bold
  static Italic = Italic
  static Underline = Underline
  static TextColor = TextColor
  static TextAlignLeft = TextAlignLeft
  static TextAlignCenter = TextAlignCenter
  static TextAlignRight = TextAlignRight
  static TextAlignJustify = TextAlignJustify
  static LetterCase = LetterCase
  static Spacing = Spacing
  
  // 通用图标
  static AngleDoubleLeft = AngleDoubleLeft
  static Locked = Locked
  static Unlocked = Unlocked
  static Opacity = Opacity
  static FlipHorizontal = FlipHorizontal
  static FlipVertical = FlipVertical
  static CloudCheck = CloudCheck
  static Logo = Logo
  static AddCircleOutline = AddCircleOutline
  static RemoveCircleOutline = RemoveCircleOutline
  static EyeCrossed = EyeCrossed
  static TimePast = TimePast
  static InformationCircleOutline = InformationCircleOutline
  static SwapHorizontal = SwapHorizontal
  static ArrowBackOutline = ArrowBackOutline
  static ArrowDownOutline = ArrowDownOutline
  static Background = Background
  static Presentation = Presentation
  
  // 兼容旧代码的别名
  static Layers = AlignLeft
  static Text = Bold
  static Graphics = Presentation
}

export default Icons

// 也导出各子目录，方便按需引入
export * from './sidebar'
export * from './toolbar'
export * from './align'
export * from './text'
export * from './common'
