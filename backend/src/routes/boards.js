const express = require('express');
const Board = require('../models/Board');
const { protect, adminOnly } = require('../middleware/auth');
const { publishOutput, publishCommand, getBoardState, subscribeToBoard, unsubscribeFromBoard } = require('../config/mqtt');

const router = express.Router();
router.use(protect);

// GET /api/boards - List boards (admin: all, user: own)
router.get('/', async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { owner: req.user._id };
    const boards = await Board.find({ ...filter, active: true }).populate('owner', 'name email company').sort({ name: 1 });

    // Enrich with live MQTT state
    const enriched = boards.map(b => {
      const state = getBoardState(b.clientId);
      return { ...b.toJSON(), liveState: state };
    });

    res.json({ success: true, data: enriched });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/boards/:id
router.get('/:id', async (req, res) => {
  try {
    const board = await Board.findById(req.params.id).populate('owner', 'name email company');
    if (!board) return res.status(404).json({ success: false, message: 'Placa não encontrada' });
    if (req.user.role !== 'admin' && board.owner._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Sem permissão' });
    }
    const state = getBoardState(board.clientId);
    res.json({ success: true, data: { ...board.toJSON(), liveState: state } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/boards (admin only)
router.post('/', adminOnly, async (req, res) => {
  try {
    const exists = await Board.findOne({ clientId: req.body.clientId });
    if (exists) return res.status(400).json({ success: false, message: 'ClientId já cadastrado' });
    const board = await Board.create(req.body);
    res.status(201).json({ success: true, data: board });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/boards/:id (admin only)
router.put('/:id', adminOnly, async (req, res) => {
  try {
    const board = await Board.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!board) return res.status(404).json({ success: false, message: 'Placa não encontrada' });
    res.json({ success: true, data: board });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/boards/:id (admin only)
router.delete('/:id', adminOnly, async (req, res) => {
  try {
    await Board.findByIdAndUpdate(req.params.id, { active: false });
    res.json({ success: true, message: 'Placa desativada' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/boards/:id/outputs - Send output command via MQTT
router.post('/:id/outputs', async (req, res) => {
  try {
    const board = await Board.findById(req.params.id);
    if (!board) return res.status(404).json({ success: false, message: 'Placa não encontrada' });
    if (req.user.role !== 'admin' && board.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Sem permissão' });
    }

    // req.body example: { relay: 1, state: true }
    const command = {
      relay: req.body.relay,
      state: req.body.state,
      timestamp: new Date().toISOString(),
    };

    publishOutput(board.clientId, command);
    res.json({ success: true, message: 'Comando enviado', command });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/boards/:id/state - Get current live state
router.get('/:id/state', async (req, res) => {
  try {
    const board = await Board.findById(req.params.id);
    if (!board) return res.status(404).json({ success: false, message: 'Placa não encontrada' });
    const state = getBoardState(board.clientId);
    res.json({ success: true, data: state });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/boards/:id/stream - SSE live updates
router.get('/:id/stream', async (req, res) => {
  try {
    const board = await Board.findById(req.params.id);
    if (!board) return res.status(404).json({ success: false, message: 'Placa não encontrada' });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.flushHeaders();

    // Send current state immediately
    const state = getBoardState(board.clientId);
    res.write(`data: ${JSON.stringify({ type: 'init', data: state, boardId: board.clientId })}\n\n`);

    subscribeToBoard(board.clientId, res);

    req.on('close', () => {
      unsubscribeFromBoard(board.clientId, res);
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
