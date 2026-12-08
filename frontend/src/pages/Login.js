import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const from = (location.state && location.state.from) || '/';

    async function submit(e) {
        e.preventDefault();
        setBusy(true);
        try {
            await login(email, password);
            navigate(from, { replace: true });
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusy(false);
        }
    }

    return <div className="container">
        <div className="row justify-content-center">
            <form className="col-12 col-md-6 col-lg-4 mt-5 auth-form" onSubmit={submit}>
                <h2 className="mb-4">Login</h2>
                <div className="form-group">
                    <label htmlFor="email">Email</label>
                    <input id="email" type="email" className="form-control" required value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="form-group">
                    <label htmlFor="password">Password</label>
                    <input id="password" type="password" className="form-control" required value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Logging in...' : 'Login'}</button>
                <p className="mt-3">New here? <Link to="/register" state={{ from }}>Create an account</Link></p>
            </form>
        </div>
    </div>
}
