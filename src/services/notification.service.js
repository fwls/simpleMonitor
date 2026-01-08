import db from '../db/config.js';
import nodemailer from 'nodemailer';
import axios from 'axios';

class NotificationService {
  async createNotification(data) {
    const notification = await db('notification_channels').insert({
      name: data.name,
      type: data.type,
      config: JSON.stringify(data.config),
      active: data.active !== undefined ? data.active : true
    }).returning('*');

    return notification[0];
  }

  async updateNotification(id, data) {
    await db('notification_channels').where({ id }).update({
      name: data.name,
      type: data.type,
      config: data.config ? JSON.stringify(data.config) : undefined,
      active: data.active
    });

    return await this.getNotificationById(id);
  }

  async deleteNotification(id) {
    await db('notification_channels').where({ id }).delete();
  }

  async getNotifications() {
    const notifications = await db('notification_channels').orderBy('created_at', 'desc');
    return notifications.map(n => ({
      ...n,
      config: JSON.parse(n.config)
    }));
  }

  async getNotificationById(id) {
    const notification = await db('notification_channels').where({ id }).first();
    if (notification) {
      notification.config = JSON.parse(notification.config);
    }
    return notification;
  }

  async sendNotification(notification, data) {
    if (!notification.active) return;

    switch (notification.type) {
      case 'email':
        await this.sendEmail(notification, data);
        break;
      case 'webhook':
        await this.sendWebhook(notification, data);
        break;
      default:
        throw new Error(`Unknown notification type: ${notification.type}`);
    }
  }

  async sendEmail(notification, data) {
    const config = notification.config;
    const transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort || 587,
      secure: config.smtpPort === 465,
      auth: {
        user: config.smtpUser,
        pass: config.smtpPass
      }
    });

    const mailOptions = {
      from: config.smtpUser,
      to: config.recipients,
      subject: `[监控告警] ${data.trigger.name}`,
      html: `
        <h2>监控告警通知</h2>
        <p><strong>触发器:</strong> ${data.trigger.name}</p>
        <p><strong>监控目标:</strong> ${data.monitor.name} (${data.monitor.url})</p>
        <p><strong>状态:</strong> ${data.monitorResult.status}</p>
        <p><strong>状态码:</strong> ${data.monitorResult.status_code || 'N/A'}</p>
        <p><strong>响应时间:</strong> ${data.monitorResult.response_time || 'N/A'}ms</p>
        ${data.monitorResult.error_message ? `<p><strong>错误信息:</strong> ${data.monitorResult.error_message}</p>` : ''}
        <p><strong>时间:</strong> ${new Date().toLocaleString('zh-CN')}</p>
      `
    };

    await transporter.sendMail(mailOptions);
  }

  async sendWebhook(notification, data) {
    const config = notification.config;
    
    const payload = {
      trigger: {
        id: data.trigger.id,
        name: data.trigger.name,
        condition: data.trigger.condition
      },
      monitor: {
        id: data.monitor.id,
        name: data.monitor.name,
        url: data.monitor.url,
        type: data.monitor.type
      },
      result: {
        status: data.monitorResult.status,
        statusCode: data.monitorResult.status_code,
        responseTime: data.monitorResult.response_time,
        errorMessage: data.monitorResult.error_message
      },
      timestamp: new Date().toISOString()
    };

    await axios.post(config.url, payload, {
      headers: {
        'Content-Type': 'application/json',
        ...config.headers
      },
      timeout: 10000
    });
  }

  async testNotification(id) {
    const notification = await this.getNotificationById(id);
    
    const testData = {
      trigger: {
        id: 0,
        name: '测试触发器',
        condition: '测试条件'
      },
      monitor: {
        id: 0,
        name: '测试监控',
        url: 'https://example.com',
        type: 'api'
      },
      monitorResult: {
        status: 'failure',
        status_code: 500,
        response_time: 1234,
        error_message: '测试错误消息'
      }
    };

    await this.sendNotification(notification, testData);
    return { success: true, message: '测试通知已发送' };
  }
}

export default new NotificationService();
