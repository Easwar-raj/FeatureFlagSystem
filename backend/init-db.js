const { Client, Pool } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_PORT = process.env.DB_PORT ? Number(process.env.DB_PORT) : 5432;
const DB_USER = process.env.DB_USER || 'postgres';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_NAME = process.env.DB_NAME || 'feature_flag_db';
const DEFAULT_DATABASE = process.env.DB_DEFAULT_DATABASE || 'postgres';

function escapeIdentifier(value) {
  return '"' + value.replace(/"/g, '""') + '"';
}

async function createDatabaseIfMissing() {
  let client;
  const defaultDatabases = [DEFAULT_DATABASE, 'template1'];

  for (const database of defaultDatabases) {
    try {
      client = new Client({
        host: DB_HOST,
        port: DB_PORT,
        user: DB_USER,
        password: DB_PASSWORD,
        database,
      });
      await client.connect();
      break;
    } catch (error) {
      if (database === defaultDatabases[defaultDatabases.length - 1]) {
        throw error;
      }
    }
  }

  const existsResult = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [DB_NAME]);
  if (existsResult.rowCount === 0) {
    const sanitizedName = escapeIdentifier(DB_NAME);
    await client.query(`CREATE DATABASE ${sanitizedName}`);
    console.log(`Created database: ${DB_NAME}`);
  }
  await client.end();
}

async function run() {
  try {
    await createDatabaseIfMissing();

    const pool = new Pool({
      host: DB_HOST,
      port: DB_PORT,
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
    });

    const schemaPath = path.join(__dirname, 'init.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    await pool.query(schemaSql);

    console.log('Database schema initialized successfully from init.sql.');
    await pool.end();
  } catch (error) {
    console.error('Failed to initialize database schema:', error);
    process.exit(1);
  }
}

run();
