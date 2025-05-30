import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import pkg from 'pg';
import { fileURLToPath } from 'url';

dotenv.config();

const { Pool } = pkg;
const app = express();

// Add CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');

  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

app.use(express.json());

const pool = new Pool({
  host: process.env.PGHOST,
  port: process.env.PGPORT,
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  ssl: {
    rejectUnauthorized: false // Required for Imperial College DB
  },
});

// Initialize database tables
const initializeDatabase = async () => {
  try {
    // Create supplements table if it doesn't exist
    await pool.query(`
            CREATE TABLE IF NOT EXISTS supplements (
                id SERIAL PRIMARY KEY,
                user_uid VARCHAR(255) NOT NULL,
                name VARCHAR(255) NOT NULL,
                dosage VARCHAR(100) NOT NULL,
                frequency VARCHAR(100) NOT NULL,
                first_take TIMESTAMP WITH TIME ZONE NOT NULL,
                supply_amount INTEGER DEFAULT 1,
                type VARCHAR(20) DEFAULT 'supplement' CHECK (type IN ('supplement', 'medication')),
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            )
        `);

    // Create intake_history table if it doesn't exist (for future use)
    await pool.query(`
            CREATE TABLE IF NOT EXISTS intake_history (
                id SERIAL PRIMARY KEY,
                supplement_id INTEGER REFERENCES supplements(id) ON DELETE CASCADE,
                taken_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                user_uid VARCHAR(255) NOT NULL
            )
        `);

    console.log('Database tables initialized successfully');
  } catch (err) {
    console.error('Error initializing database:', err);
  }
    console.log('Database tables initialized successfully');
  } catch (err) {
    console.error('Error initializing database:', err);
  }
};

// Initialize database on startup
initializeDatabase();

app.get('/', (req, res) => {
  res.json({
    message: 'Hello World! Welcome to the Supplemate API',
    version: '1.0.0',
    endpoints: {
      'GET /supplements': 'Get supplements for a user (requires user_uid query param)',
      'POST /supplements': 'Create a new supplement',
      'PUT /supplements/:id': 'Update a supplement',
      'DELETE /supplements/:id': 'Delete a supplement',
      'DELETE /supplements/test-cleanup': 'Clean up test data',
      'user': process.env.PGUSER,
    }
  });
});

// Get __dirname equivalent for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Serve static files from public directory
app.use('/public', express.static(path.join(__dirname, 'public')));

// APK download endpoint with metadata
app.get('/download/apk', (req, res) => {
  const apkPath = path.join(__dirname, 'public', 'supplemate-latest.apk');

  // Check if APK exists
  const fs = require('fs');
  if (!fs.existsSync(apkPath)) {
    return res.status(404).json({
      error: 'APK not found',
      message: 'The Android APK is not currently available. Please check back later.'
    });
  }

  // Get file stats for metadata
  const stats = fs.statSync(apkPath);

  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', 'attachment; filename="supplemate-latest.apk"');
  res.setHeader('Content-Length', stats.size);

  // Send the file
  res.sendFile(apkPath);
});

// APK info endpoint
app.get('/download/apk/info', (req, res) => {
  const apkPath = path.join(__dirname, 'public', 'supplemate-latest.apk');

  const fs = require('fs');
  if (!fs.existsSync(apkPath)) {
    return res.status(404).json({
      error: 'APK not found',
      available: false
    });
  }

  const stats = fs.statSync(apkPath);

  res.json({
    available: true,
    filename: 'supplemate-latest.apk',
    size: stats.size,
    sizeFormatted: `${(stats.size / (1024 * 1024)).toFixed(2)} MB`,
    lastModified: stats.mtime,
    downloadUrl: `${req.protocol}://${req.get('host')}/download/apk`,
    directUrl: `${req.protocol}://${req.get('host')}/public/supplemate-latest.apk`
  });
});

// Get supplements for a user
app.get('/supplements', async (req, res) => {
  const user_uid = req.query.user_uid;
  const user_uid = req.query.user_uid;

  if (!user_uid) {
    return res.status(400).json({ error: 'user_uid is required' });
  }
  if (!user_uid) {
    return res.status(400).json({ error: 'user_uid is required' });
  }

  try {
    const { rows } = await pool.query(
      `SELECT * FROM supplements WHERE user_uid = $1`,
      [user_uid]
    );
    res.json(rows);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to retrieve supplements' });
  }
  try {
    const { rows } = await pool.query(
      `SELECT * FROM supplements WHERE user_uid = $1`,
      [user_uid]
    );
    res.json(rows);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to retrieve supplements' });
  }
});

