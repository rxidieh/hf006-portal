const mqtt = require('mqtt');
const Board = require('../models/Board');

let client;
const boardStates = new Map();
const subscribers = new Map(); // boardId -> Set of SSE response objects

const MQTT_TOPIC_PREFIX = 'hf006';

function getMqttOptions() {
  const opts = {
    clientId: process.env.MQTT_CLIENT_ID || 'hf006-portal-' + Math.random().toString(16).slice(2),
    clean: true,
    reconnectPeriod: 5000,
  };
  if (process.env.MQTT_USERNAME) {
    opts.username = process.env.MQTT_USERNAME;
    opts.password = process.env.MQTT_PASSWORD;
  }
  return opts;
}

function connectMqtt() {
  const brokerUrl = `${process.env.MQTT_BROKER || 'mqtt://broker.hivemq.com'}`;
  console.log(`[MQTT] Connecting to ${brokerUrl}`);

  client = mqtt.connect(brokerUrl, getMqttOptions());

  client.on('connect', () => {
    console.log('[MQTT] Connected to broker');
    // Subscribe to all HF006 board topics
    client.subscribe(`${MQTT_TOPIC_PREFIX}/+/status`, { qos: 1 });
    client.subscribe(`${MQTT_TOPIC_PREFIX}/+/inputs`, { qos: 1 });
    client.subscribe(`${MQTT_TOPIC_PREFIX}/+/analog`, { qos: 1 });
    client.subscribe(`${MQTT_TOPIC_PREFIX}/+/online`, { qos: 1 });
    console.log('[MQTT] Subscribed to HF006 topics');
  });

  client.on('message', async (topic, message) => {
    try {
      const parts = topic.split('/');
      if (parts.length < 3) return;

      const boardId = parts[1];
      const dataType = parts[2];
      let payload;

      try {
        payload = JSON.parse(message.toString());
      } catch (e) {
        payload = { raw: message.toString() };
      }

      // Update board state in memory
      if (!boardStates.has(boardId)) {
        boardStates.set(boardId, { boardId, online: false, inputs: {}, analog: {}, outputs: {}, lastSeen: null });
      }

      const state = boardStates.get(boardId);
      state.lastSeen = new Date();

      if (dataType === 'online') {
        state.online = payload.online !== false;
        // Update DB online status
        await Board.findOneAndUpdate({ clientId: boardId }, { online: state.online, lastSeen: state.lastSeen });
      } else if (dataType === 'inputs') {
        state.inputs = payload;
      } else if (dataType === 'analog') {
        state.analog = payload;
      } else if (dataType === 'status') {
        Object.assign(state, payload);
        state.online = true;
      }

      boardStates.set(boardId, state);

      // Push to SSE subscribers
      notifySubscribers(boardId, { type: dataType, data: payload, boardId, timestamp: new Date() });

    } catch (err) {
      console.error('[MQTT] Error processing message:', err);
    }
  });

  client.on('error', (err) => console.error('[MQTT] Error:', err));
  client.on('reconnect', () => console.log('[MQTT] Reconnecting...'));
  client.on('offline', () => console.log('[MQTT] Offline'));

  return client;
}

function notifySubscribers(boardId, data) {
  const subs = subscribers.get(boardId);
  if (subs && subs.size > 0) {
    const msg = `data: ${JSON.stringify(data)}\n\n`;
    subs.forEach(res => {
      try { res.write(msg); } catch (e) { subs.delete(res); }
    });
  }
}

function subscribeToBoard(boardId, res) {
  if (!subscribers.has(boardId)) subscribers.set(boardId, new Set());
  subscribers.get(boardId).add(res);
}

function unsubscribeFromBoard(boardId, res) {
  const subs = subscribers.get(boardId);
  if (subs) subs.delete(res);
}

function publishOutput(boardId, outputData) {
  if (!client || !client.connected) {
    throw new Error('MQTT client not connected');
  }
  const topic = `${MQTT_TOPIC_PREFIX}/${boardId}/outputs`;
  const payload = JSON.stringify(outputData);
  client.publish(topic, payload, { qos: 1 });
}

function publishCommand(boardId, command) {
  if (!client || !client.connected) {
    throw new Error('MQTT client not connected');
  }
  const topic = `${MQTT_TOPIC_PREFIX}/${boardId}/cmd`;
  client.publish(topic, JSON.stringify(command), { qos: 1 });
}

function getBoardState(boardId) {
  return boardStates.get(boardId) || null;
}

function getAllStates() {
  return Object.fromEntries(boardStates);
}

function isMqttConnected() {
  return client && client.connected;
}

module.exports = {
  connectMqtt,
  publishOutput,
  publishCommand,
  subscribeToBoard,
  unsubscribeFromBoard,
  getBoardState,
  getAllStates,
  isMqttConnected,
};
