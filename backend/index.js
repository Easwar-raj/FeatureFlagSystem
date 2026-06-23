const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('./db');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;
const allowedOrigins = [
  process.env.FRONTEND_SUPERADMIN_ORIGIN || 'http://localhost:3000',
  process.env.FRONTEND_ADMIN_ORIGIN || 'http://localhost:3001',
  process.env.FRONTEND_USER_ORIGIN || 'http://localhost:3002',
];

const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json());

const createToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_SECRET || 'secret-dev-key', {
    expiresIn: '8h',
  });
};

const authMiddleware = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing authentication token' });
  }

  const token = header.split(' ')[1];

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || 'secret-dev-key');
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

const requireRole = (role) => {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
};

const requireOrgAdmin = [authMiddleware, requireRole('organization_admin')];

const verifySuperAdminPassword = async (password) => {
  if (process.env.SUPER_ADMIN_PASSWORD_HASH) {
    return bcrypt.compare(password, process.env.SUPER_ADMIN_PASSWORD_HASH);
  }
  return password === process.env.SUPER_ADMIN_PASSWORD;
};

app.get('/', (req, res) => {
  res.json({ message: 'Feature Flag Management API' });
});

app.post('/super-admin/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    if (username !== process.env.SUPER_ADMIN_USERNAME) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const passwordValid = await verifySuperAdminPassword(password);
    if (!passwordValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = createToken({ role: 'super_admin', username });
    return res.json({ token, role: 'super_admin' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Login failed' });
  }
});

app.get('/super-admin/organizations', authMiddleware, requireRole('super_admin'), async (req, res) => {
  try {
    const result = await pool.query('SELECT id, name, created_at FROM organizations ORDER BY created_at DESC');
    res.json({ organizations: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch organizations' });
  }
});

app.post('/super-admin/organizations', authMiddleware, requireRole('super_admin'), async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Organization name is required' });
    }

    const result = await pool.query(
      'INSERT INTO organizations (name) VALUES ($1) RETURNING id, name, created_at',
      [name.trim()]
    );

    res.status(201).json({ organization: result.rows[0] });
  } catch (error) {
    console.error(error);
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Organization name already exists' });
    }
    res.status(500).json({ error: 'Unable to create organization' });
  }
});

app.delete('/super-admin/organizations/:id', authMiddleware, requireRole('super_admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM organizations WHERE id = $1 RETURNING id', [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Organization not found' });
    }
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to delete organization' });
  }
});

app.post('/auth/admin/signup', async (req, res) => {
  try {
    const { organizationName, email, password } = req.body;
    if (!organizationName || !email || !password) {
      return res.status(400).json({ error: 'Organization name, email, and password are required' });
    }

    const orgResult = await pool.query('SELECT id FROM organizations WHERE name = $1', [organizationName.trim()]);
    if (orgResult.rowCount === 0) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const insertResult = await pool.query(
      'INSERT INTO users (org_id, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, email, role',
      [orgResult.rows[0].id, email.trim().toLowerCase(), passwordHash, 'organization_admin']
    );

    const user = insertResult.rows[0];
    const token = createToken({ userId: user.id, orgId: orgResult.rows[0].id, role: user.role });

    res.status(201).json({ token, user: { email: user.email, role: user.role, organizationName } });
  } catch (error) {
    console.error(error);
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Email is already registered' });
    }
    res.status(500).json({ error: 'Signup failed' });
  }
});

app.post('/auth/admin/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const userResult = await pool.query(
      'SELECT u.id, u.org_id, u.email, u.password_hash, u.role, o.name AS organization_name FROM users u JOIN organizations o ON u.org_id = o.id WHERE u.email = $1 AND u.role = $2',
      [email.trim().toLowerCase(), 'organization_admin']
    );

    if (userResult.rowCount === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = userResult.rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = createToken({ userId: user.id, orgId: user.org_id, role: user.role });
    res.json({ token, user: { email: user.email, role: user.role, organizationName: user.organization_name } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Login failed' });
  }
});

app.post('/auth/admin/create-end-user', requireOrgAdmin, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const insertResult = await pool.query(
      'INSERT INTO users (org_id, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, email, role',
      [req.user.orgId, email.trim().toLowerCase(), passwordHash, 'end_user']
    );

    const user = insertResult.rows[0];
    res.status(201).json({ user: { id: user.id, email: user.email, role: user.role } });
  } catch (error) {
    console.error(error);
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Email is already registered' });
    }
    res.status(500).json({ error: 'Unable to create end user' });
  }
});

