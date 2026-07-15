import React from "react"
import { useStyletron } from "baseui"
import type { DetonationNetworkInitiation } from "~/utils/detonationNetworkClient"

interface InitiationSequenceSummary {
  key: string
  sequence: number
  delayMs: number
  holeCount: number
}

interface NetworkLegendProps {
  initiations: DetonationNetworkInitiation[]
}

const getSequenceColor = (sequence: number): string => {
  const colors = [
    '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
    '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
    '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef'
  ]
  return colors[(sequence - 1) % colors.length]
}

export default function NetworkLegend({ initiations }: NetworkLegendProps) {
  const [css] = useStyletron()
  const sequenceSummaries = React.useMemo<InitiationSequenceSummary[]>(() => {
    const groups = new Map<string, DetonationNetworkInitiation[]>()
    initiations.forEach((initiation) => {
      const key = `${initiation.sequence}:${initiation.delay_ms}`
      const group = groups.get(key) ?? []
      group.push(initiation)
      groups.set(key, group)
    })
    return Array.from(groups.entries())
      .map(([key, group]) => ({
        key,
        sequence: group[0].sequence,
        delayMs: group[0]?.delay_ms ?? 0,
        holeCount: group.length,
      }))
      .sort((a, b) => a.sequence - b.sequence || a.delayMs - b.delayMs)
  }, [initiations])

  return (
    <div className={css({
      position: 'absolute',
      top: '12px',
      right: '12px',
      width: 'max-content',
      minWidth: '138px',
      backgroundColor: 'rgba(255, 255, 255, 0.94)',
      borderRadius: '8px',
      border: '1px solid rgba(148, 163, 184, 0.26)',
      boxShadow: '0 6px 18px rgba(15, 23, 42, 0.1)',
      padding: '8px',
      maxHeight: 'calc(100% - 24px)',
      overflowY: 'auto',
      zIndex: 10,
      display: 'flex',
      flexDirection: 'column',
      gap: '4px'
    })}>
      {/* 标题 */}
      <div className={css({
        fontSize: '12px',
        fontWeight: 600,
        color: '#374151',
        textAlign: 'left',
        marginBottom: '2px',
        paddingBottom: '4px',
        borderBottom: '1px solid rgba(0,0,0,0.05)'
      })}>
        起爆顺序
      </div>

      {sequenceSummaries.map((seq) => {
        const color = getSequenceColor(seq.sequence)
        
        return (
          <div key={seq.key} className={css({
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '2px 0',
            borderRadius: '4px',
            ':hover': {
              backgroundColor: 'rgba(0, 0, 0, 0.03)'
            }
          })}>
            {/* 序号圆环 */}
            <div className={css({
              width: '18px',
              height: '18px',
              borderRadius: '50%',
              border: `2px solid ${color}`,
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '9px',
              fontWeight: 'bold',
              color: '#000'
            })}>
              {seq.sequence}
            </div>
            
            {/* 炮孔数 - 横向颜色指示条 - 起爆时间 */}
            <div className={css({
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            })}>
              <span className={css({
                fontSize: '11px',
                fontWeight: 600,
                color: '#333',
                whiteSpace: 'nowrap',
                width: '32px',
                textAlign: 'right'
              })}>
                {seq.holeCount}孔
              </span>
              
              {/* 横向颜色指示条 - 固定长度 */}
              <div className={css({
                width: '12px',
                height: '2px',
                backgroundColor: color,
                flexShrink: 0
              })} />
              
              <span className={css({
                fontSize: '11px',
                fontWeight: 500,
                color: '#888',
                whiteSpace: 'nowrap',
                width: '44px',
                textAlign: 'left'
              })}>
                {seq.delayMs}ms
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
