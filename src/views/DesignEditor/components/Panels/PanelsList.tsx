import { useState } from "react"
import { useStyletron } from "baseui"
import { BASE_ITEMS } from "~/constants/app-options"
import useAppContext from "~/hooks/useAppContext"
import { styled } from "baseui"
import Icons from "~/components/Icons"
import { useTranslation } from "react-i18next"
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen"
import Scrollable from "~/components/Scrollable"
import { Block } from "baseui/block"
import importTerrainIcon from "~/assets/logs/importTerrainIcon.png"
import blastZonePlanIcon from "~/assets/logs/blastZonePlan.png"
import rockSpeciesIcon from "~/assets/logs/rockspecies.png"
import rockStrengthIcon from "~/assets/logs/rockstrength.png"
import rockStructureIcon from "~/assets/logs/rockStructure.jpg"
import discontinuousSurfaceIcon from "~/assets/logs/Discontinuoussurface.png"
import blastLevelIcon from "~/assets/logs/blastlevel.png"
import parameterSettingsIcon from "~/assets/logs/ParameterSettings.png"
import arrangeIcon from "~/assets/logs/arrange.png"
import detonationNetworkIcon from "~/assets/logs/detonationNetwork.png"
import chargeEstimationIcon from "~/assets/logs/chargeEstimation.png"
import safetyVerificationIcon from "~/assets/logs/safetyVerification.png"
import costIcon from "~/assets/logs/cost.png"
import planoutIcon from "~/assets/logs/Planout.png"
import feedbackIcon from "~/assets/logs/Feedback.png"
import DrillPathIcon from "~/assets/logs/drilllingPlan.png"
import { PANEL_NAV_WIDTH } from "./layout"

interface PanelIconAsset {
  src: string
  removeWhiteBackground?: boolean
}

const panelIconAssets: Record<string, PanelIconAsset> = {
  Import: { src: importTerrainIcon, removeWhiteBackground: true },
  BlastArea: { src: blastZonePlanIcon, removeWhiteBackground: true },
  RockSpecies: { src: rockSpeciesIcon },
  Strength: { src: rockStrengthIcon },
  RockStructure: { src: rockStructureIcon, removeWhiteBackground: true },
  RockStructureFace: { src: discontinuousSurfaceIcon },
  BlastLevel: { src: blastLevelIcon },
  SiteCondition: { src: parameterSettingsIcon },
  AutoHole: { src: arrangeIcon, removeWhiteBackground: true },
  Network: { src: detonationNetworkIcon },
  Reference: { src: chargeEstimationIcon },
  SafetyCheck: { src: safetyVerificationIcon },
  Cost: { src: costIcon },
  Export: { src: planoutIcon },
  Optimization: { src: feedbackIcon },
  // DrillPath: { src: DrillPathIcon , removeWhiteBackground: true},
}

function MaskedPanelIcon({ asset, name, isActive }: { asset: PanelIconAsset; name: string; isActive: boolean }) {
  const maskId = `panel-icon-mask-${name}`
  const invertFilterId = `panel-icon-invert-${name}`

  return (
    <span
      aria-hidden="true"
      style={{
        width: "24px",
        height: "24px",
        display: "flex",
        transition: "all 0.3s ease",
        transform: isActive ? "scale(1.05) translateY(-2px)" : "scale(1)",
        filter: isActive ? "drop-shadow(0 4px 8px rgba(40, 85, 252, 0.3))" : "none",
      }}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" focusable="false">
        <defs>
          {asset.removeWhiteBackground && (
            <filter id={invertFilterId} colorInterpolationFilters="sRGB">
              <feColorMatrix
                in="SourceGraphic"
                type="matrix"
                values="-1 0 0 0 1  0 -1 0 0 1  0 0 -1 0 1  0 0 0 1 0"
              />
            </filter>
          )}
          <mask
            id={maskId}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="24"
            height="24"
            style={{ maskType: asset.removeWhiteBackground ? "luminance" : "alpha" }}
          >
            <image
              href={asset.src}
              width="24"
              height="24"
              preserveAspectRatio="xMidYMid meet"
              filter={asset.removeWhiteBackground ? `url(#${invertFilterId})` : undefined}
            />
          </mask>
        </defs>
        <rect width="24" height="24" fill="currentColor" mask={`url(#${maskId})`} />
      </svg>
    </span>
  )
}

const Container = styled("div", (props) => ({
  width: `${PANEL_NAV_WIDTH}px`,
  backgroundColor: "#ffffff",
  display: "flex",
  padding: "6px 0",
}))

function PanelsList() {
  const { activePanel } = useAppContext()
  const { t } = useTranslation("editor")
  return (
    <Container> 
      <Scrollable autoHide={true}>
        {BASE_ITEMS.map((panelListItem) => (
          <PanelListItem
            label={t(`panels.panelsList.${panelListItem.id}`)}
            name={panelListItem.name}
            key={panelListItem.name}
            icon={panelListItem.name} //调取属性
            activePanel={activePanel}
          />
        ))}
      </Scrollable>
    </Container>
  )
}

function PanelListItem({ label, icon, activePanel, name }: any) {
  const { setActivePanel } = useAppContext()
  const setIsSidebarOpen = useSetIsSidebarOpen()
  const [, theme] = useStyletron()
  // @ts-ignore
  const Icon = Icons[icon]
  const iconAsset = panelIconAssets[icon]
  const isActive = name === activePanel
  const [isHovered, setIsHovered] = useState(false)
  const showHighlight = isActive || isHovered

  return (
    <Block
      id={"EditorPanelList"}
      onClick={() => {
        setIsSidebarOpen(true)
        setActivePanel(name)
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      $style={{
        width: `${PANEL_NAV_WIDTH}px`,
        height: "75px",
        backgroundColor: "transparent",
        display: "flex",
        alignItems: "center",
        flexDirection: "column",
        justifyContent: "center",
        fontFamily: "Uber Move Text",
        fontWeight: 500,
        fontSize: "0.7rem",
        userSelect: "none",
        padding: "6px",
        transition: "all 0.2s ease",
        gap: "6px",
        position: "relative",
        borderRadius: "12px",
        cursor: "pointer",
        marginRight: "6px",
      }}
    >
      <Block
        $style={{
          width: "34px",
          height: "34px",
          borderRadius: "10px",
          backgroundColor: "transparent",
          transition: "background-color 0.25s ease, transform 0.25s ease, color 0.25s ease",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: showHighlight ? "translateY(-2px)" : "none",
          color: isActive ? "#2855fc" : "#8E8E8E",
        }}
      >
        {iconAsset ? (
          <MaskedPanelIcon asset={iconAsset} name={name} isActive={isActive} />
        ) : (
          <Icon size={24} isActive={isActive} />
        )}
      </Block>
      <Block
        $style={{
          color: isActive ? "#2855fc" : "#8E8E8E",
          transition: "color 0.3s ease",
          fontSize: "0.65rem",
          fontWeight: 500,
          lineHeight: "1.2",
          textAlign: "center",
          maxWidth: "70px",
          overflow: "hidden",
          textOverflow: "ellipsis",
          display: "block"
        }}
      >
        {label}
      </Block>
    </Block>
  )
}

export default PanelsList
