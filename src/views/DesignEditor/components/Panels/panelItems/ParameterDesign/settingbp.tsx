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
    // 设置默认值
    updateParameter('directions', [1, 1]);
    updateParameter('length', 500);
  }, [updateParameter]);

  const handleInputChange = (field: keyof typeof parameters, value: string) => {
    if (field === 'free_surface') {
      const arrayValue = value.split(',').map(Number);
      updateParameter(field, arrayValue);
    } else if (field === 'explosion_boundary') {
      const arrayValue = value.split(';').map(pair => pair.split(',').map(Number));
      updateParameter(field, arrayValue);
    } else if (field === 'main_explosive_type' || field === 'perimeter_explosive_type') {
      updateParameter(field, value);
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
      padding: '24px',
      backgroundColor: '#fff',
      borderRadius: '12px',
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
      maxWidth: '500px',
      margin: '0 auto'
    }}>
      <div style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h2 style={{ fontSize: '20px', fontWeight: '700', margin: 0, color: '#1e40af' }}>爆破参数设置</h2>
        </div>
        
        <div style={{ display: 'grid', gap: '16px' }}>
          {/* 基础参数 */}
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>自由面 free_surface</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="text"
                value={formData.free_surface.join(',')}
                onChange={(e) => handleInputChange('free_surface', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                [0,1]
              </span>
            </div>
            <span style={{ fontSize: '12px', color: '#6b7280' }}>取值 [0,1] 表示边坡爆破的上方与一侧为自由面</span>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>爆破边界条件 explosion_boundary</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="text"
                value={formData.explosion_boundary.map(pair => pair.join(',')).join(';')}
                onChange={(e) => handleInputChange('explosion_boundary', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                [x,y]
              </span>
            </div>
            <span style={{ fontSize: '12px', color: '#6b7280' }}>如 [[10, 0]] 表示爆区边界坐标或约束条件</span>
          </div>
          
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>炮孔间距 hole_spacing</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.hole_spacing}
                onChange={(e) => handleInputChange('hole_spacing', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                m
              </span>
            </div>
            <span style={{ fontSize: '12px', color: '#6b7280' }}>行内相邻炮孔的水平间距，单位 m</span>
          </div>
          
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>排距 row_spacing</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.row_spacing}
                onChange={(e) => handleInputChange('row_spacing', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                m
              </span>
            </div>
            <span style={{ fontSize: '12px', color: '#6b7280' }}>相邻排炮孔的垂直间距，单位 m</span>
          </div>
          
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>抵抗线/最小抵抗线 front_row_burden</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.front_row_burden}
                onChange={(e) => handleInputChange('front_row_burden', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                m
              </span>
            </div>
            <span style={{ fontSize: '12px', color: '#6b7280' }}>第一排炮孔至自由面的距离，单位 m</span>
          </div>
          
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>装药半径/孔半径 R</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.R}
                onChange={(e) => handleInputChange('R', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                m
              </span>
            </div>
            <span style={{ fontSize: '12px', color: '#6b7280' }}>若为 0，可能表示默认由参数推算或不考虑半径</span>
          </div>
          
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>内缩方向 directions</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="text"
                value={formData.directions.join(',')}
                onChange={(e) => handleInputChange('directions', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                [x,y]
              </span>
            </div>
            <span style={{ fontSize: '12px', color: '#6b7280' }}>如 [1,1] 表示炮孔倾向与倾角方向，通常用于二维或三维坐标系中</span>
          </div>
          
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>容差阈值 tau (τ)</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                step="0.1"
                value={formData.tau}
                onChange={(e) => handleInputChange('tau', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
            </div>
            <span style={{ fontSize: '12px', color: '#6b7280' }}>表示延时起爆参数，常用于控制相邻孔、排之间的起爆时序</span>
          </div>
          
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>炮孔倾角 theta (θ)</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.theta}
                onChange={(e) => handleInputChange('theta', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                °
              </span>
            </div>
            <span style={{ fontSize: '12px', color: '#6b7280' }}>相对于水平面的倾斜角度，单位 °</span>
          </div>
          
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>炮孔布置网格规模 grid_size</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="text"
                value={formData.grid_size ? formData.grid_size.join(',') : ''}
                onChange={(e) => handleInputChange('grid_size', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                [行,列]
              </span>
            </div>
            {/* <span style={{ fontSize: '12px', color: '#6b7280' }}>如 [8,16] 表示 8 行 × 16 孔的布置</span> */}
          </div>
          
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>孔深 length</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.length}
                onChange={(e) => handleInputChange('length', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                m
              </span>
            </div>
            {/* <span style={{ fontSize: '12px', color: '#6b7280' }}>一般指孔深，单位 m</span> */}
          </div>

          {/* 台阶参数 */}
          <h3 style={{ fontSize: '17px', fontWeight: '600', margin: '20px 0 12px 0', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px', color: '#2563eb' }}>台阶参数</h3>
          
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>台阶高度(H)</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.bench_height}
                onChange={(e) => handleInputChange('bench_height', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                m
              </span>
            </div>
          </div>

          {/* 主爆孔参数 */}
          <h3 style={{ fontSize: '17px', fontWeight: '600', margin: '20px 0 12px 0', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px', color: '#2563eb' }}>主爆孔参数</h3>
          
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>炮孔直径(D)</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.main_hole_diameter}
                onChange={(e) => handleInputChange('main_hole_diameter', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                mm
              </span>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>炸药类型</label>
            <input
              type="text"
              value={formData.main_explosive_type}
              onChange={(e) => handleInputChange('main_explosive_type', e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '14px',
                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                transition: 'border-color 0.2s, box-shadow 0.2s',
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>炸药密度</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                step="0.1"
                value={formData.main_explosive_density}
                onChange={(e) => handleInputChange('main_explosive_density', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  paddingRight: '45px',
                  border: '1px solid #d1d5db',
                  borderRadius: '6px',
                  fontSize: '14px',
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  outline: 'none'
                }}
              />
              <span style={{
                position: 'absolute',
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                g/cm³
              </span>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>炸药爆速</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.main_explosive_velocity}
                onChange={(e) => handleInputChange('main_explosive_velocity', e.target.value)}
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
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                m/s
              </span>
            </div>
          </div>

          {/* 周边孔参数 */}
          <h3 style={{ fontSize: '17px', fontWeight: '600', margin: '20px 0 12px 0', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px', color: '#2563eb' }}>周边孔参数</h3>
          
          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>炮孔直径(D)</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.perimeter_hole_diameter}
                onChange={(e) => handleInputChange('perimeter_hole_diameter', e.target.value)}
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
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                mm
              </span>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>炸药类型</label>
            <input
              type="text"
              value={formData.perimeter_explosive_type}
              onChange={(e) => handleInputChange('perimeter_explosive_type', e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                border: '1px solid #d1d5db',
                borderRadius: '6px',
                fontSize: '14px',
                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
                transition: 'border-color 0.2s, box-shadow 0.2s',
                outline: 'none'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>炸药密度</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                step="0.1"
                value={formData.perimeter_explosive_density}
                onChange={(e) => handleInputChange('perimeter_explosive_density', e.target.value)}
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
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                g/cm³
              </span>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '6px', fontSize: '15px', fontWeight: '500', color: '#4b5563' }}>炸药爆速</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="number"
                value={formData.perimeter_explosive_velocity}
                onChange={(e) => handleInputChange('perimeter_explosive_velocity', e.target.value)}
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
                right: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#6b7280',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                m/s
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={handleSubmit}
          className="submit-button"
          style={{
            width: '100%',
            padding: '12px',
            backgroundColor: '#2563eb',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontSize: '16px',
            fontWeight: '600',
            cursor: 'pointer',
            marginTop: '28px',
            boxShadow: '0 2px 4px rgba(37, 99, 235, 0.3)',
            transition: 'all 0.2s ease',
            transform: 'translateY(0)'
          }}
        >
          提交爆破参数
        </button>
      </div>
      {showModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.6)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000,
          backdropFilter: 'blur(4px)'
        }}>
          <div style={{
            backgroundColor: 'white',
            padding: '28px',
            borderRadius: '12px',
            maxWidth: '550px',
            width: '90%',
            maxHeight: '80vh',
            overflow: 'auto',
            boxShadow: '0 10px 25px rgba(0, 0, 0, 0.15)',
            animation: 'fadeIn 0.3s ease-out'
          }}>
            <h3 style={{ marginBottom: '20px', fontSize: '18px', fontWeight: '600', color: '#1e40af' }}>生成的炮孔数据</h3>
            <pre style={{
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              backgroundColor: '#f8fafc',
              padding: '16px',
              borderRadius: '8px',
              fontSize: '14px',
              border: '1px solid #e2e8f0',
              boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.05)',
              maxHeight: '400px',
              overflowY: 'auto'
            }}>
              {JSON.stringify(responseData, null, 2)}
            </pre>
            <button
              onClick={() => setShowModal(false)}
              style={{
                marginTop: '20px',
                padding: '10px 20px',
                backgroundColor: '#3b82f6',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontWeight: '500',
                boxShadow: '0 2px 4px rgba(59, 130, 246, 0.3)',
                transition: 'all 0.2s ease'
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