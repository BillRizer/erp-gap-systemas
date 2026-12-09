import * as bcrypt from 'bcrypt';
import dataSource from '../config/data-source';

const BCRYPT_ROUNDS = 12;

const SEED_EMAIL = (process.env.SEED_DEV_EMAIL ?? 'teliz.pablo@gmail.com')
  .toLowerCase()
  .trim();
const SEED_PASSWORD = process.env.SEED_DEV_PASSWORD ?? 'my-password';
const SEED_FULL_NAME = process.env.SEED_DEV_FULL_NAME ?? 'Dev User';
const SEED_GROUP_SLUG = process.env.SEED_DEV_GROUP_SLUG ?? 'admin';

const SEED_TENANT_SLUG = process.env.SEED_DEV_TENANT_SLUG ?? 'demo';
const SEED_TENANT_NAME = process.env.SEED_DEV_TENANT_NAME ?? 'Demo Tenant';
const SEED_MANAGER_EMAIL = (
  process.env.SEED_DEV_MANAGER_EMAIL ?? 'manager@demo.local'
).toLowerCase().trim();
const SEED_MANAGER_PASSWORD = process.env.SEED_DEV_MANAGER_PASSWORD ?? 'my-password';
const SEED_MANAGER_NAME = process.env.SEED_DEV_MANAGER_NAME ?? 'Demo Manager';

async function main() {
  await dataSource.initialize();

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, BCRYPT_ROUNDS);

  const existing = await dataSource.query<{ id: string }[]>(
    `SELECT id FROM users WHERE email = $1`,
    [SEED_EMAIL],
  );

  let userId: string;

  if (existing.length > 0) {
    userId = existing[0].id;
    await dataSource.query(
      `UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2`,
      [passwordHash, userId],
    );
    await dataSource.query(
      `UPDATE user_approval_status SET status = 'approved', updated_at = now() WHERE user_id = $1`,
      [userId],
    );
    console.log(`Seed user exists — password and approval refreshed: ${SEED_EMAIL}`);
  } else {
    const inserted = await dataSource.query<{ id: string }[]>(
      `INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id`,
      [SEED_EMAIL, passwordHash],
    );
    userId = inserted[0].id;

    await dataSource.query(
      `INSERT INTO profiles (user_id, full_name) VALUES ($1, $2)`,
      [userId, SEED_FULL_NAME],
    );

    await dataSource.query(
      `INSERT INTO user_approval_status (user_id, status) VALUES ($1, 'approved')`,
      [userId],
    );

    console.log(`Seed user created: ${SEED_EMAIL}`);
  }

  const groups = await dataSource.query<{ id: string }[]>(
    `SELECT id FROM permission_groups WHERE slug = $1 AND tenant_id IS NULL`,
    [SEED_GROUP_SLUG],
  );

  if (groups.length > 0) {
    await dataSource.query(
      `INSERT INTO user_permission_groups (user_id, permission_group_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, permission_group_id) DO NOTHING`,
      [userId, groups[0].id],
    );
  } else {
    console.warn(`Permission group "${SEED_GROUP_SLUG}" not found — user has no group.`);
  }

  let tenantId: string;
  const tenantRows = await dataSource.query<{ id: string }[]>(
    `SELECT id FROM tenants WHERE slug = $1`,
    [SEED_TENANT_SLUG],
  );
  if (tenantRows.length > 0) {
    tenantId = tenantRows[0].id;
    console.log(`Seed tenant exists: ${SEED_TENANT_SLUG}`);
  } else {
    const inserted = await dataSource.query<{ id: string }[]>(
      `INSERT INTO tenants (slug, name) VALUES ($1, $2) RETURNING id`,
      [SEED_TENANT_SLUG, SEED_TENANT_NAME],
    );
    tenantId = inserted[0].id;
    console.log(`Seed tenant created: ${SEED_TENANT_SLUG}`);
  }

  for (const slug of ['example']) {
    const feature = await dataSource.query<{ id: string }[]>(
      `SELECT id FROM features WHERE slug = $1`,
      [slug],
    );
    if (feature.length > 0) {
      await dataSource.query(
        `INSERT INTO tenant_features (tenant_id, feature_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [tenantId, feature[0].id],
      );
    }
  }

  const managerGroup = await dataSource.query<{ id: string }[]>(
    `SELECT id FROM permission_groups WHERE slug = 'manager' AND tenant_id IS NULL`,
  );

  const managerHash = await bcrypt.hash(SEED_MANAGER_PASSWORD, BCRYPT_ROUNDS);
  const managerExisting = await dataSource.query<{ id: string }[]>(
    `SELECT id FROM users WHERE email = $1`,
    [SEED_MANAGER_EMAIL],
  );

  let managerId: string;
  if (managerExisting.length > 0) {
    managerId = managerExisting[0].id;
    await dataSource.query(
      `UPDATE users SET password_hash = $1, tenant_id = $2, updated_at = now() WHERE id = $3`,
      [managerHash, tenantId, managerId],
    );
    console.log(`Seed manager refreshed: ${SEED_MANAGER_EMAIL}`);
  } else {
    const inserted = await dataSource.query<{ id: string }[]>(
      `INSERT INTO users (email, password_hash, tenant_id) VALUES ($1, $2, $3) RETURNING id`,
      [SEED_MANAGER_EMAIL, managerHash, tenantId],
    );
    managerId = inserted[0].id;
    await dataSource.query(
      `INSERT INTO profiles (user_id, full_name) VALUES ($1, $2)`,
      [managerId, SEED_MANAGER_NAME],
    );
    await dataSource.query(
      `INSERT INTO user_approval_status (user_id, status) VALUES ($1, 'approved')`,
      [managerId],
    );
    console.log(`Seed manager created: ${SEED_MANAGER_EMAIL}`);
  }

  if (managerGroup.length > 0) {
    await dataSource.query(
      `INSERT INTO user_permission_groups (user_id, permission_group_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, permission_group_id) DO NOTHING`,
      [managerId, managerGroup[0].id],
    );
  }

  await dataSource.query(
    `UPDATE users SET is_tenant_admin = (id = $2) WHERE tenant_id = $1`,
    [tenantId, managerId],
  );

  await dataSource.destroy();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
