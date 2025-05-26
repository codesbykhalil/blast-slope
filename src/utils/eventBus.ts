type EventCallback = (...args: any[]) => void;

class EventBus {
  private events: Record<string, EventCallback[]> = {};
  private state: Record<string, any> = {
    shouldRender: false // 默认不渲染
  };

  // 订阅事件
  on(event: string, callback: EventCallback) {
    if (!this.events[event]) {
      this.events[event] = [];
    }
    this.events[event].push(callback);
    
    // 返回取消订阅的函数
    return () => {
      this.events[event] = this.events[event].filter(cb => cb !== callback);
    };
  }

  // 发布事件
  emit(event: string, ...args: any[]) {
    if (this.events[event]) {
      this.events[event].forEach(callback => callback(...args));
    }
  }

  // 获取状态
  getState(key: string) {
    return this.state[key];
  }

  // 设置状态
  setState(key: string, value: any) {
    this.state[key] = value;
    this.emit(`${key}Changed`, value); // 触发状态变更事件
  }
}

// 创建一个全局事件总线实例
const eventBus = new EventBus();
export default eventBus;