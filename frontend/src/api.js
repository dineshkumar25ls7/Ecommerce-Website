const BASE = process.env.REACT_APP_API_URL || '/api/v1';
const TOKEN_KEY = 'jvlcart_token';

export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; } };
export const setToken = (t) => {
    try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
};

// Small fetch wrapper: adds the login token, parses JSON, throws Error(message) on failure
export async function api(path, { method = 'GET', body } = {}) {
    const token = getToken();
    let res;
    try {
        res = await fetch(BASE + path, {
            method,
            headers: {
                ...(body ? { 'Content-Type': 'application/json' } : {}),
                ...(token ? { Authorization: 'Bearer ' + token } : {})
            },
            body: body ? JSON.stringify(body) : undefined
        });
    } catch (e) {
        throw new Error('Cannot reach the server');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
        const err = new Error(data.message || 'Request failed');
        err.status = res.status;
        throw err;
    }
    return data;
}
