import db from '../db/config.js';

export default async function authRoutes(fastify) {
  fastify.post('/auth/login', async (request, reply) => {
    const { username, password } = request.body;

    const [user] = await db('users').where({ username });

    if (!user) {
      return reply.code(401).send({ error: 'Invalid credentials' });
    }

    // 动态导入 bcryptjs
    const bcrypt = await import('bcryptjs');
    const isValid = await bcrypt.default.compare(password, user.password);

    if (!isValid) {
      return reply.code(401).send({ error: 'Invalid credentials' });
    }

    const token = fastify.jwt.sign({
      id: user.id,
      username: user.username,
      role: user.role
    });

    return {
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    };
  });

  fastify.get('/auth/me', {
    onRequest: [fastify.authenticate]
  }, async (request, reply) => {
    return request.user;
  });
}
