import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { Block } from "baseui/block";
import { useStyletron } from "baseui";
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft";
import Scrollable from "~/components/Scrollable";
import { Button, SIZE as BUTTON_SIZE } from "baseui/button";
import DropZone from "~/components/Dropzone";
import { useEditor } from "@layerhub-io/react";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import { nanoid } from "nanoid";
import { useImageStore, useRockStore } from "~/store/imageStore";
import { useRockSpeciesStore } from "~/store/rockSpeciesStore";
import { ChevronLeft, ChevronRight } from "baseui/icon";
import { useRockStructureStore } from '~/store/rockStructureStore';
import { useRockStructureFaceStore } from '~/store/rockStructureFaceStore';
import { calculateApi } from '~/api/blastlevel2';
import { rockParameterApi } from '~/api/rockParameter';
import { toaster } from 'baseui/toast'
import { useRockStrengthStore } from '~/store/rockStrengthStore';
import { useSiteConditionStore } from '~/store/siteConditionStore';
import { RadioGroup, Radio } from "baseui/radio";
import { Input } from "baseui/input";
import axios from "axios";
import { Z_INDEX } from "~/constants/zIndex";
import "~/styles/easyButton.css";
import {
  panelTitleStyle,
  panelTitleContainerStyle,
  panelTitleNumberStyle,
  sectionTitleStyle,
  sectionTitleContainerStyle,
  sectionTitleBarStyle,
  resultBoxStyle,
  containerSpacingStyle
} from "~/styles/typographyStyles";
import {
  primaryButtonStyle,
  primaryButtonTextStyle
} from "~/styles/buttonStyles";
import { readStoredBlastLevel, saveBlastLevel, updateProjectData } from "~/utils/projectDataManager";

interface ImageState {
  imageList: string[];
}

interface BlastGeotechnicalParams {
  internalFrictionAngle: string;
  cohesion: string;
}

const BLAST_GEOTECHNICAL_STORAGE_KEY = 'blast-geotechnical-params';
const DEFAULT_SLOPE_HEIGHT = 1.5;
const DEFAULT_DISTURBANCE_FACTOR = 0;

const formatCalculatedNumber = (value: number, digits = 2) => {
  if (!Number.isFinite(value)) return "";
  return Number(value.toFixed(digits)).toString();
}

const syncBlastGeotechnicalParams = (params: BlastGeotechnicalParams) => {
  try {
    sessionStorage.setItem(BLAST_GEOTECHNICAL_STORAGE_KEY, JSON.stringify(params));

    const internalFrictionAngle = Number(params.internalFrictionAngle);
    const cohesion = Number(params.cohesion);
    updateProjectData({
      internalFrictionAngle: Number.isNaN(internalFrictionAngle) ? undefined : internalFrictionAngle,
      cohesion: Number.isNaN(cohesion) ? undefined : cohesion,
    } as any);
  } catch (error) {
    console.error('保存岩体力学参数失败:', error);
  }
};

const geotechnicalInputOverrides = {
  Input: {
    style: {
      textAlign: "center" as const,
      fontSize: "14px",
      fontWeight: 600,
      color: "#333",
    },
  },
  EndEnhancer: {
    style: {
      backgroundColor: "#f0f0f2",
      color: "#555",
      fontSize: "13px",
      fontWeight: 600,
      paddingLeft: "0",
      paddingRight: "12px",
    },
  },
  InputContainer: {
    style: {
      height: "36px",
      backgroundColor: "#f0f0f2",
      borderTopLeftRadius: "7px",
      borderTopRightRadius: "7px",
      borderBottomLeftRadius: "7px",
      borderBottomRightRadius: "7px",
    },
  },
  Root: {
    style: {
      width: "100%",
    },
  },
};

