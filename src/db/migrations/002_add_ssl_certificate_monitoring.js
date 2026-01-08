export const up = async (knex) => {
  // 添加证书监控相关字段到 monitors 表
  await knex.schema.alterTable('monitors', (table) => {
    table.text('ssl_config'); // JSON配置，存储证书监控设置
    table.text('cert_expiration_days'); // 证书过期天数记录
    table.timestamp('cert_last_check'); // 证书最后检查时间
  });

  // 更新监控历史表以支持证书信息
  await knex.schema.alterTable('monitor_history', (table) => {
    table.text('cert_info'); // 证书信息JSON
    table.integer('cert_expiration_days'); // 证书过期天数
  });
};

export const down = async (knex) => {
  await knex.schema.alterTable('monitors', (table) => {
    table.dropColumn('ssl_config');
    table.dropColumn('cert_expiration_days');
    table.dropColumn('cert_last_check');
  });

  await knex.schema.alterTable('monitor_history', (table) => {
    table.dropColumn('cert_info');
    table.dropColumn('cert_expiration_days');
  });
};
