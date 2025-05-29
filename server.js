import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import pkg from 'pg';
import { fileURLToPath } from 'url';

dotenv.config();

const { Pool } = pkg;
const app = express();

// Get current directory for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(express.json());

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

// Database configuration
const pool = new Pool({
    host: process.env.PGHOST,
    port: process.env.PGPORT,
    database: process.env.PGDATABASE,
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    ssl: {
        rejectUnauthorized: false // Required for Imperial College DB
    },
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000,
    max: 10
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
        console.error('Error initializing database:', err.message);
        console.error('Server will continue running but database operations will fail');
        // Don't throw the error - let the server start even if DB connection fails
    }
};

// Initialize database on startup
initializeDatabase();

// API Routes
// Get supplements for a user
app.get('/api/supplements', async (req, res) => {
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
app.post('/api/supplements', async (req, res) => {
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

// DELETE a supplement
app.delete('/api/supplements/:id', async (req, res) => {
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

// UPDATE a supplement
app.put('/api/supplements/:id', async (req, res) => {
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

// Health check endpoint with database connectivity test
app.get('/api/health', async (req, res) => {
    const health = {
        status: 'ok',
        timestamp: new Date().toISOString(),
        database: {
            connected: false,
            error: null
        }
    };

    try {
        // Test database connection
        const result = await pool.query('SELECT NOW() as current_time');
        health.database.connected = true;
        health.database.server_time = result.rows[0].current_time;
    } catch (err) {
        health.status = 'error';
        health.database.connected = false;
        health.database.error = err.message;
        console.error('Database health check failed:', err);
    }

    const statusCode = health.status === 'ok' ? 200 : 503;
    res.status(statusCode).json(health);
});

// Add endpoints without /api prefix to match production API
// Get supplements for a user
app.get('/supplements', async (req, res) => {
    const user_uid = req.query.user_uid;

    if (!user_uid) {
        return res.status(400).json({ error: 'user_uid is required' });
    }

    try {
        const { rows } = await pool.query(
            `SELECT * FROM supplements WHERE user_uid = $1 ORDER BY created_at DESC`,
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

// Welcome endpoint
app.get('/', (req, res) => {
    res.json({ 
        message: 'SuppleMate API Server (Local Development)',
        version: '1.0.0',
        endpoints: {
            supplements: 'GET/POST /supplements',
            health: 'GET /api/health'
        }
    });
});

// Serve static files from the expo web build (for production)
app.use(express.static(path.join(__dirname, '.')));

// Handle React Router (catch-all route for SPA)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
