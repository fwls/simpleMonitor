import db from '../db/config.js';
import axios from 'axios';
import { CronJob } from 'cron';
import { EventEmitter } from 'events';
import { checkSSLCertificate, shouldAlertForCertificate } from '../utils/ssl-checker.js';
import triggerService from './trigger.service.js';

class MonitorService extends EventEmitter {
  constructor() {
    super();
    this.jobs = new Map();
    this.checking = new Set();
  }

  async createMonitor(data) {
    const monitor = await db('monitors').insert({
      name: data.name,
      type: data.type,
      url: data.url,
      method: data.method || 'GET',
      headers: data.headers ? JSON.stringify(data.headers) : null,
      body: data.body ? JSON.stringify(data.body) : null,
      interval: data.interval || 60,
      timeout: data.timeout || 10,
      expected_status: data.expected_status,
      expected_response: data.expected_response
    }).returning('*');

    const created = monitor[0];
    
    if (created.active) {
      await this.startMonitor(created);
    }

    return created;
  }

  async updateMonitor(id, data) {
    const [existing] = await db('monitors').where({ id });
    
    if (!existing) {
      throw new Error('Monitor not found');
    }

    await db('monitors').where({ id }).update({
      ...data,
      headers: data.headers ? JSON.stringify(data.headers) : existing.headers,
      body: data.body ? JSON.stringify(data.body) : existing.body
    });

    // 如果监控正在运行，重新启动
    if (this.jobs.has(id)) {
      await this.stopMonitor(id);
    }

    const [updated] = await db('monitors').where({ id });
    
    if (updated.active) {
      await this.startMonitor(updated);
    }

    return updated;
  }

  async deleteMonitor(id) {
    await this.stopMonitor(id);
    await db('monitors').where({ id }).delete();
  }

  async startMonitor(monitor) {
    if (this.jobs.has(monitor.id)) {
      return;
    }

    const job = new CronJob(
      `*/${monitor.interval} * * * * *`,
      async () => {
        if (this.checking.has(monitor.id)) {
          return;
        }
        this.checking.add(monitor.id);
        
        try {
          await this.checkMonitor(monitor.id);
        } catch (error) {
          console.error(`Monitor check error for ${monitor.name}:`, error);
        } finally {
          this.checking.delete(monitor.id);
        }
      },
      null,
      true
    );

    this.jobs.set(monitor.id, job);
    console.log(`Started monitor: ${monitor.name} (${monitor.interval}s interval)`);
  }

  async stopMonitor(id) {
    const job = this.jobs.get(id);
    if (job) {
      job.stop();
      this.jobs.delete(id);
      console.log(`Stopped monitor: ${id}`);
    }
  }

  async checkMonitor(id) {
    const [monitor] = await db('monitors').where({ id });
    if (!monitor) {
      return;
    }

    const startTime = Date.now();
    let result = {
      status: 'success',
      status_code: null,
      response_time: null,
      response_body: null,
      error_message: null,
      cert_info: null
    };

    try {
      // SSL证书监控
      if (monitor.type === 'ssl') {
        const sslConfig = monitor.ssl_config ? JSON.parse(monitor.ssl_config) : {};
        const certInfo = await checkSSLCertificate(monitor.url);

        result.cert_info = certInfo;
        result.response_time = Date.now() - startTime;

        // 检查是否需要告警
        const shouldAlert = shouldAlertForCertificate(certInfo, sslConfig);

        if (certInfo.isExpired) {
          result.status = 'failure';
          result.error_message = '证书已过期';
        } else if (shouldAlert) {
          result.status = 'failure';
          result.error_message = `证书将在 ${certInfo.daysRemaining} 天后过期`;
        } else {
          result.status = 'success';
          result.error_message = `证书有效，剩余 ${certInfo.daysRemaining} 天`;
        }

        // 更新监控统计
        await db('monitors').where({ id }).update({
          status: result.status,
          last_check: new Date(),
          cert_expiration_days: certInfo.daysRemaining,
          cert_last_check: new Date(),
          success_count: result.status === 'success' ? db.raw('success_count + 1') : 'success_count',
          failure_count: result.status === 'failure' ? db.raw('failure_count + 1') : 'failure_count'
        });

        // 记录历史
        await db('monitor_history').insert({
          monitor_id: id,
          status: result.status,
          response_time: result.response_time,
          status_code: null,
          response_body: JSON.stringify(certInfo),
          error_message: result.error_message,
          cert_info: JSON.stringify(certInfo),
          cert_expiration_days: certInfo.daysRemaining
        });

        // 评估触发器（SSL监控使用 cert_expiration_days 作为状态码）
        await this.evaluateTriggers(id, {
          ...result,
          status_code: certInfo.daysRemaining,
          monitor: monitor
        });
      } else {
        // HTTP监控
        const headers = monitor.headers ? JSON.parse(monitor.headers) : {};
        const body = monitor.body ? JSON.parse(monitor.body) : null;

        const response = await axios({
          method: monitor.method,
          url: monitor.url,
          headers,
          data: body,
          timeout: monitor.timeout * 1000,
          validateStatus: () => true
        });

        result.status_code = response.status;
        result.response_time = Date.now() - startTime;
        result.response_body = JSON.stringify(response.data).substring(0, 5000);

        // 检查预期状态码
        if (monitor.expected_status) {
          const expectedStatuses = monitor.expected_status.split(',').map(s => parseInt(s.trim()));
          if (!expectedStatuses.includes(response.status)) {
            result.status = 'failure';
            result.error_message = `Unexpected status code: ${response.status}`;
          }
        }

        // 检查预期响应
        if (monitor.expected_response && result.status === 'success') {
          const responseStr = JSON.stringify(response.data);
          if (!responseStr.includes(monitor.expected_response)) {
            result.status = 'failure';
            result.error_message = 'Response does not contain expected content';
          }
        }

        // 更新监控统计
        await db('monitors').where({ id }).update({
          status: result.status,
          last_check: new Date(),
          success_count: result.status === 'success' ? db.raw('success_count + 1') : 'success_count',
          failure_count: result.status === 'failure' ? db.raw('failure_count + 1') : 'failure_count'
        });

        // 记录历史
        await db('monitor_history').insert({
          monitor_id: id,
          status: result.status,
          response_time: result.response_time,
          status_code: result.status_code,
          response_body: result.response_body,
          error_message: result.error_message
        });

        // 评估触发器
        await this.evaluateTriggers(id, {
          ...result,
          monitor: monitor
        });
      }

    } catch (error) {
      result.status = 'failure';
      result.response_time = Date.now() - startTime;
      result.error_message = error.message;

      await db('monitors').where({ id }).update({
        status: 'failure',
        last_check: new Date(),
        failure_count: db.raw('failure_count + 1')
      });

      // 记录历史
      await db('monitor_history').insert({
        monitor_id: id,
        status: result.status,
        response_time: result.response_time,
        status_code: result.status_code,
        response_body: result.response_body,
        error_message: result.error_message
      });

      // 评估触发器
      await this.evaluateTriggers(id, {
        ...result,
        monitor: monitor
      });
    }

    // 发出检查完成事件
    this.emit('checkComplete', { monitorId: id, monitor, result });

    return result;
  }

