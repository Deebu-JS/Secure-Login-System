import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:3001/api',
  withCredentials: true
});

function Dashboard() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [token, setToken] = useState('');
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await api.get('/auth/me');
        setUser(res.data.user);
      } catch (err) {
        navigate('/login');
      } finally {
        setLoading(false);
      }
    };
    fetchUser();
  }, [navigate]);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
      navigate('/login');
    } catch (err) {
      console.error(err);
    }
  };

  const setup2FA = async () => {
    try {
      const res = await api.post('/auth/setup-2fa');
      setQrCodeUrl(res.data.qrCodeUrl);
      setMessage('');
    } catch (err) {
      console.error(err);
    }
  };

  const verifySetup2FA = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/auth/verify-2fa-setup', { token });
      setMessage(res.data.message);
      setQrCodeUrl('');
      setUser({ ...user, isTwoFactorEnabled: 1 });
      setToken('');
    } catch (err) {
      setMessage(err.response?.data?.error || 'Invalid token');
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div className="glass-card dashboard-card">
      <h2>Welcome, {user?.username}!</h2>
      <p>This is your secure dashboard.</p>
      
      <div style={{ marginTop: '2rem', padding: '1.5rem', background: 'rgba(255,255,255,0.05)', borderRadius: '12px' }}>
        <h3>Security Settings</h3>
        <p>Two-Factor Authentication (2FA) is currently <strong>{user?.isTwoFactorEnabled ? 'Enabled' : 'Disabled'}</strong>.</p>
        
        {!user?.isTwoFactorEnabled && !qrCodeUrl && (
          <button onClick={setup2FA} className="btn btn-primary" style={{ width: 'auto', marginTop: '1rem' }}>
            Enable 2FA
          </button>
        )}

        {qrCodeUrl && (
          <div className="text-center">
            <p>Scan this QR code with your authenticator app (e.g., Authy, Google Authenticator):</p>
            <div className="qr-container">
              <img src={qrCodeUrl} alt="2FA QR Code" />
            </div>
            <form onSubmit={verifySetup2FA} style={{ maxWidth: '300px', margin: '0 auto' }}>
              <div className="form-group">
                <input 
                  type="text" 
                  value={token} 
                  onChange={(e) => setToken(e.target.value)} 
                  placeholder="Enter 6-digit token"
                  required 
                />
              </div>
              <button type="submit" className="btn btn-primary">Verify and Enable</button>
            </form>
          </div>
        )}
        
        {message && <div className="mt-4 success-message">{message}</div>}
      </div>

      <button onClick={handleLogout} className="btn btn-outline" style={{ marginTop: '2rem', width: 'auto' }}>
        Logout
      </button>
    </div>
  );
}

export default Dashboard;
