import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { useAuth, API } from '../../context/AuthContext';
import Layout from '../../components/layout/Layout';
import './Dashboard.css';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(`${API}/boards`).then(res => {
      setBoards(res.data.data || []);
    }).finally(() => setLoading(false));
  }, []);

  const online = boards.filter(b => b.liveState?.online).length;
  const offline = boards.length - online;

  return (
    <Layout>
      <div className="page-header flex-between">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Bem-vindo, {user?.name} — Visão geral do sistema</p>
        </div>
      </div>
      <div className="page-body">
        {/* Stats */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon stat-icon-blue">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/></svg>
            </div>
            <div>
              <div className="stat-value">{boards.length}</div>
              <div className="stat-label">Total de Placas</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-success">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </div>
            <div>
              <div className="stat-value text-success">{online}</div>
              <div className="stat-label">Online</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon stat-icon-danger">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
            </div>
            <div>
              <div className="stat-value text-danger">{offline}</div>
              <div className="stat-label">Offline</div>
            </div>
          </div>
          {user?.role === 'admin' && (
            <div className="stat-card">
              <div className="stat-icon stat-icon-orange">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
              </div>
              <div>
                <div className="stat-value text-orange">Admin</div>
                <div className="stat-label">Nível de Acesso</div>
              </div>
            </div>
          )}
        </div>

        {/* Boards grid */}
        <div className="card" style={{ marginTop: 24 }}>
          <div className="card-header">
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700 }}>Placas Cadastradas</h2>
          </div>
          {loading ? (
            <div className="flex-center" style={{ padding: 40, color: 'var(--white-muted)' }}>Carregando...</div>
          ) : boards.length === 0 ? (
            <div className="flex-center" style={{ padding: 48, flexDirection: 'column', gap: 12 }}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--white-muted)" strokeWidth="1"><rect x="2" y="4" width="20" height="16" rx="2"/></svg>
              <p style={{ color: 'var(--white-muted)' }}>Nenhuma placa cadastrada ainda</p>
            </div>
          ) : (
            <div className="boards-grid">
              {boards.map(board => (
                <button key={board._id} className="board-card" onClick={() => navigate(`/boards/${board._id}`)}>
                  <div className="board-card-header">
                    <div className={`board-status ${board.liveState?.online ? 'online' : 'offline'}`}>
                      <span className="dot" />
                      {board.liveState?.online ? 'Online' : 'Offline'}
                    </div>
                    <div className="board-chip-icon">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="7" y="7" width="10" height="10" rx="1"/><path d="M9 7V4M12 7V4M15 7V4M9 20v-3M12 20v-3M15 20v-3M4 9h3M4 12h3M4 15h3M17 9h3M17 12h3M17 15h3"/></svg>
                    </div>
                  </div>
                  <div className="board-card-name">{board.name}</div>
                  <div className="board-card-id">{board.clientId}</div>
                  {board.location && <div className="board-card-loc">📍 {board.location}</div>}
                  <div className="board-card-footer">
                    <span>8 IN · 6 OUT · 2 AN</span>
                    {board.liveState?.lastSeen && (
                      <span style={{ fontSize: 10, color: 'var(--white-muted)' }}>
                        {new Date(board.liveState.lastSeen).toLocaleTimeString('pt-BR')}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
