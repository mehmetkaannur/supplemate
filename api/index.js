import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import jwt from 'jsonwebtoken';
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

// JWT secret key - in production, this should be in environment variables
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Initialize database tables
const initializeDatabase = async () => {
  try {
    // Create users table if it doesn't exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        last_login TIMESTAMP WITH TIME ZONE,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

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

    // Create build_artifacts table if it doesn't exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS build_artifacts (
        id SERIAL PRIMARY KEY,
        platform VARCHAR(20) NOT NULL CHECK (platform IN ('android', 'ios')),
        download_url TEXT NOT NULL,
        build_commit_hash VARCHAR(40),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log('Database tables initialized successfully');
  } catch (err) {
    console.error('Error initializing database:', err);
  }
};

// Initialize database on startup
initializeDatabase();

// ===== AUTHENTICATION ENDPOINTS =====

// User signup endpoint
app.post('/auth/signup', async (req, res) => {
  try {
    const { fullName, email, password } = req.body;

    // Validation
    if (!fullName || !email || !password) {
      return res.status(400).json({
        error: 'Full name, email, and password are required'
      });
    }

    // Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        error: 'Please enter a valid email address'
      });
    }

    // Password strength validation
    if (password.length < 6) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters long'
      });
    }

    // Check if user already exists
    const existingUser = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        error: 'User with this email already exists'
      });
    }

    // Hash password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Insert user into database
    const result = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, created_at) 
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP) 
       RETURNING id, full_name, email, created_at`,
      [fullName.trim(), email.toLowerCase().trim(), hashedPassword]
    );

    const user = result.rows[0];

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: user.id.toString(),
        email: user.email,
        fullName: user.full_name
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Return success response
    res.status(201).json({
      message: 'User created successfully',
      user: {
        id: user.id.toString(),
        fullName: user.full_name,
        email: user.email,
        createdAt: user.created_at
      },
      token
    });

    console.log(`New user registered: ${email}`);
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({
      error: 'Internal server error during signup'
    });
  }
});

// User login endpoint
app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validation
    if (!email || !password) {
      return res.status(400).json({
        error: 'Email and password are required'
      });
    }

    // Find user in database
    const result = await pool.query(
      'SELECT id, full_name, email, password_hash, created_at, last_login FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        error: 'Invalid email or password'
      });
    }

    const user = result.rows[0];

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({
        error: 'Invalid email or password'
      });
    }

    // Update last login
    await pool.query(
      'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1',
      [user.id]
    );

    // Generate JWT token
    const token = jwt.sign(
      {
        userId: user.id.toString(),
        email: user.email,
        fullName: user.full_name
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Return success response
    res.json({
      message: 'Login successful',
      user: {
        id: user.id.toString(),
        fullName: user.full_name,
        email: user.email,
        createdAt: user.created_at,
        lastLogin: new Date().toISOString()
      },
      token
    });

    console.log(`User logged in: ${email}`);
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      error: 'Internal server error during login'
    });
  }
});

// Verify token endpoint (for checking if user is authenticated)
app.get('/auth/verify', authenticateToken, (req, res) => {
  // If we reach here, the token is valid (middleware passed)
  res.json({
    message: 'Token is valid',
    user: {
      userId: req.user.userId,
      email: req.user.email,
      fullName: req.user.fullName
    }
  });
});

// Logout endpoint (client-side token deletion, but we'll track it)
app.post('/auth/logout', authenticateToken, (req, res) => {
  // In a real app, you might want to blacklist the token
  // For now, we'll just return success - client should delete the token
  res.json({
    message: 'Logout successful'
  });

  console.log(`User logged out: ${req.user.email}`);
});

// Get user profile endpoint
app.get('/auth/profile', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, full_name, email, created_at, last_login FROM users WHERE email = $1',
      [req.user.email]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'User not found'
      });
    }

    const user = result.rows[0];

    res.json({
      user: {
        id: user.id.toString(),
        fullName: user.full_name,
        email: user.email,
        createdAt: user.created_at,
        lastLogin: user.last_login
      }
    });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({
      error: 'Internal server error while fetching profile'
    });
  }
});

// ===== END AUTHENTICATION ENDPOINTS =====

app.get('/', async (req, res) => {
  try {
    // Get the latest artifacts for each platform
    const latestAndroid = await pool.query(`
      SELECT * FROM build_artifacts 
      WHERE platform = 'android' 
      ORDER BY created_at DESC 
      LIMIT 1
    `);

    const latestIOS = await pool.query(`
      SELECT * FROM build_artifacts 
      WHERE platform = 'ios' 
      ORDER BY created_at DESC 
      LIMIT 1
    `);

    const artifacts = {
      android: latestAndroid.rows[0] || null,
      ios: latestIOS.rows[0] || null
    };

    res.json({
      message: 'Hello World! Welcome to the Supplemate API',
      version: '1.0.0',
      artifacts: artifacts,
      endpoints: {
        // Authentication endpoints
        'POST /auth/signup': 'Create a new user account',
        'POST /auth/login': 'Login with email and password',
        'GET /auth/verify': 'Verify JWT token validity',
        'POST /auth/logout': 'Logout user (client-side token deletion)',
        'GET /auth/profile': 'Get user profile information',
        // Supplement endpoints
        'GET /supplements': 'Get supplements for a user (requires user_uid query param)',
        'POST /supplements': 'Create a new supplement',
        'PUT /supplements/:id': 'Update a supplement',
        'DELETE /supplements/:id': 'Delete a supplement',
        'DELETE /supplements/test-cleanup': 'Clean up test data',
        // Download endpoints
        'GET /download/apk': 'Download the latest Android APK',
        'GET /download/apk/info': 'Get metadata about the latest Android APK',
        'GET /download/ipa': 'Download the latest iOS IPA',
        'GET /download/ipa/info': 'Get metadata about the latest iOS IPA',
        // Artifact endpoints
        'GET /artifacts': 'Get all build artifacts',
        'POST /artifacts': 'Create a new build artifact',
        'GET /artifacts/latest/:platform': 'Get latest artifact for a platform',
        // Static file endpoints
        '/public/supplemate-latest.apk': 'Direct link to the latest Android APK',
        '/public/supplemate-latest.ipa': 'Direct link to the latest iOS IPA',
        'user': process.env.PGUSER,
      }
    });
  } catch (err) {
    console.error('Database error:', err);
    res.json({
      message: 'Hello World! Welcome to the Supplemate API',
      version: '1.0.0',
      artifacts: {
        android: null,
        ios: null,
        error: 'Could not fetch latest artifacts'
      },
      endpoints: {
        // Authentication endpoints
        'POST /auth/signup': 'Create a new user account',
        'POST /auth/login': 'Login with email and password',
        'GET /auth/verify': 'Verify JWT token validity',
        'POST /auth/logout': 'Logout user (client-side token deletion)',
        'GET /auth/profile': 'Get user profile information',
        // Supplement endpoints
        'GET /supplements': 'Get supplements for a user (requires user_uid query param)',
        'POST /supplements': 'Create a new supplement',
        'PUT /supplements/:id': 'Update a supplement',
        'DELETE /supplements/:id': 'Delete a supplement',
        'DELETE /supplements/test-cleanup': 'Clean up test data',
        // Download endpoints
        'GET /download/apk': 'Download the latest Android APK',
        'GET /download/apk/info': 'Get metadata about the latest Android APK',
        'GET /download/ipa': 'Download the latest iOS IPA',
        'GET /download/ipa/info': 'Get metadata about the latest iOS IPA',
        // Artifact endpoints
        'GET /artifacts': 'Get all build artifacts',
        'POST /artifacts': 'Create a new build artifact',
        'GET /artifacts/latest/:platform': 'Get latest artifact for a platform',
        // Static file endpoints
        '/public/supplemate-latest.apk': 'Direct link to the latest Android APK',
        '/public/supplemate-latest.ipa': 'Direct link to the latest iOS IPA',
        'user': process.env.PGUSER,
      }
    });
  }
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

// IPA download endpoint with metadata
app.get('/download/ipa', (req, res) => {
  const ipaPath = path.join(__dirname, 'public', 'supplemate-latest.ipa');

  // Check if IPA exists
  if (!fs.existsSync(ipaPath)) {
    return res.status(404).json({
      error: 'IPA not found',
      message: 'The iOS IPA is not currently available. Please check back later.'
    });
  }

  // Get file stats for metadata
  const stats = fs.statSync(ipaPath);

  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', 'attachment; filename="supplemate-latest.ipa"');
  res.setHeader('Content-Length', stats.size);

  // Send the file
  res.sendFile(ipaPath);
});

// IPA info endpoint
app.get('/download/ipa/info', (req, res) => {
  const ipaPath = path.join(__dirname, 'public', 'supplemate-latest.ipa');

  if (!fs.existsSync(ipaPath)) {
    return res.status(404).json({
      error: 'IPA not found',
      available: false
    });
  }

  const stats = fs.statSync(ipaPath);

  res.json({
    available: true,
    filename: 'supplemate-latest.ipa',
    size: stats.size,
    sizeFormatted: `${(stats.size / (1024 * 1024)).toFixed(2)} MB`,
    lastModified: stats.mtime,
    downloadUrl: `${req.protocol}://${req.get('host')}/download/ipa`,
    directUrl: `${req.protocol}://${req.get('host')}/public/supplemate-latest.ipa`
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
      `DELETE FROM supplements WHERE user_uid = $1 RETURNING *`,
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

