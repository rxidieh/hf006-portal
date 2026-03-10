import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { API } from '../../context/AuthContext';
import Layout from '../../components/layout/Layout';
import './BoardDetail.css';

export default function BoardDetail() {
  const { id } = useParams();
  const [board, setBoard] = useState(null);
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [outputs, setOutputs] = useState({ 1: false, 2: false, 3: false, 4: false, 5: false, 6: false });
  const [toggling, setToggling] = useState({});
  const eventSourceRef = useRef(null);

  useEffect(() => {
    axios.get(`${API}/boards/${id}`).then(res => {
      setBoard(res.data.data);
      const live = res.data.data.liveState;
      if (live) {
        setState(live);
        if (live.outputs) setOutputs(live.outputs);
      }
    }).finally(() => setLoading(false));

    // SSE live stream
    const token = localStorage.getItem('hf006_token');
    const apiBase = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
    const es = new EventSource(`${apiBase}/boards/${id}/stream?token=${token}`);
    eventSourceRef.current = es;

    es.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.type === 'init' || msg.type === 'status') {
          setState(prev => ({ ...(prev || {}), ...(msg.data || {}) }));
        } else if (msg.type === 'inputs') {
          setState(prev => ({ ...(prev || {}), inputs: msg.data }));
        } else if (msg.type === 'analog') {
          setState(prev => ({ ...(prev || {}), analog: msg.data }));
        } else if (msg.type === 'online') {
          setState(prev => ({ ...(prev || {}), online: msg.data.online }));
        }
      } catch {}
    };

    return () => {
      es.close();
    };
  }, [id]);

  async function toggleOutput(relay) {
    const newState = !outputs[relay];
    setToggling(t => ({ ...t, [relay]: true }));
    setOutputs(o => ({ ...o, [relay]: newState }));
    try {
      await axios.post(`${API}/boards/${id}/outputs`, { relay, state: newState });
    } catch (err) {
      setOutputs(o => ({ ...o, [relay]: !newState }));
      console.error('Failed to toggle:', err);
    } finally {
      setToggling(t => ({ ...t, [relay]: false }));
    }
  }

  function getInputValue(idx) {
    if (!state?.inputs) return false;
    return state.inputs[idx] === true || state.inputs[idx] === 1 || state.inputs[`in${idx}`];
  }

  function getAnalogValue(idx) {
    if (!state?.analog) return 0;
    const raw = state.analog[idx] || state.analog[`an${idx}`] || 0;
    return typeof raw === 'number' ? raw : 0;
  }

  function analogPercent(val) {
    return Math.min(100, Math.max(0, (val / 4095) * 100));
  }

  function analogVoltage(val) {
    return ((val / 4095) * 10).toFixed(2);
  }

  const inputLabels = board?.inputs?.labels || ['IN1','IN2','IN3','IN4','IN5','IN6','IN7','IN8'];
  const outputLabels = board?.outputs?.labels || ['OUT1','OUT2','OUT3','OUT4','OUT5','OUT6'];
  const analogLabels = board?.analog?.labels || ['AN1','AN2'];

  const gpioInputs = ['GPIO36','GPIO39','GPIO32','GPIO33','GPIO25','GPIO26','GPIO27','GPIO14'];
  const gpioOutputs = ['GPIO4','GPIO16','GPIO17','GPIO18','GPIO19','GPIO23'];

  if (loading) return (
    <Layout>
      <div className="flex-center" style={{ height: '60vh', color: 'var(--white-muted)' }}>
        <div>Carregando placa...</div>
      </div>
    </Layout>
  );

  if (!board) return (
    <Layout>
      <div className="flex-center" style={{ height: '60vh', color: 'var(--danger)' }}>Placa não encontrada</div>
    </Layout>
  );

  return (
    <Layout>
      {/* Board header */}
      <div className="page-header">
        <div className="board-header-row">
          <div>
            <div className="flex gap-2" style={{ alignItems: 'center', marginBottom: 4 }}>
              <span className={`badge ${state?.online ? 'badge-success' : 'badge-danger'}`}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor', display: 'inline-block' }} />
                {state?.online ? 'Online' : 'Offline'}
              </span>
              <span className="badge badge-blue">{board.firmware || 'v1.0.0'}</span>
            </div>
            <h1 className="page-title">{board.name}</h1>
            <p className="page-subtitle">
              ID: <code style={{ color: 'var(--orange)', fontFamily: 'monospace' }}>{board.clientId}</code>
              {board.location && ` · 📍 ${board.location}`}
              {state?.lastSeen && ` · Último contato: ${new Date(state.lastSeen).toLocaleString('pt-BR')}`}
            </p>
          </div>
          <div className={`board-chip-visual ${state?.online ? 'online' : ''}`}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="7" y="7" width="10" height="10" rx="1"/>
              <path d="M9 7V4M12 7V4M15 7V4M9 20v-3M12 20v-3M15 20v-3M4 9h3M4 12h3M4 15h3M17 9h3M17 12h3M17 15h3"/>
            </svg>
            <span>ESP32</span>
          </div>
        </div>
      </div>

      <div className="page-body">
        <div className="board-panels">

          {/* Digital Inputs */}
          <div className="card animate-fadeIn">
            <div className="card-header">
              <div>
                <h3 className="panel-title">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--blue-bright)" strokeWidth="2" style={{ marginRight: 8 }}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                  Entradas Digitais
                </h3>
                <p className="panel-sub">8 canais opto-isolados · 12/24Vdc</p>
              </div>
              <span className="badge badge-blue">8 CH</span>
            </div>
            <div className="inputs-grid">
              {[1,2,3,4,5,6,7,8].map(i => {
                const active = getInputValue(i);
                return (
                  <div key={i} className={`input-item ${active ? 'active' : ''}`}>
                    <div className={`input-led ${active ? 'on' : 'off'}`} />
                    <div className="input-info">
                      <div className="input-label">{inputLabels[i-1]}</div>
                      <div className="input-gpio">{gpioInputs[i-1]}</div>
                    </div>
                    <div className={`input-state ${active ? 'text-success' : 'text-muted'}`}>
                      {active ? 'ON' : 'OFF'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Analog Inputs */}
            <div className="card animate-fadeIn">
              <div className="card-header">
                <div>
                  <h3 className="panel-title">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--orange-bright)" strokeWidth="2" style={{ marginRight: 8 }}><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>
                    Entradas Analógicas
                  </h3>
                  <p className="panel-sub">2 canais · 0–10Vcc</p>
                </div>
                <span className="badge badge-orange">2 CH</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {[1,2].map(i => {
                  const raw = getAnalogValue(i);
                  const pct = analogPercent(raw);
                  const volt = analogVoltage(raw);
                  const gpios = ['GPIO35','GPIO34'];
                  return (
                    <div key={i} className="analog-item">
                      <div className="analog-header">
                        <div>
                          <div className="analog-label">{analogLabels[i-1]}</div>
                          <div className="input-gpio">{gpios[i-1]}</div>
                        </div>
                        <div className="analog-value">
                          <span className="analog-volt">{volt}V</span>
                          <span className="analog-raw">raw: {raw}</span>
                        </div>
                      </div>
                      <div className="analog-bar-bg">
                        <div className="analog-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="analog-range">
                        <span>0V</span>
                        <span>{pct.toFixed(1)}%</span>
                        <span>10V</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Digital Outputs (Relays) */}
            <div className="card animate-fadeIn">
              <div className="card-header">
                <div>
                  <h3 className="panel-title">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--orange)" strokeWidth="2" style={{ marginRight: 8 }}><circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83"/></svg>
                    Saídas a Relé
                  </h3>
                  <p className="panel-sub">6 canais · 10A/220V resistivo</p>
                </div>
                <span className="badge badge-orange">6 CH</span>
              </div>
              <div className="outputs-grid">
                {[1,2,3,4,5,6].map(i => {
                  const on = outputs[i] || false;
                  const busy = toggling[i];
                  return (
                    <button
                      key={i}
                      className={`relay-btn ${on ? 'on' : 'off'} ${busy ? 'busy' : ''}`}
                      onClick={() => toggleOutput(i)}
                      disabled={busy}
                    >
                      <div className="relay-icon">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10"/>
                          <line x1="12" y1="8" x2="12" y2="12"/>
                          <line x1="12" y1="16" x2="12.01" y2="16"/>
                        </svg>
                      </div>
                      <div className="relay-label">{outputLabels[i-1]}</div>
                      <div className="relay-gpio">{gpioOutputs[i-1]}</div>
                      <div className={`relay-state ${on ? 'text-success' : 'text-muted'}`}>
                        {busy ? '...' : on ? 'ACIONADO' : 'INATIVO'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

          </div>
        </div>

        {/* MQTT topic info */}
        <div className="card" style={{ marginTop: 16, opacity: 0.8 }}>
          <div className="card-header">
            <h3 className="panel-title" style={{ fontSize: 13 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: 6 }}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              Tópicos MQTT
            </h3>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {[
              { label: 'Status', topic: `hf006/${board.clientId}/status` },
              { label: 'Entradas', topic: `hf006/${board.clientId}/inputs` },
              { label: 'Analógicas', topic: `hf006/${board.clientId}/analog` },
              { label: 'Saídas', topic: `hf006/${board.clientId}/outputs` },
              { label: 'Online', topic: `hf006/${board.clientId}/online` },
            ].map(t => (
              <div key={t.label} style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 12px' }}>
                <div style={{ fontSize: 10, color: 'var(--white-muted)', marginBottom: 2 }}>{t.label}</div>
                <code style={{ fontSize: 11, color: 'var(--orange)', fontFamily: 'monospace' }}>{t.topic}</code>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
