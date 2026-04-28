const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const { v4: uuidv4 } = require('uuid');

const app = express();
const databaseUrl = process.env.DATABASE_URL || 'postgresql://quickpay:password@db:5432/quickpay';

// Database connection
const pool = new Pool({
  connectionString: databaseUrl,
});

// Session configuration (using memory store - simpler)
app.use(session({
  secret: 'quickpay-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false,
    maxAge: 24 * 60 * 60 * 1000
  }
}));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Forex rates (mock data)
const forexRates = {
  'USD': { rate: 1500, symbol: '$', name: 'US Dollar' },
  'EUR': { rate: 1600, symbol: '€', name: 'Euro' },
  'GBP': { rate: 1900, symbol: '£', name: 'British Pound' },
  'CAD': { rate: 1100, symbol: 'C$', name: 'Canadian Dollar' }
};

// School data (mock data)
const schools = {
  'UNILAG': { name: 'University of Lagos', fee: 250000 },
  'UNIBEN': { name: 'University of Benin', fee: 180000 },
  'OAU': { name: 'Obafemi Awolowo University', fee: 150000 }
};

// Initialize database tables
async function initializeDatabase() {
  try {
    // Users table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        phone VARCHAR(20),
        account_number VARCHAR(10) UNIQUE NOT NULL,
        balance DECIMAL(15,2) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Transactions table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS transactions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID REFERENCES users(id),
        type VARCHAR(50) NOT NULL,
        description TEXT NOT NULL,
        amount DECIMAL(15,2) NOT NULL,
        status VARCHAR(50) DEFAULT 'completed',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log('Database tables initialized successfully');
  } catch (err) {
    console.error('Error initializing database:', err);
  }
}

// Authentication middleware
function requireAuth(req, res, next) {
  if (req.session.userId) {
    next();
  } else {
    res.status(401).json({ error: 'Authentication required' });
  }
}

// Generate account number
function generateAccountNumber() {
  return Math.floor(1000000000 + Math.random() * 9000000000).toString();
}

// ==================== AUTHENTICATION ROUTES ====================

// Serve login page
app.get('/login', (req, res) => {
  if (req.session.userId) {
    return res.redirect('/dashboard');
  }
  res.sendFile(__dirname + '/public/login.html');
});

// Serve signup page
app.get('/signup', (req, res) => {
  if (req.session.userId) {
    return res.redirect('/dashboard');
  }
  res.sendFile(__dirname + '/public/signup.html');
});

// Serve dashboard
app.get(['/', '/dashboard'], (req, res) => {
  if (!req.session.userId) {
    return res.redirect('/login');
  }
  res.sendFile(__dirname + '/public/dashboard.html');
});

// Login endpoint
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );
    
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    
    const user = result.rows[0];
    const isValidPassword = await bcrypt.compare(password, user.password);
    
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    
    req.session.userId = user.id;
    req.session.user = {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      accountNumber: user.account_number
    };
    
    res.json({ 
      success: true, 
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        account_number: user.account_number,
        balance: user.balance
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Signup endpoint
app.post('/api/signup', async (req, res) => {
  try {
    const { email, password, firstName, lastName, phone } = req.body;
    
    // Check if user already exists
    const existingUser = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );
    
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'Email already registered' });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);
    const accountNumber = generateAccountNumber();
    
    // Create user with initial balance
    const result = await pool.query(
      `INSERT INTO users (email, password, first_name, last_name, phone, account_number, balance) 
       VALUES ($1, $2, $3, $4, $5, $6, $7) 
       RETURNING id, email, first_name, last_name, account_number, balance`,
      [email.toLowerCase().trim(), hashedPassword, firstName.trim(), lastName.trim(), phone, accountNumber, 50000.00]
    );
    
    const user = result.rows[0];
    
    req.session.userId = user.id;
    req.session.user = {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      accountNumber: user.account_number
    };
    
    res.json({ 
      success: true, 
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        account_number: user.account_number,
        balance: user.balance
      }
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Logout endpoint
app.post('/api/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Could not log out' });
    }
    res.json({ success: true });
  });
});