// POST a new supplement
app.post('/supplements', async (req, res) => {
  const { user_uid, name, dosage, frequency, first_take, supply_amount, type } = req.body;
  const { user_uid, name, dosage, frequency, first_take, supply_amount, type } = req.body;

  if (!user_uid) {
    return res.status(400).json({ error: 'user_uid is required' });
  }
  if (!user_uid) {
    return res.status(400).json({ error: 'user_uid is required' });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO supplements
      (user_uid, name, dosage, frequency, first_take, supply_amount, type)
            VALUES($1, $2, $3, $4, $5, $6, $7)
            RETURNING * `,
      [user_uid, name, dosage, frequency, first_take, supply_amount, type || 'supplement']
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to create supplement' });
  }
  try {
    const { rows } = await pool.query(
      `INSERT INTO supplements
            (user_uid, name, dosage, frequency, first_take, supply_amount, type)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING *`,
      [user_uid, name, dosage, frequency, first_take, supply_amount, type || 'supplement']
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to create supplement' });
  }
});

// DELETE a supplement
app.delete('/supplements/:id', async (req, res) => {
  const { id } = req.params;
  const { id } = req.params;

  try {
    const { rows } = await pool.query(
      `DELETE FROM supplements WHERE id = $1 RETURNING * `,
      [id]
    );
  try {
    const { rows } = await pool.query(
      `DELETE FROM supplements WHERE id = $1 RETURNING *`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Supplement not found' });
    }
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Supplement not found' });
    }

    res.json({ message: 'Supplement deleted successfully', supplement: rows[0] });
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to delete supplement' });
  }
    res.json({ message: 'Supplement deleted successfully', supplement: rows[0] });
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to delete supplement' });
  }
});

// UPDATE a supplement
app.put('/supplements/:id', async (req, res) => {
  const { id } = req.params;
  const { name, dosage, frequency, first_take, supply_amount, type } = req.body;
  const { id } = req.params;
  const { name, dosage, frequency, first_take, supply_amount, type } = req.body;

  try {
    const { rows } = await pool.query(
      `UPDATE supplements 
             SET name = $1, dosage = $2, frequency = $3, first_take = $4,
      supply_amount = $5, type = $6, updated_at = CURRENT_TIMESTAMP
  try {
    const { rows } = await pool.query(
      `UPDATE supplements 
             SET name = $1, dosage = $2, frequency = $3, first_take = $4, 
                 supply_amount = $5, type = $6, updated_at = CURRENT_TIMESTAMP
             WHERE id = $7 
             RETURNING * `,
      [name, dosage, frequency, first_take, supply_amount, type, id]
    );
             RETURNING *`,
      [name, dosage, frequency, first_take, supply_amount, type, id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Supplement not found' });
    }
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Supplement not found' });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to update supplement' });
  }
    res.json(rows[0]);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to update supplement' });
  }
});

// Record intake
app.post('/intake', async (req, res) => {
  const { supplement_id, user_uid, taken_at } = req.body;

  if (!supplement_id || !user_uid) {
    return res.status(400).json({ error: 'supplement_id and user_uid are required' });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO intake_history (supplement_id, user_uid, taken_at)
             VALUES ($1, $2, $3)
             RETURNING *`,
      [supplement_id, user_uid, taken_at || new Date().toISOString()]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to record intake' });
  }
});

// Get intake history
app.get('/intake', async (req, res) => {
  const user_uid = req.query.user_uid;
  const supplement_id = req.query.supplement_id;

  if (!user_uid) {
    return res.status(400).json({ error: 'user_uid is required' });
  }

  try {
    let query = `SELECT ih.*, s.name as supplement_name 
                     FROM intake_history ih 
                     JOIN supplements s ON ih.supplement_id = s.id 
                     WHERE ih.user_uid = $1`;
    let params = [user_uid];

    if (supplement_id) {
      query += ` AND ih.supplement_id = $2`;
      params.push(supplement_id);
    }

    query += ` ORDER BY ih.taken_at DESC`;

    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to retrieve intake history' });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Listening on ${port}`));