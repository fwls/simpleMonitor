import triggerService from '../services/trigger.service.js';

export default async function triggerRoutes(fastify) {
  fastify.addHook('onRequest', fastify.authenticate);

  // 获取所有触发器
  fastify.get('/triggers', async (request, reply) => {
    return await triggerService.getTriggers();
  });

  // 获取单个触发器
  fastify.get('/triggers/:id', async (request, reply) => {
    return await triggerService.getTriggerById(parseInt(request.params.id));
  });

  // 创建触发器
  fastify.post('/triggers', async (request, reply) => {
    const trigger = await triggerService.createTrigger(request.body);
    return reply.code(201).send(trigger);
  });

  // 更新触发器
  fastify.put('/triggers/:id', async (request, reply) => {
    return await triggerService.updateTrigger(parseInt(request.params.id), request.body);
  });

  // 删除触发器
  fastify.delete('/triggers/:id', async (request, reply) => {
    await triggerService.deleteTrigger(parseInt(request.params.id));
    return { success: true };
  });

  // 获取告警记录
  fastify.get('/alerts', async (request, reply) => {
    const limit = parseInt(request.query.limit) || 50;
    return await triggerService.getAlerts(limit);
  });

  // 解决告警
  fastify.put('/alerts/:id/resolve', async (request, reply) => {
    await triggerService.resolveAlert(parseInt(request.params.id));
    return { success: true };
  });
}
