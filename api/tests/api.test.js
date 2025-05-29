/* eslint-env jest */
/* global beforeAll, afterAll, beforeEach, describe, test, expect */
const dotenv = require('dotenv');
const express = require('express');
const pkg = require('pg');
const request = require('supertest');

dotenv.config({ path: '.env' });

const { Pool } = pkg;

// Import your app (you'll need to export it from index.js)
// For now, we'll recreate the app setup here
const app = express();
app.use(express.json());

const pool = new Pool({
  host: process.env.PGHOST,
  port: process.env.PGPORT,
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  ssl: {
    rejectUnauthorized: false,
  }
});

// Mock the database initialization to avoid conflicts
const initializeDatabase = async () => {
  try {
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
  } catch (err) {
    console.error('Error initializing test database:', err);
  }
};

// Add your API routes here (copy from index.js)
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

app.post('/supplements', async (req, res) => {
  const { user_uid, name, dosage, frequency, first_take, supply_amount, type } = req.body;
  if (!user_uid) {
    return res.status(400).json({ error: 'user_uid is required' });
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

app.put('/supplements/:id', async (req, res) => {
  const { id } = req.params;
  const { name, dosage, frequency, first_take, supply_amount, type } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE supplements 
             SET name = $1, dosage = $2, frequency = $3, first_take = $4, 
                 supply_amount = $5, type = $6, updated_at = CURRENT_TIMESTAMP
             WHERE id = $7 
             RETURNING *`,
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

app.delete('/supplements/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { rows } = await pool.query(
      `DELETE FROM supplements WHERE id = $1 RETURNING *`,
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

// Global test setup and teardown
beforeAll(async () => {
  await initializeDatabase();
  // Clean up any existing test data
  await pool.query("DELETE FROM supplements WHERE user_uid = '62fee1e1-441b-450a-acc5-631e64431c76'");
});

afterAll(async () => {
  // Clean up test data and close pool connection
  await pool.query("DELETE FROM supplements WHERE user_uid = '62fee1e1-441b-450a-acc5-631e64431c76'");
  await pool.end();
});

describe('Database Connectivity', () => {
  test('should connect to database successfully', async () => {
    const result = await pool.query('SELECT NOW() as current_time');
    expect(result.rows).toBeDefined();
    expect(result.rows.length).toBe(1);
  });

  test('should verify supplements table exists', async () => {
    const result = await pool.query(`
            SELECT table_name FROM information_schema.tables 
            WHERE table_name = 'supplements'
        `);
    expect(result.rows.length).toBe(1);
    expect(result.rows[0].table_name).toBe('supplements');
  });
});

describe('API Endpoints', () => {
  let testSupplement;

  beforeEach(async () => {
    // Clean up test data before each test
    await pool.query("DELETE FROM supplements WHERE user_uid = '62fee1e1-441b-450a-acc5-631e64431c76'");
  });

  describe('POST /supplements', () => {
    test('should create a new supplement', async () => {
      const supplementData = {
        user_uid: '62fee1e1-441b-450a-acc5-631e64431c76',
        name: 'Vitamin D',
        dosage: '1000 IU',
        frequency: '1 day',
        first_take: '2025-01-01T09:00:00Z',
        supply_amount: 30,
        type: 'supplement'
      };

      const response = await request(app)
        .post('/supplements')
        .send(supplementData)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.name).toBe('Vitamin D');
      expect(response.body.user_uid).toBe('62fee1e1-441b-450a-acc5-631e64431c76');
      expect(response.body.dosage).toBe('1000 IU');

      testSupplement = response.body;
    });

    test('should return 400 if user_uid is missing', async () => {
      const response = await request(app)
        .post('/supplements')
        .send({
          name: 'Vitamin C',
          dosage: '500mg',
          frequency: '1 day'
        })
        .expect(400);

      expect(response.body.error).toBe('user_uid is required');
    });
  });

  describe('GET /supplements', () => {
    beforeEach(async () => {
      // Create a test supplement for GET tests
      const supplementData = {
        user_uid: '62fee1e1-441b-450a-acc5-631e64431c76',
        name: 'Test Vitamin',
        dosage: '500mg',
        frequency: '1 day',
        first_take: '2025-01-01T09:00:00Z',
        supply_amount: 30,
        type: 'supplement'
      };

      const response = await request(app)
        .post('/supplements')
        .send(supplementData);

      testSupplement = response.body;
    });

    test('should retrieve supplements for a user', async () => {
      const response = await request(app)
        .get('/supplements')
        .query({ user_uid: '62fee1e1-441b-450a-acc5-631e64431c76' })
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      expect(response.body[0]).toHaveProperty('id');
      expect(response.body[0].user_uid).toBe('62fee1e1-441b-450a-acc5-631e64431c76');
    });

    test('should return empty array for user with no supplements', async () => {
      const response = await request(app)
        .get('/supplements')
        .query({ user_uid: 'c130e77a-156f-492c-936b-bc36442e7bdb' }) // non-existent user
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(0);
    });

    test('should return 400 if user_uid is missing', async () => {
      const response = await request(app)
        .get('/supplements')
        .expect(400);

      expect(response.body.error).toBe('user_uid is required');
    });
  });

  describe('PUT /supplements/:id', () => {
    beforeEach(async () => {
      // Create a test supplement for PUT tests
      const supplementData = {
        user_uid: '62fee1e1-441b-450a-acc5-631e64431c76',
        name: 'Test Vitamin',
        dosage: '500mg',
        frequency: '1 day',
        first_take: '2025-01-01T09:00:00Z',
        supply_amount: 30,
        type: 'supplement'
      };

      const response = await request(app)
        .post('/supplements')
        .send(supplementData);

      testSupplement = response.body;
    });

    test('should update an existing supplement', async () => {
      const updateData = {
        name: 'Vitamin D3',
        dosage: '2000 IU',
        frequency: '1 day',
        first_take: '2025-01-01T09:00:00Z',
        supply_amount: 60,
        type: 'supplement'
      };

      const response = await request(app)
        .put(`/supplements/${testSupplement.id}`)
        .send(updateData)
        .expect(200);

      expect(response.body.name).toBe('Vitamin D3');
      expect(response.body.dosage).toBe('2000 IU');
      expect(response.body.supply_amount).toBe(60);
      expect(response.body.id).toBe(testSupplement.id);
    });

    test('should return 404 for non-existent supplement', async () => {
      const response = await request(app)
        .put('/supplements/99999')
        .send({
          name: 'Test',
          dosage: '100mg',
          frequency: '1 day',
          first_take: '2025-01-01T09:00:00Z',
          supply_amount: 30,
          type: 'supplement'
        })
        .expect(404);

      expect(response.body.error).toBe('Supplement not found');
    });
  });

  describe('DELETE /supplements/:id', () => {
    beforeEach(async () => {
      // Create a test supplement for DELETE tests
      const supplementData = {
        user_uid: '62fee1e1-441b-450a-acc5-631e64431c76',
        name: 'Test Vitamin',
        dosage: '500mg',
        frequency: '1 day',
        first_take: '2025-01-01T09:00:00Z',
        supply_amount: 30,
        type: 'supplement'
      };

      const response = await request(app)
        .post('/supplements')
        .send(supplementData);

      testSupplement = response.body;
    });

    test('should delete an existing supplement', async () => {
      const response = await request(app)
        .delete(`/supplements/${testSupplement.id}`)
        .expect(200);

      expect(response.body.message).toBe('Supplement deleted successfully');
      expect(response.body.supplement.id).toBe(testSupplement.id);

      // Verify it's actually deleted
      const getResponse = await request(app)
        .get('/supplements')
        .query({ user_uid: '62fee1e1-441b-450a-acc5-631e64431c76' })
        .expect(200);

      expect(getResponse.body.length).toBe(0);
    });

    test('should return 404 for non-existent supplement', async () => {
      const response = await request(app)
        .delete('/supplements/99999')
        .expect(404);

      expect(response.body.error).toBe('Supplement not found');
    });
  });
});