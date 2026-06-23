import { useState, useEffect } from 'react';

const API_BASE = 'http://localhost:4000';

function App() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [orgName, setOrgName] = useState('');
  const [organizations, setOrganizations] = useState([]);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (token) {
      fetchOrganizations();
    }
  }, [token]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setError('');

    const response = await fetch(`${API_BASE}/super-admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Login failed');
      return;
    }
    setToken(data.token);
    setUsername('');
    setPassword('');
  };

  const fetchOrganizations = async () => {
    const response = await fetch(`${API_BASE}/super-admin/organizations`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();
    if (response.ok) {
      setOrganizations(data.organizations);
    }
  };

  const handleCreateOrganization = async (event) => {
    event.preventDefault();
    setError('');
    const response = await fetch(`${API_BASE}/super-admin/organizations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: orgName }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Create failed');
      return;
    }
    setOrgName('');
    setOrganizations((prev) => [data.organization, ...prev]);
    setSuccessMsg('Organization created successfully!');
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  const handleDeleteOrganization = async (id) => {
    setError('');
    const response = await fetch(`${API_BASE}/super-admin/organizations/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      const data = await response.json();
      setError(data.error || 'Unable to delete organization');
      return;
    }
    setOrganizations((prev) => prev.filter((org) => org.id !== id));
  };

  const handleLogout = () => {
    setToken('');
    setOrganizations([]);
  };

  return (
    <div className="container">
      <h1>Super Admin</h1>
      {!token ? (
        <form onSubmit={handleLogin} className="card">
          <h2>Login</h2>
          <label>Username</label>
          <input value={username} onChange={(e) => setUsername(e.target.value)} />
          <label>Password</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit">Login</button>
          {error && <div className="error">{error}</div>}
        </form>
      ) : (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2>Create Organization</h2>
            <button className="logout-btn" onClick={handleLogout}>Logout</button>
          </div>
          <form onSubmit={handleCreateOrganization} className="create-org-form">
            <label>Organization Name</label>
            <input value={orgName} onChange={(e) => setOrgName(e.target.value)} />
            <button type="submit">Create</button>
          </form>
          {successMsg && <div className="success">{successMsg}</div>}
          {error && <div className="error">{error}</div>}
          <h3 className="form-label">Organizations</h3>
          <ul>
            {organizations.map((org) => (
              <li key={org.id} className="list-row">
                <span>{org.name}</span>
                <button className="danger" onClick={() => handleDeleteOrganization(org.id)}>Delete</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default App;

