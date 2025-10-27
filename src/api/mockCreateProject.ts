import { createProjectApi, CreateProjectRequest, Project, Tunnel, WorkArea, StakeNumber } from './createProject';

// 🎯 Mock数据
const mockProjects: Project[] = [
  {
    id: 1,
    name: "工程1",
    code: "GC001",
    status: 1,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    tunnels: [
      {
        id: 1,
        name: "隧道nsq",
        code: "SD001",
        project_id: 1,
        status: 1,
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        work_areas: [
          {
            id: 1,
            name: "工区A",
            code: "GQ001",
            tunnel_id: 1,
            status: 1,
            created_at: "2024-01-01T00:00:00Z",
            updated_at: "2024-01-01T00:00:00Z",
            stake_numbers: [
              { id: 1, number: "K0+000", work_area_id: 1, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 2, number: "K0+100", work_area_id: 1, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 3, number: "K0+200", work_area_id: 1, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 4, number: "K0+300", work_area_id: 1, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 5, number: "K0+400", work_area_id: 1, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" }
            ]
          },
          {
            id: 2,
            name: "工区B",
            code: "GQ002",
            tunnel_id: 1,
            status: 1,
            created_at: "2024-01-01T00:00:00Z",
            updated_at: "2024-01-01T00:00:00Z",
            stake_numbers: [
              { id: 6, number: "K0+500", work_area_id: 2, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 7, number: "K0+600", work_area_id: 2, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 8, number: "K0+700", work_area_id: 2, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 9, number: "K0+800", work_area_id: 2, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" }
            ]
          }
        ]
      },
      {
        id: 2,
        name: "隧道abc",
        code: "SD002",
        project_id: 1,
        status: 1,
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        work_areas: [
          {
            id: 3,
            name: "工区C",
            code: "GQ003",
            tunnel_id: 2,
            status: 1,
            created_at: "2024-01-01T00:00:00Z",
            updated_at: "2024-01-01T00:00:00Z",
            stake_numbers: [
              { id: 10, number: "K1+000", work_area_id: 3, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 11, number: "K1+100", work_area_id: 3, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 12, number: "K1+200", work_area_id: 3, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 2,
    name: "工程2",
    code: "GC002",
    status: 1,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    tunnels: [
      {
        id: 3,
        name: "隧道riewh",
        code: "SD003",
        project_id: 2,
        status: 1,
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        work_areas: [
          {
            id: 4,
            name: "工区D",
            code: "GQ004",
            tunnel_id: 3,
            status: 1,
            created_at: "2024-01-01T00:00:00Z",
            updated_at: "2024-01-01T00:00:00Z",
            stake_numbers: [
              { id: 13, number: "K2+000", work_area_id: 4, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 14, number: "K2+100", work_area_id: 4, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 15, number: "K2+200", work_area_id: 4, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 16, number: "K2+300", work_area_id: 4, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" }
            ]
          }
        ]
      },
      {
        id: 4,
        name: "隧道xyz",
        code: "SD004",
        project_id: 2,
        status: 1,
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        work_areas: [
          {
            id: 5,
            name: "工区E",
            code: "GQ005",
            tunnel_id: 4,
            status: 1,
            created_at: "2024-01-01T00:00:00Z",
            updated_at: "2024-01-01T00:00:00Z",
            stake_numbers: [
              { id: 17, number: "K3+000", work_area_id: 5, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 18, number: "K3+100", work_area_id: 5, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" }
            ]
          },
          {
            id: 6,
            name: "工区F",
            code: "GQ006",
            tunnel_id: 4,
            status: 1,
            created_at: "2024-01-01T00:00:00Z",
            updated_at: "2024-01-01T00:00:00Z",
            stake_numbers: [
              { id: 19, number: "K3+200", work_area_id: 6, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 20, number: "K3+300", work_area_id: 6, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 21, number: "K3+400", work_area_id: 6, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 3,
    name: "工程3",
    code: "GC003",
    status: 1,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    tunnels: [
      {
        id: 5,
        name: "隧道2424",
        code: "SD005",
        project_id: 3,
        status: 1,
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        work_areas: [
          {
            id: 7,
            name: "工区G",
            code: "GQ007",
            tunnel_id: 5,
            status: 1,
            created_at: "2024-01-01T00:00:00Z",
            updated_at: "2024-01-01T00:00:00Z",
            stake_numbers: [
              { id: 22, number: "K4+000", work_area_id: 7, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 23, number: "K4+100", work_area_id: 7, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 24, number: "K4+200", work_area_id: 7, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 25, number: "K4+300", work_area_id: 7, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 26, number: "K4+400", work_area_id: 7, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 27, number: "K4+500", work_area_id: 7, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 4,
    name: "工程4",
    code: "GC004",
    status: 1,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    tunnels: [
      {
        id: 6,
        name: "隧道test",
        code: "SD006",
        project_id: 4,
        status: 1,
        created_at: "2024-01-01T00:00:00Z",
        updated_at: "2024-01-01T00:00:00Z",
        work_areas: [
          {
            id: 8,
            name: "工区H",
            code: "GQ008",
            tunnel_id: 6,
            status: 1,
            created_at: "2024-01-01T00:00:00Z",
            updated_at: "2024-01-01T00:00:00Z",
            stake_numbers: [
              { id: 28, number: "K5+000", work_area_id: 8, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" },
              { id: 29, number: "K5+100", work_area_id: 8, status: 1, created_at: "2024-01-01T00:00:00Z", updated_at: "2024-01-01T00:00:00Z" }
            ]
          }
        ]
      }
    ]
  }
];

// 🎯 Mock API实现
export const mockCreateProjectApi = {
    // 获取工程列表（包含隧道、工区、桩号信息）
    getProjectsWithDetails: async () => {
        console.log('mockCreateProjectApi.getProjectsWithDetails 被调用');
        return {
            code: 1,
            data: mockProjects,
            msg: 'success'
        };
    },

    // 根据工程ID获取隧道列表
    getTunnelsByProject: async (projectId: number) => {
        console.log('mockCreateProjectApi.getTunnelsByProject 被调用，projectId:', projectId);
        const project = mockProjects.find(p => p.id === projectId);
        return {
            code: 1,
            data: project?.tunnels || [],
            msg: 'success'
        };
    },

    // 根据隧道ID获取工区列表
    getWorkAreasByTunnel: async (tunnelId: number) => {
        console.log('mockCreateProjectApi.getWorkAreasByTunnel 被调用，tunnelId:', tunnelId);
        for (const project of mockProjects) {
            const tunnel = project.tunnels.find(t => t.id === tunnelId);
            if (tunnel) {
                return {
                    code: 1,
                    data: tunnel.work_areas,
                    msg: 'success'
                };
            }
        }
        return {
            code: 0,
            data: [],
            msg: '未找到隧道'
        };
    },

    // 根据工区ID获取桩号列表
    getStakeNumbersByWorkArea: async (workAreaId: number) => {
        console.log('mockCreateProjectApi.getStakeNumbersByWorkArea 被调用，workAreaId:', workAreaId);
        for (const project of mockProjects) {
            for (const tunnel of project.tunnels) {
                const workArea = tunnel.work_areas.find(w => w.id === workAreaId);
                if (workArea) {
                    return {
                        code: 1,
                        data: workArea.stake_numbers,
                        msg: 'success'
                    };
                }
            }
        }
        return {
            code: 0,
            data: [],
            msg: '未找到工区'
        };
    },

    // 创建新项目
    createProject: async (data: CreateProjectRequest) => {
        console.log('mockCreateProjectApi.createProject 被调用，data:', data);
        
        // 模拟创建项目的逻辑
        const projectId = `project_${Date.now()}`;
        const projectName = data.project_name || `新项目_${Date.now()}`;
        
        return {
            code: 1,
            data: {
                project_id: projectId,
                project_name: projectName,
                project_url: `/design-editor?project=${projectId}`,
                created_at: new Date().toISOString()
            },
            msg: '项目创建成功'
        };
    },

    // 验证项目名称是否可用
    validateProjectName: async (projectName: string) => {
        console.log('mockCreateProjectApi.validateProjectName 被调用，projectName:', projectName);
        
        // 模拟验证逻辑
        const isAvailable = projectName.length >= 2 && projectName.length <= 50;
        
        return {
            code: 1,
            data: {
                available: isAvailable,
                message: isAvailable ? '项目名称可用' : '项目名称长度应在2-50个字符之间'
            },
            msg: 'success'
        };
    },

    // 获取项目模板列表
    getProjectTemplates: async () => {
        console.log('mockCreateProjectApi.getProjectTemplates 被调用');
        
        const templates = [
            {
                id: 1,
                name: "标准隧道模板",
                description: "适用于一般隧道工程的标准模板",
                settings: {
                    rock_type: "花岗岩",
                    rock_strength: 120,
                    buried_depth: 50,
                    ground_stress: 2500000,
                    structure_score: "12-15",
                    structural_plane_score: 12
                },
                created_at: "2024-01-01T00:00:00Z",
                updated_at: "2024-01-01T00:00:00Z"
            },
            {
                id: 2,
                name: "深埋隧道模板",
                description: "适用于深埋隧道的专用模板",
                settings: {
                    rock_type: "石灰岩",
                    rock_strength: 80,
                    buried_depth: 100,
                    ground_stress: 5000000,
                    structure_score: "9-12",
                    structural_plane_score: 8
                },
                created_at: "2024-01-01T00:00:00Z",
                updated_at: "2024-01-01T00:00:00Z"
            }
        ];
        
        return {
            code: 1,
            data: templates,
            msg: 'success'
        };
    },

    // 根据模板创建项目
    createProjectFromTemplate: async (templateId: number, data: CreateProjectRequest) => {
        console.log('mockCreateProjectApi.createProjectFromTemplate 被调用，templateId:', templateId, 'data:', data);
        
        const projectId = `project_${Date.now()}`;
        const projectName = data.project_name || `模板项目_${Date.now()}`;
        
        return {
            code: 1,
            data: {
                project_id: projectId,
                project_name: projectName,
                project_url: `/design-editor?project=${projectId}`,
                template_id: templateId,
                created_at: new Date().toISOString()
            },
            msg: '基于模板的项目创建成功'
        };
    }
};

export default mockCreateProjectApi; 