// GET all build artifacts
app.get('/artifacts', async (req, res) => {
  const { platform, limit = 10 } = req.query;

  try {
    let query = 'SELECT * FROM build_artifacts';
    let params = [];

    if (platform) {
      query += ' WHERE platform = $1';
      params.push(platform);
    }

    query += ' ORDER BY created_at DESC LIMIT $' + (params.length + 1);
    params.push(parseInt(limit));

    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to retrieve artifacts' });
  }
});

// POST a new build artifact
app.post('/artifacts', async (req, res) => {
  const {
    platform,
    download_url,
    build_commit_hash
  } = req.body;

  if (!platform || !download_url) {
    return res.status(400).json({
      error: 'platform and download_url are required'
    });
  }

  if (!['android', 'ios'].includes(platform)) {
    return res.status(400).json({
      error: 'platform must be either "android" or "ios"'
    });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO build_artifacts
        (platform, download_url, build_commit_hash)
        VALUES ($1, $2, $3)
        RETURNING *`,
      [platform, download_url, build_commit_hash]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to create build artifact' });
  }
});

// GET latest artifact for a specific platform
app.get('/artifacts/latest/:platform', async (req, res) => {
  const { platform } = req.params;

  if (!['android', 'ios'].includes(platform)) {
    return res.status(400).json({
      error: 'platform must be either "android" or "ios"'
    });
  }

  try {
    const { rows } = await pool.query(
      `SELECT * FROM build_artifacts 
       WHERE platform = $1 
       ORDER BY created_at DESC 
       LIMIT 1`,
      [platform]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        error: `No ${platform} artifacts found`
      });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error('Database error:', err);
    res.status(500).json({ error: 'Failed to retrieve latest artifact' });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Listening on ${port}`));