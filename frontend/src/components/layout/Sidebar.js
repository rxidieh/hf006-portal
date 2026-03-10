import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useAuth, API } from '../../context/AuthContext';
import './Sidebar.css';

const ICONS = {
  dashboard: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
  ),
  boards: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/></svg>
  ),
  users: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
  ),
  chevron: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
  ),
  chip: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="7" y="7" width="10" height="10" rx="1"/><path d="M9 7V4M12 7V4M15 7V4M9 20v-3M12 20v-3M15 20v-3M4 9h3M4 12h3M4 15h3M17 9h3M17 12h3M17 15h3"/></svg>
  ),
  logout: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
  ),
};

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [boards, setBoards] = useState([]);
  const [boardsOpen, setBoardsOpen] = useState(true);

  useEffect(() => {
    axios.get(`${API}/boards`)
      .then(res => setBoards(res.data.data || []))
      .catch(() => {});
  }, []);

  function navTo(path) { navigate(path); }
  function isActive(path) { return location.pathname === path || location.pathname.startsWith(path + '/'); }

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-logo">
        <div className="logo-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="2" y="4" width="20" height="16" rx="2"/>
            <path d="M8 4v16M12 4v16M16 4v16"/>
          </svg>
        </div>
        <div>
          <span className="logo-text">HF-006</span>
          <span className="logo-sub">PORTAL</span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        <div className="nav-section-label">NAVEGAÇÃO</div>

        <button className={`nav-item ${isActive('/dashboard') ? 'active' : ''}`} onClick={() => navTo('/dashboard')}>
          {ICONS.dashboard}
          <span>Dashboard</span>
        </button>

        {/* Boards tree */}
        <div className="nav-tree">
          <button className={`nav-item nav-tree-header ${boardsOpen ? 'open' : ''}`} onClick={() => setBoardsOpen(v => !v)}>
            {ICONS.boards}
            <span>Placas</span>
            <span className="nav-count">{boards.length}</span>
            <span className={`nav-chevron ${boardsOpen ? 'rotated' : ''}`}>{ICONS.chevron}</span>
          </button>

          {boardsOpen && (
            <div className="nav-tree-children">
              {boards.length === 0 && (
                <div className="nav-empty">Nenhuma placa cadastrada</div>
              )}
              {boards.map(board => (
                <button
                  key={board._id}
                  className={`nav-board-item ${isActive(`/boards/${board._id}`) ? 'active' : ''}`}
                  onClick={() => navTo(`/boards/${board._id}`)}
                >
                  <span className={`board-status-dot ${board.liveState?.online ? 'online' : 'offline'}`} />
                  {ICONS.chip}
                  <span className="board-name">{board.name}</span>
                  {board.liveState?.online && <span className="board-live">●</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        {user?.role === 'admin' && (
          <>
            <div className="nav-section-label" style={{ marginTop: 8 }}>ADMINISTRAÇÃO</div>
            <button className={`nav-item ${isActive('/users') ? 'active' : ''}`} onClick={() => navTo('/users')}>
              {ICONS.users}
              <span>Clientes</span>
            </button>
            <button className={`nav-item ${isActive('/boards/new') || (isActive('/boards') && !location.pathname.match(/\/boards\/[a-z0-9]{24}/)) ? 'active' : ''}`} onClick={() => navTo('/boards/manage')}>
              {ICONS.boards}
              <span>Gerenciar Placas</span>
            </button>
          </>
        )}
      </nav>

      {/* User info */}
      <div className="sidebar-footer">
        <div className="sidebar-user">
          <div className="user-avatar">{user?.name?.charAt(0).toUpperCase()}</div>
          <div className="user-info">
            <div className="user-name">{user?.name}</div>
            <div className="user-role">{user?.role === 'admin' ? 'Administrador' : 'Usuário'}</div>
          </div>
        </div>
        <button className="btn btn-ghost btn-icon" onClick={logout} title="Sair">
          {ICONS.logout}
        </button>
      </div>
    </aside>
  );
}
