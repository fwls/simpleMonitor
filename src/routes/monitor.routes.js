import monitorService from '../services/monitor.service.js';
import triggerService from '../services/trigger.service.js';

export default async function monitorRoutes(fastify) {
  fastify.addHook('onRequest', fastify.authenticate);

  // 获取所有监控
  fastify.get('/monitors', async (request, reply) => {
    return await monitorService.getMonitors();
  });

  // 获取单个监控
  fastify.get('/monitors/:id', async (request, reply) => {
    return await monitorService.getMonitorById(parseInt(request.params.id));
  });

  // 创建监控
  fastify.post('/monitors', async (request, reply) => {
    const monitor = await monitorService.createMonitor(request.body);
    return reply.code(201).send(monitor);
  });

  // 更新监控
  fastify.put('/monitors/:id', async (request, reply) => {
    return await monitorService.updateMonitor(parseInt(request.params.id), request.body);
  });

  // 删除监控
  fastify.delete('/monitors/:id', async (request, reply) => {
    await monitorService.deleteMonitor(parseInt(request.params.id));
    return { success: true };
  });

  // 获取监控历史
  fastify.get('/monitors/:id/history', async (request, reply) => {
    const limit = parseInt(request.query.limit) || 100;
    return await monitorService.getMonitorHistory(parseInt(request.params.id), limit);
  });

  // 获取监控统计
  fastify.get('/monitors/:id/stats', async (request, reply) => {
    return await monitorService.getStats(parseInt(request.params.id));
  });

  // 手动触发检查
  fastify.post('/monitors/:id/check', async (request, reply) => {
    return await monitorService.checkMonitor(parseInt(request.params.id));
  });

  // 获取监控的触发器
  fastify.get('/monitors/:id/triggers', async (request, reply) => {
    return await triggerService.getTriggersByMonitor(parseInt(request.params.id));
  });
}