  async evaluateTriggers(monitorId, monitorResult) {
    const triggers = await db('triggers').where({ monitor_id: monitorId, active: true });
    for (const trigger of triggers) {
      try {
        await triggerService.evaluateTrigger(trigger, monitorResult);
      } catch (error) {
        console.error(`Trigger evaluation error for trigger ${trigger.id}:`, error);
      }
    }
  }

  async getMonitors() {
    const monitors = await db('monitors').orderBy('created_at', 'desc');

    // 为每个监控计算 uptime 和触发器数量
    const monitorIds = monitors.map(m => m.id);

    // 批量获取触发器数量
    const triggerCounts = await db('triggers')
      .select('monitor_id')
      .count('* as count')
      .where('active', true)
      .whereIn('monitor_id', monitorIds)
      .groupBy('monitor_id');

    // 创建 trigger_id -> count 的映射
    const countMap = {};
    triggerCounts.forEach(tc => {
      countMap[tc.monitor_id] = tc.count;
    });

    // 为每个监控计算 uptime
    return monitors.map(monitor => {
      const parsedMonitor = { ...monitor };

      // 解析 JSON 字段
      if (parsedMonitor.headers) {
        try {
          parsedMonitor.headers = JSON.parse(parsedMonitor.headers);
        } catch (e) {
          console.error('Error parsing headers:', e);
        }
      }
      if (parsedMonitor.body) {
        try {
          parsedMonitor.body = JSON.parse(parsedMonitor.body);
        } catch (e) {
          console.error('Error parsing body:', e);
        }
      }
      if (parsedMonitor.ssl_config) {
        try {
          parsedMonitor.ssl_config = JSON.parse(parsedMonitor.ssl_config);
        } catch (e) {
          console.error('Error parsing ssl_config:', e);
        }
      }

      // 计算 uptime
      parsedMonitor.uptime = (parsedMonitor.success_count + parsedMonitor.failure_count) > 0
        ? ((parsedMonitor.success_count / (parsedMonitor.success_count + parsedMonitor.failure_count)) * 100).toFixed(2)
        : 100;

      // 添加触发器数量
      parsedMonitor.trigger_count = countMap[monitor.id] || 0;

      return parsedMonitor;
    });
  }

  async getMonitorById(id) {
    const [monitor] = await db('monitors').where({ id });
    if (monitor) {
      if (monitor.headers) monitor.headers = JSON.parse(monitor.headers);
      if (monitor.body) monitor.body = JSON.parse(monitor.body);
    }
    return monitor;
  }

  async getMonitorHistory(id, limit = 100) {
    return await db('monitor_history')
      .where({ monitor_id: id })
      .orderBy('checked_at', 'desc')
      .limit(limit);
  }

  async getStats(id) {
    const monitor = await this.getMonitorById(id);
    if (!monitor) return null;

    const history = await this.getMonitorHistory(id, 1000);
    
    const recentSuccess = history.filter(h => h.status === 'success').slice(0, 10);
    const recentFailure = history.filter(h => h.status === 'failure').slice(0, 10);

    return {
      ...monitor,
      uptime: monitor.success_count + monitor.failure_count > 0 
        ? ((monitor.success_count / (monitor.success_count + monitor.failure_count)) * 100).toFixed(2)
        : 100,
      recent_checks: history.slice(0, 20),
      avg_response_time: history.filter(h => h.response_time).length > 0
        ? (history.filter(h => h.response_time).reduce((sum, h) => sum + h.response_time, 0) / 
           history.filter(h => h.response_time).length).toFixed(2)
        : null
    };
  }
}

export default new MonitorService();
