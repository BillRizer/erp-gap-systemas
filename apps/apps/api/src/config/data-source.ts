import { DataSource } from 'typeorm';
import path from 'path';
import { postgresEnvConfig } from './configuration';

const isCompiled = __dirname.includes(path.sep + 'dist' + path.sep) || __dirname.endsWith(path.sep + 'dist');
const ext = isCompiled ? '*.js' : '*.ts';
const migrationsDir = path.join(__dirname, '..', 'migrations', ext);

export default new DataSource({
  type: 'postgres',
  ...postgresEnvConfig(),
  migrations: [migrationsDir],
  synchronize: false,
});
