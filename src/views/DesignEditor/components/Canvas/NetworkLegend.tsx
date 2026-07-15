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
      top: '16px',
      right: '16px',
      width: '160px',
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      backdropFilter: 'blur(20px) saturate(150%)',
      WebkitBackdropFilter: 'blur(20px) saturate(150%)',
      borderRadius: '12px',
      border: '1px solid rgba(255, 255, 255, 0.3)',
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
      padding: '12px',
      maxHeight: 'calc(100% - 32px)',
      overflowY: 'auto',
      zIndex: 10,
      display: 'flex',
      flexDirection: 'column',
      gap: '8px'
    })}>
      {/* 标题 */}
      <div className={css({
        fontSize: '12px',
        fontWeight: 600,
        color: '#333',
        marginBottom: '4px',
        paddingBottom: '8px',
        borderBottom: '1px solid rgba(0, 0, 0, 0.08)',
        textAlign: 'center'
      })}>
        起爆顺序
      </div>

      {sequenceSummaries.map((seq) => {
        const color = getSequenceColor(seq.sequence)
        
        return (
          <div key={seq.key} className={css({
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '4px',
            borderRadius: '6px',
            transition: 'background-color 0.2s ease',
            ':hover': {
              backgroundColor: 'rgba(0, 0, 0, 0.03)'
            }
          })}>
            {/* 序号圆环 */}
            <div className={css({
              width: '20px',
              height: '20px',
              borderRadius: '50%',
              border: `2.5px solid ${color}`,
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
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
              gap: '6px'
            })}>
              <span className={css({
                fontSize: '11px',
                fontWeight: 600,
                color: '#333',
                whiteSpace: 'nowrap',
                width: '36px',
                textAlign: 'right'
              })}>
                {seq.holeCount}孔
              </span>
              
              {/* 横向颜色指示条 - 固定长度 */}
              <div className={css({
                width: '16px',
                height: '2px',
                backgroundColor: color,
                flexShrink: 0
              })} />
              
              <span className={css({
                fontSize: '11px',
                fontWeight: 500,
                color: '#888',
                whiteSpace: 'nowrap',
                width: '48px',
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
