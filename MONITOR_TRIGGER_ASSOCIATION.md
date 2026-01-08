# 监控与触发器关联设计方案

## 问题

监控管理界面需要展示和管理与监控关联的触发器，提升用户体验。

## 设计方案

### 方案对比

| 方案 | 优点 | 缺点 | 推荐度 |
|------|------|------|--------|
| **方案1：监控列表显示触发器数量** | 简洁直观 | 信息有限 | ⭐⭐⭐⭐ |
| **方案2：监控详情页集成触发器管理** | 功能完整 | 界面复杂 | ⭐⭐⭐⭐⭐ |
| **方案3：抽屉(Drawer)显示触发器** | 不切换页面 | 层级较深 | ⭐⭐⭐⭐ |
| **方案4：快捷按钮跳转触发器管理** | 操作简单 | 需要跳转 | ⭐⭐⭐ |

### 最佳方案：混合方案

结合多个方案的优点：

1. **监控列表**：显示触发器数量和状态标签
2. **详情抽屉**：点击查看触发器列表和快捷操作
3. **快捷按钮**：快速创建触发器

## 实现细节

### 1. 后端API

#### 新增接口：获取监控关联的触发器

```javascript
// GET /api/monitors/:id/triggers
```

返回该监控的所有触发器。

### 2. 前端UI设计

#### 监控列表列增强

```
| 名称 | 类型 | URL | 状态 | 触发器 | 检查间隔 | 操作 |
|------|------|-----|------|--------|----------|------|
| API监控 | API | ... | 正常 | 2个激活 | 60s  | [查看][编辑] |
```

#### 触发器列显示

- **有触发器**：显示数量（如 "2个"），颜色为激活状态
- **无触发器**：显示 "-"，可以点击快速创建
- **部分激活**：显示 "2/3"，部分激活

#### 点击显示详情

点击触发器列后，显示抽屉：
- 触发器列表
- 创建新触发器按钮
- 编辑/删除触发器
- 关联通知渠道

### 3. 用户操作流程

#### 场景1：查看监控的触发器

1. 用户在监控列表点击"2个触发器"
2. 弹出抽屉显示触发器列表
3. 用户可以查看、编辑、删除触发器

#### 场景2：为监控创建触发器

1. 用户点击监控的"无触发器"或"添加触发器"按钮
2. 弹出创建触发器模态框，自动填充监控ID
3. 用户配置触发条件
4. 创建成功后返回监控列表

#### 场景3：批量管理触发器

1. 用户跳转到"触发器管理"页面
2. 可以看到所有触发器
3. 按监控分组查看
4. 批量操作

## 技术实现

### 后端

```javascript
// routes/monitor.routes.js
fastify.get('/monitors/:id/triggers', async (request, reply) => {
  const triggers = await triggerService.getTriggersByMonitor(request.params.id);
  return triggers;
});
```

```javascript
// services/trigger.service.js
async getTriggersByMonitor(monitorId) {
  return await db('triggers')
    .where({ monitor_id: monitorId })
    .orderBy('created_at', 'desc');
}
```

### 前端

```javascript
// components/MonitorManager.js

const [triggersVisible, setTriggersVisible] = React.useState(false);
const [selectedTriggers, setSelectedTriggers] = React.useState([]);

const showMonitorTriggers = async (monitorId) => {
  try {
    const response = await api.get(`/monitors/${monitorId}/triggers`);
    setSelectedTriggers(response.data);
    setTriggersVisible(true);
  } catch (error) {
    message.error('获取触发器失败');
  }
};

// 列表中显示
{
  title: '触发器',
  key: 'triggers',
  render: (_, record) => {
    const triggerCount = record.trigger_count || 0;
    return React.createElement(
      antd.Tag,
      {
        color: triggerCount > 0 ? 'blue' : 'default',
        style: { cursor: 'pointer' },
        onClick: () => showMonitorTriggers(record.id)
      },
      triggerCount > 0 ? `${triggerCount}个` : '无',
      triggerCount === 0 && React.createElement(icons.PlusOutlined, { style: { marginLeft: 4 } })
    );
  }
}
```

## 优势

1. **直观性**：用户一眼看到监控是否有触发器
2. **便捷性**：快速查看和管理触发器，无需跳转页面
3. **完整性**：支持查看、创建、编辑、删除所有操作
4. **一致性**：与系统其他模块的设计风格一致

## 扩展功能

### 未来可以添加

1. **触发器模板**：为常见监控场景预设触发器
2. **智能推荐**：根据监控类型推荐合适的触发器
3. **一键配置**：为监控快速配置标准触发器组合
4. **触发器复制**：将一个监控的触发器复制到另一个监控
5. **触发器分组**：按功能分组管理触发器

## 总结

采用**混合方案**，在监控列表中显示触发器状态，点击后展开详细信息，既保持了界面简洁，又提供了完整的管理功能。这种设计符合用户的使用习惯，提升了系统的易用性。
