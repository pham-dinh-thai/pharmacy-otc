import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MikroORM } from '@mikro-orm/postgresql';
import config from '../../mikro-orm.config';

const RUNTIME_FILE = join(process.cwd(), 'test/integration/.runtime.json');

type Runtime = {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
};

export async function createTestOrm(): Promise<MikroORM> {
  if (!existsSync(RUNTIME_FILE)) {
    throw new Error(
      'Missing test/integration/.runtime.json. Run "npm run test:integration".',
    );
  }

  const runtime = JSON.parse(readFileSync(RUNTIME_FILE, 'utf8')) as Runtime;

  return MikroORM.init({
    ...config,
    host: runtime.host,
    port: runtime.port,
    user: runtime.user,
    password: runtime.password,
    dbName: runtime.database,
    debug: false,
  });
}

export async function resetDatabase(orm: MikroORM): Promise<void> {
  const tables = await orm.em.getConnection().execute<{ tablename: string }[]>(
    `select tablename
     from pg_tables
     where schemaname = 'public' and tablename <> 'mikro_orm_migrations'`,
  );

  if (tables.length === 0) return;

  const list = tables.map((t) => `"${t.tablename}"`).join(', ');
  await orm.em
    .getConnection()
    .execute(`truncate table ${list} restart identity cascade`);
}
