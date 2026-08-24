import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:3001/api',
  withCredentials: true
});

function Verify2FA() {
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/auth/verify-2fa-login', { token });
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid token');
    }
  };

  return (
    <div className="glass-card">
      <h2 className="text-center mb-4">Two-Factor Auth</h2>
      <p className="text-center mb-4">Please enter the 6-digit token from your authenticator app.</p>
      {error && <div className="error-message">{error}</div>}
      <form onSubmit={handleVerify}>
        <div className="form-group">
          <label>Authentication Token</label>
          <input 
            type="text" 
            value={token} 
            onChange={(e) => setToken(e.target.value)} 
            placeholder="e.g. 123456"
            required 
            autoComplete="off"
          />
        </div>
        <button type="submit" className="btn btn-primary mt-4">Verify</button>
      </form>
    </div>
  );
}

export default Verify2FA;
