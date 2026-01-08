# 组件架构说明

监控系统现在采用模块化组件架构，将页面拆分为独立的组件文件，按需加载。

## 目录结构

```
public/
├── index.html              # 主页面（简化版）
├── loader.js              # 组件加载器
├── app.js                # 主应用组件
├── components/            # 组件目录
│   ├── LoginForm.js       # 登录表单组件
│   ├── Dashboard.js        # 仪表盘组件
│   ├── MonitorManager.js   # 监控管理组件
│   ├── TriggerManager.js   # 触发器管理组件
│   ├── NotificationManager.js # 通知渠道管理组件
│   └── README.md
```

## 组件加载机制

### 1. 主页面 (index.html)
- 加载所有必要的 CDN 库
- 初始化全局变量和配置
- 加载组件加载器 (loader.js)
- 加载主应用 (app.js)
- 启动应用

### 2. 组件加载器 (loader.js)
- 动态加载组件文件
- 管理加载状态
- 避免重复加载
- 提供组件访问接口

### 3. 主应用 (app.js)
- 管理应用状态
- 处理路由导航
- 动态渲染加载的组件
- 管理 WebSocket 连接

### 4. 组件文件 (components/*.js)
- 独立的组件逻辑
- 通过 `window.MonitorAppComponents` 暴露
- 使用 React.createElement 构建组件

## 优势

1. **模块化**: 每个组件独立开发、测试和维护
2. **按需加载**: 只加载需要的组件，提升性能
3. **易于维护**: 组件职责单一，代码结构清晰
4. **扩展性强**: 可以轻松添加新组件
5. **缓存友好**: 组件加载后缓存，避免重复加载

## 使用方式

### 创建新组件

1. 在 `components/` 目录创建新文件
2. 实现组件逻辑
3. 导出到全局对象:

```javascript
const MyComponent = (props) => {
    // 组件逻辑
    return React.createElement('div', null, '内容');
};

window.MonitorAppComponents = window.MonitorAppComponents || {};
window.MonitorAppComponents.MyComponent = MyComponent;
```

### 在应用中使用

```javascript
const MyComponent = window.MonitorAppComponents?.MyComponent;
if (MyComponent) {
    return React.createElement(MyComponent, { prop1: 'value1', prop2: 'value2' });
}
```

## 技术细节

- 使用 `React.createElement` 而不是 JSX，避免编译依赖
- 组件通过全局 `window.MonitorAppComponents` 对象暴露
- 动态加载使用原生 `<script>` 标签
- 支持 ES6 语法和现代 JavaScript 特性

## 未来优化方向

1. 使用 Web Components 标准
2. 采用 ESM 模块化
3. 引入构建工具（Vite/Webpack）
4. 组件单元测试
5. TypeScript 支持
