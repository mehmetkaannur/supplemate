import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import pkg from 'pg';

dotenv.config();

const { Pool } = pkg;
const app = express();
app.use(express.json());
app.use(cors());

const pool = new Pool({
    host: process.env.PGHOST,
    port: process.env.PGPORT,
    database: process.env.PGDATABASE,
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    ssl: {
        rejectUnauthorized: false // Use true in production for better security
    }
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
    const { user_uid, name, dosage, frequency, first_take, supply_amount } = req.body;

    if (!user_uid) {
        return res.status(400).json({ error: 'user_uid is required' });
    }

    try {
        const { rows } = await pool.query(
            `INSERT INTO supplements
            (user_uid, name, dosage, frequency, first_take, supply_amount)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *`,
            [user_uid, name, dosage, frequency, first_take, supply_amount]
        );
        res.status(201).json(rows[0]);
    } catch (err) {
        console.error('Database error:', err);
        res.status(500).json({ error: 'Failed to create supplement' });
    }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Listening on ${port}`));