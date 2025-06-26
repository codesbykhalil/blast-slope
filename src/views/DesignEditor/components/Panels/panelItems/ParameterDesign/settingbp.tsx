import React from 'react';
import { Block } from 'baseui/block';
import { useBlastParametersStore } from '../../../../../../store/blastParametersStore';

const SettingBP: React.FC = () => {
  const { parameters, updateParameter } = useBlastParametersStore();
  const formData = parameters;

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const lines = content.trim().split('\n');
        const vertices = lines.map(line => {
          const [x, y] = line.trim().split(/\s+/).map(Number);
          return [x, y];
        });
        updateParameter('vertices', vertices);
        alert('轮廓线数据导入成功！');
      } catch (error) {
        alert('文件格式错误，请确保每行包含两个数字，用空格分隔。');
      }
    };
    reader.readAsText(file);
  };

  React.useEffect(() => {
    // 设置 directions 和 length 的默认值
    updateParameter('directions', [1, 1]);
    updateParameter('length', 500);
  }, []);

  const handleInputChange = (field: keyof typeof parameters, value: string) => {
    if (field === 'free_surface' || field === 'grid_size') {
      const arrayValue = value.split(',').map(Number);
      updateParameter(field, arrayValue);
    } else if (field === 'explosion_boundary') {
      const arrayValue = value.split(';').map(pair => pair.split(',').map(Number));
      updateParameter(field, arrayValue);
    } else {
      updateParameter(field, Number(value));
    }
  };

  const [showModal, setShowModal] = React.useState(false);
  const [responseData, setResponseData] = React.useState<any>(null);

  const handleSubmit = async () => {
    try {
      console.log('发送的数据：', formData);
      const response = await fetch('/generate_holes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });
      console.log('响应状态：', response.status);
      const responseText = await response.text();
      console.log('响应内容：', responseText);

      if (!response.ok) {
        throw new Error(`请求失败: ${response.status} ${responseText}`);
      }

      const data = JSON.parse(responseText);
      setResponseData(data);
      setShowModal(true);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      alert('发送数据失败：' + errorMessage);
    }
  };

  return (
    <Block $style={{ 
      padding: '16px',
      backgroundColor: '#fff',
      borderRadius: '8px',
      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
      maxWidth: '500px',
      margin: '0 auto'
    }}>
      <div style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 style={{ fontSize: '18px', fontWeight: '600', margin: 0 }}>爆破参数设置</h2>
          <label
            style={{
              display: 'inline-block',
              padding: '8px 16px',
              backgroundColor: '#4b5563',
              color: 'white',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px'
            }}
          >
            导入轮廓线
            <input
              type="file"
              accept=".txt,.csv,.ply,.npy"
              onChange={handleFileUpload}
              style={{ display: 'none' }}
            />
          </label>
        </div>
        
        <div style={{ display: 'grid', gap: '12px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px' }}>自由面</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="text"
                value={formData.free_surface.join(',')}
                onChange={(e) => handleInputChange('free_surface', e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px',
                  paddingRight: '40px',
                  border: '1px solid #e2e8f0',
                  borderRadius: '4px',
                  fontSize: '14px'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
                fontSize: '14px'
              }}>
                x,y
              </span>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px' }}>爆破边界</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="text"
                value={formData.explosion_boundary.map(pair => pair.join(',')).join(';')}
                onChange={(e) => handleInputChange('explosion_boundary', e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px',
                  paddingRight: '40px',
                  border: '1px solid #e2e8f0',
                  borderRadius: '4px',
                  fontSize: '14px'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
                fontSize: '14px'
              }}>
                x,y
              </span>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px' }}>炮孔间距</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.hole_spacing}
                onChange={(e) => handleInputChange('hole_spacing', e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px',
                  paddingRight: '40px',
                  border: '1px solid #e2e8f0',
                  borderRadius: '4px',
                  fontSize: '14px'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
                fontSize: '14px'
              }}>
                m
              </span>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px' }}>排距</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.row_spacing}
                onChange={(e) => handleInputChange('row_spacing', e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px',
                  paddingRight: '40px',
                  border: '1px solid #e2e8f0',
                  borderRadius: '4px',
                  fontSize: '14px'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
                fontSize: '14px'
              }}>
                m
              </span>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px' }}>最小抵抗线</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.front_row_burden}
                onChange={(e) => handleInputChange('front_row_burden', e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px',
                  paddingRight: '40px',
                  border: '1px solid #e2e8f0',
                  borderRadius: '4px',
                  fontSize: '14px'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
                fontSize: '14px'
              }}>
                m
              </span>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px' }}>半径</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.R}
                onChange={(e) => handleInputChange('R', e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px',
                  paddingRight: '40px',
                  border: '1px solid #e2e8f0',
                  borderRadius: '4px',
                  fontSize: '14px'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
                fontSize: '14px'
              }}>
                m
              </span>
            </div>
          </div>



          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px' }}>容差阈值</label>
            <input
              type="number"
              step="0.1"
              value={formData.tau}
              onChange={(e) => handleInputChange('tau', e.target.value)}
              style={{
                width: '100%',
                padding: '8px',
                border: '1px solid #e2e8f0',
                borderRadius: '4px',
                fontSize: '14px'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px' }}>容差角度</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.theta}
                onChange={(e) => handleInputChange('theta', e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px',
                  paddingRight: '40px',
                  border: '1px solid #e2e8f0',
                  borderRadius: '4px',
                  fontSize: '14px'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
                fontSize: '14px'
              }}>
                °
              </span>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px' }}>网格尺寸</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="text"
                value={formData.grid_size.join(',')}
                onChange={(e) => handleInputChange('grid_size', e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px',
                  paddingRight: '40px',
                  border: '1px solid #e2e8f0',
                  borderRadius: '4px',
                  fontSize: '14px'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#94a3b8',
                fontSize: '14px'
              }}>
                x,y
              </span>
            </div>
          </div>


        </div>

        <button
          onClick={handleSubmit}
          style={{
            width: '100%',
            padding: '10px',
            backgroundColor: '#3b82f6',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            fontSize: '14px',
            fontWeight: '500',
            cursor: 'pointer',
            marginTop: '20px'
          }}
        >
          保存数据
        </button>
      </div>
      {showModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            padding: '20px',
            borderRadius: '8px',
            maxWidth: '500px',
            width: '90%',
            maxHeight: '80vh',
            overflow: 'auto'
          }}>
            <h3 style={{ marginBottom: '16px' }}>生成的炮孔数据</h3>
            <pre style={{
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              backgroundColor: '#f5f5f5',
              padding: '12px',
              borderRadius: '4px',
              fontSize: '14px'
            }}>
              {JSON.stringify(responseData, null, 2)}
            </pre>
            <button
              onClick={() => setShowModal(false)}
              style={{
                marginTop: '16px',
                padding: '8px 16px',
                backgroundColor: '#4b5563',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              关闭
            </button>
          </div>
        </div>
      )}
    </Block>
  );
};

export default SettingBP;