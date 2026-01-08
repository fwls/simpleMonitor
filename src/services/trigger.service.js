import db from '../db/config.js';
import monitorService from './monitor.service.js';
import notificationService from './notification.service.js';

class TriggerService {
  async createTrigger(data) {
    const trigger = await db('triggers').insert({
      name: data.name,
      monitor_id: data.monitor_id,
      type: data.type || 'simple',
      condition: data.condition,
      threshold: data.threshold,
      advanced_expression: data.advanced_expression,
      consecutive_failures: data.consecutive_failures || 1
    }).returning('*');

    const created = trigger[0];

    // 关联通知渠道
    if (data.notification_ids && data.notification_ids.length > 0) {
      const notifications = data.notification_ids.map(nid => ({
        trigger_id: created.id,
        notification_id: nid
      }));
      await db('trigger_notifications').insert(notifications);
    }

    return created;
  }

  async updateTrigger(id, data) {
    const trigger = await db('triggers').where({ id }).first();
    if (!trigger) {
      throw new Error('Trigger not found');
    }

    await db('triggers').where({ id }).update({
      name: data.name,
      monitor_id: data.monitor_id,
      type: data.type,
      condition: data.condition,
      threshold: data.threshold,
      advanced_expression: data.advanced_expression,
      consecutive_failures: data.consecutive_failures,
      active: data.active
    });

    // 更新通知关联
    if (data.notification_ids !== undefined) {
      await db('trigger_notifications').where({ trigger_id: id }).delete();
      if (data.notification_ids.length > 0) {
        const notifications = data.notification_ids.map(nid => ({
          trigger_id: id,
          notification_id: nid
        }));
        await db('trigger_notifications').insert(notifications);
      }
    }

    return await this.getTriggerById(id);
  }

  async deleteTrigger(id) {
    await db('triggers').where({ id }).delete();
  }

  async getTriggers() {
    const triggers = await db('triggers').orderBy('created_at', 'desc');
    for (const trigger of triggers) {
      const notifications = await db('trigger_notifications')
        .where({ trigger_id: trigger.id })
        .join('notification_channels', 'trigger_notifications.notification_id', 'notification_channels.id')
        .select('notification_channels.*');
      trigger.notifications = notifications;
    }
    return triggers;
  }

  async getTriggersByMonitor(monitorId) {
    const triggers = await db('triggers')
      .where({ monitor_id: monitorId })
      .orderBy('created_at', 'desc');

    for (const trigger of triggers) {
      const notifications = await db('trigger_notifications')
        .where({ trigger_id: trigger.id })
        .join('notification_channels', 'trigger_notifications.notification_id', 'notification_channels.id')
        .select('notification_channels.*');
      trigger.notifications = notifications;
    }
    return triggers;
  }

  async getTriggerCountByMonitor(monitorId) {
    const result = await db('triggers')
      .where({ monitor_id: monitorId, active: true })
      .count('* as count')
      .first();
    return result ? result.count : 0;
  }

  async getTriggerById(id) {
    const trigger = await db('triggers').where({ id }).first();
    if (trigger) {
      const notifications = await db('trigger_notifications')
        .where({ trigger_id: trigger.id })
        .join('notification_channels', 'trigger_notifications.notification_id', 'notification_channels.id')
        .select('notification_channels.*');
      trigger.notifications = notifications;
    }
    return trigger;
  }

  async evaluateTrigger(trigger, monitorResult) {
    if (!trigger.active) return false;

    let shouldFire = false;

    if (trigger.type === 'simple') {
      shouldFire = this.evaluateSimpleCondition(trigger, monitorResult);
    } else if (trigger.type === 'advanced') {
      shouldFire = this.evaluateAdvancedExpression(trigger, monitorResult);
    }

    if (shouldFire) {
      // 增加连续失败计数
      await db('triggers').where({ id: trigger.id }).increment('current_failures', 1);
      
      const updatedTrigger = await db('triggers').where({ id: trigger.id }).first();
      
      if (updatedTrigger.current_failures >= trigger.consecutive_failures) {
        // 触发告警
        await this.fireTrigger(updatedTrigger, monitorResult);
        // 重置计数
        await db('triggers').where({ id: trigger.id }).update({ current_failures: 0 });
        return true;
      }
    } else {
      // 重置连续失败计数
      await db('triggers').where({ id: trigger.id }).update({ current_failures: 0 });
    }

    return false;
  }

  evaluateSimpleCondition(trigger, monitorResult) {
    const { condition, threshold } = trigger;

    switch (condition) {
      case 'status_code_eq':
        return monitorResult.status_code === parseInt(threshold);
      case 'status_code_ne':
        return monitorResult.status_code !== parseInt(threshold);
      case 'status_code_ge':
        return monitorResult.status_code >= parseInt(threshold);
      case 'status_code_gt':
        return monitorResult.status_code > parseInt(threshold);
      case 'status_code_le':
        return monitorResult.status_code <= parseInt(threshold);
      case 'status_code_lt':
        return monitorResult.status_code < parseInt(threshold);
      case 'response_time_gt':
        return monitorResult.response_time > parseInt(threshold);
      case 'response_time_ge':
        return monitorResult.response_time >= parseInt(threshold);
      case 'status_eq_failure':
        return monitorResult.status === 'failure';
      case 'status_eq_success':
        return monitorResult.status === 'success';
      default:
        return false;
    }
  }

  evaluateAdvancedExpression(trigger, monitorResult) {
    try {
      // 简单的表达式求值（实际项目应使用更安全的表达式解析器）
      const context = {
        statusCode: monitorResult.status_code,
        responseTime: monitorResult.response_time,
        status: monitorResult.status,
        body: monitorResult.response_body,
        certInfo: monitorResult.cert_info
      };

      // 创建安全的求值函数
      const safeEval = new Function('ctx', `return ${trigger.advanced_expression}`);
      return safeEval(context);
    } catch (error) {
      console.error('Expression evaluation error:', error);
      return false;
    }
  }

  async fireTrigger(trigger, monitorResult) {
    // 获取触发器的通知渠道
    const notifications = await db('trigger_notifications')
      .where({ trigger_id: trigger.id })
      .join('notification_channels', 'trigger_notifications.notification_id', 'notification_channels.id')
      .select('notification_channels.*');

    // 发送通知
    for (const notification of notifications) {
      try {
        await notificationService.sendNotification(notification, {
          trigger,
          monitorResult,
          monitor: monitorResult.monitor
        });
      } catch (error) {
        console.error('Notification send error:', error);
      }
    }

    // 记录告警
    await db('alerts').insert({
      trigger_id: trigger.id,
      monitor_id: trigger.monitor_id,
      status: 'firing',
      message: `Trigger "${trigger.name}" fired`
    });

    console.log(`Trigger fired: ${trigger.name}`);
  }

  async getAlerts(limit = 50) {
    return await db('alerts')
      .orderBy('triggered_at', 'desc')
      .limit(limit);
  }

  async resolveAlert(id) {
    await db('alerts').where({ id }).update({
      status: 'resolved',
      resolved_at: new Date()
    });
  }
}

export default new TriggerService();
