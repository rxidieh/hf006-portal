import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API } from '../../context/AuthContext';
import Layout from '../../components/layout/Layout';

export default function BoardsManage() {
  const [boards, setBoards] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ name: '', clientId: '', description: '', location: '', owner: '', firmware: '1.0.0' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const [bRes, uRes] = await Promise.all([
        axios.get(`${API}/boards`),
        axios.get(`${API}/users`),
      ]);
      setBoards(bRes.data.data || []);
      setUsers(uRes.data.data || []);
    } finally { setLoading(false); }
  }

  function openCreate() {
    setForm({ name: '', clientId: '', description: '', location: '', owner: users[0]?._id || '', firmware: '1.0.0' });
    setError('');
    setModal('create');
  }

  function openEdit(board) {
    setForm({
      _id: board._id,
      name: board.name, clientId: board.clientId,
      description: board.description || '', location: board.location || '',
      owner: board.owner?._id || board.owner, firmware: board.firmware || '1.0.0',
    });
    setError('');
    setModal('edit');
  }

  async function save(e) {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      if (modal === 'create') {
        await axios.post(`${API}/boards`, form);
      } else {
        await axios.put(`${API}/boards/${form._id}`, form);
      }
      setModal(null);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao salvar');
    } finally { setSaving(false); }
  }

  async function deactivate(id) {
    if (!window.confirm('Desativar esta placa?')) return;
    await axios.delete(`${API}/boards/${id}`);
    load();
  }

  return (
    <Layout>
      <div className="page-header flex-between">
        <div>
          <h1 className="page-title">Gerenciar Placas</h1>
          <p className="page-subtitle">Cadastre e vincule placas HF-006 aos clientes</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Nova Placa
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
                  <th>Placa</th>
                  <th>Client ID</th>
                  <th>Cliente</th>
                  <th>Localização</th>
                  <th>Status</th>
                  <th>Firmware</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {boards.map(b => (
                  <tr key={b._id}>
                    <td style={{ color: 'var(--white)', fontWeight: 600 }}>{b.name}</td>
                    <td><code style={{ color: 'var(--orange)', fontSize: 12, fontFamily: 'monospace' }}>{b.clientId}</code></td>
                    <td>
                      <div style={{ fontSize: 12 }}>
                        <div style={{ color: 'var(--white)' }}>{b.owner?.name || '—'}</div>
                        <div style={{ color: 'var(--white-muted)' }}>{b.owner?.company}</div>
                      </div>
                    </td>
                    <td>{b.location || '—'}</td>
                    <td>
                      <span className={`badge ${b.liveState?.online ? 'badge-success' : 'badge-danger'}`}>
                        {b.liveState?.online ? 'Online' : 'Offline'}
                      </span>
                    </td>
                    <td><span className="badge badge-blue">v{b.firmware}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(b)}>Editar</button>
                        <button className="btn btn-danger btn-sm" onClick={() => deactivate(b._id)}>Remover</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{modal === 'create' ? 'Nova Placa HF-006' : 'Editar Placa'}</h3>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setModal(null)}>✕</button>
            </div>
            {error && <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: 'var(--danger)', borderRadius: 6, padding: '8px 12px', fontSize: 13, marginBottom: 14 }}>{error}</div>}
            <form onSubmit={save}>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Nome da Placa *</label>
                  <input type="text" className="form-control" placeholder="Ex: Painel Central" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Client ID (MQTT) *</label>
                  <input type="text" className="form-control" placeholder="Ex: hf006-001" value={form.clientId} onChange={e => setForm({ ...form, clientId: e.target.value })} required disabled={modal === 'edit'} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Cliente Vinculado *</label>
                <select className="form-control" value={form.owner} onChange={e => setForm({ ...form, owner: e.target.value })} required>
                  <option value="">Selecione um cliente...</option>
                  {users.map(u => (
                    <option key={u._id} value={u._id}>{u.name} {u.company ? `— ${u.company}` : ''}</option>
                  ))}
                </select>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Localização</label>
                  <input type="text" className="form-control" placeholder="Ex: Sala de Máquinas" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Versão Firmware</label>
                  <input type="text" className="form-control" placeholder="1.0.0" value={form.firmware} onChange={e => setForm({ ...form, firmware: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Descrição</label>
                <textarea className="form-control" rows={2} placeholder="Descrição opcional..." value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              </div>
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
        .modal-box { background: var(--bg-card); border: 1px solid var(--border-bright); border-radius: 14px; padding: 28px; width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto; animation: fadeIn 0.2s ease; }
        .modal-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
        .modal-header h3 { font-family: var(--font-display); font-size: 20px; font-weight: 700; color: var(--white); }
      `}</style>
    </Layout>
  );
}
