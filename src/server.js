import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import staticFiles from '@fastify/static';
import websocket from '@fastify/websocket';
import path from 'path';
import { fileURLToPath } from 'url';

import db from './db/config.js';
import monitorService from './services/monitor.service.js';

import authRoutes from './routes/auth.routes.js';
import monitorRoutes from './routes/monitor.routes.js';
import triggerRoutes from './routes/trigger.routes.js';
import notificationRoutes from './routes/notification.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const fastify = Fastify({
  logger: true
});

// 注册插件
await fastify.register(cors);
await fastify.register(jwt, {
  secret: process.env.JWT_SECRET || 'your-secret-key-change-in-production'
});
await fastify.register(staticFiles, {
  root: path.join(__dirname, '../public'),
  prefix: '/'
});
await fastify.register(websocket);

// JWT认证
fastify.decorate('authenticate', async function(request, reply) {
  try {
    await request.jwtVerify();
  } catch (err) {
    reply.send(err);
  }
});

// WebSocket连接，用于实时推送
fastify.get('/ws', { websocket: true }, (connection, req) => {
  console.log('WebSocket client connected');
  console.log('Connection object:', Object.keys(connection));

  // 获取实际的 WebSocket 对象
  const socket = connection.socket || connection;

  // 监听监控检查完成事件
  const checkHandler = (data) => {
    try {
      if (typeof socket.send === 'function') {
        socket.send(JSON.stringify({
          type: 'monitorCheck',
          data
        }));
      } else {
        console.error('socket.send is not a function');
      }
    } catch (err) {
      console.error('WebSocket send error:', err);
    }
  };

  monitorService.on('checkComplete', checkHandler);

  if (typeof socket.on === 'function') {
    socket.on('close', () => {
      console.log('WebSocket client disconnected');
      monitorService.off('checkComplete', checkHandler);
    });

    socket.on('error', (err) => {
      console.error('WebSocket error:', err);
    });
  }
});

// 注册路由
await fastify.register(authRoutes, { prefix: '/api' });
await fastify.register(monitorRoutes, { prefix: '/api' });
await fastify.register(triggerRoutes, { prefix: '/api' });
await fastify.register(notificationRoutes, { prefix: '/api' });

// 启动所有活跃的监控
fastify.addHook('onReady', async () => {
  // 删除告警规则表（如果存在）
  try {
    await db.schema.dropTableIfExists('alert_rules');
    console.log('Dropped alert_rules table successfully');
  } catch (error) {
    console.error('Error dropping alert_rules table:', error);
  }

  const monitors = await monitorService.getMonitors();
  for (const monitor of monitors) {
    if (monitor.active) {
      await monitorService.startMonitor(monitor);
    }
  }

  console.log(`Started ${monitors.filter(m => m.active).length} active monitors`);
});

// 健康检查
fastify.get('/health', async (request, reply) => {
  return { status: 'ok', timestamp: new Date().toISOString() };
});

// 启动服务器
const start = async () => {
  try {
    const port = process.env.PORT || 3000;
    await fastify.listen({ port, host: '0.0.0.0' });
    console.log(`Server listening on http://localhost:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();

export default fastify;
