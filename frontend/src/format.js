const currency = process.env.REACT_APP_CURRENCY || 'INR';
const fmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency });

export const money = (n) => fmt.format(Number(n) || 0);
export const dateTime = (d) => new Date(d).toLocaleString();
