import React, { useState, useRef, useEffect } from "react";
import { Block } from "baseui/block";
import AngleDoubleLeft from "~/components/Icons/common/AngleDoubleLeft";
import Scrollable from "~/components/Scrollable";
import { Button, SIZE as BUTTON_SIZE } from "baseui/button";
import DropZone from "~/components/Dropzone";
import { useEditor } from "@layerhub-io/react";
import useSetIsSidebarOpen from "~/hooks/useSetIsSidebarOpen";
import { nanoid } from "nanoid";
import { Modal, ModalHeader, ModalBody, ModalFooter, SIZE, ROLE } from "baseui/modal";
import { useImageStore, useRockStore } from "~/store/imageStore";
import { ChevronLeft, ChevronRight } from "baseui/icon";
import { useRockStructureStore } from '~/store/rockStructureStore';
import { useRockStructureFaceStore } from '~/store/rockStructureFaceStore';
import { calculateApi } from '~/api/blastlevel2';
import { toaster } from 'baseui/toast'
import { useRockStrengthStore } from '~/store/rockStrengthStore';
import { RadioGroup, Radio } from "baseui/radio";
import { Input } from "baseui/input";
import axios from "axios";
import "~/styles/easyButton.css";
// Alternative animation library (uncomment to use)
// import { motion, AnimatePresence } from "framer-motion";

interface ImageState {
  imageList: string[];
}

export default function () {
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
  const selectedRockTypeId = useRockStore((state) => state.selectedRockTypeId) || null;
  const setSelectedRockTypeId = useRockStore((state) => state.setSelectedRockTypeId);
  const rockStructureStore = useRockStructureStore((state) => state.selectedScore) || 0;
  const cementing = useRockStructureFaceStore((state) => state.selectedValues.cementing) || 0;
  const roughness = useRockStructureFaceStore((state) => state.selectedValues.roughness) || 0;
  const weathering = useRockStructureFaceStore((state) => state.selectedValues.weathering) || 0;
  const totalScore = cementing + roughness + weathering;
  // 从 sessionStorage 初始化可爆性等级
  const [blastLevel, setBlastLevel] = useState<number>(() => {
    try {
      const saved = sessionStorage.getItem('blast-level');
      return saved ? Number(saved) : 0;
    } catch (error) {
      console.error('从 sessionStorage 读取可爆性等级失败:', error);
      return 0;
    }
  });
  const [dataValueUsing, setDataValueUsing] = useState("");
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
  const structureScore = String(rockStructureStore);
  const structuralPlaneScore = Number(totalScore);
  const rockLEvel = "";

  useEffect(() => {
    const sendDataToApi = async () => {
      try {
        const response = await calculateApi.getBlastlevel({
          rockId,
          ucs,
          structureScore,
          structuralPlaneScore,
          rockLEvel
        });

        // 全局request返回axios响应格式：response.data 包含后端数据
        if (response && response.data) {
          // 检查响应状态码或响应数据
          if (response.status === 200 || response.data.code === 1 || response.data.data !== undefined) {
            console.log('岩石等级返回：', response.data)
            // 尝试多种可能的数据路径
            const level = response.data.data || response.data;
            if (level !== undefined && level !== null) {
              setBlastLevel(level);
              // API 返回的可爆性等级保存到 sessionStorage
              try {
                sessionStorage.setItem('blast-level', String(level));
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
  }, [rockId, ucs, structureScore, structuralPlaneScore, rockLEvel]);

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
          padding: "1.5rem",
        }}>
          <Block $style={{
            fontSize: "18px",
            color: "#1a1a1a",
            // borderBottom: "2px solid rgb(41, 49, 55)", // 移除横线，风格统一
            paddingBottom: "7px",
            marginBottom: "0px",
            display: "flex",
            alignItems: "center",
            gap: "8px"
          }}>
            <span style={{
              background: "rgb(41, 49, 55)",
              color: "white",
              width: "24px",
              height: "24px",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "14px",
            }}>8</span>
            <span style={{
              fontSize: "20px",
              fontWeight: "bold",
            }}>岩石可爆性</span>
          </Block>

          <Block onClick={() => setIsSidebarOpen(false)} $style={{ cursor: "pointer", display: "flex" }}>
            <AngleDoubleLeft size={18} />
          </Block>
        </Block>

        <Scrollable>
          <Block padding={"0 1.5rem"}>
            <Block>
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
                根据输入参数计算岩体可爆性等级：
              </Block>
              <input
                type="text"
                style={{
                  display: "block",
                  border: "none",
                  padding: "0 20px",
                  borderRadius: "999px",
                  margin: "0 0 16px",
                  width: "100%",
                  height: "44px",
                  boxSizing: "border-box",
                  textAlign: "center",
                  backgroundColor: "#E9E9EC",
                  color: "#000000",
                  fontSize: "15px"
                }}
                value={blastLevel}
                readOnly
              />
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

            <div style={{ margin: '30px 0' }}>
              <button
                onClick={handleDrawerToggle}
                className="btn btn-primary btn-3d btn-full-width"
                style={{
                  letterSpacing: '0.2em',
                  fontWeight: 900,
                  textTransform: 'uppercase',
                }}
              >
                {isModalOpen ? '关闭可爆性云图' : '绘制围岩可爆性三维云图'}
              </button>
            </div>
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
      <Modal
        onClose={() => setShowNoFileModal(false)}
        isOpen={showNoFileModal}
        animate
        autoFocus
        size={SIZE.default}
        role={ROLE.dialog}
        overrides={{
          Dialog: {
            style: {
              width: '480px',
              borderRadius: '12px'
            }
          }
        }}
      >
        <Block padding="24px">
          <Block marginBottom="20px">
            <h3 style={{ 
              margin: 0, 
              color: '#dc2626', 
              fontSize: '18px', 
              fontWeight: 600,
              textAlign: 'center'
            }}>
              提示
            </h3>
          </Block>
          
          <Block marginBottom="24px" $style={{ textAlign: 'center' }}>
            <p style={{ 
              margin: 0, 
              color: '#374151', 
              fontSize: '16px', 
              lineHeight: '1.5' 
            }}>
              未导入随钻参数文件，无法绘制可爆性云图<br />
              (请前往第四模块"岩石强度"进行随钻参数文件的上传)
            </p>
          </Block>

          <Block display="flex" justifyContent="center" $style={{ gap: '12px' }}>
            <Button
              onClick={() => setShowNoFileModal(false)}
              overrides={{
                Root: {
                  style: {
                    width: '120px',
                    backgroundColor: '#3b82f6',
                    color: '#ffffff',
                    ':hover': {
                      backgroundColor: '#2563eb'
                    }
                  }
                }
              }}
            >
              我知道了
            </Button>
          </Block>
        </Block>
      </Modal>
    </DropZone>
  );
}    