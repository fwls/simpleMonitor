import knex from 'knex';

const config = {
  client: 'better-sqlite3',
  connection: {
    filename: './monitor.db'
  },
  useNullAsDefault: true,
  migrations: {
    directory: './src/db/migrations'
  },
  seeds: {
    directory: './src/db/seeds'
  }
};

const db = knex(config);

export default db;
