import dataSource from '../config/data-source';

async function main() {
  await dataSource.initialize();
  const executed = await dataSource.runMigrations();
  console.log(
    executed.length
      ? `Ran ${executed.length} migration(s): ${executed.map((m) => m.name).join(', ')}`
      : 'No pending migrations',
  );
  await dataSource.destroy();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
