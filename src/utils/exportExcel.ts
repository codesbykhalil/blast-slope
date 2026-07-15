/**
 * Excel导出工具函数
 * 用于导出炮孔信息到Excel表格
 */

interface HoleData {
  x: number
  y: number
  z: number
}

interface DetonationHole {
  hole_index: number
  coordinates: [number, number] | [number, number, number]
  detonation_sequence: number
}

interface DetonationSequence {
  sequence: number
  row_index: number
  holes: DetonationHole[]
}

interface DetonationInitiation {
  x1: number
  y1: number
  display_row?: number
  row_index?: number
}

/**
 * 导出炮孔信息到Excel
 * @returns Promise<void>
 */
export async function exportHoleInfoToExcel(): Promise<void> {
  try {
    // 从sessionStorage读取炮孔数据
    const holesDataStr = sessionStorage.getItem('holes_data')
    if (!holesDataStr) {
      throw new Error('未找到炮孔数据，请先完成一键布孔')
    }

    const holesData = JSON.parse(holesDataStr)
    const holes3d = holesData.holes_3d as HoleData[]
    
    if (!holes3d || holes3d.length === 0) {
      throw new Error('炮孔数据为空')
    }

    console.log('[ExportExcel] 准备导出炮孔数据:', holes3d.length, '个炮孔')

    // 从起爆网络store中获取排号信息
    const networkDataStr = sessionStorage.getItem('network-storage')
    let initiations: DetonationInitiation[] = []
    let detonationSequences: DetonationSequence[] = []
    
    if (networkDataStr) {
      try {
        const networkData = JSON.parse(networkDataStr)
        initiations = Array.isArray(networkData.state?.initiations) ? networkData.state.initiations : []
        detonationSequences = networkData.state?.detonationSequences || []
        console.log('[ExportExcel] 找到起爆网络数据，共', initiations.length, '个起爆孔')
      } catch (e) {
        console.warn('[ExportExcel] 解析起爆网络数据失败:', e)
      }
    }

    // 创建炮孔坐标到排号的映射
    // 使用起爆网络中的数据，每个sequence包含row_index和holes
    const holeCoordToRowMap = new Map<string, number>()

    if (initiations.length > 0) {
      initiations.forEach((initiation) => {
        const x = Number(initiation.x1).toFixed(2)
        const y = Number(initiation.y1).toFixed(2)
        const row = initiation.display_row ?? (
          typeof initiation.row_index === 'number' ? initiation.row_index + 1 : undefined
        )
        if (typeof row === 'number') {
          holeCoordToRowMap.set(`${x},${y}`, row)
        }
      })
    } else {
      detonationSequences.forEach(seq => {
        seq.holes.forEach(hole => {
          const x = hole.coordinates[0].toFixed(2)
          const y = hole.coordinates[1].toFixed(2)
          holeCoordToRowMap.set(`${x},${y}`, seq.row_index)
        })
      })
    }
    
    console.log('[ExportExcel] 创建坐标到排号映射，共', holeCoordToRowMap.size, '个炮孔有排号信息')

    // 动态导入xlsx库
    const XLSX = await import('xlsx')

    // 准备Excel数据
    // 假设炮孔深度为固定值或从其他数据源获取，这里暂时使用默认值
    const defaultHoleDepth = 5.0 // 默认炮孔深度5米

    const excelData = holes3d.map((hole: HoleData, index: number) => {
      // 使用XY坐标查找排号（Z坐标可能略有不同）
      const x = typeof hole.x === 'number' ? hole.x.toFixed(2) : String(hole.x)
      const y = typeof hole.y === 'number' ? hole.y.toFixed(2) : String(hole.y)
      const z = typeof hole.z === 'number' ? hole.z.toFixed(2) : String(hole.z)
      const key = `${x},${y}`
      const rowIndex = holeCoordToRowMap.get(key) || '-'
      
      // 孔底Z坐标（假设垂直向下钻孔）
      const bottomZ = typeof hole.z === 'number' ? (hole.z - defaultHoleDepth).toFixed(2) : '-'
      
      // 炮孔长度
      const holeLength = defaultHoleDepth.toFixed(2)

      return {
        '序号': index + 1,
        'X坐标': x,
        'Y坐标': y,
        '孔口Z坐标': z,
        '孔底Z坐标': bottomZ,
        '炮孔长度(m)': holeLength,
        '排号': rowIndex
      }
    })

    // 创建工作簿和工作表
    const worksheet = XLSX.utils.json_to_sheet(excelData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, '炮孔信息')

    // 设置列宽
    worksheet['!cols'] = [
      { wch: 8 },  // 序号
      { wch: 12 }, // X坐标
      { wch: 12 }, // Y坐标
      { wch: 12 }, // 孔口Z坐标
      { wch: 12 }, // 孔底Z坐标
      { wch: 14 }, // 炮孔长度
      { wch: 8 }   // 排号
    ]

    // 生成文件名：test-年月日
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    const fileName = `test-${year}${month}${day}.xlsx`

    // 导出文件
    XLSX.writeFile(workbook, fileName)

    console.log('[ExportExcel] Excel文件导出成功:', fileName)
  } catch (error) {
    console.error('[ExportExcel] Excel导出失败:', error)
    throw error
  }
}
