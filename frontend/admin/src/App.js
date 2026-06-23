import { useState, useEffect } from 'react';

const API_BASE = 'http://localhost:4000';

function App() {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [token, setToken] = useState('');
  const [flags, setFlags] = useState([]);
  const [users, setUsers] = useState([]);
  const [flagKey, setFlagKey] = useState('');
  const [flagEnabled, setFlagEnabled] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [activeTab, setActiveTab] = useState('flags');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (token) {
      fetchFlags();
      fetchUsers();
    }
  }, [token]);

  const fetchUsers = async () => {
    const response = await fetch(`${API_BASE}/auth/admin/users`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();
    if (response.ok) {
      setUsers(data.users);
    }
  };

  const handleSignup = async (event) => {
    event.preventDefault();
    setError('');

    const response = await fetch(`${API_BASE}/auth/admin/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ organizationName, email, password }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Signup failed');
      return;
    }
    
    setSuccessMsg('Signup successful! Please login with your credentials.');
    setEmail('');
    setPassword('');
    setOrganizationName('');
    setMode('login');
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setError('');

    const response = await fetch(`${API_BASE}/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Login failed');
      return;
    }
    setToken(data.token);
    setEmail('');
    setPassword('');
  };

  const fetchFlags = async () => {
    const response = await fetch(`${API_BASE}/flags`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();
    if (response.ok) {
      setFlags(data.flags);
    }
  };

  const handleCreateFlag = async (event) => {
    event.preventDefault();
    setError('');

    const response = await fetch(`${API_BASE}/flags`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ key: flagKey, enabled: flagEnabled }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Unable to create feature flag');
      return;
    }

    setFlags((prev) => [data.flag, ...prev]);
    setFlagKey('');
    setFlagEnabled(false);
    setSuccessMsg('Feature flag created successfully!');
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  const handleToggleFlag = async (flag) => {
    const response = await fetch(`${API_BASE}/flags/${flag.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ enabled: !flag.enabled }),
    });
    const data = await response.json();
    if (response.ok) {
      setFlags((prev) => prev.map((item) => (item.id === flag.id ? data.flag : item)));
    }
  };

  const handleDeleteFlag = async (flagId) => {
    await fetch(`${API_BASE}/flags/${flagId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    setFlags((prev) => prev.filter((item) => item.id !== flagId));
  };

  const handleCreateEndUser = async (event) => {
    event.preventDefault();
    setError('');

    const response = await fetch(`${API_BASE}/auth/admin/create-end-user`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ email: newUserEmail, password: newUserPassword }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Unable to create user');
      return;
    }

    setUsers((prev) => [...prev, data.user]);
    setNewUserEmail('');
    setNewUserPassword('');
    setSuccessMsg('End user created successfully!');
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  const handleDeleteUser = async (id) => {
    setError('');
    const response = await fetch(`${API_BASE}/auth/admin/users/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      const data = await response.json();
      setError(data.error || 'Unable to delete user');
      return;
    }
    setUsers((prev) => prev.filter((user) => user.id !== id));
  };

  const handleLogout = () => {
    setToken('');
    setFlags([]);
    setUsers([]);
    setActiveTab('flags');
  };

  return (
    <div className="container">
      <h1>Organization Admin</h1>
      {!token ? (
        <div className="card">
          <div className="tabs">
            <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setSuccessMsg(''); }}>Login</button>
            <button className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setSuccessMsg(''); }}>Signup</button>
          </div>

          {successMsg && <div className="success">{successMsg}</div>}

          <form onSubmit={mode === 'login' ? handleLogin : handleSignup}>
            {mode === 'signup' && (
              <>
                <label>Organization Name</label>
                <input value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} />
              </>
            )}
            <label>Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="submit">{mode === 'login' ? 'Login' : 'Signup'}</button>
            {error && <div className="error">{error}</div>}
          </form>
        </div>
      ) : (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="tabs">
              <button className={activeTab === 'flags' ? 'active' : ''} onClick={() => setActiveTab('flags')}>Feature Flags</button>
              <button className={activeTab === 'users' ? 'active' : ''} onClick={() => setActiveTab('users')}>End Users</button>
            </div>
            <button className="logout-btn" onClick={handleLogout}>Logout</button>
          </div>

          {successMsg && <div className="success">{successMsg}</div>}

          {activeTab === 'flags' ? (
            <>
              <h2>Feature Flags</h2>
              <form onSubmit={handleCreateFlag}>
                <label>Feature Key</label>
                <input value={flagKey} onChange={(e) => setFlagKey(e.target.value)} />
                <label>
                  <input type="checkbox" checked={flagEnabled} onChange={(e) => setFlagEnabled(e.target.checked)} /> Enabled
                </label>
                <button type="submit">Create Flag</button>
              </form>

              <div className="flags-list">
                {flags.length === 0 ? (
                  <p>No feature flags yet.</p>
                ) : (
                  flags.map((flag) => (
                    <div key={flag.id} className="flag-row">
                      <span>{flag.key}</span>
                      <span>{flag.enabled ? 'Enabled' : 'Disabled'}</span>
                      <div>
                        <button onClick={() => handleToggleFlag(flag)}>{flag.enabled ? 'Disable' : 'Enable'}</button>
                        <button className="danger" onClick={() => handleDeleteFlag(flag.id)}>Delete</button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <>
              <h2>End Users</h2>
              <form onSubmit={handleCreateEndUser}>
                <label>Email</label>
                <input type="email" value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} />
                <label>Password</label>
                <input type="password" value={newUserPassword} onChange={(e) => setNewUserPassword(e.target.value)} />
                <button type="submit">Create End User</button>
              </form>

              <div className="flags-list">
                {users.length === 0 ? (
                  <p>No end users created yet.</p>
                ) : (
                  users.map((user) => (
                    <div key={user.id} className="flag-row">
                      <span>{user.email}</span>
                      <span>{user.role}</span>
                      <button className="danger" onClick={() => handleDeleteUser(user.id)}>Delete</button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
          {error && <div className="error">{error}</div>}
        </div>
      )}
    </div>
  );
}

export default App;

