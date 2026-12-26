import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { MikroORM } from '@mikro-orm/postgresql';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import config from '../../mikro-orm.config';

const RUNTIME_FILE = join(process.cwd(), 'test/integration/.runtime.json');

export default async function globalSetup(): Promise<void> {
  const container = await new PostgreSqlContainer('postgres:18')
    .withDatabase('pharmacy_otc_test')
    .withUsername('test')
    .withPassword('test')
    .start();

  try {
    const orm = await MikroORM.init({
      ...config,
      host: container.getHost(),
      port: container.getMappedPort(5432),
      user: container.getUsername(),
      password: container.getPassword(),
      dbName: container.getDatabase(),
      debug: false,
      migrations: {
        ...config.migrations,
        path: join(process.cwd(), 'src/migrations'),
        pathTs: join(process.cwd(), 'src/migrations'),
        snapshotOnMigrate: false,
      },
    });

    try {
      await orm.migrator.up();
    } finally {
      await orm.close(true);
    }

    writeFileSync(
      RUNTIME_FILE,
      JSON.stringify({
        host: container.getHost(),
        port: container.getMappedPort(5432),
        user: container.getUsername(),
        password: container.getPassword(),
        database: container.getDatabase(),
        containerId: container.getId(),
      }),
    );
  } catch (error) {
    await container.stop();

    throw error;
  }
}
