import db from './config.js';

async function migrate() {
  try {
    console.log('Running SSL certificate monitoring migration...');

    // 添加证书监控相关字段到 monitors 表
    console.log('Adding SSL fields to monitors table...');
    await db.schema.alterTable('monitors', (table) => {
      table.text('ssl_config'); // JSON配置，存储证书监控设置
      table.text('cert_expiration_days'); // 证书过期天数记录
      table.timestamp('cert_last_check'); // 证书最后检查时间
    });
    console.log('✓ SSL fields added to monitors table');

    // 更新监控历史表以支持证书信息
    console.log('Adding SSL fields to monitor_history table...');
    await db.schema.alterTable('monitor_history', (table) => {
      table.text('cert_info'); // 证书信息JSON
      table.integer('cert_expiration_days'); // 证书过期天数
    });
    console.log('✓ SSL fields added to monitor_history table');

    console.log('SSL certificate monitoring migration completed successfully!');
    await db.destroy();
  } catch (error) {
    if (error.message.includes('already exists')) {
      console.log('Migration fields already exist, skipping...');
    } else {
      console.error('Migration failed:', error);
      await db.destroy();
      process.exit(1);
    }
  }
}

migrate();
