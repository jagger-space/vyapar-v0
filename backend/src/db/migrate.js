import process from "node:process";
import { readdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const { Client } = pg;
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const currentDirectory = dirname(fileURLToPath(import.meta.url));
const migrationsDirectory = resolve(currentDirectory, "../../migrations");
const client = new Client({ connectionString: databaseUrl });

const createMigrationsTable = async () => {
  await client.query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
};

const runMigration = async (filename) => {
  await client.query("BEGIN");

  try {
    const existing = await client.query(
      "SELECT 1 FROM _migrations WHERE filename = $1",
      [filename],
    );

    if (existing.rowCount > 0) {
      await client.query("COMMIT");
      console.log(`Skipped ${filename} (already applied)`);
      return;
    }

    const sql = await readFile(resolve(migrationsDirectory, filename), "utf8");
    await client.query(sql);
    await client.query("INSERT INTO _migrations (filename) VALUES ($1)", [
      filename,
    ]);
    await client.query("COMMIT");
    console.log(`Applied ${filename}`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
};

const migrate = async () => {
  await client.connect();

  try {
    await createMigrationsTable();

    const filenames = (await readdir(migrationsDirectory))
      .filter((filename) => filename.endsWith(".sql"))
      .sort();

    for (const filename of filenames) {
      await runMigration(filename);
    }

    console.log(`Migration complete (${filenames.length} files checked)`);
  } finally {
    await client.end();
  }
};

try {
  await migrate();
} catch (error) {
  console.error("Migration failed", error);
  process.exitCode = 1;
}
