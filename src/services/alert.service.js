import db from '../db/config.js';

class AlertService {
  async getAlerts(limit = 100) {
    return await db('alerts')
      .select('alerts.*', 'triggers.name as trigger_name', 'monitors.name as monitor_name')
      .leftJoin('triggers', 'alerts.trigger_id', 'triggers.id')
      .leftJoin('monitors', 'alerts.monitor_id', 'monitors.id')
      .orderBy('alerts.triggered_at', 'desc')
      .limit(limit);
  }

  async getAlertById(id) {
    const [alert] = await db('alerts')
      .select('alerts.*', 'triggers.name as trigger_name', 'monitors.name as monitor_name')
      .leftJoin('triggers', 'alerts.trigger_id', 'triggers.id')
      .leftJoin('monitors', 'alerts.monitor_id', 'monitors.id')
      .where('alerts.id', id);
    return alert;
  }

  async createAlert(data) {
    const [alert] = await db('alerts').insert({
      trigger_id: data.trigger_id,
      monitor_id: data.monitor_id,
      notification_id: data.notification_id,
      status: 'firing',
      message: data.message
    }).returning('*');
    return alert;
  }

  async resolveAlert(id) {
    const [alert] = await db('alerts')
      .where({ id })
      .update({
        status: 'resolved',
        resolved_at: new Date()
      })
      .returning('*');
    return alert;
  }

  async deleteAlert(id) {
    await db('alerts').where({ id }).delete();
  }
}

export default new AlertService();