export default function () {
  const [css] = useStyletron();
  const inputFileRef = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<any[]>([]);
  const [imageErrors, setImageErrors] = useState<{ [key: string]: boolean }>({});
  const [currentSlide, setCurrentSlide] = useState(0);
  const editor = useEditor();
  const setIsSidebarOpen = useSetIsSidebarOpen();
  const [isAnimatingOut, setIsAnimatingOut] = useState(false);
  const imageList = useImageStore((state) => state.imageList);
  const [showHeatmap, setShowHeatmap] = useState<string>("yes");
  const [isUploading, setIsUploading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // 从全局状态获取文件名和弹窗状态
  const fileName = useRockStore((state) => state.fileName);
  const setFileName = useRockStore((state) => state.setFileName);
  const isModalOpen = useRockStore((state) => state.isModalOpen);
  const setIsModalOpen = useRockStore((state) => state.setIsModalOpen);

  // 移除本地状态
  const [showUploadSuccess, setShowUploadSuccess] = useState(false);
  const [showNoFileModal, setShowNoFileModal] = useState(false);

  // Global state variables
  // const setSelectedStrength = useRockStore((state) => state.setSelectedStrength);
  const selectedRockTypeId = useRockSpeciesStore((state) => state.selectedRockTypeId) || null;
  const rockStructureStore = useRockStructureStore((state) => state.selectedScore) || 0;
  const cementing = useRockStructureFaceStore((state) => state.selectedValues.cementing) || 0;
  const roughness = useRockStructureFaceStore((state) => state.selectedValues.roughness) || 0;
  const weathering = useRockStructureFaceStore((state) => state.selectedValues.weathering) || 0;
  const totalScore = cementing + roughness + weathering;
  // 从 sessionStorage 初始化可爆性等级
  const [blastLevel, setBlastLevel] = useState<string>(() => {
    try {
      return readStoredBlastLevel();
    } catch (error) {
      console.error('从 sessionStorage 读取可爆性等级失败:', error);
      return "";
    }
  });
  const [internalFrictionAngle, setInternalFrictionAngle] = useState<string>("");
  const [cohesion, setCohesion] = useState<string>("");
  const [dataValueUsing, setDataValueUsing] = useState("");
  const stepHeight = useSiteConditionStore((state) => state.params.stepHeight);
  const rockStrengthStr = useRockStrengthStore((state) => state.selectedStrength);
  const rockStrength = rockStrengthStr
    ? parseFloat(rockStrengthStr.replace(/[^\d.-]/g, ''))
    : 0;
  console.log('rockStrength:', rockStrength)

  let rockId = selectedRockTypeId;
  if (rockId === null) {
    rockId = "1";
  } else {
    rockId = String(rockId);
  }

  const ucs = Number(Number(rockStrength) * 1000000);
  const slopeHeight = Number(stepHeight) > 0 ? Number(stepHeight) : DEFAULT_SLOPE_HEIGHT;
  const structureScore = String(rockStructureStore);
  const structuralPlaneScore = Number(totalScore);
  useEffect(() => {
    const sendDataToApi = async () => {
      try {
        const response = await calculateApi.getBlastlevel({
          rockId,
          ucs,
          structureScore,
          structuralPlaneScore,
        });

        // 全局request返回axios响应格式：response.data 包含后端数据
        if (response && response.data) {
          // 检查响应状态码或响应数据
          if (response.status === 200 || response.data.code === 1) {
            console.log('岩石等级返回：', response.data)
            // 只从 response.data.data 中提取数值
            const level = response.data.data;
            console.log('提取的可爆性等级:', level);
            if (level !== undefined && level !== null && String(level).trim() !== '') {
              const levelText = String(level);
              setBlastLevel(levelText);
              // API 返回的可爆性等级保存到 sessionStorage
              try {
                saveBlastLevel(levelText, {
                  source: 'api',
                  inputs: {
                    rockId,
                    ucs,
                    structureScore,
                    structuralPlaneScore,
                  },
                });
                console.log('可爆性等级已保存到 sessionStorage:', level);
              } catch (error) {
                console.error('保存可爆性等级到 sessionStorage 失败:', error);
              }
            }
          }
        }
      } catch (error) {
        let errorMessage;
        const axiosError = error as any;
        if (axiosError.response) {
          errorMessage = `请求失败，状态码: ${axiosError.response.status}`;
        } else if (axiosError.request) {
          errorMessage = '网络请求错误';
        } else {
          errorMessage = `请求设置错误: ${axiosError.message}`;
        }
        toaster.negative(errorMessage);
      }
    };

    sendDataToApi();
  }, [rockId, ucs, structureScore, structuralPlaneScore]);

  useEffect(() => {
    const calculateGeotechnicalParams = async () => {
      if (!rockId || !(rockStrength > 0) || !(Number(rockStructureStore) > 0) || !(structuralPlaneScore > 0)) {
        setInternalFrictionAngle("");
        setCohesion("");
        return;
      }

      try {
        const response = await rockParameterApi.calculate({
          rock_type_id: rockId,
          ucs: rockStrength,
          structure_score: Number(rockStructureStore),
          structural_plane_score: structuralPlaneScore,
          slope_height: slopeHeight,
          D: DEFAULT_DISTURBANCE_FACTOR,
        });
        const result = response.data;

        if (!result.success || !result.data) {
          throw new Error(result.message || "Hoek-Brown 参数计算失败");
        }

        const friction = result.data.internal_friction_angle_deg;
        const cohesionMpa = result.data.cohesion_mpa;

        if (typeof friction === "number" && typeof cohesionMpa === "number") {
          setInternalFrictionAngle(formatCalculatedNumber(friction));
          setCohesion(formatCalculatedNumber(cohesionMpa));
        } else {
          setInternalFrictionAngle("");
          setCohesion("");
          console.warn(result.data.hoek_brown_equivalent_parameters_message || "未返回等效 c、φ");
        }
      } catch (error: any) {
        setInternalFrictionAngle("");
        setCohesion("");
        const message = error?.response?.data?.message || error?.message || "Hoek-Brown 参数计算失败";
        console.error("Hoek-Brown 等效参数计算失败:", error);
        toaster.negative(message);
      }
    };

    calculateGeotechnicalParams();
  }, [rockId, rockStrength, rockStructureStore, structuralPlaneScore, slopeHeight]);

  useEffect(() => {
    syncBlastGeotechnicalParams({
      internalFrictionAngle,
      cohesion,
    });
  }, [internalFrictionAngle, cohesion]);

  useEffect(() => {
    if (imageList.length > 0) {
      const newUploads = imageList.map((url: string) => ({
        id: nanoid(),
        url,
        isLoading: true
      }));
      setUploads(newUploads);
      setCurrentSlide(0);
      setImageErrors({});
    }
  }, [imageList]);

  const startCountdown = () => {
    setCountdown(21)
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(timer)
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) {
      toaster.negative('请选择一个文件')
      return
    }

    // 使用全局状态保存文件名
    setFileName(file.name);

    if (event.target) {
      event.target.value = ''
    }

    setIsUploading(true)
    startCountdown()
    const formData = new FormData()
    formData.append('file', file)

    try {
      const response = await axios.post("http://212.64.29.33:8088/process_file", formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      })

      // 处理接口返回的数据结构：{code: 0, data: "JSON字符串", msg: "success"}
      if (response.data.code !== 0) {
        throw new Error(response.data.msg || '文件处理失败')
      }
      
      // 解析 data 字段中的 JSON 字符串
      const processData = typeof response.data.data === 'string' 
        ? JSON.parse(response.data.data) 
        : response.data.data

      const ucsValue = processData.Explosive_coefficient
      // setSelectedStrength(ucsValue.toFixed(3))

      const imgList = processData.XGround
      const processedImages = imgList.map((base64String: string) => {
        return `data:image/jpg;base64,${base64String}`
      })

      useImageStore.getState().setImageList(processedImages as string[]);
      
      // 显示上传成功提示，2秒后自动消失
      setShowUploadSuccess(true);
      setTimeout(() => {
        setShowUploadSuccess(false);
      }, 2000);

    } catch (error) {
      console.error('文件上传错误:', error)
      toaster.negative('文件上传失败，请重试')
      setFileName(""); // 清空文件名
    } finally {
      setIsUploading(false)
      setCountdown(0)
    }
  }

  const triggerFileInput = () => {
    fileInputRef.current?.click()
  }

  const handlePrevSlide = () => {
    setCurrentSlide(prev => (prev === 0 ? uploads.length - 1 : prev - 1));
  };

  const handleNextSlide = () => {
    setCurrentSlide(prev => (prev === uploads.length - 1 ? 0 : prev + 1));
  };

  const handleImageError = (uploadId: string) => {
    setImageErrors(prev => ({
      ...prev,
      [uploadId]: true
    }));
  };

  const handleImageLoad = (uploadId: string) => {
    const upload = uploads.find(u => u.id === uploadId);
    if (upload) {
      upload.isLoading = false;
      setUploads([...uploads]);
    }
  };

  const handleDropFiles = (files: FileList) => {
    const file = files[0];
    const url = URL.createObjectURL(file);
    const upload = {
      id: nanoid(),
      url,
    };
    setUploads([...uploads, upload]);
  };

  const handleInputFileRefClick = () => {
    inputFileRef.current?.click();
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleDropFiles(e.target.files!);
  };

  const addImageToCanvas = (url: string) => {
    const options = {
      type: "StaticImage",
      src: url,
    };
    editor.objects.add(options);
  };

  // Improved modal close handler with animation
  const handleCloseModal = () => {
    setIsAnimatingOut(true);
    setTimeout(() => {
      setIsModalOpen(false);
      setIsAnimatingOut(false);
    }, 300); // Match animation duration
  };

  useEffect(() => {
    const resizeImage = () => {
      if (imageContainerRef.current && imageRef.current) {
        const { width, height } = imageContainerRef.current.getBoundingClientRect();
        imageRef.current.style.width = `${width}px`;
        imageRef.current.style.height = `${height}px`;
      }
    };
    resizeImage();
    window.addEventListener('resize', resizeImage);
    return () => {
      window.removeEventListener('resize', resizeImage);
    };
  }, []);

  // 处理弹窗显示状态
  const handleDrawerToggle = () => {
    if (!imageList || imageList.length === 0) {
      setShowNoFileModal(true);
      return;
    }
    setIsModalOpen(!isModalOpen);
  };

  return (
    <DropZone handleDropFiles={handleDropFiles}>
      <Block $style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        {/* Sidebar Header */}
        <Block $style={{
          display: "flex",
          alignItems: "center",
          fontWeight: 500,
          justifyContent: "space-between",
          padding: "1.4rem 1.5rem 0.6rem",
        }}>
          <Block $style={{
            ...panelTitleContainerStyle,
            paddingBottom: "7px",
            marginBottom: "0px"
          }}>
            <span style={panelTitleNumberStyle}>7</span>
            <span style={panelTitleStyle}>岩石可爆性</span>
          </Block>

          <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
            <AngleDoubleLeft size={18} />
          </Block>
        </Block>

        <Scrollable>
          <Block padding={"0 1.5rem"}>
            <Block $style={containerSpacingStyle}>
              <Block $style={sectionTitleContainerStyle}>
                <span style={sectionTitleBarStyle}></span>
                <span style={sectionTitleStyle}>可爆性等级</span>
              </Block>
              <Block $style={resultBoxStyle}>
                <span style={{ color: "#333" }}>
                  {blastLevel || " "}
                </span>
              </Block>
              <Block $style={{
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                marginTop: "10px"
              }}>
                <Block $style={{
                  display: "grid",
                  gridTemplateColumns: "92px 1fr",
                  alignItems: "center",
                  gap: "10px"
                }}>
                  <Block $style={{
                    fontSize: "13px",
                    color: "#333",
                    fontWeight: 600,
                  }}>
                    内摩擦角
                  </Block>
                  <Input
                    value={internalFrictionAngle}
                    onChange={(event) => setInternalFrictionAngle(event.currentTarget.value)}
                    placeholder="自动判断"
                    clearable={false}
                    endEnhancer="°"
                    overrides={geotechnicalInputOverrides}
                  />
                </Block>
                <Block $style={{
                  display: "grid",
                  gridTemplateColumns: "92px 1fr",
                  alignItems: "center",
                  gap: "10px"
                }}>
                  <Block $style={{
                    fontSize: "13px",
                    color: "#333",
                    fontWeight: 600,
                  }}>
                    粘聚力
                  </Block>
                  <Input
                    value={cohesion}
                    onChange={(event) => setCohesion(event.currentTarget.value)}
                    placeholder="自动判断"
                    clearable={false}
                    endEnhancer="MPa"
                    overrides={geotechnicalInputOverrides}
                  />
                </Block>
              </Block>
            </Block>

            {/* 暂时注释掉：根据随钻参数计算岩体可爆性指数功能 */}
            {/* <Block>
              <Block $style={{
                fontSize: "19px",
                fontWeight: "bold",
                marginBottom: "8px",
                color: "#000000",
                display: "flex",
                alignItems: "center",
                gap: "8px"
              }}>
                <span style={{
                  width: "6px",
                  height: "16px",
                  backgroundColor: "rgb(41, 49, 55)",
                  borderRadius: "3px",
                  display: "inline-block"
                }}></span>
                根据随钻参数计算岩体可爆性指数：
              </Block>
              <Block onClick={triggerFileInput} $style={{
                padding: "1rem",
                border: "2px dashed #ddd",
                borderRadius: "8px",
                cursor: "pointer",
                backgroundColor: "#f8f9fa",
                textAlign: "center",
                transition: "all 0.3s ease",
                margin: "0 6px",
                position: "relative",
                ':hover': {
                  borderColor: "#2196f3",
                  backgroundColor: "#f1f8fe"
                }
              }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.txt"
                  onChange={handleFileUpload}
                  style={{ display: 'none' }}
                />
                <Block $style={{
                  color: "#666",
                  fontSize: "14px"
                }}>
                  {isUploading ? (
                    <>上传中...{countdown > 0 && `(${countdown}s)`}</>
                  ) : fileName ? (
                    fileName
                  ) : (
                    "点击此处上传随钻参数文件"
                  )}
                </Block>
                {showUploadSuccess && (
                  <Block $style={{
                    position: "absolute",
                    top: "-30px",
                    left: "50%",
                    transform: "translateX(-50%)",
                    background: "#52c41a",
                    color: "#fff",
                    padding: "4px 12px",
                    borderRadius: "4px",
                    fontSize: "14px",
                    whiteSpace: "nowrap",
                    zIndex: 1
                  }}>
                    上传完成
                  </Block>
                )}
              </Block>
            </Block> */}

            {/* 绘制可爆性云图 */}
            <Block $style={{ marginTop: "0.75rem" }}>
              <Block $style={sectionTitleContainerStyle}>
                <span style={sectionTitleBarStyle}></span>
                <span style={sectionTitleStyle}>绘制围岩可爆性三维云图</span>
              </Block>
              <div
                onClick={handleDrawerToggle}
                className={css(primaryButtonStyle)}
              >
                <div style={primaryButtonTextStyle}>
                  {isModalOpen ? '关闭云图' : '点击绘制'}
                </div>
              </div>
            </Block>
          </Block>
        </Scrollable>

        {/* Modal with improved animation */}
        {/* Option 1: CSS-only solution */}
        <div
        style={{
          position: 'fixed',
          top: 0,
          left: 560,
          right: 0,
          height: '100vh', 
          // 调整背景透明度，这里将背景颜色的透明度调低
          background: 'rgba(255, 255, 255, 0.3)', 
          zIndex: 2000,
          boxShadow: '-2px 0 8px rgba(0, 0, 0, 0.08)',
          borderLeft: '10px solid #eee',
          transform: isAnimatingOut? 'translateX(100%)' : isModalOpen? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 0.3s cubic-bezier(.4,0,.2,1), opacity 0.3s ease',
          opacity: isAnimatingOut? 0 : isModalOpen? 1 : 0,
          pointerEvents: isModalOpen || isAnimatingOut? 'auto' : 'none',
        }}
      >
        {isModalOpen && (
          <>
            <div style={{
              display: 'flex',
              justifyContent: 'flex-end',
              marginBottom: '10px'
            }}>
              <Button
                onClick={handleCloseModal}
                size={BUTTON_SIZE.compact}
                overrides={{
                  Root: {
                    style: {
                      backgroundColor: 'transparent',
                      color: '#666',
                      ':hover': {
                        backgroundColor: 'rgba(0, 0, 0, 0.05)'
                      }
                    }
                  }
                }}
              >
                关闭
              </Button>
            </div>

            <div style={{
              display: 'flex',
              flexDirection: 'column',
              height: '100%', 
            }}>
              <div
                ref={imageContainerRef}
                style={{
                  flex: 1,
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  position: 'relative',
                  overflow: 'hidden',
                  // 进一步调整容器背景透明度
                  backgroundColor: 'rgba(255, 255, 255, 0.3)', 
                  borderRadius: '4px',
                }}
              >
                {uploads.length > 0? (
                  <div style={{
                    width: '100%',
                    height: '100%',
                    position: 'relative',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center'
                  }}>
                    {uploads[currentSlide].isLoading && (
                      <div style={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        color: '#666',
                      }}>
                        加载中...
                      </div>
                    )}

                    {imageErrors[uploads[currentSlide].id]? (
                      <div style={{
                        color: '#ff5252',
                        textAlign: 'center',
                        padding: '20px',
                      }}>
                        图片加载失败
                        <div style={{ fontSize: '12px', marginTop: '8px' }}>
                          {uploads[currentSlide].url}
                        </div>
                      </div>
                    ) : (
                      <img
                        ref={imageRef}
                        // 将 objectFit 修改为 scale-up 相关的值，这里用 'fill' 让图片充满容器
                        style={{
                          width: '53%', 
                          height: '63%', 
                          display: uploads[currentSlide].isLoading? 'none' : 'block'
                        }}
                        src={uploads[currentSlide].url}
                        alt={`热力图 ${currentSlide + 1}`}
                        onError={() => handleImageError(uploads[currentSlide].id)}
                        onLoad={() => handleImageLoad(uploads[currentSlide].id)}
                      />
                    )}

                    {uploads.length > 1 && (
                      <>
                        <button
                          onClick={handlePrevSlide}
                          style={{
                            position: 'absolute',
                            left: '10px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'rgba(0, 0, 0, 0.5)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '50%',
                            width: '40px',
                            height: '40px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 2,
                          }}
                        >
                          <ChevronLeft size={24} />
                        </button>

                        <button
                          onClick={handleNextSlide}
                          style={{
                            position: 'absolute',
                            right: '10px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'rgba(0, 0, 0, 0.5)',
                            color: 'white',
                            border: 'none',
                            borderRadius: '50%',
                            width: '40px',
                            height: '40px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 2,
                          }}
                        >
                          <ChevronRight size={24} />
                        </button>

                        <div
                          style={{
                            position: 'absolute',
                            top: '20px',
                            right: '20px',
                            background: 'rgba(0, 0, 0, 0.5)',
                            color: 'white',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '14px',
                          }}
                        >
                          {currentSlide + 1} / {uploads.length}
                        </div>

                        <div
                          style={{
                            position: 'absolute',
                            bottom: '20px',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            display: 'flex',
                            gap: '8px',
                            zIndex: 2,
                          }}
                        >
                          {uploads.map((_, index) => (
                            <button
                              key={index}
                              onClick={() => setCurrentSlide(index)}
                              style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '50%',
                                background: currentSlide === index? '#2196f3' : '#ccc',
                                border: 'none',
                                padding: '0',
                                cursor: 'pointer',
                              }}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    height: '100%',
                    fontSize: '24px',
                    fontWeight: 'bold',
                    textAlign: 'center',
                  }}>
                    暂无热力图数据
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
      </Block>

      {/* 未导入随钻参数文件提示弹窗 */}
      {showNoFileModal && createPortal(
        <div
          role="presentation"
          onClick={() => setShowNoFileModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: Z_INDEX.modalBackdrop,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            backgroundColor: "rgba(15, 23, 42, 0.42)",
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="blast-level-no-file-title"
            onClick={(event) => event.stopPropagation()}
            style={{
              width: "min(360px, 100%)",
              padding: "24px",
              borderRadius: "8px",
              backgroundColor: "#ffffff",
              boxShadow: "0 16px 40px rgba(15, 23, 42, 0.22)",
            }}
          >
            <h2
              id="blast-level-no-file-title"
              style={{
                margin: 0,
                color: "#1f2937",
                fontSize: "16px",
                fontWeight: 600,
                lineHeight: 1.4,
              }}
            >
              提示
            </h2>
            <p
              style={{
                margin: "10px 0 20px",
                color: "#64748b",
                fontSize: "13px",
                lineHeight: 1.6,
              }}
            >
              未导入随钻参数文件，无法绘制可爆性云图。请前往“岩石强度”模块上传随钻参数文件。
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setShowNoFileModal(false)}
                style={{
                  minWidth: "88px",
                  height: "32px",
                  padding: "0 10px",
                  border: "1px solid #2855fc",
                  borderRadius: "16px",
                  backgroundColor: "#2855fc",
                  color: "#ffffff",
                  fontSize: "12px",
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                我知道了
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </DropZone>
  );
}    
