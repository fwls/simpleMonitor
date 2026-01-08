export const seed = async (knex) => {
  // 创建默认管理员用户 (密码: admin123)
  const bcrypt = await import('bcryptjs');
  const hashedPassword = await bcrypt.default.hash('admin123', 10);

  await knex('users').insert({
    username: 'admin',
    password: hashedPassword,
    email: 'admin@monitor.com',
    role: 'admin'
  });
};
