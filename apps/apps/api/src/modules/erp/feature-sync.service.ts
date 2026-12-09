import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { MODULES, permissionKeysFor } from './registry';

/** Mantém `features` e `feature_permissions` em sincronia com os módulos do ERP (add/remove por empresa pelo admin global). */
@Injectable()
export class FeatureSyncService implements OnModuleInit {
  private readonly log = new Logger(FeatureSyncService.name);
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async onModuleInit() {
    for (const m of MODULES) {
      const [f] = await this.ds.query(
        `INSERT INTO features (slug,name,description) VALUES ($1,$2,$3)
         ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, description=EXCLUDED.description RETURNING id`,
        [m.slug, m.name, m.description],
      );
      for (const k of permissionKeysFor(m.slug)) {
        await this.ds.query(`INSERT INTO feature_permissions (feature_id, permission_key) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [f.id, k]);
      }
    }
    this.log.log(`${MODULES.length} módulos sincronizados`);
  }
}
