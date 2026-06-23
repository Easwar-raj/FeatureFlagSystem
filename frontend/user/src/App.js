import { useState } from 'react';

const API_BASE = 'http://localhost:4000';

function App() {
  const [token, setToken] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [featureKey, setFeatureKey] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleLogin = async (event) => {
    event.preventDefault();
    setError('');

    const response = await fetch(`${API_BASE}/auth/end-user/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ organizationName, email, password }),
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Login failed');
      return;
    }

    setToken(data.token);
  };

  const handleCheck = async (event) => {
    event.preventDefault();
    setError('');
    setResult(null);

    const response = await fetch(`${API_BASE}/user/check-feature`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ organizationName, featureKey }),
    });

    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Unable to check feature');
      return;
    }

    setResult(data.enabled ? 'Enabled' : 'Disabled');
  };

  const handleLogout = () => {
    setToken('');
    setFeatureKey('');
    setResult(null);
    setOrganizationName('');
    setEmail('');
    setPassword('');
  };

  return (
    <div className="container">
      {!token ? (
        <div className="card">
          <h1>End User Login</h1>
          <form onSubmit={handleLogin}>
            <label>Organization</label>
            <input value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} />
            <label>Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="submit">Login</button>
            {error && <div className="error">{error}</div>}
          </form>
        </div>
      ) : (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h1>Feature Check</h1>
            <button className="logout-btn" onClick={handleLogout}>Logout</button>
          </div>
          <form onSubmit={handleCheck}>
            <label>Feature Key</label>
            <input value={featureKey} onChange={(e) => setFeatureKey(e.target.value)} />
            <button type="submit">Check Feature</button>
          </form>

          {result && <div className="result">Feature is: <strong>{result}</strong></div>}
          {error && <div className="error">{error}</div>}
        </div>
      )}
    </div>
  );
}

export default App;

