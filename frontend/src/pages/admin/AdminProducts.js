import { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-toastify';
import { api } from '../../api';
import { money } from '../../format';

const EMPTY = { name: '', price: '', stock: '', category: '', seller: '', description: '', ratings: '', image: '' };

export default function AdminProducts() {
    const [products, setProducts] = useState(null);
    const [form, setForm] = useState(null); // null = closed, otherwise the product being edited/created
    const [editingId, setEditingId] = useState(null);
    const [busy, setBusy] = useState(false);

    const load = useCallback(() =>
        api('/products').then((d) => setProducts(d.products)).catch((e) => toast.error(e.message)), []);
    useEffect(() => { load(); }, [load]);

    const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

    function openNew() { setEditingId(null); setForm(EMPTY); }
    function openEdit(p) {
        setEditingId(p._id);
        setForm({
            name: p.name, price: p.price, stock: p.stock, category: p.category || '', seller: p.seller || '',
            description: p.description || '', ratings: p.ratings ?? '', image: (p.images[0] && p.images[0].image) || ''
        });
    }

    async function save(e) {
        e.preventDefault();
        setBusy(true);
        try {
            await api(editingId ? `/admin/product/${editingId}` : '/admin/product',
                { method: editingId ? 'PUT' : 'POST', body: form });
            toast.success(editingId ? 'Product updated' : 'Product added');
            setForm(null);
            load();
        } catch (err) { toast.error(err.message); }
        setBusy(false);
    }

    async function remove(p) {
        if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
        try { await api('/admin/product/' + p._id, { method: 'DELETE' }); toast.success('Product deleted'); load(); }
        catch (err) { toast.error(err.message); }
    }

    return <div>
        <div className="d-flex justify-content-between mb-3">
            <h4>Products {products && `(${products.length})`}</h4>
            {!form && <button className="btn btn-primary" onClick={openNew}>+ Add product</button>}
        </div>

        {form && <form className="card p-3 mb-4" onSubmit={save}>
            <h5>{editingId ? 'Edit product' : 'New product'}</h5>
            <div className="form-row">
                <div className="form-group col-md-6"><label>Name *</label><input className="form-control" required value={form.name} onChange={set('name')} /></div>
                <div className="form-group col-md-3"><label>Price *</label><input type="number" step="0.01" min="0" className="form-control" required value={form.price} onChange={set('price')} /></div>
                <div className="form-group col-md-3"><label>Stock *</label><input type="number" min="0" step="1" className="form-control" required value={form.stock} onChange={set('stock')} /></div>
            </div>
            <div className="form-row">
                <div className="form-group col-md-4"><label>Category</label><input className="form-control" value={form.category} onChange={set('category')} /></div>
                <div className="form-group col-md-4"><label>Seller</label><input className="form-control" value={form.seller} onChange={set('seller')} /></div>
                <div className="form-group col-md-4"><label>Rating (0-5)</label><input type="number" min="0" max="5" step="0.1" className="form-control" value={form.ratings} onChange={set('ratings')} /></div>
            </div>
            <div className="form-group"><label>Image URL or path (e.g. /images/products/1.jpg)</label><input className="form-control" value={form.image} onChange={set('image')} /></div>
            <div className="form-group"><label>Description</label><textarea rows="3" className="form-control" value={form.description} onChange={set('description')} /></div>
            <div>
                <button className="btn btn-primary mr-2" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
                <button type="button" className="btn btn-secondary" onClick={() => setForm(null)}>Cancel</button>
            </div>
        </form>}

        {!products ? <p>Loading...</p> : <div className="table-responsive">
            <table className="table table-hover bg-white">
                <thead><tr><th></th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th></th></tr></thead>
                <tbody>
                    {products.map((p) => <tr key={p._id}>
                        <td>{p.images[0] && <img src={p.images[0].image} alt="" width="40" height="40" style={{ objectFit: 'contain' }} />}</td>
                        <td>{p.name}</td>
                        <td>{p.category}</td>
                        <td>{money(p.price)}</td>
                        <td className={p.stock <= 3 ? 'text-danger font-weight-bold' : ''}>{p.stock}</td>
                        <td className="text-nowrap">
                            <button className="btn btn-sm btn-outline-primary mr-2" onClick={() => openEdit(p)}>Edit</button>
                            <button className="btn btn-sm btn-outline-danger" onClick={() => remove(p)}>Delete</button>
                        </td>
                    </tr>)}
                    {products.length === 0 && <tr><td colSpan="6" className="text-center">No products yet</td></tr>}
                </tbody>
            </table>
        </div>}
    </div>
}
