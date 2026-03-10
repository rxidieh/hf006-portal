import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API } from '../../context/AuthContext';
import Layout from '../../components/layout/Layout';

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null); // 'create' | 'edit'
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', company: '', role: 'user' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const res = await axios.get(`${API}/users`);
      setUsers(res.data.data || []);
    } finally { setLoading(false); }
  }

  function openCreate() {
    setForm({ name: '', email: '', password: '', phone: '', company: '', role: 'user' });
    setError('');
    setModal('create');
  }

  function openEdit(user) {
    setForm({ name: user.name, email: user.email, password: '', phone: user.phone || '', company: user.company || '', role: user.role, _id: user._id });
    setError('');
    setModal('edit');
  }

  async function saveUser(e) {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      if (modal === 'create') {
        await axios.post(`${API}/users`, form);
      } else {
        await axios.put(`${API}/users/${form._id}`, form);
      }
      setModal(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao salvar');
    } finally { setSaving(false); }
  }

  async function deactivate(id) {
    if (!window.confirm('Desativar este usuário?')) return;
    await axios.delete(`${API}/users/${id}`);
    load();
  }

  return (
    <Layout>
      <div className="page-header flex-between">
        <div>
          <h1 className="page-title">Clientes</h1>
          <p className="page-subtitle">Gerenciamento de usuários do sistema</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Novo Cliente
        </button>
      </div>

      <div className="page-body">
        <div className="card">
          {loading ? (
            <div className="flex-center" style={{ padding: 40, color: 'var(--white-muted)' }}>Carregando...</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>E-mail</th>
                  <th>Empresa</th>
                  <th>Perfil</th>
                  <th>Status</th>
                  <th>Cadastro</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u._id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 30, height: 30, background: 'var(--blue-glow)', border: '1px solid var(--blue-dim)', borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-display)', fontSize: 16, color: 'var(--blue-bright)', fontWeight: 700 }}>
                          {u.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ color: 'var(--white)', fontWeight: 500, fontSize: 13 }}>{u.name}</div>
                          {u.phone && <div style={{ fontSize: 11, color: 'var(--white-muted)' }}>{u.phone}</div>}
                        </div>
                      </div>
                    </td>
                    <td>{u.email}</td>
                    <td>{u.company || '—'}</td>
                    <td>
                      <span className={`badge ${u.role === 'admin' ? 'badge-orange' : 'badge-blue'}`}>
                        {u.role === 'admin' ? 'Admin' : 'Usuário'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${u.active ? 'badge-success' : 'badge-danger'}`}>
                        {u.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td>{new Date(u.createdAt).toLocaleDateString('pt-BR')}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(u)}>Editar</button>
                        <button className="btn btn-danger btn-sm" onClick={() => deactivate(u._id)}>Desativar</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Modal */}
      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{modal === 'create' ? 'Novo Cliente' : 'Editar Cliente'}</h3>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setModal(null)}>✕</button>
            </div>
            {error && <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: 'var(--danger)', borderRadius: 6, padding: '8px 12px', fontSize: 13, marginBottom: 14 }}>{error}</div>}
            <form onSubmit={saveUser}>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Nome *</label>
                  <input type="text" className="form-control" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Empresa</label>
                  <input type="text" className="form-control" value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">E-mail *</label>
                <input type="email" className="form-control" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Telefone</label>
                  <input type="tel" className="form-control" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Perfil</label>
                  <select className="form-control" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                    <option value="user">Usuário</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>
              </div>
              {modal === 'create' && (
                <div className="form-group">
                  <label className="form-label">Senha *</label>
                  <input type="password" className="form-control" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
                </div>
              )}
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Salvando...' : 'Salvar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 200; }
        .modal-box { background: var(--bg-card); border: 1px solid var(--border-bright); border-radius: 14px; padding: 28px; width: 100%; max-width: 500px; max-height: 90vh; overflow-y: auto; animation: fadeIn 0.2s ease; }
        .modal-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
        .modal-header h3 { font-family: var(--font-display); font-size: 20px; font-weight: 700; color: var(--white); }
      `}</style>
    </Layout>
  );
}
