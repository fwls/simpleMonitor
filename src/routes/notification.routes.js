import notificationService from '../services/notification.service.js';

export default async function notificationRoutes(fastify) {
  fastify.addHook('onRequest', fastify.authenticate);

  // 获取所有通知渠道
  fastify.get('/notifications', async (request, reply) => {
    return await notificationService.getNotifications();
  });

  // 获取单个通知渠道
  fastify.get('/notifications/:id', async (request, reply) => {
    return await notificationService.getNotificationById(parseInt(request.params.id));
  });

  // 创建通知渠道
  fastify.post('/notifications', async (request, reply) => {
    const notification = await notificationService.createNotification(request.body);
    return reply.code(201).send(notification);
  });

  // 更新通知渠道
  fastify.put('/notifications/:id', async (request, reply) => {
    return await notificationService.updateNotification(parseInt(request.params.id), request.body);
  });

  // 删除通知渠道
  fastify.delete('/notifications/:id', async (request, reply) => {
    await notificationService.deleteNotification(parseInt(request.params.id));
    return { success: true };
  });

  // 测试通知
  fastify.post('/notifications/:id/test', async (request, reply) => {
    return await notificationService.testNotification(parseInt(request.params.id));
  });
}
