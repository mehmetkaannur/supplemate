import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import express from 'express';
import jwt from 'jsonwebtoken';
import pkg from 'pg';
import { v4 as uuidv4 } from 'uuid';

dotenv.config();

const { Pool } = pkg;
const app = express();
app.use(express.json());

const pool = new Pool({
  host: process.env.PGHOST,
  port: process.env.PGPORT,
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  ssl: {
    rejectUnauthorized: false // For Heroku compatibility
  }
});

// Initialize database tables
const initializeDatabase = async () => {
  try {
    // Create supplements table if it doesn't exist
    await pool.query(`
            CREATE TABLE IF NOT EXISTS supplements(
      id SERIAL PRIMARY KEY,
      user_uid VARCHAR(255) NOT NULL,
      name VARCHAR(255) NOT NULL,
      dosage VARCHAR(100) NOT NULL,
      frequency VARCHAR(100) NOT NULL,
      first_take TIMESTAMP WITH TIME ZONE NOT NULL,
      supply_amount INTEGER DEFAULT 1,
      type VARCHAR(20) DEFAULT 'supplement' CHECK(type IN('supplement', 'medication')),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    )
      `);

    // Create intake_history table if it doesn't exist (for future use)
    await pool.query(`
            CREATE TABLE IF NOT EXISTS intake_history(
        id SERIAL PRIMARY KEY,
        supplement_id INTEGER REFERENCES supplements(id) ON DELETE CASCADE,
        taken_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        user_uid VARCHAR(255) NOT NULL
      )
      `);

    // Create users table for authentication
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users(
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255),
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create user_profiles table for questionnaire data
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_profiles(
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(255) REFERENCES users(id) ON DELETE CASCADE,
        birthday DATE,
        weight NUMERIC,
        height NUMERIC,
        gender VARCHAR(20),
        physical_activity_level VARCHAR(50),
        chronic_conditions TEXT,
        supplement_purpose VARCHAR(50),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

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

// Get supplements for a user
app.get('/supplements', async (req, res) => {
  const user_uid = req.query.user_uid;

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
});

// POST a new supplement
app.post('/supplements', async (req, res) => {
  const { user_uid, name, dosage, frequency, first_take, supply_amount, type } = req.body;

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
});

// DELETE a supplement
app.delete('/supplements/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const { rows } = await pool.query(
      `DELETE FROM supplements WHERE id = $1 RETURNING * `,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Supplement not found' });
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

  try {
    const { rows } = await pool.query(
      `UPDATE supplements 
             SET name = $1, dosage = $2, frequency = $3, first_take = $4,
      supply_amount = $5, type = $6, updated_at = CURRENT_TIMESTAMP
             WHERE id = $7 
             RETURNING * `,
      [name, dosage, frequency, first_take, supply_amount, type, id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Supplement not found' });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to update supplement' });
  }
});

// DELETE all supplements for test cleanup
app.delete('/supplements/test-cleanup', async (req, res) => {
  const { user_uid } = req.query;

  if (!user_uid) {
    return res.status(400).json({ error: 'user_uid is required' });
  }

  // Only allow cleanup for the specific test user
  if (user_uid !== '62fee1e1-441b-450a-acc5-631e64431c76') {
    return res.status(403).json({ error: 'Cleanup only allowed for test user' });
  }

  try {
    const { rows } = await pool.query(
      `DELETE FROM supplements WHERE user_uid = $1 RETURNING * `,
      [user_uid]
    );

    res.json({
      message: 'Test data cleaned up successfully',
      deletedCount: rows.length,
      deletedSupplements: rows
    });
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to cleanup test data' });
  }
});

// Auth endpoints
app.post('/auth/signup', async (req, res) => {
  const { name, email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  try {
    const userCheck = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (userCheck.rows.length > 0) {
      return res.status(409).json({ error: 'Email already in use' });
    }
    const userId = uuidv4();
    const passwordHash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      'INSERT INTO users (id, name, email, password_hash) VALUES ($1, $2, $3, $4) RETURNING id, email, name',
      [userId, name, email, passwordHash]
    );
    const token = jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to signup user' });
  }
});

app.post('/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  try {
    const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const user = rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to login' });
  }
});

// Authentication middleware
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'Missing Authorization header' });
  const token = authHeader.split(' ')[1];
  jwt.verify(token, process.env.JWT_SECRET, (err, payload) => {
    if (err) return res.status(401).json({ error: 'Invalid token' });
    req.userId = payload.userId;
    next();
  });
};

// Get user profile (questionnaire)
app.get('/profile', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT birthday, weight, height, gender, physical_activity_level AS physicalActivityLevel, chronic_conditions AS chronicConditions, supplement_purpose AS supplementPurpose FROM user_profiles WHERE user_id = $1',
      [req.userId]
    );
    if (rows.length === 0) {
      return res.status(204).end();
    }
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Create or update user profile
app.post('/profile', authenticate, async (req, res) => {
  const { birthday, weight, height, gender, physicalActivityLevel, chronicConditions, supplementPurpose } = req.body;
  try {
    const { rows } = await pool.query(
      'SELECT id FROM user_profiles WHERE user_id = $1',
      [req.userId]
    );
    if (rows.length === 0) {
      const insert = await pool.query(
        `INSERT INTO user_profiles (user_id, birthday, weight, height, gender, physical_activity_level, chronic_conditions, supplement_purpose)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [req.userId, birthday, weight, height, gender, physicalActivityLevel, chronicConditions, supplementPurpose]
      );
      res.status(201).json(insert.rows[0]);
    } else {
      const update = await pool.query(
        `UPDATE user_profiles SET birthday=$1, weight=$2, height=$3, gender=$4, physical_activity_level=$5, chronic_conditions=$6, supplement_purpose=$7, updated_at=CURRENT_TIMESTAMP
         WHERE user_id=$8 RETURNING *`,
        [birthday, weight, height, gender, physicalActivityLevel, chronicConditions, supplementPurpose, req.userId]
      );
      res.json(update.rows[0]);
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save profile' });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Listening on ${port}`));