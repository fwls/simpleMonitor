# 监控系统安装和运行指南

## 系统要求
- Node.js 18 或更高版本
- npm 或 yarn

## 安装步骤

### 1. 安装依赖
在项目根目录下执行：

```bash
npm install
```

或使用 yarn：
```bash
yarn install
```

### 2. 初始化数据库
执行数据库迁移脚本：

```bash
npm run migrate
```

这将创建 SQLite 数据库 `monitor.db` 并初始化数据表。

### 3. 启动服务

开发模式（支持热重载）：
```bash
npm run dev
```

生产模式：
```bash
npm start
```

### 4. 访问系统

打开浏览器访问：`http://localhost:3000`

默认登录账号：
- 用户名：`admin`
- 密码：`admin123`

## 功能说明

### 1. 监控管理
在"监控管理"页面可以：
- 创建新的 API 或状态监控
- 配置检查间隔、超时时间
- 设置预期状态码和响应内容
- 查看监控历史记录
- 手动触发检查

### 2. 触发器管理
在"触发器管理"页面可以：
- 创建简单模式触发器（预置条件）
- 创建高级模式触发器（自定义表达式）
- 设置连续失败次数阈值
- 关联多个通知渠道

### 3. 通知渠道
在"通知渠道"页面可以：
- 配置邮件通知（SMTP）
- 配置 Webhook 通知
- 测试通知发送

### 4. 告警规则
在"告警规则"页面可以：
- 创建基于 Cron 表达式的定时任务
- 编写自定义执行表达式
- 暂停/启用规则

## 数据库结构

### 主要数据表
- `users` - 用户表
- `monitors` - 监控目标表
- `monitor_history` - 监控历史表
- `triggers` - 触发器表
- `notification_channels` - 通知渠道表
- `trigger_notifications` - 触发器通知关联表
- `alerts` - 告警记录表
- `alert_rules` - 告警规则表

## API 使用示例

### 创建监控
```bash
curl -X POST http://localhost:3000/api/monitors \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "name": "示例API监控",
    "type": "api",
    "url": "https://api.example.com/health",
    "method": "GET",
    "interval": 60,
    "timeout": 10,
    "expected_status": "200",
    "active": true
  }'
```

### 创建触发器
```bash
curl -X POST http://localhost:3000/api/triggers \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "name": "API失败告警",
    "monitor_id": 1,
    "type": "simple",
    "condition": "status_eq_failure",
    "consecutive_failures": 3,
    "notification_ids": [1]
  }'
```

## 高级表达式示例

### 触发器高级表达式
```javascript
// 状态码不是 200 或响应时间超过 1000ms
statusCode !== 200 || responseTime > 1000

// 失败且错误信息包含特定文本
status === 'failure' && errorMessage.includes('timeout')

// 响应体中包含错误标识
body && body.includes('error')
```

### 告警规则执行表达式
```javascript
// 检查是否有任何监控失败
monitors.some(m => m.status === 'failure')

// 检查是否有监控的成功率低于 90%
monitors.some(m => parseFloat(m.uptime) < 90)

// 检查是否有未解决的告警
alerts.some(a => a.status === 'firing')
```

## WebSocket 实时推送

连接地址：`ws://localhost:3000/ws`

消息类型：
- `monitorCheck` - 监控检查完成
- `alert` - 告警触发

## 配置说明

### 环境变量
可以创建 `.env` 文件配置以下变量：
```env
PORT=3000                    # 服务端口
JWT_SECRET=your-secret-key    # JWT 密钥
```

### 修改默认密码
登录后建议立即修改默认管理员密码。可以通过数据库直接修改或添加新用户。

## 故障排除

### 端口被占用
如果 3000 端口被占用，可以设置环境变量：
```bash
PORT=3001 npm start
```

### 数据库错误
如果遇到数据库错误，删除 `monitor.db` 文件后重新运行：
```bash
npm run migrate
```

### WebSocket 连接失败
确保防火墙允许 WebSocket 连接，检查代理设置。

## 技术支持

如有问题，请查看：
- README.md - 详细文档
- 代码注释 - 实现细节
- API 文档 - 接口说明

## 安全建议

1. 生产环境务必修改默认密码
2. 使用强 JWT_SECRET
3. 启用 HTTPS
4. 定期备份数据库
5. 限制 API 访问频率