// Get current user
app.get('/api/user', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, email, first_name, last_name, phone, account_number, balance FROM users WHERE id = $1',
      [req.session.userId]
    );
    
    res.json({ user: result.rows[0] });
  } catch (err) {
    console.error('Get user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== BANKING ROUTES ====================

// Get balance
app.get('/api/balance', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT balance FROM users WHERE id = $1',
      [req.session.userId]
    );
    
    res.json({ balance: parseFloat(result.rows[0].balance) });
  } catch (err) {
    console.error('Get balance error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Transfer money
app.post('/api/transfer', requireAuth, async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { amount, recipient, description } = req.body;
    const userId = req.session.userId;
    
    // Get user balance
    const userResult = await client.query(
      'SELECT balance FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    
    const balance = parseFloat(userResult.rows[0].balance);
    
    if (balance < amount) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Insufficient funds' });
    }
    
    // Update balance
    const newBalance = balance - amount;
    await client.query(
      'UPDATE users SET balance = $1 WHERE id = $2',
      [newBalance, userId]
    );
    
    // Create transaction
    const transactionId = uuidv4();
    await client.query(
      'INSERT INTO transactions (id, user_id, type, description, amount) VALUES ($1, $2, $3, $4, $5)',
      [transactionId, userId, 'transfer', description || `Transfer to ${recipient}`, -amount]
    );
    
    await client.query('COMMIT');
    
    res.json({ 
      success: true, 
      newBalance,
      transaction: {
        id: transactionId,
        type: 'transfer',
        description: description || `Transfer to ${recipient}`,
        amount: -amount,
        status: 'completed'
      }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Transfer error:', err);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Withdraw money
app.post('/api/withdraw', requireAuth, async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { amount } = req.body;
    const userId = req.session.userId;
    
    // Get user balance
    const userResult = await client.query(
      'SELECT balance FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    
    const balance = parseFloat(userResult.rows[0].balance);
    
    if (balance < amount) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Insufficient funds' });
    }
    
    // Update balance
    const newBalance = balance - amount;
    await client.query(
      'UPDATE users SET balance = $1 WHERE id = $2',
      [newBalance, userId]
    );
    
    // Create transaction
    const transactionId = uuidv4();
    await client.query(
      'INSERT INTO transactions (id, user_id, type, description, amount) VALUES ($1, $2, $3, $4, $5)',
      [transactionId, userId, 'withdrawal', 'Cash Withdrawal', -amount]
    );
    
    await client.query('COMMIT');
    
    res.json({ 
      success: true, 
      newBalance,
      transaction: {
        id: transactionId,
        type: 'withdrawal',
        description: 'Cash Withdrawal',
        amount: -amount,
        status: 'completed'
      }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Withdrawal error:', err);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// Buy airtime
app.post('/api/buy-airtime', requireAuth, async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { amount, phoneNumber } = req.body;
    const userId = req.session.userId;
    
    // Get user balance
    const userResult = await client.query(
      'SELECT balance FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    
    const balance = parseFloat(userResult.rows[0].balance);
    
    if (balance < amount) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Insufficient funds' });
    }
    
    // Update balance
    const newBalance = balance - amount;
    await client.query(
      'UPDATE users SET balance = $1 WHERE id = $2',
      [newBalance, userId]
    );
    
    // Create transaction
    const transactionId = uuidv4();
    const description = `Airtime for ${phoneNumber}`;
    
    await client.query(
      'INSERT INTO transactions (id, user_id, type, description, amount) VALUES ($1, $2, $3, $4, $5)',
      [transactionId, userId, 'airtime', description, -amount]
    );
    
    await client.query('COMMIT');
    
    res.json({ 
      success: true, 
      newBalance,
      transaction: {
        id: transactionId,
        type: 'airtime',
        description: description,
        amount: -amount,
        status: 'completed'
      }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Airtime purchase error:', err);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// ==================== FOREX ROUTES ====================

// Get forex rates
app.get('/api/forex/rates', requireAuth, (req, res) => {
  res.json(forexRates);
});

// Convert currency
app.post('/api/forex/convert', requireAuth, (req, res) => {
  try {
    const { toCurrency, amount } = req.body;
    
    // Convert from Naira to foreign currency
    const nairaAmount = amount;
    const foreignAmount = nairaAmount / forexRates[toCurrency].rate;
    const fee = 100;
    
    res.json({
      fromAmount: nairaAmount,
      toAmount: foreignAmount,
      fromCurrency: 'NGN',
      toCurrency: toCurrency,
      exchangeRate: forexRates[toCurrency].rate,
      fee: fee,
      totalDebit: nairaAmount + fee
    });
  } catch (err) {
    console.error('Forex conversion error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Buy foreign currency
app.post('/api/forex/buy', requireAuth, async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { toCurrency, amount } = req.body;
    const userId = req.session.userId;
    
    // Get user balance
    const userResult = await client.query(
      'SELECT balance FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    
    const balance = parseFloat(userResult.rows[0].balance);
    
    // Calculate conversion
    const nairaAmount = amount;
    const foreignAmount = nairaAmount / forexRates[toCurrency].rate;
    const fee = 100;
    const totalDebit = nairaAmount + fee;
    
    if (balance < totalDebit) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Insufficient funds' });
    }
    
    // Update balance
    const newBalance = balance - totalDebit;
    await client.query(
      'UPDATE users SET balance = $1 WHERE id = $2',
      [newBalance, userId]
    );
    
    // Add to main transactions
    const transactionId = uuidv4();
    await client.query(
      'INSERT INTO transactions (id, user_id, type, description, amount) VALUES ($1, $2, $3, $4, $5)',
      [transactionId, userId, 'forex', `Forex Purchase: ${foreignAmount.toFixed(2)} ${toCurrency}`, -totalDebit]
    );
    
    await client.query('COMMIT');
    
    res.json({ 
      success: true, 
      newBalance,
      transaction: {
        fromAmount: nairaAmount,
        toAmount: foreignAmount,
        fromCurrency: 'NGN',
        toCurrency: toCurrency,
        exchangeRate: forexRates[toCurrency].rate,
        fee: fee
      }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Forex purchase error:', err);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// ==================== SCHOOL PAYMENTS ROUTES ====================

// Get schools list
app.get('/api/schools', requireAuth, (req, res) => {
  res.json(schools);
});

// Pay school fees
app.post('/api/school/pay', requireAuth, async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { schoolCode, studentId, studentName, amount } = req.body;
    const userId = req.session.userId;
    
    if (!schools[schoolCode]) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid school' });
    }
    
    // Get user balance
    const userResult = await client.query(
      'SELECT balance FROM users WHERE id = $1 FOR UPDATE',
      [userId]
    );
    
    const balance = parseFloat(userResult.rows[0].balance);
    
    if (balance < amount) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Insufficient funds' });
    }
    
    // Update balance
    const newBalance = balance - amount;
    await client.query(
      'UPDATE users SET balance = $1 WHERE id = $2',
      [newBalance, userId]
    );
    
    // Add to main transactions
    const transactionId = uuidv4();
    await client.query(
      'INSERT INTO transactions (id, user_id, type, description, amount) VALUES ($1, $2, $3, $4, $5)',
      [transactionId, userId, 'school_fees', `School Fees: ${schools[schoolCode].name} - ${studentName}`, -amount]
    );
    
    await client.query('COMMIT');
    
    res.json({ 
      success: true, 
      newBalance,
      transaction: {
        schoolCode: schoolCode,
        schoolName: schools[schoolCode].name,
        studentId: studentId,
        studentName: studentName,
        amount: amount
      }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('School payment error:', err);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
});

// ==================== TRANSACTIONS ROUTES ====================

// Get transactions
app.get('/api/transactions', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50',
      [req.session.userId]
    );
    
    res.json(result.rows);
  } catch (err) {
    console.error('Get transactions error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== APPLICATION INITIALIZATION ====================

// Initialize application
async function startApp() {
  try {
    await initializeDatabase();
    
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, '0.0.0.0', () => {
      console.log('=================================');
      console.log('🚀 QuickPay1 Banking Application');
      console.log('=================================');
      console.log(`📍 Running on port: ${PORT}`);
      console.log(`🔗 Login: http://localhost:${PORT}/login`);
      console.log(`👤 Signup: http://localhost:${PORT}/signup`);
      console.log(`🏠 Dashboard: http://localhost:${PORT}/dashboard`);
      console.log('=================================');
      console.log('✅ Database initialized successfully');
      console.log('✅ All routes are active');
      console.log('=================================');
    });
  } catch (err) {
    console.error('Failed to start application:', err);
    process.exit(1);
  }
}

// Start the application
startApp().catch(console.error);