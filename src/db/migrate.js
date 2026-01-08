import db from './config.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function migrate() {
  try {
    console.log('Running migrations...');
    
    // 手动执行迁移
    const migration = await import('./migrations/001_initial_schema.js');
    await migration.up(db);
    
    console.log('Migration completed successfully!');
    
    // 运行种子数据
    console.log('Running seeds...');
    const seed = await import('./seeds/001_initial_data.js');
    await seed.seed(db);
    console.log('Seed completed successfully!');
    
    await db.destroy();
  } catch (error) {
    console.error('Migration failed:', error);
    await db.destroy();
    process.exit(1);
  }
}

migrate();