app.get('/auth/admin/users', requireOrgAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, email, role FROM users WHERE org_id = $1 AND role = $2 ORDER BY email',
      [req.user.orgId, 'end_user']
    );
    res.json({ users: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch end users' });
  }
});

app.delete('/auth/admin/users/:id', requireOrgAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'DELETE FROM users WHERE id = $1 AND org_id = $2 AND role = $3 RETURNING id',
      [id, req.user.orgId, 'end_user']
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'End user not found' });
    }
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to delete end user' });
  }
});

app.get('/flags', requireOrgAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, key, enabled, created_at, updated_at FROM feature_flags WHERE org_id = $1 ORDER BY created_at DESC',
      [req.user.orgId]
    );
    res.json({ flags: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch feature flags' });
  }
});

app.post('/flags', requireOrgAdmin, async (req, res) => {
  try {
    const { key, enabled } = req.body;
    if (!key) {
      return res.status(400).json({ error: 'Feature key is required' });
    }

    const result = await pool.query(
      'INSERT INTO feature_flags (org_id, key, enabled) VALUES ($1, $2, $3) RETURNING id, key, enabled, created_at, updated_at',
      [req.user.orgId, key.trim(), enabled === true]
    );

    res.status(201).json({ flag: result.rows[0] });
  } catch (error) {
    console.error(error);
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Feature key already exists for this organization' });
    }
    res.status(500).json({ error: 'Unable to create feature flag' });
  }
});

app.put('/flags/:id', requireOrgAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { key, enabled } = req.body;
    const updateColumns = [];
    const values = [req.user.orgId, id];
    let index = 3;

    if (key !== undefined) {
      updateColumns.push(`key = $${index++}`);
      values.push(key.trim());
    }
    if (enabled !== undefined) {
      updateColumns.push(`enabled = $${index++}`);
      values.push(enabled === true);
    }

    if (updateColumns.length === 0) {
      return res.status(400).json({ error: 'Nothing to update' });
    }

    const query = `UPDATE feature_flags SET ${updateColumns.join(', ')}, updated_at = NOW() WHERE org_id = $1 AND id = $2 RETURNING id, key, enabled, created_at, updated_at`;
    const result = await pool.query(query, values);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Feature flag not found' });
    }

    res.json({ flag: result.rows[0] });
  } catch (error) {
    console.error(error);
    if (error.code === '23505') {
      return res.status(409).json({ error: 'Feature key already exists for this organization' });
    }
    res.status(500).json({ error: 'Unable to update feature flag' });
  }
});

app.delete('/flags/:id', requireOrgAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM feature_flags WHERE org_id = $1 AND id = $2 RETURNING id', [req.user.orgId, id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Feature flag not found' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to delete feature flag' });
  }
});

app.post('/auth/end-user/login', async (req, res) => {
  try {
    const { organizationName, email, password } = req.body;
    if (!organizationName || !email || !password) {
      return res.status(400).json({ error: 'Organization name, email, and password are required' });
    }

    const orgResult = await pool.query('SELECT id FROM organizations WHERE name = $1', [organizationName.trim()]);
    if (orgResult.rowCount === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const userResult = await pool.query(
      'SELECT u.id, u.email, u.password_hash, u.role FROM users u WHERE u.org_id = $1 AND u.email = $2 AND u.role = $3',
      [orgResult.rows[0].id, email.trim().toLowerCase(), 'end_user']
    );

    if (userResult.rowCount === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = userResult.rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = createToken({ userId: user.id, orgId: orgResult.rows[0].id, role: user.role });
    res.json({ token, user: { email: user.email, role: user.role } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Login failed' });
  }
});

app.post('/user/check-feature', async (req, res) => {
  try {
    const { organizationName, featureKey } = req.body;
    if (!organizationName || !featureKey) {
      return res.status(400).json({ error: 'Organization name and feature key are required' });
    }

    const orgResult = await pool.query('SELECT id FROM organizations WHERE name = $1', [organizationName.trim()]);
    if (orgResult.rowCount === 0) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    const flagResult = await pool.query(
      'SELECT enabled FROM feature_flags WHERE org_id = $1 AND key = $2',
      [orgResult.rows[0].id, featureKey.trim()]
    );

    if (flagResult.rowCount === 0) {
      return res.json({ enabled: false, message: 'Feature flag not found; default disabled' });
    }

    res.json({ enabled: flagResult.rows[0].enabled });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to evaluate feature flag' });
  }
});

app.listen(PORT, () => {
  console.log(`Feature flag backend running on http://localhost:${PORT}`);
});
