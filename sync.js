(function (global) {
  'use strict';

  const ROOM_STORAGE_KEY = 'rpg_room_code_v1';
  const PEER_PREFIX = 'cronicas-rpg-v6-';
  const BC_PREFIX = 'cronicas_rpg_sync_';
  const CHUNK_SIZE = 45000;
  const PEER_OPTIONS = {
    debug: 0,
    pingInterval: 5000,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' },
        { urls: 'stun:global.stun.twilio.com:3478' }
      ]
    }
  };

  let mode = 'idle'; // 'idle' | 'host' | 'client'
  let roomCode = '';
  let peer = null;
  let hostConn = null;
  const clientConns = new Map();
  let bc = null;
  let reconnectTimer = null;
  let connAttemptTimer = null;
  let hostRetryTimer = null;
  let hostRetryCount = 0;
  let heartbeatTimer = null;
  let lastPongAt = 0;
  let bcHostSeen = false;
  let pendingPlayerSync = null;
  let pendingReactionChoice = null;
  const incomingChunks = new Map();
  const HEARTBEAT_INTERVAL_MS = 12000;
  let activeHandlers = {};
  let currentStatus = 'offline'; // 'offline' | 'connecting' | 'online' | 'error'

  function sanitizeRoomCode(raw) {
    const cleaned = String(raw || '')
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 24);
    return cleaned;
  }

  function generateRandomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = 'MESA-';
    for (let i = 0; i < 4; i += 1) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
  }

  function getOrCreateRoomCode() {
    try {
      const saved = sanitizeRoomCode(global.localStorage && global.localStorage.getItem(ROOM_STORAGE_KEY));
      if (saved) return saved;
      const fresh = generateRandomCode();
      if (global.localStorage) global.localStorage.setItem(ROOM_STORAGE_KEY, fresh);
      return fresh;
    } catch (_err) {
      return generateRandomCode();
    }
  }

  function setRoomCode(raw) {
    const clean = sanitizeRoomCode(raw) || generateRandomCode();
    try {
      if (global.localStorage) global.localStorage.setItem(ROOM_STORAGE_KEY, clean);
    } catch (_err) {}
    return clean;
  }

  function getUrlRoomCode() {
    try {
      if (!global.location || !global.location.search) return '';
      const params = new URLSearchParams(global.location.search);
      return sanitizeRoomCode(params.get('sala') || '');
    } catch (_err) {
      return '';
    }
  }

  function getUrlDesignatedCharId() {
    try {
      if (!global.location || !global.location.search) return '';
      const params = new URLSearchParams(global.location.search);
      return String(params.get('ficha') || '').trim();
    } catch (_err) {
      return '';
    }
  }

  function buildInviteUrl(code, charId) {
    const clean = sanitizeRoomCode(code) || getOrCreateRoomCode();
    try {
      if (!global.location) {
        return '?sala=' + encodeURIComponent(clean) + (charId ? ('&ficha=' + encodeURIComponent(charId)) : '');
      }
      const url = new URL(global.location.href);
      url.searchParams.set('sala', clean);
      if (charId) url.searchParams.set('ficha', charId);
      else url.searchParams.delete('ficha');
      return url.toString();
    } catch (_err) {
      return '?sala=' + encodeURIComponent(clean) + (charId ? ('&ficha=' + encodeURIComponent(charId)) : '');
    }
  }

  function emitStatus(statusText, overrideStatus) {
    if (overrideStatus) currentStatus = overrideStatus;
    if (typeof activeHandlers.onStatus === 'function') {
      activeHandlers.onStatus({
        mode: mode,
        status: currentStatus,
        statusText: statusText || '',
        peersCount: mode === 'host' ? clientConns.size : (hostConn && hostConn.open ? 1 : 0),
        roomCode: roomCode
      });
    }
  }

  function postBc(msg) {
    if (!bc) return;
    try {
      bc.postMessage(msg);
    } catch (_err) {}
  }

  function setupBroadcastChannel(code) {
    if (bc) {
      try { bc.close(); } catch (_err) {}
      bc = null;
    }
    if (typeof global.BroadcastChannel !== 'function' || !code) return;
    try {
      bc = new global.BroadcastChannel(BC_PREFIX + code.toLowerCase());
      bc.onmessage = function (evt) {
        const msg = evt && evt.data;
        if (!msg || typeof msg !== 'object') return;
        handleIncomingMessage(msg, null);
      };
    } catch (_err) {
      bc = null;
    }
  }

  function sendToConn(conn, msg) {
    if (!conn || !conn.open) return;
    try {
      const str = JSON.stringify(msg);
      if (str.length <= CHUNK_SIZE) {
        conn.send(msg);
        return;
      }
      const total = Math.ceil(str.length / CHUNK_SIZE);
      const id = 'ck_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
      for (let i = 0; i < total; i += 1) {
        conn.send({
          type: 'CHUNK',
          id: id,
          idx: i,
          total: total,
          data: str.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE)
        });
      }
    } catch (_err) {}
  }

  function handleIncomingMessage(msg, sourceConn) {
    if (msg && msg.type === 'CHUNK' && msg.id) {
      const now = Date.now();
      incomingChunks.forEach(function (val, key) {
        if (now - val.ts > 15000) incomingChunks.delete(key);
      });
      const total = Math.max(1, Number(msg.total) || 1);
      const idx = Number(msg.idx);
      if (!Number.isInteger(idx) || idx < 0 || idx >= total) return;
      let entry = incomingChunks.get(msg.id);
      if (!entry) {
        entry = { ts: now, total: total, received: 0, parts: new Array(total) };
        incomingChunks.set(msg.id, entry);
      }
      if (entry.parts[idx] === undefined) {
        entry.parts[idx] = String(msg.data || '');
        entry.received += 1;
      }
      if (entry.received >= entry.total) {
        incomingChunks.delete(msg.id);
        try {
          const parsed = JSON.parse(entry.parts.join(''));
          if (parsed && typeof parsed === 'object') {
            handleIncomingMessage(parsed, sourceConn);
          }
        } catch (_err) {}
      }
      return;
    }

    if (mode === 'host') {
      if (msg.type === 'PING') {
        const hostRev = typeof activeHandlers.getSyncRev === 'function' ? Number(activeHandlers.getSyncRev()) || 0 : 0;
        const pong = { type: 'PONG', ts: msg.ts || Date.now(), hostRev: hostRev };
        if (sourceConn) sendToConn(sourceConn, pong);
        else postBc(pong);
        return;
      }
      if (msg.type === 'REQUEST_SYNC') {
        if (typeof activeHandlers.getPayload === 'function') {
          const payload = activeHandlers.getPayload();
          const out = { type: 'STATE_SYNC', payload: payload };
          if (sourceConn) sendToConn(sourceConn, out);
          else postBc(out);
        }
        return;
      }
      if (msg.type === 'PLAYER_SYNC' && msg.payload) {
        if (typeof activeHandlers.onPlayerSync === 'function') {
          activeHandlers.onPlayerSync(msg.payload);
        }
        return;
      }
      if (msg.type === 'REACTION_CHOICE' && msg.payload) {
        if (typeof activeHandlers.onReactionChoice === 'function') {
          activeHandlers.onReactionChoice(msg.payload);
        }
        return;
      }
      if (msg.type === 'FX_EVENT' && msg.payload) {
        if (typeof activeHandlers.onFxEvent === 'function') {
          activeHandlers.onFxEvent(msg.payload);
        }
        clientConns.forEach(function (c) {
          if (c !== sourceConn) sendToConn(c, { type: 'FX_EVENT', payload: msg.payload });
        });
        postBc({ type: 'FX_EVENT', payload: msg.payload });
      }
      return;
    }

    if (mode === 'client') {
      if (msg.type === 'PONG') {
        lastPongAt = Date.now();
        if (msg.hostRev && typeof activeHandlers.getSyncRev === 'function') {
          const localRev = Number(activeHandlers.getSyncRev()) || 0;
          if (Number(msg.hostRev) > localRev && hostConn && hostConn.open) {
            sendToConn(hostConn, { type: 'REQUEST_SYNC' });
          }
        }
        return;
      }
      if (msg.type === 'RESOURCE_PATCH' && msg.payload) {
        if (!sourceConn) bcHostSeen = true;
        if (typeof activeHandlers.onResourcePatch === 'function') {
          activeHandlers.onResourcePatch(msg.payload);
        }
        return;
      }
      if (msg.type === 'STATE_SYNC' && msg.payload) {
        if (!sourceConn) bcHostSeen = true;
        if (typeof activeHandlers.onStateSync === 'function') {
          activeHandlers.onStateSync(msg.payload);
        }
        return;
      }
      if (msg.type === 'FX_EVENT' && msg.payload) {
        if (typeof activeHandlers.onFxEvent === 'function') {
          activeHandlers.onFxEvent(msg.payload);
        }
      }
    }
  }

  function stopClientHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  function startClientHeartbeat(targetPeerId) {
    stopClientHeartbeat();
    lastPongAt = Date.now();
    heartbeatTimer = setInterval(function () {
      if (mode !== 'client') {
        stopClientHeartbeat();
        return;
      }
      if (hostConn && hostConn.open) {
        if (lastPongAt && (Date.now() - lastPongAt > 30000)) {
          try { hostConn.close(); } catch (_err) {}
          scheduleClientReconnect(targetPeerId);
          return;
        }
        const clientRev = typeof activeHandlers.getSyncRev === 'function' ? Number(activeHandlers.getSyncRev()) || 0 : 0;
        sendToConn(hostConn, { type: 'PING', ts: Date.now(), clientRev: clientRev });
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  function resetConnectionState(preserveHostRetries) {
    stopClientHeartbeat();
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
    clearTimeout(connAttemptTimer);
    connAttemptTimer = null;
    clearTimeout(hostRetryTimer);
    hostRetryTimer = null;
    if (!preserveHostRetries) hostRetryCount = 0;
    bcHostSeen = false;
    pendingPlayerSync = null;
    pendingReactionChoice = null;
    incomingChunks.clear();
    mode = 'idle';
    currentStatus = 'offline';
    clientConns.forEach(function (c) {
      try { c.close(); } catch (_err) {}
    });
    clientConns.clear();
    if (hostConn) {
      try { hostConn.close(); } catch (_err) {}
      hostConn = null;
    }
    if (peer) {
      try { peer.destroy(); } catch (_err) {}
      peer = null;
    }
    if (bc) {
      try { bc.close(); } catch (_err) {}
      bc = null;
    }
  }

  function disconnect() {
    resetConnectionState(false);
    emitStatus('Offline', 'offline');
  }

  function startHost(code, handlers, isRetry) {
    resetConnectionState(Boolean(isRetry));
    roomCode = setRoomCode(code);
    activeHandlers = handlers || {};
    mode = 'host';
    currentStatus = 'connecting';
    setupBroadcastChannel(roomCode);
    emitStatus('Iniciando sala ' + roomCode + '...', 'connecting');

    if (typeof activeHandlers.getPayload === 'function') {
      postBc({ type: 'STATE_SYNC', payload: activeHandlers.getPayload() });
    }

    if (typeof global.Peer !== 'function') {
      currentStatus = 'online';
      emitStatus('Sala ' + roomCode + ' (Abas Locais)', 'online');
      return;
    }

    try {
      peer = new global.Peer(PEER_PREFIX + roomCode.toLowerCase(), PEER_OPTIONS);
    } catch (_err) {
      currentStatus = 'online';
      emitStatus('Sala ' + roomCode + ' (Local)', 'online');
      return;
    }

    peer.on('open', function () {
      if (mode !== 'host') return;
      hostRetryCount = 0;
      currentStatus = 'online';
      emitStatus('Sala ' + roomCode + ' • Online (0 jog.)', 'online');
    });

    peer.on('connection', function (conn) {
      if (mode !== 'host' || !conn) return;
      conn.on('open', function () {
        clientConns.set(conn.peer, conn);
        emitStatus('Sala ' + roomCode + ' • ' + clientConns.size + ' conectado(s)', 'online');
        if (typeof activeHandlers.getPayload === 'function') {
          sendToConn(conn, { type: 'STATE_SYNC', payload: activeHandlers.getPayload() });
        }
      });
      conn.on('data', function (msg) {
        if (msg && typeof msg === 'object') {
          handleIncomingMessage(msg, conn);
        }
      });
      conn.on('close', function () {
        clientConns.delete(conn.peer);
        emitStatus('Sala ' + roomCode + ' • ' + clientConns.size + ' conectado(s)', 'online');
      });
      conn.on('error', function () {
        clientConns.delete(conn.peer);
        emitStatus('Sala ' + roomCode + ' • ' + clientConns.size + ' conectado(s)', 'online');
      });
    });

    peer.on('disconnected', function () {
      if (mode !== 'host' || !peer || peer.destroyed) return;
      try { peer.reconnect(); } catch (_err) {}
    });

    peer.on('error', function (err) {
      if (mode !== 'host') return;
      const errType = err && err.type ? String(err.type) : '';
      if (errType === 'unavailable-id') {
        if (hostRetryCount < 3) {
          hostRetryCount += 1;
          currentStatus = 'connecting';
          emitStatus('Reconectando sala ' + roomCode + '...', 'connecting');
          clearTimeout(hostRetryTimer);
          hostRetryTimer = setTimeout(function () {
            if (mode !== 'host') return;
            startHost(roomCode, activeHandlers, true);
          }, 2500);
          return;
        }
        currentStatus = 'error';
        emitStatus('Código ' + roomCode + ' já em uso — troque o código', 'error');
      } else {
        currentStatus = 'error';
        emitStatus('Erro P2P (' + (errType || 'rede') + ')', 'error');
      }
    });
  }

  function scheduleClientReconnect(targetPeerId) {
    clearTimeout(reconnectTimer);
    if (mode !== 'client') return;
    reconnectTimer = setTimeout(function () {
      if (mode !== 'client' || !peer || peer.destroyed) return;
      openConnToHost(targetPeerId);
    }, 3500);
  }

  function openConnToHost(targetPeerId) {
    if (!peer || peer.destroyed || mode !== 'client') return;
    try {
      clearTimeout(connAttemptTimer);
      const prevConn = hostConn;
      const conn = peer.connect(targetPeerId, { reliable: true, serialization: 'json' });
      hostConn = conn;
      if (prevConn && prevConn !== conn) {
        try { prevConn.close(); } catch (_err) {}
      }
      connAttemptTimer = setTimeout(function () {
        if (conn !== hostConn || mode !== 'client' || conn.open) return;
        try { conn.close(); } catch (_err) {}
        currentStatus = 'connecting';
        emitStatus('Reconectando à sala ' + roomCode + '...', 'connecting');
        scheduleClientReconnect(targetPeerId);
      }, 8000);
      conn.on('open', function () {
        if (conn !== hostConn || mode !== 'client') return;
        clearTimeout(connAttemptTimer);
        lastPongAt = Date.now();
        currentStatus = 'online';
        emitStatus('Conectado à sala ' + roomCode, 'online');
        startClientHeartbeat(targetPeerId);
        if (pendingPlayerSync) {
          sendToConn(conn, { type: 'PLAYER_SYNC', payload: pendingPlayerSync });
          pendingPlayerSync = null;
        }
        if (pendingReactionChoice) {
          sendToConn(conn, { type: 'REACTION_CHOICE', payload: pendingReactionChoice });
          pendingReactionChoice = null;
        }
        sendToConn(conn, { type: 'REQUEST_SYNC' });
      });
      conn.on('data', function (msg) {
        if (conn !== hostConn || mode !== 'client') return;
        if (msg && typeof msg === 'object') {
          handleIncomingMessage(msg, conn);
        }
      });
      conn.on('close', function () {
        if (conn !== hostConn) return;
        clearTimeout(connAttemptTimer);
        stopClientHeartbeat();
        if (mode !== 'client') return;
        currentStatus = 'connecting';
        emitStatus('Reconectando à sala ' + roomCode + '...', 'connecting');
        scheduleClientReconnect(targetPeerId);
      });
      conn.on('error', function () {
        if (conn !== hostConn || mode !== 'client') return;
        clearTimeout(connAttemptTimer);
        scheduleClientReconnect(targetPeerId);
      });
    } catch (_err) {
      scheduleClientReconnect(targetPeerId);
    }
  }

  function connectClient(code, handlers) {
    const clean = sanitizeRoomCode(code);
    disconnect();
    if (!clean) {
      emitStatus('Informe o código da sala do Mestre.', 'offline');
      return;
    }
    roomCode = setRoomCode(clean);
    activeHandlers = handlers || {};
    mode = 'client';
    currentStatus = 'connecting';
    setupBroadcastChannel(roomCode);
    emitStatus('Conectando à sala ' + roomCode + '...', 'connecting');
    postBc({ type: 'REQUEST_SYNC' });

    if (typeof global.Peer !== 'function') {
      emitStatus('Sala ' + roomCode + ' (Aguardando aba do Mestre)', 'connecting');
      return;
    }

    const targetPeerId = PEER_PREFIX + roomCode.toLowerCase();
    try {
      peer = new global.Peer(undefined, PEER_OPTIONS);
    } catch (_err) {
      emitStatus('Sala ' + roomCode + ' (Abas locais)', 'connecting');
      return;
    }

    peer.on('open', function () {
      if (mode !== 'client') return;
      openConnToHost(targetPeerId);
    });

    peer.on('disconnected', function () {
      if (mode !== 'client' || !peer || peer.destroyed) return;
      try { peer.reconnect(); } catch (_err) {}
    });

    peer.on('error', function (err) {
      if (mode !== 'client') return;
      const errType = err && err.type ? String(err.type) : '';
      if (errType === 'peer-unavailable') {
        currentStatus = 'connecting';
        emitStatus('Aguardando Mestre abrir sala ' + roomCode + '...', 'connecting');
        scheduleClientReconnect(targetPeerId);
      } else {
        currentStatus = 'error';
        emitStatus('Falha ao conectar (' + (errType || 'rede') + ')', 'error');
        scheduleClientReconnect(targetPeerId);
      }
    });
  }

  function broadcastState(payload) {
    if (mode !== 'host') return;
    const msg = { type: 'STATE_SYNC', payload: payload };
    clientConns.forEach(function (conn) {
      sendToConn(conn, msg);
    });
    postBc(msg);
  }

  function broadcastResourcePatch(payload) {
    if (mode !== 'host') return;
    const msg = { type: 'RESOURCE_PATCH', payload: payload };
    clientConns.forEach(function (conn) {
      sendToConn(conn, msg);
    });
    postBc(msg);
  }

  function requestSync() {
    if (mode === 'client') {
      if (hostConn && hostConn.open) {
        sendToConn(hostConn, { type: 'REQUEST_SYNC' });
      }
      postBc({ type: 'REQUEST_SYNC' });
      if (peer && peer.disconnected && !peer.destroyed) {
        try { peer.reconnect(); } catch (_err) {}
      }
      if ((!hostConn || !hostConn.open) && roomCode && peer && !peer.destroyed) {
        openConnToHost(PEER_PREFIX + roomCode.toLowerCase());
      }
      return;
    }
    if (mode === 'host' && typeof activeHandlers.getPayload === 'function') {
      broadcastState(activeHandlers.getPayload());
    }
  }

  function broadcastFxEvent(fxPayload) {
    if (mode !== 'host') return;
    const msg = { type: 'FX_EVENT', payload: fxPayload };
    clientConns.forEach(function (conn) {
      sendToConn(conn, msg);
    });
    postBc(msg);
  }

  function sendPlayerSync(payload) {
    if (mode !== 'client') return;
    const msg = { type: 'PLAYER_SYNC', payload: payload };
    if (hostConn && hostConn.open) {
      sendToConn(hostConn, msg);
    } else {
      pendingPlayerSync = payload;
      requestSync();
    }
    postBc(msg);
  }

  function sendReactionChoice(payload) {
    if (mode !== 'client') return;
    const msg = { type: 'REACTION_CHOICE', payload: payload };
    if (hostConn && hostConn.open) {
      sendToConn(hostConn, msg);
    } else {
      pendingReactionChoice = payload;
      requestSync();
    }
    postBc(msg);
  }

  function sendFxEvent(fxPayload) {
    if (mode !== 'client') return;
    const msg = { type: 'FX_EVENT', payload: fxPayload };
    sendToConn(hostConn, msg);
    postBc(msg);
  }

  function isP2pOpen() {
    return mode === 'client' && Boolean(hostConn && hostConn.open);
  }

  function isConnectedClient() {
    return mode === 'client' && (Boolean(hostConn && hostConn.open) || bcHostSeen);
  }

  function getStatus() {
    return {
      mode: mode,
      status: currentStatus,
      peersCount: mode === 'host' ? clientConns.size : (hostConn && hostConn.open ? 1 : 0),
      roomCode: roomCode
    };
  }

  global.RPGSync = {
    sanitizeRoomCode: sanitizeRoomCode,
    getOrCreateRoomCode: getOrCreateRoomCode,
    setRoomCode: setRoomCode,
    getUrlRoomCode: getUrlRoomCode,
    getUrlDesignatedCharId: getUrlDesignatedCharId,
    buildInviteUrl: buildInviteUrl,
    startHost: startHost,
    connectClient: connectClient,
    disconnect: disconnect,
    broadcastState: broadcastState,
    broadcastResourcePatch: broadcastResourcePatch,
    requestSync: requestSync,
    broadcastFxEvent: broadcastFxEvent,
    sendPlayerSync: sendPlayerSync,
    sendReactionChoice: sendReactionChoice,
    sendFxEvent: sendFxEvent,
    isP2pOpen: isP2pOpen,
    isConnectedClient: isConnectedClient,
    getStatus: getStatus
  };

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('beforeunload', disconnect);
  }
})(typeof window !== 'undefined' ? window : globalThis);
