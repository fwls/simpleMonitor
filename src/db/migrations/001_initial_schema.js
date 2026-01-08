export const up = async (knex) => {
  // 用户表
  await knex.schema.createTable('users', (table) => {
    table.increments('id').primary();
    table.string('username').unique().notNullable();
    table.string('password').notNullable();
    table.string('email');
    table.string('role').defaultTo('admin');
    table.timestamps(true, true);
  });

  // 监控目标表
  await knex.schema.createTable('monitors', (table) => {
    table.increments('id').primary();
    table.string('name').notNullable();
    table.string('type').notNullable(); // api, status
    table.string('url').notNullable();
    table.string('method').defaultTo('GET');
    table.text('headers');
    table.text('body');
    table.integer('interval').defaultTo(60); // 检查间隔(秒)
    table.integer('timeout').defaultTo(10);
    table.boolean('active').defaultTo(true);
    table.text('expected_status');
    table.text('expected_response');
    table.integer('success_count').defaultTo(0);
    table.integer('failure_count').defaultTo(0);
    table.string('status').defaultTo('pending');
    table.timestamp('last_check');
    table.timestamps(true, true);
  });

  // 监控历史表
  await knex.schema.createTable('monitor_history', (table) => {
    table.increments('id').primary();
    table.integer('monitor_id').references('id').inTable('monitors').onDelete('CASCADE');
    table.string('status').notNullable(); // success, failure
    table.integer('response_time');
    table.integer('status_code');
    table.text('response_body');
    table.text('error_message');
    table.timestamp('checked_at').defaultTo(knex.fn.now());
    table.index('monitor_id');
    table.index('checked_at');
  });

  // 触发器表
  await knex.schema.createTable('triggers', (table) => {
    table.increments('id').primary();
    table.string('name').notNullable();
    table.integer('monitor_id').references('id').inTable('monitors').onDelete('CASCADE');
    table.string('type').notNullable(); // simple, advanced
    table.string('condition').notNullable(); // status_code_eq, response_time_gt, etc.
    table.string('threshold');
    table.text('advanced_expression');
    table.integer('consecutive_failures').defaultTo(1);
    table.integer('current_failures').defaultTo(0);
    table.boolean('active').defaultTo(true);
    table.timestamps(true, true);
  });

  // 通知渠道表
  await knex.schema.createTable('notification_channels', (table) => {
    table.increments('id').primary();
    table.string('name').notNullable();
    table.string('type').notNullable(); // email, webhook
    table.text('config'); // JSON配置
    table.boolean('active').defaultTo(true);
    table.timestamps(true, true);
  });

  // 触发器与通知渠道关联表
  await knex.schema.createTable('trigger_notifications', (table) => {
    table.increments('id').primary();
    table.integer('trigger_id').references('id').inTable('triggers').onDelete('CASCADE');
    table.integer('notification_id').references('id').inTable('notification_channels').onDelete('CASCADE');
    table.unique(['trigger_id', 'notification_id']);
  });

  // 告警记录表
  await knex.schema.createTable('alerts', (table) => {
    table.increments('id').primary();
    table.integer('trigger_id').references('id').inTable('triggers');
    table.integer('monitor_id').references('id').inTable('monitors');
    table.integer('notification_id').references('id').inTable('notification_channels');
    table.string('status').defaultTo('firing'); // firing, resolved
    table.text('message');
    table.timestamp('triggered_at').defaultTo(knex.fn.now());
    table.timestamp('resolved_at');
    table.index('trigger_id');
    table.index('status');
    table.index('triggered_at');
  });

  // 告警规则表（高级模式）
  await knex.schema.createTable('alert_rules', (table) => {
    table.increments('id').primary();
    table.string('name').notNullable();
    table.text('expression').notNullable(); // 自定义表达式
    table.string('cron_expression'); // 定时执行
    table.string('status').defaultTo('active'); // active, paused
    table.text('description');
    table.timestamps(true, true);
  });
};

export const down = async (knex) => {
  await knex.schema.dropTableIfExists('alerts');
  await knex.schema.dropTableIfExists('trigger_notifications');
  await knex.schema.dropTableIfExists('notification_channels');
  await knex.schema.dropTableIfExists('triggers');
  await knex.schema.dropTableIfExists('monitor_history');
  await knex.schema.dropTableIfExists('monitors');
  await knex.schema.dropTableIfExists('users');
  await knex.schema.dropTableIfExists('alert_rules');
};
