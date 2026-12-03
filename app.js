(function () {
  'use strict';

  const DATA = window.RPGData;
  const DICE = window.RPGDice;
  const DICE3D = window.RPGDice3D;
  const SYNC = window.RPGSync;
  const STORAGE_KEY = 'rpg_tracker_state_v6';
  const SESSION_KEY = 'rpg_tracker_session_v2';
  const MASTER_PASSWORD = 'Luladroid13pingareactor';

  const els = {};
  let state = normalizeState(loadRawState());
  let session = loadSession();
  let loginTab = 'gm';
  let editingCharId = null;
  let draftAvatarUpload = null;
  let draftAbilities = [];
  let pendingReactionReduced = false;
  let pendingIncomingAttack = null;
  let diceHideTimer = null;
  let activeDice3DStop = null;
  let fxTimer = null;
  let fxDeferTimer = null;
  let activeFx3DStop = null;
  let pendingFloatPopups = {};
  let isApplyingRemoteSync = false;
  let activeRoomCode = SYNC ? (SYNC.getUrlRoomCode() || SYNC.getOrCreateRoomCode()) : 'MESA-RPG';
  let lastSyncStatus = { mode: 'idle', status: 'offline', statusText: 'Offline', peersCount: 0, roomCode: activeRoomCode };
  const seenFxIds = new Set();

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function formatTime() {
    const d = new Date();
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function createDefaultState() {
    const roster = deepClone(DATA.DEFAULT_ROSTER || []);
    const firstChar = roster[0] || null;
    const firstEnemy = roster.find(function (c) { return c.tipo === 'enemy'; }) || roster[1] || null;
    const defaultTargetIds = firstEnemy ? [firstEnemy.id] : [];

    return {
      version: 4,
      syncRev: 1,
      round: 1,
      colorScheme: 'light',
      gmGridOpen: false,
      characters: roster,
      selectedId: firstChar ? firstChar.id : null,
      selectedAbilityId: firstChar && firstChar.habilidades && firstChar.habilidades[0] ? firstChar.habilidades[0].id : null,
      activeTurnId: null,
      targetId: defaultTargetIds[0] || '',
      targetIds: defaultTargetIds,
      autoApplyDamage: true,
      animationsEnabled: true,
      reactionPopupEnabled: true,
      selectedRollAttr: 'intelecto',
      skillBonus: 0,
      hudTab: 'combate',
      rollMode: 'normal',
      useSoulD4: false,
      zombarReiMode: 'dano',
      theme: deepClone(DATA.DEFAULT_THEME),
      customIcons: [],
      lastAttack: null,
      pendingDamage: null,
      criticalContext: null,
      delayedAttacks: [],
      logs: [
        {
          id: uid('log'),
          time: formatTime(),
          kind: 'turn',
          html: roster.length > 0
            ? '<strong>Mesa iniciada:</strong> ' + roster.length + ' fichas carregadas e prontas para combate.'
            : '<strong>Mesa iniciada:</strong> Crie os personagens e inimigos para começar.'
        }
      ]
    };
  }

  function loadRawState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_err) {
      return null;
    }
  }

  function normalizeState(raw) {
    const def = createDefaultState();
    if (!raw || !Array.isArray(raw.characters)) {
      return def;
    }
    const merged = Object.assign({}, def, raw);
    merged.syncRev = Number(raw.syncRev) || 1;
    merged.colorScheme = raw.colorScheme === 'dark' ? 'dark' : 'light';
    delete merged.gmPassword;
    merged.gmGridOpen = Boolean(raw.gmGridOpen);
    merged.theme = Object.assign({}, DATA.DEFAULT_THEME, raw.theme || {});
    merged.customIcons = Array.isArray(raw.customIcons) ? raw.customIcons : [];
    merged.autoApplyDamage = raw.autoApplyDamage !== undefined ? Boolean(raw.autoApplyDamage) : true;
    merged.animationsEnabled = raw.animationsEnabled !== undefined ? Boolean(raw.animationsEnabled) : true;
    merged.reactionPopupEnabled = raw.reactionPopupEnabled !== undefined ? Boolean(raw.reactionPopupEnabled) : true;
    merged.selectedRollAttr = raw.selectedRollAttr || 'intelecto';
    merged.skillBonus = Number(raw.skillBonus) || 0;
    merged.zombarReiMode = raw.zombarReiMode === 'menos10' ? 'menos10' : 'dano';
    merged.selectedAbilityId = typeof raw.selectedAbilityId === 'string' ? raw.selectedAbilityId : null;
    merged.delayedAttacks = Array.isArray(raw.delayedAttacks) ? raw.delayedAttacks : [];
    merged.targetIds = Array.isArray(raw.targetIds) ? raw.targetIds : (raw.targetId ? [raw.targetId] : []);

    merged.characters = raw.characters.map(function (c) {
      const copy = Object.assign({}, c);
      copy.donoId = typeof copy.donoId === 'string' ? copy.donoId : '';
      copy.visivelEmCombate = copy.visivelEmCombate !== undefined ? Boolean(copy.visivelEmCombate) : true;
      copy.nivelAlma = Math.max(1, Number(copy.nivelAlma) || 1);
      copy.bonusProficiencia = DATA.getProficiencyByLevel(copy.nivelAlma);
      copy.subclasse = typeof copy.subclasse === 'string' ? copy.subclasse : '';
      copy.resistenciaFisica = Math.max(0, Number(copy.resistenciaFisica) || 0);
      copy.movimentosLentos = Boolean(copy.movimentosLentos);
      copy.avatarSize = Math.max(56, Math.min(160, Number(copy.avatarSize) || 72));
      copy.avatarZoom = Math.max(100, Math.min(220, Number(copy.avatarZoom) || 100));
      copy.avatarPosX = Number.isFinite(Number(copy.avatarPosX)) ? Math.max(0, Math.min(100, Number(copy.avatarPosX))) : 50;
      copy.avatarPosY = Number.isFinite(Number(copy.avatarPosY)) ? Math.max(0, Math.min(100, Number(copy.avatarPosY))) : 50;
      copy.avatarFit = copy.avatarFit === 'contain' ? 'contain' : 'cover';
      copy.lastAbilityPeCost = Number.isFinite(copy.lastAbilityPeCost) ? copy.lastAbilityPeCost : null;
      if (typeof copy.manobrasMax === 'number') {
        copy.manobras = Math.max(0, Math.min(copy.manobrasMax, Number(copy.manobras ?? copy.manobrasMax)));
      }
      copy.condicoes = Array.isArray(copy.condicoes) ? copy.condicoes.map(function (cond) {
        const preset = DATA.CONDICOES_PRESETS.find(function (p) { return p.nome === cond.nome; });
        return Object.assign({}, preset ? {
          dotFormula: preset.dotFormula || '',
          rollEffect: preset.rollEffect || '',
          rollPenalty: preset.rollPenalty || 0,
          consumeOnRoll: Boolean(preset.consumeOnRoll),
          stackable: Boolean(preset.stackable),
          maxStacks: preset.maxStacks || 0,
          damageReduction: preset.damageReduction || 0,
          blocksActions: Boolean(preset.blocksActions),
          icone: preset.icone || 'star'
        } : {}, cond);
      }) : [];

      copy.habilidades = Array.isArray(copy.habilidades) ? copy.habilidades.map(function (hab) {
        return Object.assign({
          icone: hab.isDefensiveReaction ? 'shield' : (hab.isExtendEffect ? 'hourglass' : 'sparkle'),
          animacao: hab.isDefensiveReaction ? 'escudo' : (hab.isExtendEffect ? 'prolongar' : 'arcano'),
          requerAtaque: false,
          atributoAtaque: 'intelecto',
          grupoCarga: '',
          specialMechanic: '',
          dynamicLastCost: false,
          isPassive: false,
          isAoE: false,
          delayedTelegraph: false,
          damageType: 'fisico'
        }, hab);
      }) : [];

      copy.moedas = Number.isFinite(Number(copy.moedas)) ? Math.max(0, Number(copy.moedas)) : 0;
      copy.inventario = Array.isArray(copy.inventario) ? copy.inventario.map(function (item) {
        return Object.assign({
          id: uid('inv'),
          nome: 'Item',
          tipo: 'item',
          icone: 'bag',
          quantidade: 1,
          equipado: false,
          bonusDefesa: 0,
          bonusAtributo: '',
          bonusValor: 0,
          formula: '',
          tipoEfeito: 'dano',
          atributoAtaque: 'fisico',
          desc: ''
        }, item);
      }) : [];
      return copy;
    });

    if (merged.characters.length > 0 && !merged.characters.some(function (c) { return c.id === merged.selectedId; })) {
      merged.selectedId = merged.characters[0].id;
    }
    if (merged.characters.length === 0) {
      merged.selectedId = null;
      merged.selectedAbilityId = null;
      merged.activeTurnId = null;
    } else {
      const selChar = merged.characters.find(function (c) { return c.id === merged.selectedId; }) || merged.characters[0];
      const hasAb = selChar && getSelectableAbilities(selChar).some(function (h) { return h.id === merged.selectedAbilityId; });
      if (!hasAb) {
        merged.selectedAbilityId = (selChar && selChar.habilidades && selChar.habilidades[0]) ? selChar.habilidades[0].id : null;
      }
    }
    merged.targetIds = merged.targetIds.filter(function (id) {
      return merged.characters.some(function (c) { return c.id === id; });
    });
    merged.targetId = merged.targetIds[0] || '';
    return merged;
  }

  function loadSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return { loggedIn: false, role: null, playerCharId: null };
      const s = JSON.parse(raw);
      return s && s.loggedIn ? s : { loggedIn: false, role: null, playerCharId: null };
    } catch (_e) {
      return { loggedIn: false, role: null, playerCharId: null };
    }
  }

  function saveSession() {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch (_e) {}
  }

  function extractSharedState() {
    return {
      round: state.round,
      characters: deepClone(state.characters),
      activeTurnId: state.activeTurnId,
      logs: deepClone(state.logs),
      delayedAttacks: deepClone(state.delayedAttacks || []),
      lastAttack: state.lastAttack ? deepClone(state.lastAttack) : null,
      pendingDamage: state.pendingDamage ? deepClone(state.pendingDamage) : null,
      theme: deepClone(state.theme),
      customIcons: deepClone(state.customIcons || []),
      autoApplyDamage: Boolean(state.autoApplyDamage),
      animationsEnabled: Boolean(state.animationsEnabled),
      reactionPopupEnabled: Boolean(state.reactionPopupEnabled),
      syncRev: Number(state.syncRev) || 1
    };
  }

  function buildSyncPayload() {
    return {
      shared: extractSharedState(),
      pendingReaction: pendingIncomingAttack ? deepClone(pendingIncomingAttack) : null
    };
  }

  function refreshReactionModalAfterSync() {
    if (!els.modalDefenseReaction) return;
    if (!pendingIncomingAttack || !pendingIncomingAttack.targetIdsQueue || pendingIncomingAttack.targetIdsQueue.length === 0) {
      els.modalDefenseReaction.hidden = true;
      return;
    }
    if (isPlayerView()) {
      const nextDef = getChar(pendingIncomingAttack.targetIdsQueue[0]);
      if (nextDef && isOwnedBySessionPlayer(nextDef)) {
        openNextReactionPopup();
      } else {
        els.modalDefenseReaction.hidden = true;
      }
      return;
    }
    openNextReactionPopup();
  }

  function applySharedState(remoteShared, remotePendingReaction) {
    if (!remoteShared || !Array.isArray(remoteShared.characters)) return;
    isApplyingRemoteSync = true;
    try {
      const merged = normalizeState(Object.assign({}, state, remoteShared, {
        colorScheme: state.colorScheme,
        selectedId: state.selectedId,
        selectedAbilityId: state.selectedAbilityId,
        targetId: state.targetId,
        targetIds: state.targetIds,
        selectedRollAttr: state.selectedRollAttr,
        skillBonus: state.skillBonus,
        hudTab: state.hudTab,
        rollMode: state.rollMode,
        useSoulD4: state.useSoulD4,
        zombarReiMode: state.zombarReiMode,
        gmGridOpen: state.gmGridOpen
      }));
      state = merged;
      pendingIncomingAttack = remotePendingReaction ? deepClone(remotePendingReaction) : null;
      saveState({ localOnly: true });
      refreshReactionModalAfterSync();
      renderAll();
    } finally {
      isApplyingRemoteSync = false;
    }
  }

  function updateSyncStatusUi(info) {
    if (info) lastSyncStatus = info;
    const st = lastSyncStatus.status || 'offline';
    const cls = st === 'online' ? 'is-online' : (st === 'connecting' ? 'is-connecting' : (st === 'error' ? 'is-error' : 'is-offline'));
    if (els.syncStatusPill) {
      els.syncStatusPill.className = 'sync-status-pill ' + cls;
      els.syncStatusPill.textContent = lastSyncStatus.statusText || (st === 'online' ? ('Sala ' + activeRoomCode) : 'Offline');
    }
    if (els.loginSyncStatus) {
      els.loginSyncStatus.className = 'sync-status-hint ' + cls;
      els.loginSyncStatus.textContent = lastSyncStatus.statusText || 'Aguardando código da sala do Mestre...';
    }
  }

  function handleIncomingFxEvent(ev) {
    if (!ev || !ev.id || seenFxIds.has(ev.id)) return;
    seenFxIds.add(ev.id);
    if (seenFxIds.size > 150) seenFxIds.clear();
    playEffect3D(ev.kind, ev.amount, ev.targetName, true);
  }

  function startHostSync(code) {
    if (!SYNC) return;
    activeRoomCode = SYNC.setRoomCode(code || activeRoomCode);
    SYNC.startHost(activeRoomCode, {
      getPayload: function () { return buildSyncPayload(); },
      onPlayerSync: function (payload) {
        if (!payload || !payload.shared) return;
        applySharedState(payload.shared, payload.pendingReaction);
        SYNC.broadcastState(buildSyncPayload());
      },
      onReactionChoice: function (msg) {
        if (!msg || !pendingIncomingAttack || pendingIncomingAttack.targetIdsQueue.length === 0) return;
        if (msg.defenderId && pendingIncomingAttack.targetIdsQueue[0] !== msg.defenderId) return;
        resolveDefenseReaction(msg.choice || 'skip', false, { useSpecialBlock: msg.useSpecialBlock });
      },
      onFxEvent: function (ev) {
        handleIncomingFxEvent(ev);
      },
      onStatus: function (info) {
        updateSyncStatusUi(info);
      }
    });
  }

  function connectAsPlayer(code) {
    if (!SYNC) return;
    const clean = SYNC.sanitizeRoomCode(code);
    if (!clean) {
      updateSyncStatusUi({ mode: 'idle', status: 'offline', statusText: 'Informe o código da sala do Mestre.' });
      return;
    }
    activeRoomCode = SYNC.setRoomCode(clean);
    if (els.loginPlayerRoomCode && els.loginPlayerRoomCode.value !== activeRoomCode) {
      els.loginPlayerRoomCode.value = activeRoomCode;
    }
    SYNC.connectClient(activeRoomCode, {
      onStateSync: function (payload) {
        if (!payload || !payload.shared) return;
        applySharedState(payload.shared, payload.pendingReaction);
      },
      onFxEvent: function (ev) {
        handleIncomingFxEvent(ev);
      },
      onStatus: function (info) {
        updateSyncStatusUi(info);
      }
    });
  }

  function startSyncForSession() {
    if (!SYNC || !session.loggedIn) return;
    if (session.role === 'gm') {
      startHostSync(activeRoomCode);
    } else if (session.role === 'player') {
      connectAsPlayer(activeRoomCode);
    }
  }

  function saveState(opts) {
    const localOnly = Boolean(opts && opts.localOnly);
    if (!isApplyingRemoteSync && !localOnly) {
      state.syncRev = (Number(state.syncRev) || 0) + 1;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      showToast('Aviso: limite de armazenamento atingido (' + err.message + ').', true);
    }
    if (!isApplyingRemoteSync && !localOnly && SYNC && session.loggedIn) {
      if (session.role === 'gm') {
        SYNC.broadcastState(buildSyncPayload());
      } else if (session.role === 'player') {
        SYNC.sendPlayerSync(buildSyncPayload());
      }
    }
  }

  function addLog(html, kind) {
    state.logs.unshift({
      id: uid('log'),
      time: formatTime(),
      kind: kind || 'info',
      html: html
    });
    if (state.logs.length > 100) state.logs.length = 100;
  }

  function showToast(message, isWarn) {
    const container = els.toastContainer;
    if (!container) return;
    const node = document.createElement('div');
    node.className = 'toast' + (isWarn ? ' toast-warn' : '');
    node.textContent = message;
    container.appendChild(node);
    setTimeout(function () { node.remove(); }, 3400);
  }

  function isPlayerView() {
    return session.loggedIn && session.role === 'player';
  }

  function isOwnedBySessionPlayer(c) {
    if (!c) return false;
    if (!isPlayerView()) return true;
    return c.id === session.playerCharId || c.donoId === session.playerCharId;
  }

  function getVisibleCharacters() {
    if (!isPlayerView()) return state.characters;
    return state.characters.filter(function (c) {
      return isOwnedBySessionPlayer(c) || (c.tipo === 'enemy' && c.visivelEmCombate !== false);
    });
  }

  function getChar(id) {
    return state.characters.find(function (c) { return c.id === id; }) || null;
  }

  function getSelectedChar() {
    if (state.characters.length === 0) return null;
    if (isPlayerView()) {
      const sel = getChar(state.selectedId);
      if (sel && isOwnedBySessionPlayer(sel)) return sel;
      return getChar(session.playerCharId) || null;
    }
    return getChar(state.selectedId) || state.characters[0] || null;
  }

  function getEquipmentBonuses(char) {
    const bonuses = {
      defesa: 0,
      atributos: { fisico: 0, presenca: 0, intelecto: 0, acuidade: 0, impulso: 0 }
    };
    if (!char || !Array.isArray(char.inventario)) return bonuses;
    char.inventario.forEach(function (item) {
      if (!item || !item.equipado) return;
      bonuses.defesa += Number(item.bonusDefesa) || 0;
      if (item.bonusAtributo && Object.prototype.hasOwnProperty.call(bonuses.atributos, item.bonusAtributo)) {
        bonuses.atributos[item.bonusAtributo] += Number(item.bonusValor) || 0;
      }
    });
    return bonuses;
  }

  function getEffectiveDefense(char) {
    if (!char) return 10;
    return (Number(char.defesa) || 10) + getEquipmentBonuses(char).defesa;
  }

  function getEffectiveAttr(char, key) {
    if (!char) return 0;
    const base = Number(char.atributos && char.atributos[key]) || 0;
    return base + (getEquipmentBonuses(char).atributos[key] || 0);
  }

  function getSelectableAbilities(char) {
    if (!char) return [];
    const base = Array.isArray(char.habilidades) ? char.habilidades.slice() : [];
    const weaponAbilities = (char.inventario || [])
      .filter(function (item) { return item && item.equipado && item.tipo === 'arma' && item.formula; })
      .map(function (item) {
        return {
          id: 'equip:' + item.id,
          itemId: item.id,
          isWeaponItem: true,
          nome: item.nome,
          categoria: 'Arma Equipada',
          acao: 'principal',
          custoPE: 0,
          custoAlma: 0,
          duracaoTurnos: 0,
          formula: item.formula,
          tipoEfeito: item.tipoEfeito === 'cura' ? 'cura' : 'dano',
          icone: item.icone || 'sword',
          animacao: 'corte',
          requerAtaque: true,
          atributoAtaque: item.atributoAtaque || 'fisico',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: '',
          desc: item.desc || ('Ataque armado com ' + item.nome + '.')
        };
      });
    return base.concat(weaponAbilities);
  }

  function getSelectedAbility(char) {
    const list = getSelectableAbilities(char);
    if (list.length === 0) return null;
    const found = list.find(function (h) { return h.id === state.selectedAbilityId; });
    if (found) return found;
    state.selectedAbilityId = list[0].id;
    return list[0];
  }

  function selectAbility(abilityId) {
    const char = getSelectedChar();
    if (!char) return;
    const exists = getSelectableAbilities(char).some(function (h) { return h.id === abilityId; });
    if (!exists) return;
    if (state.selectedAbilityId !== abilityId) {
      state.selectedAbilityId = abilityId;
      state.lastAttack = null;
    }
    saveState();
    renderAll();
  }

  function getTargets() {
    const visible = getVisibleCharacters();
    const list = (state.targetIds || []).map(getChar).filter(function (c) {
      return c && visible.some(function (v) { return v.id === c.id; });
    });
    if (list.length > 0) return list;
    const sel = getSelectedChar();
    const fallback = getChar(state.targetId);
    if (fallback && visible.some(function (v) { return v.id === fallback.id; })) return [fallback];
    const auto = visible.find(function (c) { return sel && c.id !== sel.id; });
    return auto ? [auto] : [];
  }

  function getPrimaryTarget() {
    return getTargets()[0] || getSelectedChar();
  }

  function formatSigned(val) {
    const n = Number(val) || 0;
    return n >= 0 ? '+' + n : String(n);
  }

  function getSkillAttributeKey(skillName) {
    if (DATA.PERICIAS_MAP[skillName]) return DATA.PERICIAS_MAP[skillName];
    const foundKey = Object.keys(DATA.PERICIAS_MAP).find(function (k) {
      return k.toLowerCase() === String(skillName || '').toLowerCase();
    });
    return foundKey ? DATA.PERICIAS_MAP[foundKey] : 'intelecto';
  }

  function getEnemyQualitativeStatus(c) {
    if (c.vida <= 0) return 'Derrotado';
    const ratio = c.vidaMax > 0 ? c.vida / c.vidaMax : 0;
    if (ratio >= 0.9) return 'Ileso';
    if (ratio >= 0.55) return 'Ferido';
    if (ratio >= 0.25) return 'Machucado';
    return 'Crítico';
  }

  function renderAvatarHtml(char, overridePhoto) {
    if (!char) return '';
    if ((char.avatarType === 'upload' || char.avatarType === 'url') && char.avatarValue) {
      const cfg = overridePhoto || char;
      const fit = cfg.avatarFit === 'contain' ? 'contain' : 'cover';
      const posX = Number.isFinite(Number(cfg.avatarPosX)) ? Math.max(0, Math.min(100, Number(cfg.avatarPosX))) : 50;
      const posY = Number.isFinite(Number(cfg.avatarPosY)) ? Math.max(0, Math.min(100, Number(cfg.avatarPosY))) : 50;
      const zoom = Math.max(100, Math.min(220, Number(cfg.avatarZoom) || 100)) / 100;
      const style = 'object-fit:' + fit + ';object-position:' + posX + '% ' + posY + '%;transform-origin:' + posX + '% ' + posY + '%;transform:scale(' + zoom.toFixed(2) + ');';
      return '<img src="' + escapeHtml(char.avatarValue) + '" alt="' + escapeHtml(char.nome) + '" style="' + style + '" />';
    }
    const preset = DATA.AVATAR_PRESETS[char.avatarValue] || DATA.AVATAR_PRESETS.suporte;
    return preset.svg;
  }

  function renderIconHtml(iconId) {
    const id = iconId || 'sparkle';
    const custom = (state.customIcons || []).find(function (ic) { return ic.id === id; });
    if (custom) {
      return '<img src="' + escapeHtml(custom.dataUrl) + '" alt="' + escapeHtml(custom.nome) + '" />';
    }
    const builtin = DATA.ICON_LIBRARY[id] || DATA.ICON_LIBRARY.sparkle;
    return builtin.svg;
  }

  function getAllIconOptions() {
    const list = Object.values(DATA.ICON_LIBRARY).map(function (ic) {
      return { id: ic.id, label: ic.label };
    });
    (state.customIcons || []).forEach(function (c) {
      list.push({ id: c.id, label: 'Custom: ' + c.nome });
    });
    return list;
  }

  function isMundano(char) {
    return char && char.classe === 'Mundano';
  }

  function getProficiencyBonus(char) {
    return DATA.getProficiencyByLevel(char ? char.nivelAlma : 1);
  }

  function hasPersistenciaSkill(char) {
    if (!char || !Array.isArray(char.pericias)) return false;
    return char.pericias.some(function (sk) {
      return String(sk || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim() === 'persistencia';
    });
  }

  function getTargetDamageReduction(target, damageType) {
    if (!target) return { total: 0, condRed: 0, physRed: 0 };
    const condRed = (target.condicoes || []).reduce(function (acc, c) {
      return acc + (Number(c.damageReduction) || (c.nome === 'Protegido' ? 2 : 0));
    }, 0);
    const dtype = damageType || 'fisico';
    const physRed = dtype !== 'psiquico' ? Math.max(0, Number(target.resistenciaFisica) || 0) : 0;
    return {
      total: condRed + physRed,
      condRed: condRed,
      physRed: physRed
    };
  }

  function formatActionLabel(acao, shortForm) {
    if (acao === 'principal') return shortForm ? 'Ação' : 'Ação Principal';
    if (acao === 'bonus') return shortForm ? 'Bônus' : 'Ação Bônus';
    if (acao === 'reacao') return 'Reação';
    if (acao === 'movimento') return 'Movimento';
    return shortForm ? 'Livre' : 'Ação Livre';
  }

  function getTargetZombarMarks(target) {
    if (!target || !Array.isArray(target.condicoes)) return { cond: null, stacks: 0 };
    const cond = target.condicoes.find(function (c) { return c.nome === 'Marca de Zombaria'; }) || null;
    const stacks = cond ? Math.max(1, Number(cond.stacks) || 1) : 0;
    return { cond: cond, stacks: stacks };
  }

  function getEffectiveAbilityPeCost(char, hab, targets) {
    if (!hab) return 0;
    if (hab.dynamicLastCost && char && Number.isFinite(char.lastAbilityPeCost)) {
      return char.lastAbilityPeCost;
    }
    if (hab.specialMechanic === 'zombar_do_rei') {
      const primary = targets && targets[0] ? targets[0] : null;
      return getTargetZombarMarks(primary).stacks;
    }
    return Number(hab.custoPE) || 0;
  }

  function getConditionRollEffects(char) {
    let penalty = 0;
    let forceDisadvantage = false;
    const reasons = [];

    if (char && Array.isArray(char.condicoes)) {
      char.condicoes.forEach(function (cond) {
        if (cond.nome === 'Marca de Zombaria') {
          const st = Math.max(1, Number(cond.stacks) || 1);
          if (st === 1) {
            penalty += 1;
            reasons.push('Marca de Zombaria ×1 (-1)');
          } else if (st === 2) {
            penalty += 2;
            reasons.push('Marca de Zombaria ×2 (-2)');
          } else {
            forceDisadvantage = true;
            reasons.push('Marca de Zombaria ×' + st + ' (-1 dado)');
          }
        } else if (Number(cond.rollPenalty) > 0) {
          penalty += Number(cond.rollPenalty);
          reasons.push(cond.nome + ' (-' + cond.rollPenalty + ')');
        }
      });
    }
    return { penalty: penalty, forceDisadvantage: forceDisadvantage, reasons: reasons };
  }

  function consumeAfterRollConditions(char) {
    if (!char || !Array.isArray(char.condicoes)) return;
    const before = char.condicoes.length;
    char.condicoes = char.condicoes.filter(function (c) { return !c.consumeOnRoll; });
    if (char.condicoes.length !== before) {
      addLog('Efeito temporário de rolagem em <strong>' + escapeHtml(char.nome) + '</strong> foi consumido.', 'info');
    }
  }

  function getEffectiveRollMode(char) {
    let hasAdv = state.rollMode === 'vantagem';
    let hasDis = state.rollMode === 'desvantagem';
    const reasons = [];
    const condFx = getConditionRollEffects(char);

    if (condFx.forceDisadvantage) {
      hasDis = true;
    }
    condFx.reasons.forEach(function (r) { reasons.push(r); });

    if (char && Array.isArray(char.condicoes)) {
      char.condicoes.forEach(function (cond) {
        if (cond.rollEffect === 'vantagem' || cond.nome === 'Vantagem') {
          hasAdv = true;
          reasons.push('Vantagem (Condição)');
        }
        if (cond.rollEffect === 'desvantagem' || cond.nome === 'Desvantagem' || cond.nome === 'Caído') {
          hasDis = true;
          reasons.push(cond.nome);
        }
      });
    }

    if (hasAdv && hasDis) {
      return { advantage: false, disadvantage: false, penalty: condFx.penalty, reasons: reasons.concat('Vantagem/Desvantagem anuladas') };
    }
    return { advantage: hasAdv, disadvantage: hasDis, penalty: condFx.penalty, reasons: reasons };
  }

  function compressImageFile(file, maxSize, callback) {
    if (!file) return;
    if (file.type === 'image/svg+xml') {
      const reader = new FileReader();
      reader.onload = function () { callback(String(reader.result)); };
      reader.readAsDataURL(file);
      return;
    }
    const reader = new FileReader();
    reader.onload = function () {
      const img = new Image();
      img.onload = function () {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        callback(canvas.toDataURL(outType, 0.85));
      };
      img.onerror = function () { callback(String(reader.result)); };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  // ---------- THEME & LIGHT/DARK MODE ----------
  function applyTheme(themeObj) {
    const t = Object.assign({}, DATA.DEFAULT_THEME, themeObj || state.theme);
    const root = document.documentElement;
    root.dataset.themeMode = state.colorScheme === 'dark' ? 'dark' : 'light';
    root.style.setProperty('--accent', t.accent);
    root.style.setProperty('--crimson', t.crimson);
    root.style.setProperty('--sapphire', t.sapphire);
    root.style.setProperty('--amethyst', t.amethyst);
    root.style.setProperty('--emerald', t.emerald);

    const toggleLabel = state.colorScheme === 'dark' ? 'Modo Claro' : 'Modo Escuro';
    if (els.btnToggleLightDark) els.btnToggleLightDark.textContent = toggleLabel;
    if (els.btnLoginThemeToggle) els.btnLoginThemeToggle.textContent = toggleLabel;
    if (els.cfgThemeModeSwitch) {
      els.cfgThemeModeSwitch.querySelectorAll('[data-scheme]').forEach(function (btn) {
        btn.classList.toggle('active', btn.dataset.scheme === state.colorScheme);
      });
    }
  }

  function toggleColorScheme(nextScheme) {
    state.colorScheme = nextScheme || (state.colorScheme === 'dark' ? 'light' : 'dark');
    applyTheme(state.theme);
    saveState({ localOnly: true });
  }

  function syncThemeInputs() {
    const t = state.theme;
    if (!els.colorAccent) return;
    els.colorAccent.value = t.accent;
    els.colorCrimson.value = t.crimson;
    els.colorSapphire.value = t.sapphire;
    els.colorAmethyst.value = t.amethyst;
    els.colorEmerald.value = t.emerald;
  }

  // ---------- ANIMATED 3D DICE & ABILITY FX ----------
  function dismissDiceOverlay() {
    clearTimeout(diceHideTimer);
    if (typeof activeDice3DStop === 'function') {
      activeDice3DStop();
      activeDice3DStop = null;
    }
    if (els.diceAnimOverlay) {
      els.diceAnimOverlay.hidden = true;
      els.diceAnimOverlay.innerHTML = '';
    }
  }

  function playDiceAnimation(label, finalTotal, sides, breakdown, flags) {
    if (!state.animationsEnabled || !els.diceAnimOverlay) return;
    dismissDiceOverlay();

    const opts = flags || {};
    const dieSides = sides || 20;
    const isD100 = dieSides === 100;
    const isNat20 = Boolean(opts.isNat20);
    const isNat1 = Boolean(opts.isNat1);
    const cardClass = 'dice-anim-card' +
      (isD100 ? ' is-d100' : '') +
      (isNat20 ? ' is-crit-roll' : '') +
      (isNat1 ? ' is-fumble-roll' : '');

    const headerLeft = isD100
      ? 'PERCENTUAL • 2×D10'
      : isNat20
      ? 'CRÍTICO! • [20] NATURAL'
      : isNat1
      ? 'FALHA CRÍTICA • [1] NATURAL'
      : 'ROLAGEM • D' + dieSides;

    const canvasW = isD100 ? 288 : 180;
    const canvasH = isD100 ? 176 : 180;
    const pct = isD100 ? (opts.percentile || DICE.splitPercentile(finalTotal)) : null;

    els.diceAnimOverlay.hidden = false;
    els.diceAnimOverlay.innerHTML =
      '<div class="' + cardClass + '">' +
        '<div class="dice-card-header">' +
          '<span>' + escapeHtml(headerLeft) + '</span>' +
          '<span>' + (isD100 ? 'd100' : 'd' + escapeHtml(dieSides)) + '</span>' +
        '</div>' +
        '<div class="dice-stage-3d' + (isD100 ? ' is-d100' : '') + '">' +
          '<canvas id="dice3dCanvas" class="dice3d-canvas" width="' + canvasW + '" height="' + canvasH + '"></canvas>' +
        '</div>' +
        '<div class="dice-anim-meta">' +
          '<span class="dice-anim-label">' + escapeHtml(label) + '</span>' +
          '<span id="diceAnimBreakdown" class="dice-anim-breakdown">' +
            (isD100 ? 'Rolando Dezenas e Unidades...' : 'Rolando d' + dieSides + '...') +
          '</span>' +
        '</div>' +
      '</div>';

    const canvas = document.getElementById('dice3dCanvas');
    if (DICE3D && canvas) {
      const handle = DICE3D.startDice3D(canvas, {
        sides: dieSides,
        finalTotal: finalTotal,
        percentile: pct,
        isNat20: isNat20,
        isNat1: isNat1,
        onLand: function () {
          const bdEl = document.getElementById('diceAnimBreakdown');
          if (bdEl) bdEl.textContent = breakdown || (pct ? pct.text : ('Resultado: ' + finalTotal));
        }
      });
      activeDice3DStop = handle.stop;
    }

    const stayMs = (isNat20 || isNat1 || isD100) ? 4400 : 3400;
    diceHideTimer = setTimeout(dismissDiceOverlay, stayMs);
  }

  function dismissFxStage() {
    clearTimeout(fxTimer);
    clearTimeout(fxDeferTimer);
    if (typeof activeFx3DStop === 'function') {
      activeFx3DStop();
      activeFx3DStop = null;
    }
    if (els.fxStage) {
      els.fxStage.classList.remove('is-interactive');
      els.fxStage.innerHTML = '';
    }
  }

  function playEffect3D(kind, amount, targetName, fromRemote) {
    if (!fromRemote && SYNC && session.loggedIn) {
      const fxPayload = { id: uid('fx'), kind: kind, amount: amount, targetName: targetName };
      seenFxIds.add(fxPayload.id);
      if (session.role === 'gm') SYNC.broadcastFxEvent(fxPayload);
      else if (session.role === 'player') SYNC.sendFxEvent(fxPayload);
    }
    if (!state.animationsEnabled || !els.fxStage || !DICE3D || typeof DICE3D.startEffect3D !== 'function') return;
    dismissFxStage();

    const isHeal = kind === 'heal';
    const amt = Math.max(0, Number(amount) || 0);
    const badgeText = (isHeal ? '+' : '-') + amt + ' PV';
    const subText = (targetName ? targetName + ' • ' : '') + (isHeal ? 'Cura Vital' : 'Dano Ígneo');

    els.fxStage.classList.add('is-interactive');
    els.fxStage.innerHTML =
      '<div class="fx-3d-stage-card">' +
        '<canvas id="fx3dCanvas" class="fx3d-canvas" width="260" height="260"></canvas>' +
        '<div class="fx-3d-badge ' + (isHeal ? 'is-heal' : 'is-fire') + '">' + escapeHtml(badgeText) + '</div>' +
        '<div class="fx-3d-sub">' + escapeHtml(subText) + '</div>' +
      '</div>';

    const canvas = document.getElementById('fx3dCanvas');
    if (canvas) {
      const handle = DICE3D.startEffect3D(canvas, { kind: isHeal ? 'heal' : 'fire', amount: amt, targetName: targetName });
      activeFx3DStop = handle.stop;
    }

    fxTimer = setTimeout(dismissFxStage, 1550);
  }

  function playAbilityAnimation(animId, titleText) {
    if (!state.animationsEnabled || !animId || animId === 'nenhuma' || !els.fxStage) return;
    dismissFxStage();

    let inner = '';
    if (animId === 'corte') {
      inner = '<div class="fx-layer"><div class="fx-slash-line"></div></div>';
    } else {
      inner =
        '<div class="fx-layer fx-' + escapeHtml(animId) + '">' +
          '<div class="fx-ring"></div>' +
          '<div class="fx-ring delay-1"></div>' +
          '<div class="fx-ring delay-2"></div>' +
        '</div>';
    }

    els.fxStage.innerHTML = inner + (titleText ? '<div class="fx-banner">' + escapeHtml(titleText) + '</div>' : '');
    fxTimer = setTimeout(dismissFxStage, 1250);
  }

  function queueFloatingNumber(charId, text, kind) {
    pendingFloatPopups[charId] = { text: text, kind: kind || 'dmg' };
  }

  // ---------- INIT & DOM CACHE ----------
  function cacheElements() {
    const ids = [
      'fxStage', 'diceAnimOverlay',
      'loginScreen', 'btnLoginThemeToggle', 'loginTabSwitch',
      'loginGmPanel', 'loginGmRoomCode', 'loginGmPassword', 'loginGmHint', 'btnLoginGm',
      'loginPlayerPanel', 'loginPlayerRoomCode', 'btnConnectRoom', 'loginSyncStatus', 'loginPlayerList',
      'appShell',
      'roundBadge', 'popcornProgress', 'turnStatusText', 'initiativeStrip',
      'btnRollInitiative', 'btnResetRound', 'btnToggleGmGrid', 'btnOpenMasterConfig',
      'btnOpenClasses', 'btnOpenRules', 'btnToggleLightDark', 'syncStatusPill', 'btnCopyInviteLink', 'sessionBadge', 'btnLogout',
      'partyGroupList', 'enemyGroupList', 'btnAddPlayer', 'btnAddEnemy',
      'gmOverviewPanel', 'btnCloseGmGrid', 'gmOverviewGrid',
      'emptyWorkspaceState', 'btnEmptyAddPlayer', 'btnEmptyAddEnemy', 'btnEmptyImport', 'btnEmptyLoadSample',
      'mainStage',
      'sheetPortrait', 'btnQuickPortraitUpload', 'quickPortraitInput',
      'sheetName', 'sheetClassBadge', 'sheetOrigin', 'sheetNivelAlma', 'sheetProficiencia', 'sheetMundanoWarning',
      'sheetDefense', 'btnEditChar', 'btnDeleteChar',
      'vidaText', 'vidaFill', 'espiritoText', 'espiritoFill', 'almaText', 'almaGems',
      'autoCondNotice',
      'rollModeGroup', 'toggleSoulD4', 'attributesGrid',
      'skillRollerPanel', 'skillStepBadge', 'skillBonusSelect', 'btnRollPureAttr', 'skillRollPreview',
      'newSkillName', 'newSkillAttr', 'btnAddSkill', 'skillsList',
      'sheetAbilitiesList',
      'conditionPresetSelect', 'conditionTurnsInput', 'btnAddCondition', 'conditionsList',
      'sheetCoinsText', 'btnOpenAddItem', 'equippedSlotsGrid', 'inventoryList',
      'attackerNameBadge', 'selectedAbilityCard', 'targetSelect', 'btnAddTarget', 'selectedTargetsBar',
      'combatActionType', 'chkSpendAction', 'chkAutoApplyDamage', 'chkEnableAnims', 'chkReactionPopup',
      'targetInfoBadge', 'btnExecuteSelectedAbility', 'abilityExecHint',
      'attackBonusSelect', 'attackCustomMod', 'btnRollAttack', 'attackResultBox',
      'damageFormulaInput', 'btnRollDamage', 'pendingDamageActions', 'btnApplyDamage', 'btnApplyHeal', 'damageResultBox',
      'reactionBanner', 'delayedAttackBanner', 'customDiceInput', 'btnRollCustomDice', 'quickRollResult',
      'combatLogList', 'btnClearLog',
      'bg3Hud', 'hudConditionsStrip', 'hudPortrait', 'hudDefesaText', 'hudCharName',
      'hudVidaText', 'hudEspiritoText', 'actionPipsBar', 'btnRestoreActions',
      'hudSlotGrid', 'hudTabBar', 'btnPassTurn', 'hudTurnHint',
      'modalMasterConfig', 'cfgThemeModeSwitch', 'themePresetsGrid',
      'colorAccent', 'colorCrimson', 'colorSapphire', 'colorAmethyst', 'colorEmerald', 'btnResetTheme',
      'customIconName', 'customIconFile', 'btnUploadCustomIcon', 'customIconsGrid', 'builtinIconsGrid',
      'btnExportJson', 'btnImportJson', 'btnLoadSampleAbel', 'btnResetDefault', 'importFileInput',
      'modalCharacter', 'modalCharTitle', 'characterForm', 'charPortraitPreview',
      'charNome', 'charTipo', 'charClasse', 'btnAutoCalcClass', 'charOrigem',
      'charVidaMax', 'charEspiritoMax', 'charAlma', 'charAlmaMax', 'charNivelAlma', 'charBonusProf', 'charResFisica', 'charMovimentosLentos', 'charDefesa',
      'attrFisico', 'attrPresenca', 'attrIntelecto', 'attrAcuidade', 'attrImpulso',
      'actPrincipalMax', 'actBonusMax', 'actReacaoMax', 'charAvatarPreset', 'charAvatarUpload', 'charAvatarUrl',
      'charDonoSelect', 'charVisivelCombate',
      'charPericiasInput', 'btnAddAbilityDraft', 'abilityDraftList',
      'modalInitiativePicker', 'pickerPromptText', 'pickerChoicesList', 'btnForceNextRound',
      'modalCritical', 'critContextText', 'btnCritExtraDie', 'critConditionType', 'critBodyPart',
      'btnCritApplyLesion', 'btnCritAdjacent',
      'modalClasses', 'classesFlowchartGrid', 'modalRules',
      'modalAddItem', 'addItemForm', 'itemPresetSelect', 'btnFillItemPreset',
      'itemNome', 'itemTipo', 'itemIcone', 'itemQtd', 'itemBonusDefesa', 'itemBonusAtributo',
      'itemBonusValor', 'itemFormula', 'itemTipoEfeito', 'itemAtributoAtaque', 'itemEquipado', 'itemDesc',
      'modalDefenseReaction', 'reactionModalTitle', 'reactionPipsBadge', 'reactionMatchupBox',
      'btnReactDodge', 'reactDodgeDesc', 'btnReactDefend', 'reactDefendDesc',
      'btnReactCounter', 'reactCounterDesc', 'reactSpecialBlockWrap', 'chkUseSpecialBlock', 'reactSpecialBlockText',
      'reactionNoPipHint', 'btnReactSkip', 'reactSkipDesc',
      'btnAdjustPhotoSize', 'modalPhotoAdjust', 'photoAdjustPreviewFrame', 'photoSizePresets',
      'photoSizeRange', 'photoSizeValue', 'photoZoomRange', 'photoZoomValue',
      'photoPosXRange', 'photoPosXValue', 'photoPosYRange', 'photoPosYValue',
      'photoFitSelect', 'btnResetPhotoAdjust', 'btnSavePhotoAdjust',
      'toastContainer'
    ];
    ids.forEach(function (id) {
      els[id] = document.getElementById(id);
    });
  }

  function populateStaticSelects() {
    els.conditionPresetSelect.innerHTML = DATA.CONDICOES_PRESETS.map(function (c) {
      return '<option value="' + escapeHtml(c.id) + '">' + escapeHtml(c.nome) + '</option>';
    }).join('');

    els.charClasse.innerHTML = Object.keys(DATA.ESPECIALIZACOES).map(function (key) {
      return '<option value="' + escapeHtml(key) + '">' + escapeHtml(key) + '</option>';
    }).join('');

    els.charAvatarPreset.innerHTML = Object.keys(DATA.AVATAR_PRESETS).map(function (key) {
      return '<option value="' + escapeHtml(key) + '">' + escapeHtml(DATA.AVATAR_PRESETS[key].label) + '</option>';
    }).join('');

    if (els.itemPresetSelect && Array.isArray(DATA.ITEM_PRESETS)) {
      els.itemPresetSelect.innerHTML = DATA.ITEM_PRESETS.map(function (it) {
        return '<option value="' + escapeHtml(it.id) + '">' + escapeHtml(it.nome + ' [' + it.tipo + ']') + '</option>';
      }).join('');
    }
    if (els.itemIcone) {
      els.itemIcone.innerHTML = getAllIconOptions().map(function (ic) {
        return '<option value="' + escapeHtml(ic.id) + '">' + escapeHtml(ic.label) + '</option>';
      }).join('');
    }

    renderThemePresets();
    renderIconsGallery();
    renderClassesFlowchart();
  }

  // ---------- LOGIN & SESSION RENDER ----------
  function renderLoginScreen() {
    const loggedOut = !session.loggedIn || (session.role === 'player' && !getChar(session.playerCharId));
    if (loggedOut && session.loggedIn) {
      session = { loggedIn: false, role: null, playerCharId: null };
      saveSession();
    }
    document.body.classList.toggle('is-logged-out', loggedOut);
    if (!loggedOut) return;

    els.loginTabSwitch.querySelectorAll('[data-login-tab]').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.loginTab === loginTab);
    });
    els.loginGmPanel.hidden = loginTab !== 'gm';
    els.loginPlayerPanel.hidden = loginTab !== 'player';

    els.loginGmHint.textContent = 'Digite a senha do Mestre para gerenciar a mesa e conectar os jogadores em tempo real.';
    if (els.loginGmRoomCode && !els.loginGmRoomCode.value) {
      els.loginGmRoomCode.value = activeRoomCode;
    }
    if (els.loginPlayerRoomCode && !els.loginPlayerRoomCode.value) {
      els.loginPlayerRoomCode.value = activeRoomCode;
    }
    updateSyncStatusUi();

    const players = state.characters.filter(function (c) { return c.tipo !== 'enemy'; });
    els.loginPlayerList.innerHTML = players.length
      ? players.map(function (p) {
          return (
            '<button type="button" class="login-player-card" data-login-player="' + escapeHtml(p.id) + '">' +
              '<div class="login-player-left">' +
                '<span class="init-chip-avatar">' + renderAvatarHtml(p) + '</span>' +
                '<div><strong>' + escapeHtml(p.nome) + '</strong><div class="subtle-hint">' + escapeHtml(p.classe) + ' • Vida ' + p.vida + '/' + p.vidaMax + '</div></div>' +
              '</div>' +
              '<span class="soft-pill">Entrar</span>' +
            '</button>'
          );
        }).join('')
      : '<span class="empty-hint">Aguarde o Mestre criar sua ficha para entrar.</span>';
  }

  // ---------- RENDERING ----------
  function renderAll() {
    applyTheme(state.theme);
    renderLoginScreen();
    if (!session.loggedIn) return;

    document.body.classList.toggle('is-player-session', isPlayerView());

    const selected = getSelectedChar();
    els.sessionBadge.textContent = isPlayerView()
      ? ('Jogador: ' + (selected ? selected.nome : '—'))
      : 'Mestre';

    renderTopBar();
    renderPartyRail();

    const isEmpty = state.characters.length === 0;
    els.emptyWorkspaceState.hidden = !isEmpty;
    els.mainStage.hidden = isEmpty;
    els.bg3Hud.hidden = isEmpty;

    const showGmGrid = !isPlayerView() && state.gmGridOpen && !isEmpty;
    els.gmOverviewPanel.hidden = !showGmGrid;
    if (showGmGrid) renderGmOverview();

    if (isEmpty || !selected) return;

    renderCharacterSheet(selected);
    renderCombatPanel(selected);
    renderCombatLog();
    renderBottomHud(selected);
  }

  function renderTopBar() {
    const visible = getVisibleCharacters();
    els.roundBadge.textContent = String(state.round);
    const living = visible.filter(function (c) { return c.vida > 0; });
    const acted = living.filter(function (c) { return c.jaAgiu; }).length;
    const remaining = living.length - acted;
    els.popcornProgress.textContent = 'Agiram: ' + acted + '/' + living.length;

    const active = getChar(state.activeTurnId);
    const activeVisible = active && visible.some(function (v) { return v.id === active.id; });
    if (visible.length === 0) {
      els.turnStatusText.textContent = 'Adicione personagens para começar';
    } else if (activeVisible) {
      els.turnStatusText.textContent = 'Turno: ' + active.nome + ' • Restam ' + remaining;
    } else if (active) {
      els.turnStatusText.textContent = 'Turno em andamento • Restam ' + remaining;
    } else {
      els.turnStatusText.textContent = 'Rodada ' + state.round + ' • Aguardando iniciativa';
    }

    const sorted = visible.slice().sort(function (a, b) {
      return (b.iniciativa ?? -999) - (a.iniciativa ?? -999);
    });

    els.initiativeStrip.innerHTML = sorted.map(function (c) {
      const isAct = c.id === state.activeTurnId;
      const cls = [
        'init-chip',
        isAct ? 'is-active' : '',
        c.jaAgiu ? 'has-acted' : '',
        c.tipo === 'enemy' ? 'is-enemy' : ''
      ].filter(Boolean).join(' ');
      const score = c.iniciativa !== null && c.iniciativa !== undefined ? c.iniciativa : '—';
      return (
        '<button type="button" class="' + cls + '" data-init-char="' + escapeHtml(c.id) + '">' +
          '<span class="init-chip-avatar">' + renderAvatarHtml(c) + '</span>' +
          '<span>' + escapeHtml(c.nome) + '</span>' +
          '<span class="init-score">' + escapeHtml(score) + '</span>' +
        '</button>'
      );
    }).join('');
  }

  function renderPartyRail() {
    const visible = getVisibleCharacters();
    const players = visible.filter(function (c) { return c.tipo !== 'enemy'; });
    const enemies = visible.filter(function (c) { return c.tipo === 'enemy'; });

    els.partyGroupList.innerHTML = players.length
      ? players.map(renderPartyCard).join('')
      : '<span class="empty-hint">Sem fichas</span>';

    els.enemyGroupList.innerHTML = enemies.length
      ? enemies.map(renderPartyCard).join('')
      : '<span class="empty-hint">Sem inimigos</span>';

    pendingFloatPopups = {};
  }

  function renderPartyCard(c) {
    const selected = getSelectedChar();
    const isSelected = selected && c.id === selected.id;
    const isActiveTurn = c.id === state.activeTurnId;
    const isTargeted = (state.targetIds || []).includes(c.id);
    const hideEnemyNumbers = isPlayerView() && c.tipo === 'enemy';

    const vidaPct = c.vidaMax > 0 ? Math.max(0, Math.min(100, (c.vida / c.vidaMax) * 100)) : 0;
    const pePct = c.espiritoMax > 0 ? Math.max(0, Math.min(100, (c.espirito / c.espiritoMax) * 100)) : 0;

    const statusesHtml = (c.condicoes || []).slice(0, 5).map(function (cond) {
      return '<span class="status-dot" style="background:' + escapeHtml(cond.cor || '#64748b') + '" title="' +
        escapeHtml(cond.nome + ' • ' + cond.turnos + 't') + '">' +
        escapeHtml(cond.nome.slice(0, 1).toUpperCase()) +
      '</span>';
    }).join('');

    const popup = pendingFloatPopups[c.id];
    const popupHtml = popup
      ? '<span class="floating-number is-' + escapeHtml(popup.kind) + '">' + escapeHtml(popup.text) + '</span>'
      : '';

    const effDef = getEffectiveDefense(c);
    const hpText = hideEnemyNumbers ? getEnemyQualitativeStatus(c) : (c.vida + '/' + c.vidaMax);
    const classSub = hideEnemyNumbers
      ? ('Estado: ' + getEnemyQualitativeStatus(c))
      : (c.classe + ' • DEF ' + effDef);

    const railPortraitPx = Math.max(44, Math.min(64, Math.round(44 + (((Number(c.avatarSize) || 72) - 72) * 0.22))));
    return (
      '<div class="party-card' +
      (isSelected ? ' is-selected' : '') +
      (isActiveTurn ? ' is-active-turn' : '') +
      (isTargeted ? ' is-targeted' : '') +
      (c.vida <= 0 ? ' is-dead' : '') +
      '" data-select-char="' + escapeHtml(c.id) + '">' +
        popupHtml +
        '<div class="party-card-portrait" style="width:' + railPortraitPx + 'px;height:' + railPortraitPx + 'px;">' +
          renderAvatarHtml(c) +
          '<div class="party-card-hp-overlay">' + escapeHtml(hpText) + '</div>' +
        '</div>' +
        '<div class="party-card-meta">' +
          '<div class="party-card-name">' + escapeHtml(c.nome) + '</div>' +
          '<div class="party-card-class">' + escapeHtml(classSub) + '</div>' +
          (!hideEnemyNumbers ? (
            '<div class="mini-bars">' +
              '<div class="mini-bar-track"><div class="mini-bar-vida" style="width:' + vidaPct + '%"></div></div>' +
              '<div class="mini-bar-track"><div class="mini-bar-pe" style="width:' + pePct + '%"></div></div>' +
            '</div>'
          ) : '') +
          '<div class="party-card-actions">' +
            '<div class="party-card-statuses">' + statusesHtml + '</div>' +
            '<button type="button" class="btn-target-toggle' + (isTargeted ? ' is-targeted' : '') +
              '" data-toggle-target="' + escapeHtml(c.id) + '">' +
              renderIconHtml('target') +
              '<span>' + (isTargeted ? 'Alvo' : 'Mirar') + '</span>' +
            '</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderGmOverview() {
    els.gmOverviewGrid.innerHTML = state.characters.map(function (c) {
      return (
        '<div class="gm-card">' +
          '<div class="gm-card-head">' +
            '<div class="gm-card-id">' +
              '<span class="gm-card-avatar">' + renderAvatarHtml(c) + '</span>' +
              '<div><strong>' + escapeHtml(c.nome) + '</strong><div class="subtle-hint">' + escapeHtml(c.classe) + ' • DEF ' + getEffectiveDefense(c) + '</div></div>' +
            '</div>' +
            '<span class="soft-pill">' + (c.tipo === 'enemy' ? 'Inimigo' : 'Jogador') + '</span>' +
          '</div>' +
          '<div class="gm-card-res-row">' +
            '<span class="res-vida">Vida: <strong>' + c.vida + '/' + c.vidaMax + '</strong></span>' +
            '<div class="res-controls">' +
              '<button type="button" class="btn-step" data-gm-res="' + escapeHtml(c.id) + ':vida:-5">-5</button>' +
              '<button type="button" class="btn-step" data-gm-res="' + escapeHtml(c.id) + ':vida:-1">-1</button>' +
              '<button type="button" class="btn-step" data-gm-res="' + escapeHtml(c.id) + ':vida:1">+1</button>' +
              '<button type="button" class="btn-step" data-gm-res="' + escapeHtml(c.id) + ':vida:5">+5</button>' +
            '</div>' +
          '</div>' +
          '<div class="gm-card-res-row">' +
            '<span class="res-espirito">PE: <strong>' + c.espirito + '/' + c.espiritoMax + '</strong></span>' +
            '<div class="res-controls">' +
              '<button type="button" class="btn-step" data-gm-res="' + escapeHtml(c.id) + ':espirito:-1">-1</button>' +
              '<button type="button" class="btn-step" data-gm-res="' + escapeHtml(c.id) + ':espirito:1">+1</button>' +
              '<span class="res-alma" style="margin-left:6px">Alma: <strong>' + c.alma + '/' + c.almaMax + '</strong></span>' +
              '<button type="button" class="btn-step" data-gm-res="' + escapeHtml(c.id) + ':alma:-1">-1</button>' +
              '<button type="button" class="btn-step" data-gm-res="' + escapeHtml(c.id) + ':alma:1">+1</button>' +
            '</div>' +
          '</div>' +
          '<div class="gm-card-footer">' +
            '<span class="subtle-hint">Ações: ' + c.acoes.principal + 'P / ' + c.acoes.bonus + 'B / ' + c.acoes.reacao + 'R</span>' +
            '<div class="inline-adder">' +
              '<button type="button" class="btn-ghost btn-sm" data-gm-open="' + escapeHtml(c.id) + '">Ficha</button>' +
              '<button type="button" class="btn-secondary btn-sm" data-gm-edit="' + escapeHtml(c.id) + '">Editar</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function renderCharacterSheet(char) {
    els.sheetPortrait.innerHTML = renderAvatarHtml(char);
    if (els.sheetPortrait.parentElement) {
      els.sheetPortrait.parentElement.style.setProperty('--portrait-size', Math.max(56, Math.min(160, Number(char.avatarSize) || 72)) + 'px');
    }
    if (els.btnAdjustPhotoSize) {
      els.btnAdjustPhotoSize.hidden = isPlayerView() && !isOwnedBySessionPlayer(char);
    }
    els.sheetName.textContent = char.nome;
    els.sheetClassBadge.textContent = char.subclasse ? (char.subclasse + ' (' + char.classe + ')') : char.classe;
    els.sheetOrigin.textContent = char.origem || '—';
    els.sheetNivelAlma.textContent = String(char.nivelAlma || 1);
    if (els.sheetProficiencia) els.sheetProficiencia.textContent = formatSigned(getProficiencyBonus(char));
    els.sheetMundanoWarning.hidden = !isMundano(char);
    const equipBonus = getEquipmentBonuses(char);
    const effDefense = getEffectiveDefense(char);
    els.sheetDefense.textContent = String(effDefense);
    if (els.sheetDefense.parentElement) {
      els.sheetDefense.parentElement.title = equipBonus.defesa
        ? ('Base ' + char.defesa + ' ' + formatSigned(equipBonus.defesa) + ' (Equipamentos)')
        : 'Defesa (CA)';
    }

    const vidaPct = char.vidaMax > 0 ? Math.max(0, Math.min(100, (char.vida / char.vidaMax) * 100)) : 0;
    const pePct = char.espiritoMax > 0 ? Math.max(0, Math.min(100, (char.espirito / char.espiritoMax) * 100)) : 0;
    els.vidaText.textContent = char.vida + ' / ' + char.vidaMax;
    els.vidaFill.style.width = vidaPct + '%';
    els.espiritoText.textContent = char.espirito + ' / ' + char.espiritoMax;
    els.espiritoFill.style.width = pePct + '%';
    els.almaText.textContent = char.alma + ' / ' + char.almaMax;

    const gemsHtml = [];
    for (let i = 0; i < char.almaMax; i += 1) {
      const filled = i < char.alma;
      gemsHtml.push('<button type="button" class="alma-gem' + (filled ? ' filled' : '') + '" data-alma-index="' + i + '"></button>');
    }
    els.almaGems.innerHTML = gemsHtml.join('');

    const effMode = getEffectiveRollMode(char);
    const notes = [];
    if (effMode.reasons.length > 0) notes.push('Condição automática de dado: ' + effMode.reasons.join(', '));
    if ((char.condicoes || []).some(function (c) { return c.blocksActions || c.nome === 'Atordoado'; })) notes.push('Atordoado ativo');
    if ((char.condicoes || []).some(function (c) { return c.damageReduction > 0 || c.nome === 'Protegido'; })) notes.push('Protegido (-2 dano)');
    if (Number(char.resistenciaFisica) > 0) notes.push('Pele Grossa (-' + Number(char.resistenciaFisica) + ' dano físico)');
    if (char.movimentosLentos) notes.push('Movimentos Lentos (ataques físicos chegam no próx. turno)');
    if (notes.length > 0) {
      els.autoCondNotice.hidden = false;
      els.autoCondNotice.textContent = notes.join(' • ');
    } else {
      els.autoCondNotice.hidden = true;
    }

    els.rollModeGroup.querySelectorAll('.seg-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.mode === state.rollMode);
    });
    els.toggleSoulD4.classList.toggle('active', state.useSoulD4);

    const pickedKey = state.selectedRollAttr || 'intelecto';
    els.attributesGrid.innerHTML = DATA.ATRIBUTOS.map(function (attr) {
      const val = getEffectiveAttr(char, attr.key);
      const picked = attr.key === pickedKey;
      return (
        '<button type="button" class="attr-card' + (picked ? ' is-picked' : '') + '" data-pick-attr="' + attr.key + '">' +
          '<span class="attr-abbr">' + attr.abbr + '</span>' +
          '<strong class="attr-mod">' + formatSigned(val) + '</strong>' +
          '<span class="attr-name">' + attr.label + '</span>' +
        '</button>'
      );
    }).join('');

    const pickedAttr = DATA.ATRIBUTOS.find(function (a) { return a.key === pickedKey; }) || DATA.ATRIBUTOS[2];
    const pickedVal = getEffectiveAttr(char, pickedAttr.key);
    const bonus = Number(state.skillBonus) || 0;
    els.skillBonusSelect.value = String(bonus);
    els.skillStepBadge.textContent = 'Atributo: ' + pickedAttr.label + ' (' + formatSigned(pickedVal) + ')';
    els.btnRollPureAttr.textContent = 'Rolar só ' + pickedAttr.abbr;
    els.skillRollPreview.textContent =
      'Clique em uma perícia para rolar: 1d20 ' + formatSigned(pickedVal) +
      ' (' + pickedAttr.abbr + ')' + (bonus ? ' + ' + bonus + ' (Treino)' : '');

    els.skillsList.innerHTML = (char.pericias && char.pericias.length)
      ? char.pericias.map(function (sk, idx) {
          const isMatch = getSkillAttributeKey(sk) === pickedAttr.key;
          const totalMod = pickedVal + bonus;
          return (
            '<div class="skill-chip' + (isMatch ? ' is-matching-attr' : '') + '">' +
              '<button type="button" class="skill-roll-btn" data-roll-skill="' + escapeHtml(sk) + '" style="background:none;border:none;color:inherit;padding:0;display:flex;align-items:center;gap:5px;">' +
                '<span>' + escapeHtml(sk) + '</span>' +
                '<span class="skill-chip-attr">' + pickedAttr.abbr + '</span>' +
                '<span class="skill-chip-mod">' + formatSigned(totalMod) + '</span>' +
              '</button>' +
              (!isPlayerView() ? '<button type="button" class="skill-chip-remove" data-remove-skill="' + idx + '" title="Remover">&times;</button>' : '') +
            '</div>'
          );
        }).join('')
      : '<span class="empty-hint">Nenhuma perícia cadastrada.</span>';

    const activeHab = getSelectedAbility(char);
    const currentTargets = getTargets();
    els.sheetAbilitiesList.innerHTML = (char.habilidades && char.habilidades.length)
      ? char.habilidades.map(function (hab) {
          const blockedMundano = isMundano(char) && hab.categoria === 'Arte Secreta';
          const isSelectedHab = activeHab && activeHab.id === hab.id;
          const effPe = getEffectiveAbilityPeCost(char, hab, currentTargets);
          const costTag = hab.custoAlma > 0
            ? '<span class="ability-tag tag-alma">' + hab.custoAlma + ' Alma' + (effPe > 0 ? ' + ' + effPe + ' PE' : (hab.specialMechanic === 'zombar_do_rei' ? ' (+PE/marca)' : '')) + '</span>'
            : '<span class="ability-tag tag-pe">' + effPe + ' PE</span>';
          const actLabel = formatActionLabel(hab.acao, true);
          return (
            '<div class="ability-card' + (blockedMundano ? ' is-blocked' : '') + (isSelectedHab ? ' is-selected' : '') + '" data-select-ability="' + escapeHtml(hab.id) + '">' +
              '<div class="ability-card-top">' +
                '<span class="icon-frame">' + renderIconHtml(hab.icone) + '</span>' +
                '<div class="ability-card-meta">' +
                  '<div class="ability-card-title">' + escapeHtml(hab.nome) + '</div>' +
                  '<div class="ability-card-tags">' +
                    costTag +
                    '<span class="ability-tag">' + escapeHtml(actLabel) + '</span>' +
                    (hab.grupoCarga === 'manobras' && typeof char.manobras === 'number' ? '<span class="ability-tag">Manobras ' + char.manobras + '/' + (char.manobrasMax || 5) + '</span>' : '') +
                    (hab.formula ? '<span class="ability-tag">' + escapeHtml(hab.formula) + '</span>' : '') +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<p class="ability-card-desc">' + escapeHtml(blockedMundano ? 'Bloqueado para Mundano.' : (hab.desc || hab.categoria)) + '</p>' +
              '<div class="ability-card-footer">' +
                '<span class="subtle-hint">' + escapeHtml(hab.condicaoAplicada ? 'Aplica: ' + hab.condicaoAplicada : hab.categoria) + '</span>' +
                '<button type="button" class="' + (isSelectedHab ? 'btn-primary' : 'btn-secondary') + ' btn-sm" data-select-ability="' + escapeHtml(hab.id) + '"' + (blockedMundano ? ' disabled' : '') + '>' + (isSelectedHab ? 'Selecionada' : 'Selecionar') + '</button>' +
              '</div>' +
            '</div>'
          );
        }).join('')
      : '<span class="empty-hint">Nenhuma habilidade cadastrada.</span>';

    els.conditionsList.innerHTML = (char.condicoes && char.condicoes.length)
      ? char.condicoes.map(function (cond) {
          const gmControls = !isPlayerView()
            ? ('<button type="button" class="cond-btn" data-extend-cond="' + escapeHtml(cond.id) + '">+1t</button>' +
               '<button type="button" class="cond-btn" data-remove-cond="' + escapeHtml(cond.id) + '">&times;</button>')
            : '';
          const stackSuffix = (cond.stacks && cond.stacks > 1) ? (' ×' + cond.stacks) : '';
          return (
            '<span class="condition-pill">' +
              '<span class="condition-dot" style="background:' + escapeHtml(cond.cor || '#64748b') + '"></span>' +
              '<strong>' + escapeHtml(cond.nome + stackSuffix + (cond.detalhe ? ' (' + cond.detalhe + ')' : '')) + '</strong>' +
              '<span>' + cond.turnos + 't</span>' +
              gmControls +
            '</span>'
          );
        }).join('')
      : '<span class="empty-hint">Sem condições ativas.</span>';

    renderInventoryPanel(char);
  }

  function formatItemBonuses(item) {
    const tags = [];
    if (Number(item.bonusDefesa)) tags.push(formatSigned(item.bonusDefesa) + ' DEF');
    if (item.bonusAtributo && Number(item.bonusValor)) {
      const attr = DATA.ATRIBUTOS.find(function (a) { return a.key === item.bonusAtributo; });
      tags.push(formatSigned(item.bonusValor) + ' ' + (attr ? attr.abbr : item.bonusAtributo));
    }
    if (item.formula) {
      const prefix = item.tipoEfeito === 'cura' ? 'Cura ' : (item.tipoEfeito === 'cura_pe' ? 'PE ' : '');
      tags.push(prefix + item.formula);
    }
    return tags;
  }

  function renderInventoryPanel(char) {
    if (!els.equippedSlotsGrid || !els.inventoryList) return;
    els.sheetCoinsText.textContent = (Number(char.moedas) || 0) + ' Ouro';

    const slots = [
      { tipo: 'arma', label: 'Arma', icone: 'sword' },
      { tipo: 'armadura', label: 'Armadura', icone: 'armor' },
      { tipo: 'escudo', label: 'Escudo', icone: 'shield' },
      { tipo: 'acessorio', label: 'Acessório', icone: 'ring' }
    ];
    const items = Array.isArray(char.inventario) ? char.inventario : [];

    els.equippedSlotsGrid.innerHTML = slots.map(function (sl) {
      const eq = items.find(function (it) { return it.equipado && it.tipo === sl.tipo; });
      if (!eq) {
        return (
          '<div class="equip-slot-card">' +
            '<div class="equip-slot-head">' +
              '<span class="icon-frame" style="width:24px;height:24px;padding:4px">' + renderIconHtml(sl.icone) + '</span>' +
              '<span class="equip-slot-label">' + sl.label + '</span>' +
            '</div>' +
            '<span class="empty-hint">Vazio</span>' +
          '</div>'
        );
      }
      const bonusStr = formatItemBonuses(eq).join(' • ') || 'Equipado';
      return (
        '<div class="equip-slot-card is-filled" title="' + escapeHtml(eq.desc || eq.nome) + '">' +
          '<div class="equip-slot-head">' +
            '<span class="icon-frame" style="width:24px;height:24px;padding:4px">' + renderIconHtml(eq.icone || sl.icone) + '</span>' +
            '<span class="equip-slot-label">' + sl.label + '</span>' +
          '</div>' +
          '<div class="equip-slot-name">' + escapeHtml(eq.nome) + '</div>' +
          '<div class="equip-slot-bonus">' + escapeHtml(bonusStr) + '</div>' +
        '</div>'
      );
    }).join('');

    els.inventoryList.innerHTML = items.length
      ? items.map(function (it) {
          const isEquipable = it.tipo === 'arma' || it.tipo === 'armadura' || it.tipo === 'escudo' || it.tipo === 'acessorio';
          const isConsumable = it.tipo === 'consumivel';
          const bonusTags = formatItemBonuses(it).map(function (t) {
            return '<span class="ability-tag">' + escapeHtml(t) + '</span>';
          }).join('');
          const gmBtns = !isPlayerView()
            ? ('<button type="button" class="btn-step" data-item-qty="' + escapeHtml(it.id) + ':-1" title="Reduzir quantidade">-1</button>' +
               '<button type="button" class="btn-step" data-item-qty="' + escapeHtml(it.id) + ':1" title="Aumentar quantidade">+1</button>' +
               '<button type="button" class="cond-btn" data-item-del="' + escapeHtml(it.id) + '" title="Remover item">&times;</button>')
            : '';

          return (
            '<div class="inv-item-card' + (it.equipado ? ' is-equipped' : '') + '">' +
              '<div class="inv-item-left">' +
                '<span class="icon-frame">' + renderIconHtml(it.icone || 'bag') + '</span>' +
                '<div class="inv-item-meta">' +
                  '<div class="inv-item-title-row">' +
                    '<span class="inv-item-title">' + escapeHtml(it.nome) + '</span>' +
                    (it.quantidade > 1 ? '<span class="ability-tag">×' + it.quantidade + '</span>' : '') +
                    (it.equipado ? '<span class="ability-tag tag-pe">Equipado</span>' : '') +
                    bonusTags +
                  '</div>' +
                  (it.desc ? '<p class="inv-item-desc">' + escapeHtml(it.desc) + '</p>' : '') +
                '</div>' +
              '</div>' +
              '<div class="inv-item-actions">' +
                (isEquipable ? '<button type="button" class="' + (it.equipado ? 'btn-secondary' : 'btn-primary') + ' btn-sm" data-equip-item="' + escapeHtml(it.id) + '">' + (it.equipado ? 'Desequipar' : 'Equipar') + '</button>' : '') +
                (isConsumable ? '<button type="button" class="btn-success btn-sm" data-use-item="' + escapeHtml(it.id) + '">Usar</button>' : '') +
                (it.equipado && it.tipo === 'arma' && it.formula ? '<button type="button" class="btn-danger btn-sm" data-use-item="' + escapeHtml(it.id) + '">Atacar</button>' : '') +
                gmBtns +
              '</div>' +
            '</div>'
          );
        }).join('')
      : '<span class="empty-hint">Mochila vazia.</span>';
  }

  function renderCombatPanel(char) {
    els.attackerNameBadge.textContent = 'Atacante: ' + char.nome;

    const visible = getVisibleCharacters();
    els.targetSelect.innerHTML = visible.map(function (c) {
      const tag = c.tipo === 'enemy' ? '[Inimigo]' : '[Aliado]';
      const hideNums = isPlayerView() && c.tipo === 'enemy';
      const info = hideNums ? getEnemyQualitativeStatus(c) : ('DEF ' + getEffectiveDefense(c) + ' | Vida ' + c.vida + '/' + c.vidaMax);
      return '<option value="' + escapeHtml(c.id) + '"' + (c.id === state.targetId ? ' selected' : '') + '>' +
        escapeHtml(c.nome + ' ' + tag + ' (' + info + ')') +
      '</option>';
    }).join('');

    const targets = getTargets();
    els.selectedTargetsBar.innerHTML = targets.length
      ? targets.map(function (t) {
          return '<span class="target-chip"><span>' + escapeHtml(t.nome) + '</span><button type="button" data-remove-target="' + escapeHtml(t.id) + '">&times;</button></span>';
        }).join('')
      : '<span class="empty-hint">Nenhum alvo selecionado.</span>';

    els.targetInfoBadge.innerHTML = targets.length > 0
      ? targets.map(function (t) {
          const hideNums = isPlayerView() && t.tipo === 'enemy';
          return hideNums
            ? ('<strong>' + escapeHtml(t.nome) + '</strong> (' + escapeHtml(getEnemyQualitativeStatus(t)) + ')')
            : ('<strong>' + escapeHtml(t.nome) + '</strong> (DEF ' + getEffectiveDefense(t) + ' • Vida ' + t.vida + '/' + t.vidaMax + ')');
        }).join(' &nbsp;|&nbsp; ')
      : 'Selecione um ou mais alvos.';

    const hab = getSelectedAbility(char);
    if (hab) {
      const actLabel = formatActionLabel(hab.acao, false);
      const attrMeta = DATA.ATRIBUTOS.find(function (a) { return a.key === (hab.atributoAtaque || 'intelecto'); }) || DATA.ATRIBUTOS[2];
      const atkMod = getEffectiveAttr(char, attrMeta.key);
      const peCost = getEffectiveAbilityPeCost(char, hab, targets);
      const almaCost = Number(hab.custoAlma) || 0;
      const primaryTarget = targets[0] || null;
      const targetMarks = getTargetZombarMarks(primaryTarget).stacks;

      const costTag = almaCost > 0
        ? '<span class="ability-tag tag-alma">' + almaCost + ' Alma' + (peCost > 0 ? ' + ' + peCost + ' PE' : (hab.specialMechanic === 'zombar_do_rei' ? ' (+1 PE/marca)' : '')) + '</span>'
        : '<span class="ability-tag tag-pe">' + peCost + ' PE</span>';
      const formulaLabel = hab.tipoEfeito === 'cura'
        ? 'Cura: ' + hab.formula
        : hab.tipoEfeito === 'cura_pe'
        ? 'Espírito: ' + hab.formula
        : hab.tipoEfeito === 'reducao'
        ? 'Redução: -' + hab.formula
        : 'Dano: ' + hab.formula;
      const formulaTagClass = hab.tipoEfeito === 'cura' ? 'tag-heal' : 'tag-formula';
      const blockedMundano = isMundano(char) && hab.categoria === 'Arte Secreta';
      const missingPE = char.espirito < peCost;
      const missingAlma = char.alma < almaCost;
      const needsManobras = hab.grupoCarga === 'manobras' && typeof char.manobras === 'number';
      const missingManobras = needsManobras && char.manobras <= 0;
      const needsTarget = Boolean(hab.requerAtaque || hab.specialMechanic === 'escarnecer' || hab.specialMechanic === 'zombar_do_rei' || (hab.tipoEfeito !== 'reducao' && !hab.isExtendEffect && (hab.formula || hab.condicaoAplicada)));
      const missingTarget = needsTarget && targets.length === 0;
      const noZombarMarks = hab.specialMechanic === 'zombar_do_rei' && primaryTarget && targetMarks === 0;
      const hasPipCheck = hab.acao === 'principal' || hab.acao === 'bonus' || hab.acao === 'reacao';
      const missingAction = els.chkSpendAction.checked && hasPipCheck && Number(char.acoes[hab.acao] || 0) <= 0;

      let specialPreviewHtml = '';
      if (hab.specialMechanic === 'escarnecer' && primaryTarget) {
        const nextMarks = Math.min(3, targetMarks + 1);
        const tierDesc = nextMarks === 1 ? '-1 em testes' : (nextMarks === 2 ? '-2 em testes' : '-1 dado (Desvantagem)');
        specialPreviewHtml = '<span class="ability-tag tag-cond">Alvo: ' + targetMarks + '/3 marcas → ' + nextMarks + '/3 (' + tierDesc + ')</span>';
      } else if (hab.specialMechanic === 'zombar_do_rei') {
        if (targetMarks === 1) {
          specialPreviewHtml = '<span class="ability-tag tag-formula">1 Marca: 2 de dano psíquico</span>';
        } else if (targetMarks === 2) {
          specialPreviewHtml = '<span class="ability-tag tag-formula">2 Marcas: ' + Math.max(1, getEffectiveAttr(char, 'presenca')) + ' de dano psíquico (PRE)</span>';
        } else if (targetMarks >= 3) {
          const dmgVal = Math.max(1, getEffectiveAttr(char, 'presenca') + (char.nivelAlma || 1));
          specialPreviewHtml = '<span class="ability-tag tag-formula">3 Marcas: ' + (state.zombarReiMode === 'menos10' ? '-10 na próxima ação' : dmgVal + ' dano psíquico (PRE+Nív)') + '</span>';
        } else {
          specialPreviewHtml = '<span class="ability-tag tag-cond">Alvo precisa de Marca de Zombaria</span>';
        }
      }

      const zombarSwitchHtml = (hab.specialMechanic === 'zombar_do_rei' && targetMarks >= 3)
        ? ('<div class="zombar-mode-switch">' +
            '<button type="button" class="seg-btn' + (state.zombarReiMode !== 'menos10' ? ' active' : '') + '" data-zombar-mode="dano">Dano Psíquico (' + Math.max(1, getEffectiveAttr(char, 'presenca') + (char.nivelAlma || 1)) + ')</button>' +
            '<button type="button" class="seg-btn' + (state.zombarReiMode === 'menos10' ? ' active' : '') + '" data-zombar-mode="menos10">Maldição (-10 na Ação)</button>' +
          '</div>')
        : '';

      const isDelayedHit = Boolean(hab.requerAtaque && (hab.delayedTelegraph || char.movimentosLentos));
      const aoeBtnHtml = hab.isAoE
        ? '<button type="button" class="btn-mini btn-aoe-select" data-select-aoe-targets="true">Selecionar Todos no Raio (1,5m)</button>'
        : '';

      els.selectedAbilityCard.innerHTML =
        '<div class="selected-ability-head">' +
          '<span class="icon-frame">' + renderIconHtml(hab.icone) + '</span>' +
          '<div class="selected-ability-title-wrap">' +
            '<h4>' + escapeHtml(hab.nome) + '</h4>' +
            '<span class="selected-ability-cat">' + escapeHtml(hab.categoria || 'Habilidade') + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="selected-ability-tags">' +
          (hab.isPassive ? '<span class="ability-tag tag-passive">Passiva Ativa</span>' : '<span class="ability-tag">' + escapeHtml(actLabel) + '</span>') +
          (!hab.isPassive ? costTag : '') +
          (needsManobras ? '<span class="ability-tag">Manobras: ' + char.manobras + '/' + (char.manobrasMax || 5) + '</span>' : '') +
          (hab.requerAtaque
            ? '<span class="ability-tag">Teste: 1d20 ' + formatSigned(atkMod) + ' (' + attrMeta.abbr + ')</span>'
            : (!hab.isPassive ? '<span class="ability-tag">Efeito Direto</span>' : '')) +
          (isDelayedHit ? '<span class="ability-tag tag-cond">Chega no Próx. Turno</span>' : '') +
          (hab.formula && hab.specialMechanic !== 'lenhador_dobrar' ? '<span class="ability-tag ' + formulaTagClass + '">' + escapeHtml(formulaLabel) + '</span>' : '') +
          (hab.condicaoAplicada ? '<span class="ability-tag tag-cond">Aplica: ' + escapeHtml(hab.condicaoAplicada) + '</span>' : '') +
          specialPreviewHtml +
        '</div>' +
        zombarSwitchHtml +
        aoeBtnHtml +
        '<p class="selected-ability-desc">' + escapeHtml(hab.desc || 'Selecione o(s) alvo(s) e execute o efeito programado.') + '</p>';

      let btnLabel = 'Executar Habilidade';
      let btnVariant = 'btn-execute-ability flex-1';
      if (hab.isPassive) {
        btnLabel = 'Passiva Ativa (Automática)';
        btnVariant += ' is-utility';
      } else if (hab.specialMechanic === 'escarnecer') {
        btnLabel = 'Aplicar +1 Marca de Zombaria (1 PE)';
        btnVariant += ' is-utility';
      } else if (hab.specialMechanic === 'zombar_do_rei') {
        btnLabel = targetMarks > 0
          ? ('Consumir ' + targetMarks + ' Marca(s) — 1 Alma + ' + targetMarks + ' PE')
          : 'Zombar do Rei (Sem marcas no alvo)';
        btnVariant += (state.zombarReiMode === 'menos10' && targetMarks >= 3) ? ' is-utility' : ' btn-danger';
      } else if (hab.specialMechanic === 'lenhador_dobrar') {
        btnLabel = state.pendingDamage
          ? ('Dobrar Dano em Objeto (' + (state.pendingDamage.total * 2) + ') — 2 PE')
          : 'Golpe Lenhador em Objeto (2d10+10) — 2 PE';
        btnVariant += ' btn-danger';
      } else if (hab.requerAtaque) {
        btnLabel = isDelayedHit
          ? ('Preparar ' + hab.nome + ' (Próx. Turno)')
          : ('Realizar Teste (1d20 ' + formatSigned(atkMod) + ') & Efeito');
        btnVariant += ' btn-danger';
      } else if (hab.tipoEfeito === 'cura') {
        btnLabel = 'Executar Cura (' + (hab.formula || '') + ')';
        btnVariant += ' is-heal';
      } else if (hab.isDefensiveReaction) {
        btnLabel = 'Usar Reação (' + (hab.formula || '') + ')';
        btnVariant += ' is-utility';
      } else if (hab.isExtendEffect) {
        btnLabel = 'Prolongar Efeito (+1 Turno • ' + peCost + ' PE)';
        btnVariant += ' is-utility';
      } else {
        btnVariant += hab.tipoEfeito === 'dano' && hab.formula ? ' btn-danger' : ' is-utility';
      }

      els.btnExecuteSelectedAbility.className = btnVariant;
      els.btnExecuteSelectedAbility.textContent = btnLabel;

      let blockReason = '';
      if (hab.isPassive) blockReason = 'Esta passiva funciona automaticamente durante todo o combate.';
      else if (blockedMundano) blockReason = 'Bloqueado: personagem Mundano não possui Arte Secreta.';
      else if (missingAlma) blockReason = 'Pontos de Alma insuficientes.';
      else if (missingPE) blockReason = 'Espírito (PE) insuficiente (' + peCost + ' PE necessário).';
      else if (missingManobras) blockReason = 'Sem Manobras de Combate restantes (5x por descanso curto).';
      else if (missingAction) blockReason = 'Sem "' + actLabel + '" restante neste turno (ou desmarque Gastar ação).';
      else if (missingTarget) blockReason = 'Selecione ao menos um alvo acima ou clicando em Mirar.';
      else if (noZombarMarks) blockReason = 'Use Escarnecer primeiro para colocar Marca de Zombaria no alvo.';

      els.btnExecuteSelectedAbility.disabled = Boolean(blockReason);
      els.abilityExecHint.hidden = !blockReason;
      els.abilityExecHint.textContent = blockReason;
    } else {
      els.selectedAbilityCard.innerHTML = '<span class="empty-hint">Clique em uma habilidade na barra inferior para inspecionar e usar.</span>';
      els.btnExecuteSelectedAbility.className = 'btn-danger btn-execute-ability flex-1';
      els.btnExecuteSelectedAbility.textContent = 'Nenhuma Habilidade Selecionada';
      els.btnExecuteSelectedAbility.disabled = true;
      els.abilityExecHint.hidden = true;
    }

    els.chkAutoApplyDamage.checked = state.autoApplyDamage;
    els.chkEnableAnims.checked = state.animationsEnabled;
    if (els.chkReactionPopup) els.chkReactionPopup.checked = state.reactionPopupEnabled;

    const prevBonusVal = els.attackBonusSelect.value;
    const attrOpts = DATA.ATRIBUTOS.map(function (a) {
      return '<option value="attr:' + a.key + '">Atributo: ' + a.label + ' (' + formatSigned(getEffectiveAttr(char, a.key)) + ')</option>';
    });
    const skillOpts = (char.pericias || []).map(function (sk) {
      const ak = getSkillAttributeKey(sk);
      return '<option value="skill:' + escapeHtml(sk) + '">Perícia: ' + escapeHtml(sk) + ' (' + formatSigned(getEffectiveAttr(char, ak)) + ')</option>';
    });
    els.attackBonusSelect.innerHTML = attrOpts.concat(skillOpts).join('');
    if (prevBonusVal && Array.from(els.attackBonusSelect.options).some(function (o) { return o.value === prevBonusVal; })) {
      els.attackBonusSelect.value = prevBonusVal;
    }

    if (state.lastAttack) {
      const a = state.lastAttack;
      els.attackResultBox.hidden = false;
      els.attackResultBox.className = 'result-banner ' + (a.isNat20 ? 'is-crit' : a.hit ? 'is-hit' : 'is-miss');
      els.attackResultBox.innerHTML = a.summaryHtml || '';
    } else {
      els.attackResultBox.hidden = true;
    }

    if (state.pendingDamage) {
      const d = state.pendingDamage;
      els.damageResultBox.hidden = false;
      els.damageResultBox.className = 'result-banner';
      els.damageResultBox.innerHTML = 'Valor pendente: <strong>' + d.total + '</strong> <span class="subtle-hint">(' + escapeHtml(d.breakdown) + ')</span>';
      els.pendingDamageActions.hidden = false;
      els.btnApplyDamage.disabled = false;
      els.btnApplyHeal.disabled = false;

      const reactTarget = getChar(d.targetId);
      const defReaction = reactTarget && (reactTarget.habilidades || []).find(function (h) {
        return h.isDefensiveReaction && h.formula;
      });
      if (reactTarget && defReaction && !pendingReactionReduced && reactTarget.acoes.reacao > 0 && reactTarget.espirito >= (defReaction.custoPE || 0)) {
        els.reactionBanner.hidden = false;
        els.reactionBanner.innerHTML =
          '<span><strong>Reação (' + escapeHtml(reactTarget.nome) + '):</strong> ' + escapeHtml(defReaction.nome) + ' (-' + escapeHtml(defReaction.formula) + ')</span>' +
          '<button id="btnTriggerTargetReaction" type="button" class="btn-primary btn-sm">Usar Reação</button>';
        const reactBtn = document.getElementById('btnTriggerTargetReaction');
        if (reactBtn) reactBtn.addEventListener('click', function () { triggerTargetReaction(reactTarget, defReaction); });
      } else {
        els.reactionBanner.hidden = true;
      }
    } else {
      els.damageResultBox.hidden = true;
      els.pendingDamageActions.hidden = true;
      els.reactionBanner.hidden = true;
      els.btnApplyDamage.disabled = true;
      els.btnApplyHeal.disabled = true;
    }

    renderDelayedAttackBanner();
  }

  function renderDelayedAttackBanner() {
    if (!els.delayedAttackBanner) return;
    const list = Array.isArray(state.delayedAttacks) ? state.delayedAttacks : [];
    if (list.length === 0) {
      els.delayedAttackBanner.hidden = true;
      els.delayedAttackBanner.innerHTML = '';
      return;
    }

    els.delayedAttackBanner.hidden = false;
    els.delayedAttackBanner.innerHTML = list.map(function (entry) {
      const attacker = getChar(entry.attackerId);
      const attackerName = attacker ? attacker.nome : (entry.attackerName || 'Criatura');
      const targetChecks = (entry.targetIds || []).map(function (tid) {
        const t = getChar(tid);
        if (!t) return '';
        const checkedAttr = t.vida > 0 ? ' checked' : '';
        return (
          '<label class="delayed-target-check">' +
            '<input type="checkbox" data-delayed-target="' + escapeHtml(entry.id) + ':' + escapeHtml(t.id) + '"' + checkedAttr + ' />' +
            '<span>' + escapeHtml(t.nome) + (t.vida <= 0 ? ' (Caído)' : ' (No alcance)') + '</span>' +
          '</label>'
        );
      }).filter(Boolean).join('');

      const gmOnlyAction = !isPlayerView()
        ? ('<div class="delayed-attack-actions">' +
            '<button type="button" class="btn-danger btn-sm flex-1" data-trigger-delayed="' + escapeHtml(entry.id) + '">Descarregar Golpe (Próx. Turno)</button>' +
            '<button type="button" class="btn-ghost btn-sm" data-cancel-delayed="' + escapeHtml(entry.id) + '">Cancelar (Saíram do Alcance)</button>' +
          '</div>')
        : '<div class="subtle-hint">Movimentos Lentos: saia do alcance antes do próximo turno!</div>';

      return (
        '<div class="delayed-attack-card">' +
          '<div class="delayed-attack-head">' +
            '<span><strong>Golpe Lento Iminente:</strong> ' + escapeHtml(attackerName) + ' — ' + escapeHtml(entry.label) + (entry.formula ? ' (' + escapeHtml(entry.formula) + ')' : '') + '</span>' +
            '<span class="ability-tag tag-cond">Rodada ' + escapeHtml(entry.roundCreated || state.round) + ' → Próx. Turno</span>' +
          '</div>' +
          '<div class="delayed-attack-targets">' + (targetChecks || '<span class="empty-hint">Sem alvos.</span>') + '</div>' +
          gmOnlyAction +
        '</div>'
      );
    }).join('');
  }

  function renderCombatLog() {
    els.combatLogList.innerHTML = state.logs.map(function (entry) {
      return '<div class="log-entry log-' + escapeHtml(entry.kind) + '"><span class="log-time">' + escapeHtml(entry.time) + '</span>' + entry.html + '</div>';
    }).join('');
  }

  function renderBottomHud(char) {
    els.hudPortrait.innerHTML = renderAvatarHtml(char);
    els.hudDefesaText.textContent = String(getEffectiveDefense(char));
    els.hudCharName.textContent = char.nome;
    els.hudVidaText.textContent = char.vida + '/' + char.vidaMax + ' PV';
    els.hudEspiritoText.textContent = char.espirito + '/' + char.espiritoMax + ' PE';

    els.hudConditionsStrip.innerHTML = (char.condicoes || []).slice(0, 6).map(function (cond) {
      return '<span class="status-dot" style="background:' + escapeHtml(cond.cor || '#64748b') + '" title="' + escapeHtml(cond.nome) + '">' + escapeHtml(cond.nome.slice(0, 1).toUpperCase()) + '</span>';
    }).join('');

    const groups = [
      { key: 'principal', label: 'Ação', css: 'pip-principal' },
      { key: 'bonus', label: 'Bônus', css: 'pip-bonus' },
      { key: 'reacao', label: 'Reação', css: 'pip-reacao' }
    ];
    const pipsHtml = groups.map(function (g) {
      const max = Number(char.acoes[g.key + 'Max'] ?? 1);
      const cur = Number(char.acoes[g.key] ?? 0);
      let dots = '';
      for (let i = 0; i < max; i += 1) {
        dots += '<button type="button" class="action-pip ' + g.css + (i >= cur ? ' spent' : '') + '" data-toggle-pip="' + g.key + '"></button>';
      }
      return '<div class="pip-group"><span>' + g.label + ':</span>' + dots + '</div>';
    });

    let almaDots = '';
    for (let i = 0; i < char.almaMax; i += 1) {
      almaDots += '<button type="button" class="action-pip pip-alma' + (i >= char.alma ? ' spent' : '') + '" data-alma-index="' + i + '"></button>';
    }
    pipsHtml.push('<div class="pip-group"><span>Alma:</span>' + almaDots + '</div>');
    if (typeof char.manobrasMax === 'number') {
      pipsHtml.push('<div class="pip-group"><span class="soft-pill">Manobras: ' + char.manobras + '/' + char.manobrasMax + '</span></div>');
    }
    els.actionPipsBar.innerHTML = pipsHtml.join('');

    els.hudTabBar.querySelectorAll('.hud-tab').forEach(function (tabBtn) {
      tabBtn.classList.toggle('active', tabBtn.dataset.tab === state.hudTab);
    });

    renderHudSlots(char);

    const remainingCount = state.characters.filter(function (c) { return !c.jaAgiu && c.vida > 0; }).length;
    els.hudTurnHint.textContent = remainingCount <= 1 ? 'Fim da Rodada' : 'Passar Turno';
  }

  function renderHudSlots(char) {
    const activeHab = getSelectedAbility(char);
    const activeHabId = activeHab ? activeHab.id : null;
    let slots = [];
    if (state.hudTab === 'combate' || state.hudTab === 'habilidades') {
      const list = (char.habilidades || []).slice();
      if (state.hudTab === 'combate') {
        list.sort(function (a, b) {
          const scoreA = (a.requerAtaque ? 2 : 0) + (a.tipoEfeito === 'dano' ? 1 : 0);
          const scoreB = (b.requerAtaque ? 2 : 0) + (b.tipoEfeito === 'dano' ? 1 : 0);
          return scoreB - scoreA;
        });
      }
      slots = list.map(function (hab) {
        const blocked = isMundano(char) && hab.categoria === 'Arte Secreta';
        const costText = hab.custoAlma > 0 ? (hab.custoAlma + ' Alma') : ((hab.custoPE || 0) + ' PE');
        return {
          action: 'select-ability',
          compactAbility: true,
          selected: hab.id === activeHabId,
          abilityId: hab.id,
          icone: hab.icone || 'sparkle',
          title: hab.nome,
          tooltip: hab.nome + ' • ' + costText + (hab.formula ? ' • ' + hab.formula : ''),
          disabled: blocked
        };
      });
    } else if (state.hudTab === 'inventario') {
      slots = (char.inventario || []).map(function (it) {
        if (it.tipo === 'consumivel') {
          return {
            action: 'use-item',
            itemId: it.id,
            icone: it.icone || 'potion',
            title: it.nome + (it.quantidade > 1 ? ' ×' + it.quantidade : ''),
            sub: it.formula ? ('Usar (' + it.formula + ')') : (it.desc || 'Consumível'),
            cost: 'Usar'
          };
        }
        if (it.equipado && it.tipo === 'arma' && it.formula) {
          return {
            action: 'select-ability',
            compactAbility: true,
            selected: ('equip:' + it.id) === activeHabId,
            abilityId: 'equip:' + it.id,
            icone: it.icone || 'sword',
            title: it.nome,
            tooltip: it.nome + ' • ' + it.formula
          };
        }
        if (it.tipo === 'arma' || it.tipo === 'armadura' || it.tipo === 'escudo' || it.tipo === 'acessorio') {
          return {
            action: 'equip-item',
            itemId: it.id,
            icone: it.icone || 'armor',
            title: it.nome,
            sub: formatItemBonuses(it).join(' • ') || (it.equipado ? 'Equipado' : 'Na mochila'),
            cost: it.equipado ? 'Equip.' : 'Equipar'
          };
        }
        return {
          action: 'use-item',
          itemId: it.id,
          icone: it.icone || 'bag',
          title: it.nome + (it.quantidade > 1 ? ' ×' + it.quantidade : ''),
          sub: it.desc || 'Item de mochila',
          cost: 'Item'
        };
      });
    } else if (state.hudTab === 'alma') {
      slots = DATA.ALMA_USOS.map(function (uso) {
        const blocked = isMundano(char) && uso.tipo === 'cura_espirito';
        return {
          action: 'use-alma',
          usoId: uso.id,
          icone: uso.icone || 'sparkle',
          title: uso.titulo,
          sub: blocked ? 'Mundano bloqueado' : uso.desc,
          cost: '1 Alma',
          costAlma: true,
          disabled: char.alma < 1 || blocked
        };
      });
    } else if (state.hudTab === 'pericias') {
      const pickedAttr = state.selectedRollAttr || 'intelecto';
      const mod = getEffectiveAttr(char, pickedAttr) + (Number(state.skillBonus) || 0);
      slots = (char.pericias || []).map(function (sk) {
        return {
          action: 'roll-skill',
          skillName: sk,
          icone: 'eye',
          title: sk,
          sub: '1d20 ' + formatSigned(mod) + ' (' + pickedAttr.slice(0, 3).toUpperCase() + ')',
          cost: pickedAttr.slice(0, 3).toUpperCase()
        };
      });
    }

    els.hudSlotGrid.innerHTML = slots.length
      ? slots.map(function (s) {
          if (s.compactAbility) {
            return (
              '<button type="button" class="hud-slot is-compact-ability' + (s.selected ? ' is-selected' : '') + '"' +
                ' data-slot-action="select-ability"' +
                ' data-ability-id="' + escapeHtml(s.abilityId) + '"' +
                ' title="' + escapeHtml(s.tooltip || s.title) + '"' +
                (s.disabled ? ' disabled' : '') + '>' +
                '<span class="icon-frame">' + renderIconHtml(s.icone) + '</span>' +
                '<span class="hud-slot-title">' + escapeHtml(s.title) + '</span>' +
              '</button>'
            );
          }
          return (
            '<button type="button" class="hud-slot"' +
              ' data-slot-action="' + escapeHtml(s.action) + '"' +
              (s.usoId ? ' data-uso-id="' + escapeHtml(s.usoId) + '"' : '') +
              (s.itemId ? ' data-item-id="' + escapeHtml(s.itemId) + '"' : '') +
              (s.skillName ? ' data-skill-name="' + escapeHtml(s.skillName) + '"' : '') +
              (s.disabled ? ' disabled' : '') + '>' +
              '<span class="icon-frame">' + renderIconHtml(s.icone) + '</span>' +
              '<div class="hud-slot-body">' +
                '<span class="hud-slot-title">' + escapeHtml(s.title) + '</span>' +
                '<span class="hud-slot-sub">' + escapeHtml(s.sub) + '</span>' +
              '</div>' +
              '<span class="hud-slot-cost' + (s.costAlma ? ' cost-alma' : '') + '">' + escapeHtml(s.cost) + '</span>' +
            '</button>'
          );
        }).join('')
      : '<span class="empty-hint">Sem atalhos nesta aba.</span>';
  }

  function renderThemePresets() {
    els.themePresetsGrid.innerHTML = DATA.THEME_PRESETS.map(function (p) {
      const t = p.theme;
      return (
        '<button type="button" class="theme-preset-btn" data-theme-preset="' + escapeHtml(p.id) + '">' +
          '<span>' + escapeHtml(p.nome) + '</span>' +
          '<div class="theme-swatches">' +
            '<span class="theme-swatch" style="background:' + t.accent + '"></span>' +
            '<span class="theme-swatch" style="background:' + t.crimson + '"></span>' +
            '<span class="theme-swatch" style="background:' + t.sapphire + '"></span>' +
            '<span class="theme-swatch" style="background:' + t.amethyst + '"></span>' +
            '<span class="theme-swatch" style="background:' + t.emerald + '"></span>' +
          '</div>' +
        '</button>'
      );
    }).join('');
  }

  function renderIconsGallery() {
    if (els.customIconsGrid) {
      els.customIconsGrid.innerHTML = (state.customIcons && state.customIcons.length)
        ? state.customIcons.map(function (ic) {
            return (
              '<div class="icon-tile">' +
                '<span class="icon-frame">' + renderIconHtml(ic.id) + '</span>' +
                '<span>' + escapeHtml(ic.nome) + '</span>' +
                '<button type="button" class="btn-mini btn-mini-danger" data-delete-icon="' + escapeHtml(ic.id) + '">Excluir</button>' +
              '</div>'
            );
          }).join('')
        : '<span class="empty-hint">Nenhum ícone personalizado enviado ainda.</span>';
    }
    if (els.builtinIconsGrid) {
      els.builtinIconsGrid.innerHTML = Object.values(DATA.ICON_LIBRARY).map(function (ic) {
        return '<div class="icon-tile"><span class="icon-frame">' + ic.svg + '</span><span>' + escapeHtml(ic.label) + '</span></div>';
      }).join('');
    }
  }

  function renderClassesFlowchart() {
    els.classesFlowchartGrid.innerHTML = Object.values(DATA.ESPECIALIZACOES).map(function (sp) {
      return (
        '<div class="flow-row">' +
          '<div class="flow-node flow-node-title" style="border-left:4px solid ' + escapeHtml(sp.cor) + '">' + escapeHtml(sp.nome) + '</div>' +
          '<div class="flow-node">' + escapeHtml(sp.desc) + '</div>' +
          '<div class="flow-node"><strong>Exemplos:</strong> ' + escapeHtml(sp.exemplos) + '</div>' +
          '<div class="flow-node"><strong>Vida:</strong> ' + escapeHtml(sp.formulaVida) + '<br/><strong>Espírito:</strong> ' + escapeHtml(sp.formulaEspirito) + '<br/><strong>Chave:</strong> ' + escapeHtml(sp.atributosChaveTexto) + '</div>' +
        '</div>'
      );
    }).join('');
  }

  // ---------- GAMEPLAY ACTIONS ----------
  function rollAttributeTest(attrKey) {
    const char = getSelectedChar();
    const attr = DATA.ATRIBUTOS.find(function (a) { return a.key === attrKey; });
    if (!char || !attr) return;
    performD20Roll(char, attr.label, getEffectiveAttr(char, attrKey));
  }

  function rollSkillTest(skillName) {
    const char = getSelectedChar();
    if (!char) return;
    const attrKey = state.selectedRollAttr || getSkillAttributeKey(skillName);
    const attrMeta = DATA.ATRIBUTOS.find(function (a) { return a.key === attrKey; }) || DATA.ATRIBUTOS[2];
    const bonus = Number(state.skillBonus) || 0;
    const mod = getEffectiveAttr(char, attrKey) + bonus;
    performD20Roll(char, skillName + ' (' + attrMeta.abbr + (bonus ? ' +' + bonus : '') + ')', mod);
  }

  function performD20Roll(char, label, modifier) {
    let usedSoul = false;
    if (state.useSoulD4) {
      if (char.alma > 0) {
        char.alma -= 1;
        usedSoul = true;
      } else {
        showToast('Sem Pontos de Alma para +1d4.', true);
      }
      state.useSoulD4 = false;
    }

    const effMode = getEffectiveRollMode(char);
    const netMod = (Number(modifier) || 0) - (effMode.penalty || 0);
    const res = DICE.rollD20(netMod, {
      advantage: effMode.advantage,
      disadvantage: effMode.disadvantage,
      soulD4: usedSoul
    });

    const penNote = effMode.penalty > 0 ? (' [Penalidade -' + effMode.penalty + ']') : '';
    consumeAfterRollConditions(char);

    playDiceAnimation(label, res.total, 20, res.breakdown + penNote, { isNat20: res.isNat20, isNat1: res.isNat1 });
    addLog('<strong>' + escapeHtml(char.nome) + '</strong> rolou <strong>' + escapeHtml(label) + '</strong>: <strong>' + res.total + '</strong> (' + escapeHtml(res.breakdown + penNote) + ')', res.isNat20 ? 'crit' : 'info');
    showToast(label + ': ' + res.total + (res.isNat20 ? ' (20 Natural!)' : ''));
    saveState();
    renderAll();
  }

  function adjustCharResource(char, resKey, delta) {
    if (!char || isPlayerView()) return;
    const maxVal = Number(char[resKey + 'Max']) || 0;
    const next = Math.max(0, Math.min(maxVal, Number(char[resKey] || 0) + delta));
    const diff = next - Number(char[resKey] || 0);
    char[resKey] = next;
    if (diff !== 0 && resKey === 'vida') {
      queueFloatingNumber(char.id, (diff > 0 ? '+' : '') + diff, diff > 0 ? 'heal' : 'dmg');
      playEffect3D(diff > 0 ? 'heal' : 'fire', Math.abs(diff), char.nome);
    }
    saveState();
    renderAll();
  }

  function spendActionCost(char, actionType) {
    if (!actionType || actionType === 'livre' || actionType === 'movimento') return true;
    if ((char.condicoes || []).some(function (c) { return c.blocksActions || c.nome === 'Atordoado'; })) {
      showToast('Atenção: ' + char.nome + ' está Atordoado!', true);
    }
    const cur = Number(char.acoes[actionType] || 0);
    if (cur <= 0) {
      showToast(char.nome + ' não possui mais ' + actionType + ' neste turno.', true);
      return false;
    }
    char.acoes[actionType] = cur - 1;
    return true;
  }

  function getDefenderCounterProfile(defender) {
    if (!defender) return { nome: 'Golpe Desarmado', atributoAtaque: 'fisico', formula: '1d4' };
    const eqWeapon = (defender.inventario || []).find(function (it) {
      return it && it.equipado && it.tipo === 'arma' && it.formula;
    });
    if (eqWeapon) {
      return {
        nome: eqWeapon.nome,
        atributoAtaque: eqWeapon.atributoAtaque || 'fisico',
        formula: eqWeapon.formula
      };
    }
    const fis = Math.max(0, getEffectiveAttr(defender, 'fisico'));
    return {
      nome: 'Golpe Desarmado',
      atributoAtaque: 'fisico',
      formula: '1d4' + (fis > 0 ? '+' + fis : '')
    };
  }

  function getDefenderBlockProfile(defender) {
    if (!defender) return null;
    const defHab = (defender.habilidades || []).find(function (h) {
      return h && h.isDefensiveReaction && h.formula && defender.espirito >= (Number(h.custoPE) || 0);
    });
    if (!defHab) return null;
    return {
      nome: defHab.nome,
      custoPE: Number(defHab.custoPE) || 0,
      formula: defHab.formula,
      animacao: defHab.animacao || 'escudo'
    };
  }

  function queueAttackWithReactions(ctx) {
    const attacker = getChar(ctx.attackerId);
    if (!attacker || !ctx.targets || ctx.targets.length === 0) return { queued: false };

    let usedSoulD4 = false;
    if (state.useSoulD4) {
      if (attacker.alma > 0) {
        attacker.alma -= 1;
        usedSoulD4 = true;
      } else {
        showToast('Sem Pontos de Alma para +1d4.', true);
      }
      state.useSoulD4 = false;
    }

    const queue = {
      attackerId: attacker.id,
      label: ctx.label || 'Ataque',
      attrKey: ctx.attrKey || 'acuidade',
      baseMod: Number(ctx.baseMod) || 0,
      usedSoulD4: usedSoulD4,
      formula: ctx.formula || '',
      tipoEfeito: ctx.tipoEfeito || 'dano',
      damageType: ctx.damageType || 'fisico',
      condicaoAplicada: ctx.condicaoAplicada || '',
      duracaoTurnos: Number(ctx.duracaoTurnos) || 2,
      animacao: ctx.animacao || 'corte',
      targetIdsQueue: ctx.targets.map(function (t) { return t.id; }),
      summaries: [],
      anyHit: false,
      anyCrit: false,
      critTargetId: null,
      lastAttackerRoll: null
    };

    const hasExternalTarget = ctx.targets.some(function (t) { return t.id !== attacker.id; });
    if (state.reactionPopupEnabled && hasExternalTarget) {
      pendingIncomingAttack = queue;
      saveState();
      openNextReactionPopup();
      return { queued: true };
    }

    pendingIncomingAttack = queue;
    while (pendingIncomingAttack && pendingIncomingAttack.targetIdsQueue.length > 0) {
      resolveDefenseReaction('skip', true);
    }
    return { queued: false };
  }

  function openNextReactionPopup() {
    if (!pendingIncomingAttack || pendingIncomingAttack.targetIdsQueue.length === 0) {
      pendingIncomingAttack = null;
      if (els.modalDefenseReaction) els.modalDefenseReaction.hidden = true;
      saveState();
      renderAll();
      return;
    }

    const attacker = getChar(pendingIncomingAttack.attackerId);
    const defender = getChar(pendingIncomingAttack.targetIdsQueue[0]);
    if (!attacker || !defender) {
      pendingIncomingAttack.targetIdsQueue.shift();
      openNextReactionPopup();
      return;
    }
    if (defender.id === attacker.id) {
      resolveDefenseReaction('skip', true);
      openNextReactionPopup();
      return;
    }
    if (isPlayerView() && !isOwnedBySessionPlayer(defender)) {
      if (els.modalDefenseReaction) els.modalDefenseReaction.hidden = true;
      return;
    }

    const defEffective = getEffectiveDefense(defender);
    const prof = getProficiencyBonus(defender);
    const hasPers = hasPersistenciaSkill(defender);
    const curReact = Number(defender.acoes.reacao) || 0;
    const maxReact = Number(defender.acoes.reacaoMax) || 1;
    const canReact = curReact > 0;

    const specialBlock = getDefenderBlockProfile(defender);
    const counterProfile = getDefenderCounterProfile(defender);
    const counterAttrMeta = DATA.ATRIBUTOS.find(function (a) { return a.key === counterProfile.atributoAtaque; }) || DATA.ATRIBUTOS[0];
    const counterMod = getEffectiveAttr(defender, counterProfile.atributoAtaque);

    els.reactionModalTitle.textContent = 'Ataque contra ' + defender.nome + '!';
    els.reactionPipsBadge.textContent = 'Reações: ' + curReact + '/' + maxReact;

    const hideAttackerStats = isPlayerView() && attacker.tipo === 'enemy';
    const atkFormulaBadge = pendingIncomingAttack.formula ? (' • Dano: ' + escapeHtml(pendingIncomingAttack.formula)) : '';
    const atkModBadge = hideAttackerStats ? '' : ('1d20 ' + formatSigned(pendingIncomingAttack.baseMod));
    const defBadge = (isPlayerView() && defender.tipo === 'enemy') ? 'DEF ?' : ('DEF ' + defEffective + ' • ' + defender.vida + '/' + defender.vidaMax + ' PV');

    els.reactionMatchupBox.innerHTML =
      '<div class="reaction-side">' +
        '<div class="sheet-portrait-frame">' + renderAvatarHtml(attacker) + '</div>' +
        '<div>' +
          '<strong>' + escapeHtml(attacker.nome) + '</strong>' +
          '<div class="subtle-hint">' + escapeHtml(pendingIncomingAttack.label) + (atkModBadge ? ' (' + atkModBadge + ')' : '') + atkFormulaBadge + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="reaction-vs">VS</div>' +
      '<div class="reaction-side is-defender">' +
        '<div>' +
          '<strong>' + escapeHtml(defender.nome) + '</strong>' +
          '<div class="subtle-hint">' + escapeHtml(defBadge) + '</div>' +
        '</div>' +
        '<div class="sheet-portrait-frame">' + renderAvatarHtml(defender) + '</div>' +
      '</div>';

    els.reactDodgeDesc.textContent = hasPers
      ? ('Adiciona seu Bônus de Proficiência (+' + prof + ') na Defesa contra este ataque (DEF ' + defEffective + ' → ' + (defEffective + prof) + ').')
      : 'Indisponível: requer a perícia "Persistência" na ficha para Esquivar.';
    els.reactDefendDesc.textContent = 'Adiciona seu Bônus de Proficiência (+' + prof + ') como resistência (redução de dano) caso o golpe acerte.';
    els.reactCounterDesc.textContent = 'Caso o inimigo falhe contra sua DEF (' + defEffective + '), faz um teste de ataque padrão (1d20 ' + formatSigned(counterMod) + ' ' + counterAttrMeta.abbr + ') com ' + counterProfile.nome + ' (' + counterProfile.formula + ', sem uso de habilidades).';
    if (els.reactSkipDesc) {
      els.reactSkipDesc.textContent = curReact > 0
        ? ('Recebe o golpe contra sua DEF (' + defEffective + ') e guarda sua Reação (' + curReact + '/' + maxReact + ') caso precise ainda neste turno.')
        : ('Recebe o golpe normalmente contra sua DEF (' + defEffective + ') (sem Reação disponível).');
    }

    if (specialBlock) {
      els.reactSpecialBlockWrap.hidden = false;
      els.chkUseSpecialBlock.checked = true;
      els.reactSpecialBlockText.textContent = 'Ao Bloquear, combinar também com ' + specialBlock.nome + ' (-' + specialBlock.formula + ' dano, ' + specialBlock.custoPE + ' PE)';
    } else {
      els.reactSpecialBlockWrap.hidden = true;
    }

    els.btnReactDodge.disabled = !canReact || !hasPers;
    els.btnReactDefend.disabled = !canReact;
    els.btnReactCounter.disabled = !canReact;
    els.reactionNoPipHint.hidden = canReact;
    if (!canReact) {
      els.reactionNoPipHint.textContent = defender.nome + ' não possui Reações restantes neste turno.';
    }

    els.modalDefenseReaction.hidden = false;
  }

  function resolveDefenseReaction(choice, silentAdvance, opts) {
    const ctx = pendingIncomingAttack;
    if (!ctx || ctx.targetIdsQueue.length === 0) return;

    const targetId = ctx.targetIdsQueue.shift();
    const attacker = getChar(ctx.attackerId);
    const defender = getChar(targetId);
    if (!attacker || !defender) {
      if (!silentAdvance) openNextReactionPopup();
      return;
    }

    let picked = choice || 'skip';
    if (picked !== 'skip' && (Number(defender.acoes.reacao) || 0) <= 0) {
      picked = 'skip';
    }
    if (picked === 'dodge' && !hasPersistenciaSkill(defender)) {
      picked = 'skip';
    }

    const atkMode = getEffectiveRollMode(attacker);
    const atkNetMod = ctx.baseMod - (atkMode.penalty || 0);
    const atkRes = DICE.rollD20(atkNetMod, {
      advantage: atkMode.advantage,
      disadvantage: atkMode.disadvantage,
      soulD4: ctx.usedSoulD4
    });
    const atkPenNote = atkMode.penalty > 0 ? (' [-' + atkMode.penalty + ']') : '';
    ctx.usedSoulD4 = false;
    consumeAfterRollConditions(attacker);

    const defBase = getEffectiveDefense(defender);
    const prof = getProficiencyBonus(defender);
    const defShown = (isPlayerView() && defender.tipo === 'enemy') ? '?' : defBase;
    let hit = false;
    let outcomeSummary = '';
    let diceDisplay = { label: ctx.label, total: atkRes.total, breakdown: atkRes.breakdown + atkPenNote, isNat20: atkRes.isNat20, isNat1: atkRes.isNat1 };
    let blockReduction = 0;

    if (picked === 'dodge') {
      defender.acoes.reacao -= 1;
      const dodgeDef = defBase + prof;
      hit = atkRes.isNat20 || (!atkRes.isNat1 && atkRes.total >= dodgeDef);
      const dodgeDefShown = (isPlayerView() && defender.tipo === 'enemy') ? '?' : dodgeDef;

      if (!hit) {
        playAbilityAnimation('inercia', defender.nome + ' Esquivou!');
        outcomeSummary = escapeHtml(defender.nome) + ' (DEF ' + dodgeDefShown + '): <strong>ESQUIVOU!</strong>';
        addLog('<strong>' + escapeHtml(defender.nome) + '</strong> usou <strong>Esquivar</strong> (+' + prof + ' Prof → DEF ' + dodgeDef + ') e desviou do ataque de <strong>' + escapeHtml(attacker.nome) + '</strong> (' + atkRes.total + ')!', 'turn');
      } else {
        outcomeSummary = escapeHtml(defender.nome) + ' (DEF ' + dodgeDefShown + '): <strong>ACERTO</strong>';
        addLog('<strong>' + escapeHtml(attacker.nome) + '</strong> (' + atkRes.total + ') acertou mesmo contra Esquivar de <strong>' + escapeHtml(defender.nome) + '</strong> (DEF ' + dodgeDef + ').', 'info');
      }
    } else if (picked === 'defend') {
      defender.acoes.reacao -= 1;
      hit = atkRes.isNat20 || (!atkRes.isNat1 && atkRes.total >= defBase);
      const allowSpecial = (opts && typeof opts.useSpecialBlock === 'boolean')
        ? opts.useSpecialBlock
        : (!els.reactSpecialBlockWrap.hidden && els.chkUseSpecialBlock && els.chkUseSpecialBlock.checked);
      const specialBlock = allowSpecial
        ? getDefenderBlockProfile(defender)
        : null;

      if (!hit) {
        playAbilityAnimation('escudo', defender.nome + ' Bloqueou!');
        outcomeSummary = escapeHtml(defender.nome) + ' (DEF ' + defShown + '): <strong>ERROU</strong> (Postura de Bloqueio)';
        addLog('<strong>' + escapeHtml(attacker.nome) + '</strong> errou (' + atkRes.total + ' vs DEF ' + defBase + ') contra <strong>' + escapeHtml(defender.nome) + '</strong> em Bloqueio.', 'info');
      } else {
        blockReduction = prof;
        let blockDescParts = ['+' + prof + ' Prof'];
        if (specialBlock) {
          if (specialBlock.custoPE > 0 && defender.espirito >= specialBlock.custoPE) {
            defender.espirito -= specialBlock.custoPE;
          }
          try {
            const specRoll = DICE.rollFormula(specialBlock.formula);
            blockReduction += Math.max(0, specRoll.total);
            blockDescParts.push('+' + specRoll.total + ' ' + specialBlock.nome);
          } catch (_err) {}
          playAbilityAnimation(specialBlock.animacao || 'escudo', specialBlock.nome);
        } else {
          playAbilityAnimation('escudo', defender.nome + ' Bloqueou!');
        }
        outcomeSummary = escapeHtml(defender.nome) + ': <strong>ACERTO BLOQUEADO</strong> (-' + blockReduction + ' dano)';
        addLog('<strong>' + escapeHtml(defender.nome) + '</strong> usou <strong>Bloquear</strong>: reduziu <strong>' + blockReduction + ' de dano</strong> (' + escapeHtml(blockDescParts.join(' ')) + ').', 'turn');
      }
    } else if (picked === 'counter') {
      defender.acoes.reacao -= 1;
      hit = atkRes.isNat20 || (!atkRes.isNat1 && atkRes.total >= defBase);

      if (hit) {
        outcomeSummary = escapeHtml(defender.nome) + ' (DEF ' + defShown + '): <strong>ACERTO</strong> (Sem abertura p/ Contra-ataque)';
        addLog('<strong>' + escapeHtml(attacker.nome) + '</strong> acertou (' + atkRes.total + ' vs DEF ' + defBase + '); <strong>' + escapeHtml(defender.nome) + '</strong> não conseguiu abrir espaço para Contra-atacar.', 'info');
      } else {
        const counterProfile = getDefenderCounterProfile(defender);
        const defMode = getEffectiveRollMode(defender);
        const cMod = getEffectiveAttr(defender, counterProfile.atributoAtaque) - (defMode.penalty || 0);
        const counterRes = DICE.rollD20(cMod, { advantage: defMode.advantage, disadvantage: defMode.disadvantage });
        consumeAfterRollConditions(defender);

        const atkDef = getEffectiveDefense(attacker);
        const counterHits = counterRes.isNat20 || (!counterRes.isNat1 && counterRes.total >= atkDef);

        diceDisplay = {
          label: 'Contra-ataque: ' + counterProfile.nome,
          total: counterRes.total,
          breakdown: 'Inimigo falhou (' + atkRes.total + ' vs DEF ' + defBase + ') • Revide: ' + counterRes.total + ' (' + counterRes.breakdown + ' vs DEF ' + atkDef + ')',
          isNat20: counterRes.isNat20,
          isNat1: counterRes.isNat1
        };

        if (counterHits) {
          let counterDmgTotal = 2;
          let counterBd = '2';
          try {
            const cDmg = DICE.rollFormula(counterProfile.formula || '1d4');
            counterDmgTotal = Math.max(1, cDmg.total);
            counterBd = cDmg.breakdown;
          } catch (_err) {}
          applyDirectDamageToTarget(defender, attacker, counterDmgTotal, 'Contra-ataque (' + counterProfile.nome + ')');
          outcomeSummary = escapeHtml(defender.nome) + ': <strong>CONTRA-ATACOU!</strong> (' + escapeHtml(attacker.nome) + ' falhou → revide ' + counterRes.total + ' = -' + counterDmgTotal + ' PV)';
          addLog('<strong>' + escapeHtml(attacker.nome) + '</strong> falhou (' + atkRes.total + ') e <strong>' + escapeHtml(defender.nome) + '</strong> acertou o <strong>Contra-ataque</strong> (' + counterRes.total + ' vs DEF ' + atkDef + ') com <strong>' + escapeHtml(counterProfile.nome) + '</strong> (' + escapeHtml(counterBd) + ')!', 'crit');
        } else {
          outcomeSummary = escapeHtml(defender.nome) + ': Inimigo falhou (' + atkRes.total + '), mas Contra-ataque (' + counterRes.total + ') errou DEF ' + atkDef;
          addLog('<strong>' + escapeHtml(attacker.nome) + '</strong> falhou (' + atkRes.total + '), e o <strong>Contra-ataque</strong> de <strong>' + escapeHtml(defender.nome) + '</strong> (' + counterRes.total + ' vs DEF ' + atkDef + ') errou.', 'info');
        }
      }
    } else {
      hit = atkRes.isNat20 || (!atkRes.isNat1 && atkRes.total >= defBase);
      const savedNote = (Number(defender.acoes.reacao) || 0) > 0 ? ' (Reação guardada)' : '';
      outcomeSummary = escapeHtml(defender.nome) + ' (DEF ' + defShown + '): ' + (hit ? '<strong>ACERTO</strong>' : 'Errou') + savedNote;
      addLog('<strong>' + escapeHtml(attacker.nome) + '</strong> atacou ' + escapeHtml(defender.nome) + ' (' + escapeHtml(ctx.label) + '): <strong>' + atkRes.total + '</strong> → ' + (hit ? 'ACERTO' : 'Errou') + savedNote, atkRes.isNat20 ? 'crit' : 'info');
    }

    playDiceAnimation(diceDisplay.label, diceDisplay.total, 20, diceDisplay.breakdown, {
      isNat20: diceDisplay.isNat20,
      isNat1: diceDisplay.isNat1
    });

    if (hit) {
      ctx.anyHit = true;
      if (atkRes.isNat20) {
        ctx.anyCrit = true;
        ctx.critTargetId = defender.id;
      }
      if (ctx.condicaoAplicada) {
        applyConditionPresetToTargets(ctx.condicaoAplicada, ctx.duracaoTurnos || 2, [defender]);
        addLog('<strong>' + escapeHtml(ctx.condicaoAplicada) + '</strong> aplicada em ' + escapeHtml(defender.nome) + '.', 'info');
      }
      if (ctx.formula) {
        try {
          const dmgRoll = DICE.rollFormula(ctx.formula);
          const isHeal = ctx.tipoEfeito === 'cura';
          const netBeforeProt = Math.max(0, dmgRoll.total - blockReduction);
          const bdFull = dmgRoll.breakdown + (blockReduction > 0 ? (' - ' + blockReduction + ' (Defesa)') : '');

          if (state.autoApplyDamage) {
            if (isHeal) {
              const before = defender.vida;
              defender.vida = Math.min(defender.vidaMax, defender.vida + dmgRoll.total);
              const gained = defender.vida - before;
              queueFloatingNumber(defender.id, '+' + gained, 'heal');
              clearTimeout(fxDeferTimer);
              fxDeferTimer = setTimeout(function () { playEffect3D('heal', gained || dmgRoll.total, defender.nome); }, 950);
              outcomeSummary += ' — Cura: <strong>+' + gained + '</strong>';
            } else {
              const redInfo = getTargetDamageReduction(defender, ctx.damageType || 'fisico');
              const finalDmg = Math.max(0, netBeforeProt - redInfo.total);
              const before = defender.vida;
              defender.vida = Math.max(0, defender.vida - finalDmg);
              queueFloatingNumber(defender.id, '-' + finalDmg, 'dmg');
              clearTimeout(fxDeferTimer);
              fxDeferTimer = setTimeout(function () { playEffect3D('fire', finalDmg, defender.nome); }, 950);
              const resNotes = [];
              if (redInfo.condRed > 0) resNotes.push('-' + redInfo.condRed + ' Protegido');
              if (redInfo.physRed > 0) resNotes.push('-' + redInfo.physRed + ' Pele Grossa');
              const resText = resNotes.length ? (' (' + resNotes.join(', ') + ')') : '';
              addLog('<strong>' + escapeHtml(defender.nome) + '</strong> sofreu <strong>-' + finalDmg + ' de dano</strong> (' + before + ' → ' + defender.vida + ' PV)' + escapeHtml(resText) + '.', 'damage');
              outcomeSummary += ' — Dano: <strong>' + finalDmg + '</strong> (' + escapeHtml(bdFull + resText) + ')';
            }
          } else {
            state.pendingDamage = {
              attackerId: attacker.id,
              attackerName: attacker.nome,
              targetId: defender.id,
              targetIds: [defender.id],
              formula: ctx.formula,
              damageType: ctx.damageType || 'fisico',
              total: netBeforeProt,
              breakdown: bdFull
            };
          }
        } catch (err) {
          showToast(err.message, true);
        }
      }
    }

    ctx.summaries.push(outcomeSummary);
    ctx.lastAttackerRoll = atkRes.total;

    state.lastAttack = {
      attackerId: attacker.id,
      attackerName: attacker.nome,
      targetId: defender.id,
      total: atkRes.total,
      breakdown: atkRes.breakdown,
      hit: ctx.anyHit,
      isNat20: atkRes.isNat20,
      summaryHtml: '<strong>' + (atkRes.isNat20 && hit ? 'CRÍTICO [20 NATURAL]!' : (ctx.anyHit ? 'ATAQUE RESOLVIDO' : 'ATAQUE EVITADO')) + '</strong> — ' +
        escapeHtml(attacker.nome) + ' (' + escapeHtml(ctx.label) + ': <strong>' + atkRes.total + '</strong>) → ' + ctx.summaries.join(' | ')
    };

    if (ctx.anyCrit && ctx.critTargetId && ctx.targetIdsQueue.length === 0) {
      const critT = getChar(ctx.critTargetId);
      if (critT) openCriticalModal(attacker, critT);
    }

    saveState();
    renderAll();

    if (!silentAdvance) {
      openNextReactionPopup();
    }
  }

  function rollAttack(customAttrKey, customLabel, opts) {
    const options = opts || {};
    const attacker = getSelectedChar();
    const targets = getTargets();
    if (!attacker || targets.length === 0) {
      showToast('Selecione ao menos um alvo primeiro.', true);
      return null;
    }

    const actionType = els.combatActionType ? els.combatActionType.value : 'principal';
    if (!options.skipActionCheck && !customLabel && els.chkSpendAction.checked && !spendActionCost(attacker, actionType)) {
      return null;
    }

    let baseMod = 0;
    let label = customLabel || 'Ataque';
    let attrKey = customAttrKey || 'acuidade';
    if (customAttrKey) {
      baseMod = getEffectiveAttr(attacker, customAttrKey);
    } else {
      const selVal = (els.attackBonusSelect && els.attackBonusSelect.value) || 'attr:acuidade';
      if (selVal.startsWith('attr:')) {
        attrKey = selVal.slice(5);
        baseMod = getEffectiveAttr(attacker, attrKey);
        label = 'Ataque (' + attrKey + ')';
      } else if (selVal.startsWith('skill:')) {
        const sk = selVal.slice(6);
        attrKey = getSkillAttributeKey(sk);
        baseMod = getEffectiveAttr(attacker, attrKey);
        label = 'Ataque (' + sk + ')';
      }
    }
    const extraCustom = (els.attackCustomMod && !customLabel) ? (parseInt(els.attackCustomMod.value, 10) || 0) : 0;

    if (!options.bypassReaction && state.reactionPopupEnabled) {
      const queued = queueAttackWithReactions({
        attackerId: attacker.id,
        targets: targets,
        label: label,
        attrKey: attrKey,
        baseMod: baseMod + extraCustom,
        formula: '',
        tipoEfeito: 'dano',
        condicaoAplicada: '',
        duracaoTurnos: 2,
        animacao: 'corte'
      });
      if (queued.queued) return { queued: true, hit: true };
    }

    let usedSoul = false;
    if (state.useSoulD4) {
      if (attacker.alma > 0) { attacker.alma -= 1; usedSoul = true; }
      state.useSoulD4 = false;
    }

    const effMode = getEffectiveRollMode(attacker);
    const totalMod = baseMod + extraCustom - (effMode.penalty || 0);
    const res = DICE.rollD20(totalMod, {
      advantage: effMode.advantage,
      disadvantage: effMode.disadvantage,
      soulD4: usedSoul
    });
    const penNote = effMode.penalty > 0 ? (' [-' + effMode.penalty + ']') : '';
    consumeAfterRollConditions(attacker);

    playDiceAnimation(label, res.total, 20, res.breakdown + penNote, { isNat20: res.isNat20, isNat1: res.isNat1 });

    const outcomes = targets.map(function (t) {
      const def = getEffectiveDefense(t);
      return { target: t, def: def, hit: res.isNat20 || (!res.isNat1 && res.total >= def) };
    });
    const anyHit = outcomes.some(function (o) { return o.hit; });
    const summaryParts = outcomes.map(function (o) {
      const defShown = (isPlayerView() && o.target.tipo === 'enemy') ? '?' : o.def;
      return escapeHtml(o.target.nome) + ' (DEF ' + defShown + '): ' + (o.hit ? '<strong>ACERTO</strong>' : 'Errou');
    });

    state.lastAttack = {
      attackerId: attacker.id,
      attackerName: attacker.nome,
      targetId: targets[0].id,
      total: res.total,
      breakdown: res.breakdown,
      hit: anyHit,
      isNat20: res.isNat20,
      summaryHtml: '<strong>' + (res.isNat20 ? 'CRÍTICO [20 NATURAL]!' : (anyHit ? 'ACERTO!' : 'ERROU')) + '</strong> — ' +
        escapeHtml(attacker.nome) + ' rolou <strong>' + res.total + '</strong> → ' + summaryParts.join(' | ')
    };

    addLog('<strong>' + escapeHtml(attacker.nome) + '</strong> atacou (' + escapeHtml(label) + '): <strong>' + res.total + '</strong> → ' + summaryParts.join(' | '), res.isNat20 ? 'crit' : 'info');
    if (res.isNat20) openCriticalModal(attacker, targets[0]);

    saveState();
    renderAll();
    return { hit: anyHit, isNat20: res.isNat20, outcomes: outcomes };
  }

  function hasAvailableDefensiveReaction(target) {
    if (!target || target.acoes.reacao <= 0) return false;
    return (target.habilidades || []).some(function (h) {
      return h.isDefensiveReaction && h.formula && target.espirito >= (h.custoPE || 0);
    });
  }

  function rollDamage(overrideFormula, effectKind, opts) {
    const options = opts || {};
    const attacker = getSelectedChar();
    const targets = getTargets();
    if (!attacker || targets.length === 0) return null;
    const formula = (overrideFormula || (els.damageFormulaInput ? els.damageFormulaInput.value : '') || '').trim();
    try {
      const res = DICE.rollFormula(formula);
      pendingReactionReduced = false;
      const isHeal = effectKind === 'cura';
      state.pendingDamage = {
        attackerId: attacker.id,
        attackerName: attacker.nome,
        targetId: targets[0].id,
        targetIds: targets.map(function (t) { return t.id; }),
        formula: formula,
        damageType: options.damageType || 'fisico',
        total: Math.max(0, res.total),
        breakdown: res.breakdown
      };

      if (!options.skipDiceOverlay) {
        playDiceAnimation(isHeal ? 'Cura (' + formula + ')' : 'Dano (' + formula + ')', res.total, res.primaryDieSides || 6, res.breakdown, { percentile: res.percentile });
      }
      addLog('<strong>' + escapeHtml(attacker.nome) + '</strong> rolou ' + (isHeal ? 'cura' : 'dano') + ' (<code>' + escapeHtml(formula) + '</code>): <strong>' + res.total + '</strong>', isHeal ? 'heal' : 'damage');

      const singleTargetWithReaction = !isHeal && targets.length === 1 && hasAvailableDefensiveReaction(targets[0]);
      if (state.autoApplyDamage && !singleTargetWithReaction) {
        applyPendingDamage(isHeal, options);
        return { total: res.total, breakdown: res.breakdown, applied: true, isHeal: isHeal };
      }
      if (singleTargetWithReaction && state.autoApplyDamage) {
        showToast(targets[0].nome + ' tem Reação disponível!');
      }

      saveState();
      renderAll();
      return { total: res.total, breakdown: res.breakdown, applied: false, isHeal: isHeal };
    } catch (err) {
      showToast(err.message, true);
      return null;
    }
  }

  function triggerTargetReaction(target, reactionAbility) {
    if (!state.pendingDamage || pendingReactionReduced) return;
    const peCost = Number(reactionAbility.custoPE) || 0;
    if (target.acoes.reacao <= 0 || target.espirito < peCost) return;
    try {
      const red = DICE.rollFormula(reactionAbility.formula || '1d4+1');
      target.acoes.reacao -= 1;
      target.espirito = Math.max(0, target.espirito - peCost);
      pendingReactionReduced = true;
      const before = state.pendingDamage.total;
      const after = Math.max(0, before - Math.max(0, red.total));
      state.pendingDamage.total = after;
      state.pendingDamage.breakdown += ' - ' + red.total + ' (' + reactionAbility.nome + ')';

      playAbilityAnimation(reactionAbility.animacao || 'escudo', reactionAbility.nome);
      addLog('<strong>' + escapeHtml(target.nome) + '</strong> reagiu com <strong>' + escapeHtml(reactionAbility.nome) + '</strong>: reduziu <strong>' + red.total + '</strong> (' + before + ' → <strong>' + after + '</strong>).', 'turn');
      saveState();
      renderAll();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function applyPendingDamage(isHeal, opts) {
    const options = opts || {};
    if (!state.pendingDamage) return;
    const ids = (state.pendingDamage.targetIds && state.pendingDamage.targetIds.length)
      ? state.pendingDamage.targetIds
      : [state.pendingDamage.targetId];
    const targets = ids.map(getChar).filter(Boolean);
    if (targets.length === 0) return;

    const baseAmount = Math.max(0, state.pendingDamage.total);
    const dmgType = state.pendingDamage.damageType || 'fisico';
    let lastShownAmount = 0;
    targets.forEach(function (target) {
      if (isHeal) {
        const before = target.vida;
        target.vida = Math.min(target.vidaMax, target.vida + baseAmount);
        const gained = target.vida - before;
        lastShownAmount = gained || baseAmount;
        queueFloatingNumber(target.id, '+' + gained, 'heal');
        addLog('<strong>' + escapeHtml(target.nome) + '</strong> recuperou <strong>+' + gained + ' PV</strong>.', 'heal');
      } else {
        const redInfo = getTargetDamageReduction(target, dmgType);
        const finalDmg = Math.max(0, baseAmount - redInfo.total);
        lastShownAmount = finalDmg;
        const before = target.vida;
        target.vida = Math.max(0, target.vida - finalDmg);
        queueFloatingNumber(target.id, '-' + finalDmg, 'dmg');
        const resNotes = [];
        if (redInfo.condRed > 0) resNotes.push('-' + redInfo.condRed + ' Protegido');
        if (redInfo.physRed > 0) resNotes.push('-' + redInfo.physRed + ' Pele Grossa');
        const resText = resNotes.length ? (' (' + resNotes.join(', ') + ')') : '';
        addLog('<strong>' + escapeHtml(target.nome) + '</strong> sofreu <strong>-' + finalDmg + ' de dano</strong> (' + before + ' → ' + target.vida + ' PV)' + escapeHtml(resText) + '.', 'damage');
      }
    });

    const targetNames = targets.map(function (t) { return t.nome; }).join(', ');
    if (options.deferFxMs && options.deferFxMs > 0) {
      clearTimeout(fxDeferTimer);
      fxDeferTimer = setTimeout(function () {
        playEffect3D(isHeal ? 'heal' : 'fire', lastShownAmount, targetNames);
      }, options.deferFxMs);
    } else {
      playEffect3D(isHeal ? 'heal' : 'fire', lastShownAmount, targetNames);
    }

    state.pendingDamage = null;
    pendingReactionReduced = false;
    saveState();
    renderAll();
  }

  function applyConditionPresetToTargets(condName, duration, targets) {
    if (!condName || !targets || targets.length === 0) return;
    const preset = DATA.CONDICOES_PRESETS.find(function (p) { return p.nome === condName; }) || {
      nome: condName, cor: '#64748b', tipo: 'negativa', turnosPadrao: duration || 2
    };
    const dur = Math.max(1, Number(duration) || preset.turnosPadrao || 2);
    targets.forEach(function (t) {
      if (preset.stackable) {
        const existing = t.condicoes.find(function (c) { return c.nome === preset.nome; });
        if (existing) {
          existing.stacks = Math.min(preset.maxStacks || 3, (Number(existing.stacks) || 1) + 1);
          existing.turnos = Math.max(existing.turnos || 1, dur);
          return;
        }
      }
      t.condicoes.push({
        id: uid('cond'),
        nome: preset.nome,
        cor: preset.cor,
        tipo: preset.tipo,
        icone: preset.icone || 'star',
        dotFormula: preset.dotFormula || '',
        rollEffect: preset.rollEffect || '',
        rollPenalty: preset.rollPenalty || 0,
        consumeOnRoll: Boolean(preset.consumeOnRoll),
        stackable: Boolean(preset.stackable),
        maxStacks: preset.maxStacks || 0,
        stacks: preset.stackable ? 1 : 0,
        damageReduction: preset.damageReduction || 0,
        blocksActions: Boolean(preset.blocksActions),
        turnos: dur,
        detalhe: ''
      });
    });
  }

  function applyDirectDamageToTarget(attacker, target, amount, label, opts) {
    if (!target) return;
    const dtype = (opts && opts.damageType) || 'fisico';
    const redInfo = getTargetDamageReduction(target, dtype);
    const finalDmg = Math.max(0, Math.round(amount) - redInfo.total);
    const before = target.vida;
    target.vida = Math.max(0, target.vida - finalDmg);
    queueFloatingNumber(target.id, '-' + finalDmg, 'dmg');
    playEffect3D('fire', finalDmg, target.nome);
    const resNotes = [];
    if (redInfo.condRed > 0) resNotes.push('-' + redInfo.condRed + ' Protegido');
    if (redInfo.physRed > 0) resNotes.push('-' + redInfo.physRed + ' Pele Grossa');
    const resText = resNotes.length ? (' (' + resNotes.join(', ') + ')') : '';
    addLog('<strong>' + escapeHtml(attacker.nome) + '</strong> usou <strong>' + escapeHtml(label) + '</strong>: <strong>-' + finalDmg + ' PV</strong> em ' + escapeHtml(target.nome) + ' (' + before + ' → ' + target.vida + ' PV)' + escapeHtml(resText) + '.', 'damage');
  }

  function clearGolpeIminenteCondition(targets) {
    (targets || []).forEach(function (t) {
      if (!t || !Array.isArray(t.condicoes)) return;
      t.condicoes = t.condicoes.filter(function (c) {
        return c.nome !== 'Golpe Iminente (Próx. Turno)';
      });
    });
  }

  function triggerDelayedAttack(delayedId) {
    if (!Array.isArray(state.delayedAttacks)) return;
    const idx = state.delayedAttacks.findIndex(function (d) { return d.id === delayedId; });
    if (idx < 0) return;
    const entry = state.delayedAttacks[idx];
    const attacker = getChar(entry.attackerId);

    let inRangeIds = [];
    if (els.delayedAttackBanner) {
      const checks = Array.from(els.delayedAttackBanner.querySelectorAll('[data-delayed-target^="' + delayedId + ':"]'));
      if (checks.length > 0) {
        inRangeIds = checks
          .filter(function (chk) { return chk.checked; })
          .map(function (chk) { return chk.dataset.delayedTarget.split(':')[1]; });
      } else {
        inRangeIds = (entry.targetIds || []).slice();
      }
    } else {
      inRangeIds = (entry.targetIds || []).slice();
    }

    const origTargets = (entry.targetIds || []).map(getChar).filter(Boolean);
    clearGolpeIminenteCondition(origTargets);
    state.delayedAttacks.splice(idx, 1);

    const remainingTargets = inRangeIds.map(getChar).filter(function (t) { return t && t.vida > 0; });
    if (!attacker || remainingTargets.length === 0) {
      addLog('<strong>' + escapeHtml(entry.attackerName || 'Glong') + '</strong> descarregou <strong>' + escapeHtml(entry.label) + '</strong>, mas nenhum alvo permaneceu no alcance!', 'info');
      showToast('Todos os alvos saíram do alcance antes do impacto!');
      saveState();
      renderAll();
      return;
    }

    if (entry.formula && els.damageFormulaInput) {
      els.damageFormulaInput.value = entry.formula;
    }
    addLog('<strong>' + escapeHtml(attacker.nome) + '</strong> descarregou o golpe lento <strong>' + escapeHtml(entry.label) + '</strong> em ' + remainingTargets.map(function (t) { return escapeHtml(t.nome); }).join(', ') + '!', 'turn');
    queueAttackWithReactions({
      attackerId: attacker.id,
      targets: remainingTargets,
      label: entry.label,
      attrKey: entry.attrKey || 'fisico',
      baseMod: Number(entry.baseMod) || getEffectiveAttr(attacker, entry.attrKey || 'fisico'),
      formula: entry.formula || '',
      tipoEfeito: entry.tipoEfeito || 'dano',
      damageType: entry.damageType || 'fisico',
      condicaoAplicada: entry.condicaoAplicada || '',
      duracaoTurnos: entry.duracaoTurnos || 2,
      animacao: entry.animacao || 'corte'
    });
  }

  function cancelDelayedAttack(delayedId) {
    if (!Array.isArray(state.delayedAttacks)) return;
    const idx = state.delayedAttacks.findIndex(function (d) { return d.id === delayedId; });
    if (idx < 0) return;
    const entry = state.delayedAttacks[idx];
    const origTargets = (entry.targetIds || []).map(getChar).filter(Boolean);
    clearGolpeIminenteCondition(origTargets);
    state.delayedAttacks.splice(idx, 1);
    addLog('<strong>' + escapeHtml(entry.label) + '</strong> de <strong>' + escapeHtml(entry.attackerName || 'Glong') + '</strong> foi cancelado (alvos fora do alcance).', 'info');
    showToast('Golpe lento cancelado (alvos saíram do alcance).');
    saveState();
    renderAll();
  }

  function useAbility(abilityId) {
    const char = getSelectedChar();
    const targets = getTargets();
    if (!char) return;
    const hab = getSelectableAbilities(char).find(function (h) { return h.id === abilityId; });
    if (!hab) return;

    if (hab.isPassive) {
      showToast(hab.nome + ' é uma habilidade passiva ativa automaticamente.', false);
      return;
    }

    if (isMundano(char) && hab.categoria === 'Arte Secreta') {
      showToast('Personagens Mundano não possuem Arte Secreta.', true);
      return;
    }

    const needsTarget = Boolean(hab.requerAtaque || hab.specialMechanic === 'escarnecer' || hab.specialMechanic === 'zombar_do_rei' || (hab.tipoEfeito !== 'reducao' && !hab.isExtendEffect && (hab.formula || hab.condicaoAplicada)));
    if (needsTarget && targets.length === 0) {
      showToast('Selecione ao menos um alvo antes de executar.', true);
      return;
    }

    const primaryTarget = targets[0] || null;
    const peCost = getEffectiveAbilityPeCost(char, hab, targets);
    const almaCost = Number(hab.custoAlma) || 0;

    if (hab.specialMechanic === 'zombar_do_rei') {
      const zInfo = getTargetZombarMarks(primaryTarget);
      if (!primaryTarget || zInfo.stacks <= 0) {
        showToast('O alvo não possui Marcas de Zombaria.', true);
        return;
      }
    }

    if (hab.grupoCarga === 'manobras' && typeof char.manobras === 'number' && char.manobras <= 0) {
      showToast('Sem Manobras de Combate restantes (5x por descanso curto).', true);
      return;
    }

    if (char.alma < almaCost) { showToast('Pontos de Alma insuficientes.', true); return; }
    if (char.espirito < peCost) { showToast('Espírito insuficiente (' + peCost + ' PE).', true); return; }
    if (els.chkSpendAction.checked && hab.acao && hab.acao !== 'livre' && hab.acao !== 'movimento' && !spendActionCost(char, hab.acao)) return;

    char.espirito -= peCost;
    char.alma -= almaCost;
    if (hab.grupoCarga === 'manobras' && typeof char.manobras === 'number') {
      char.manobras = Math.max(0, char.manobras - 1);
    }
    if (!hab.isExtendEffect) {
      char.lastAbilityPeCost = peCost;
    }
    playAbilityAnimation(hab.animacao || 'arcano', hab.nome);

    // Special Mechanic 1: Lilith - Escarnecer (Técnica Menor)
    if (hab.specialMechanic === 'escarnecer') {
      applyConditionPresetToTargets('Marca de Zombaria', 5, targets);
      targets.forEach(function (t) {
        const m = getTargetZombarMarks(t).stacks;
        const tierMsg = m === 1 ? '-1 em testes' : (m === 2 ? '-2 em testes' : '-1 dado (Desvantagem)');
        addLog('<strong>' + escapeHtml(char.nome) + '</strong> escarneceu de <strong>' + escapeHtml(t.nome) + '</strong> (' + m + '/3 marcas: ' + tierMsg + ').', 'info');
      });
      saveState();
      renderAll();
      return;
    }

    // Special Mechanic 2: Lilith - Zombar do Rei (Técnica Maior)
    if (hab.specialMechanic === 'zombar_do_rei') {
      const marks = getTargetZombarMarks(primaryTarget).stacks;
      primaryTarget.condicoes = primaryTarget.condicoes.filter(function (c) { return c.nome !== 'Marca de Zombaria'; });
      if (marks === 1) {
        applyDirectDamageToTarget(char, primaryTarget, 2, hab.nome + ' (1 Marca)', { damageType: 'psiquico' });
      } else if (marks === 2) {
        const dmg2 = Math.max(1, getEffectiveAttr(char, 'presenca'));
        applyDirectDamageToTarget(char, primaryTarget, dmg2, hab.nome + ' (2 Marcas • Pre)', { damageType: 'psiquico' });
      } else if (state.zombarReiMode === 'menos10') {
        applyConditionPresetToTargets('Caos (-10 na Ação)', 1, [primaryTarget]);
        addLog('<strong>' + escapeHtml(char.nome) + '</strong> consumiu 3 marcas com <strong>' + escapeHtml(hab.nome) + '</strong>: <strong>' + escapeHtml(primaryTarget.nome) + '</strong> recebeu <strong>-10 na próxima ação</strong>!', 'crit');
      } else {
        const dmg3 = Math.max(1, getEffectiveAttr(char, 'presenca') + (char.nivelAlma || 1));
        applyDirectDamageToTarget(char, primaryTarget, dmg3, hab.nome + ' (3 Marcas • Pre+Nível)', { damageType: 'psiquico' });
      }
      saveState();
      renderAll();
      return;
    }

    // Special Mechanic 3: Kalcharo - Lenhador (Dobrar Dano em Objeto)
    if (hab.specialMechanic === 'lenhador_dobrar') {
      if (state.pendingDamage) {
        const prev = state.pendingDamage.total;
        state.pendingDamage.total = prev * 2;
        state.pendingDamage.breakdown += ' ×2 (Lenhador)';
        addLog('<strong>' + escapeHtml(char.nome) + '</strong> usou <strong>Lenhador</strong>: dano em objeto dobrado (' + prev + ' → <strong>' + state.pendingDamage.total + '</strong>).', 'damage');
        saveState();
        renderAll();
        return;
      }
    }

    if (hab.requerAtaque) {
      if (hab.formula && els.damageFormulaInput) {
        els.damageFormulaInput.value = hab.formula;
      }
      if (hab.delayedTelegraph || char.movimentosLentos) {
        if (!Array.isArray(state.delayedAttacks)) state.delayedAttacks = [];
        state.delayedAttacks.push({
          id: uid('delay'),
          attackerId: char.id,
          attackerName: char.nome,
          label: hab.nome,
          attrKey: hab.atributoAtaque || 'fisico',
          baseMod: getEffectiveAttr(char, hab.atributoAtaque || 'fisico'),
          formula: hab.formula || '',
          tipoEfeito: hab.tipoEfeito || 'dano',
          damageType: hab.damageType || 'fisico',
          condicaoAplicada: hab.condicaoAplicada || '',
          duracaoTurnos: hab.duracaoTurnos || 2,
          animacao: hab.animacao || 'corte',
          targetIds: targets.map(function (t) { return t.id; }),
          roundCreated: state.round
        });
        applyConditionPresetToTargets('Golpe Iminente (Próx. Turno)', 1, targets);
        addLog(
          '<strong>' + escapeHtml(char.nome) + '</strong> preparou <strong>' + escapeHtml(hab.nome) + '</strong> (Movimentos Lentos)! O impacto chegará no próximo turno em ' +
          targets.map(function (t) { return escapeHtml(t.nome); }).join(', ') + ' caso permaneçam no alcance.',
          'turn'
        );
        showToast(char.nome + ' preparou ' + hab.nome + ' — chega no próximo turno!', true);
        saveState();
        renderAll();
        return;
      }
      queueAttackWithReactions({
        attackerId: char.id,
        targets: targets,
        label: hab.nome,
        attrKey: hab.atributoAtaque || 'acuidade',
        baseMod: getEffectiveAttr(char, hab.atributoAtaque || 'acuidade'),
        formula: hab.formula || '',
        tipoEfeito: hab.tipoEfeito || 'dano',
        damageType: hab.damageType || 'fisico',
        condicaoAplicada: hab.condicaoAplicada || '',
        duracaoTurnos: hab.duracaoTurnos || 2,
        animacao: hab.animacao || 'corte'
      });
      return;
    }

    if (hab.isExtendEffect) {
      const recipient = targets.find(function (t) { return t.condicoes && t.condicoes.length > 0; }) || char;
      if (recipient.condicoes && recipient.condicoes.length > 0) {
        recipient.condicoes[recipient.condicoes.length - 1].turnos += 1;
        addLog('<strong>' + escapeHtml(char.nome) + '</strong> usou <strong>' + escapeHtml(hab.nome) + '</strong> (' + peCost + ' PE): +1 turno aplicado em ' + escapeHtml(recipient.nome) + '.', 'turn');
      } else {
        showToast('Nenhuma condição ativa para prolongar.', true);
      }
      saveState();
      renderAll();
      return;
    }

    if (hab.condicaoAplicada && targets.length > 0) {
      applyConditionPresetToTargets(hab.condicaoAplicada, hab.duracaoTurnos || 2, targets);
      addLog('<strong>' + escapeHtml(hab.condicaoAplicada) + '</strong> aplicada em ' + targets.map(function (t) { return escapeHtml(t.nome); }).join(', ') + '.', 'info');
    }

    if (hab.formula) {
      if (els.damageFormulaInput) els.damageFormulaInput.value = hab.formula;
      if (hab.tipoEfeito === 'cura_pe') {
        const res = DICE.rollFormula(hab.formula);
        (targets.length ? targets : [char]).forEach(function (t) {
          const before = t.espirito;
          t.espirito = Math.min(t.espiritoMax, t.espirito + res.total);
          queueFloatingNumber(t.id, '+' + (t.espirito - before) + ' PE', 'pe');
        });
        playDiceAnimation(hab.nome, res.total, res.primaryDieSides || 6, res.breakdown, {});
      } else {
        const dmgRes = rollDamage(hab.formula, hab.tipoEfeito === 'cura' ? 'cura' : 'dano', {
          skipDiceOverlay: Boolean(hab.requerAtaque),
          deferFxMs: hab.requerAtaque ? 1100 : 0,
          damageType: hab.damageType || 'fisico'
        });
        if (hab.requerAtaque && dmgRes && state.lastAttack) {
          const effectWord = dmgRes.isHeal ? 'Cura' : 'Dano';
          state.lastAttack.summaryHtml += ' — <strong>' + effectWord + ': ' + dmgRes.total + '</strong> (' + escapeHtml(dmgRes.breakdown) + ')';
          saveState();
          renderAll();
        }
        return;
      }
    } else {
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> usou <strong>' + escapeHtml(hab.nome) + '</strong>.', 'info');
    }

    saveState();
    renderAll();
  }

  function useAlmaAction(usoId) {
    const char = getSelectedChar();
    if (!char) return;
    const uso = DATA.ALMA_USOS.find(function (u) { return u.id === usoId; });
    if (!uso || char.alma < 1) return;
    if (uso.tipo === 'cura_espirito' && isMundano(char)) {
      showToast('Mundano não pode recuperar Espírito por Alma!', true);
      return;
    }
    if (uso.tipo === 'bonus_d4') {
      state.useSoulD4 = true;
      showToast('+1d4 de Alma armado!');
      renderAll();
      return;
    }

    char.alma -= 1;
    if (uso.tipo === 'cura_vida') {
      const r = DICE.rollFormula('1d8');
      const before = char.vida;
      char.vida = Math.min(char.vidaMax, char.vida + r.total);
      const gained = char.vida - before;
      queueFloatingNumber(char.id, '+' + gained, 'heal');
      playDiceAnimation('Alma: Vitalidade', r.total, 8, r.breakdown, {});
      playEffect3D('heal', gained || r.total, char.nome);
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> recuperou <strong>+' + gained + ' PV</strong> com Alma.', 'alma');
    } else if (uso.tipo === 'cura_espirito') {
      const r = DICE.rollFormula('1d8');
      const before = char.espirito;
      char.espirito = Math.min(char.espiritoMax, char.espirito + r.total);
      queueFloatingNumber(char.id, '+' + (char.espirito - before) + ' PE', 'pe');
      playDiceAnimation('Alma: Espírito', r.total, 8, r.breakdown, {});
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> recuperou <strong>+' + (char.espirito - before) + ' PE</strong> com Alma.', 'alma');
    } else if (uso.tipo === 'limpar_condicao') {
      const idx = (char.condicoes || []).findIndex(function (c) { return c.tipo !== 'positiva'; });
      if (idx >= 0) char.condicoes.splice(idx, 1);
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> interrompeu condição negativa com Alma.', 'alma');
    } else {
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> gastou 1 Alma: ' + escapeHtml(uso.titulo), 'alma');
    }
    saveState();
    renderAll();
  }

  function toggleEquipItem(char, itemId) {
    if (!char || !Array.isArray(char.inventario)) return;
    const item = char.inventario.find(function (it) { return it.id === itemId; });
    if (!item) return;
    const equipable = item.tipo === 'arma' || item.tipo === 'armadura' || item.tipo === 'escudo' || item.tipo === 'acessorio';
    if (!equipable) return;

    const nextEquipped = !item.equipado;
    if (nextEquipped) {
      char.inventario.forEach(function (other) {
        if (other.id !== item.id && other.tipo === item.tipo && other.equipado) {
          other.equipado = false;
        }
      });
    }
    item.equipado = nextEquipped;
    addLog(
      '<strong>' + escapeHtml(char.nome) + '</strong> ' + (nextEquipped ? 'equipou' : 'desequipou') +
      ' <strong>' + escapeHtml(item.nome) + '</strong> (DEF ' + getEffectiveDefense(char) + ').',
      'info'
    );
    showToast(item.nome + (nextEquipped ? ' equipado!' : ' desequipado!'));
    saveState();
    renderAll();
  }

  function useInventoryItem(char, itemId) {
    if (!char || !Array.isArray(char.inventario)) return;
    const item = char.inventario.find(function (it) { return it.id === itemId; });
    if (!item) return;

    if (item.tipo === 'arma' && item.equipado && item.formula) {
      selectAbility('equip:' + item.id);
      showToast(item.nome + ' selecionado no painel de combate!');
      return;
    }

    if (item.tipo !== 'consumivel') {
      showToast(item.nome + ': item guardado na mochila.');
      return;
    }

    const targets = getTargets();
    const alliedTarget = targets.length === 1 && targets[0].tipo !== 'enemy' ? targets[0] : char;

    if (item.tipoEfeito === 'cura' && item.formula) {
      const r = DICE.rollFormula(item.formula);
      const before = alliedTarget.vida;
      alliedTarget.vida = Math.min(alliedTarget.vidaMax, alliedTarget.vida + r.total);
      const gained = alliedTarget.vida - before;
      queueFloatingNumber(alliedTarget.id, '+' + gained, 'heal');
      playDiceAnimation(item.nome, r.total, r.primaryDieSides || 8, r.breakdown, {});
      playEffect3D('heal', gained || r.total, alliedTarget.nome);
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> usou <strong>' + escapeHtml(item.nome) + '</strong> em <strong>' + escapeHtml(alliedTarget.nome) + '</strong>: <strong>+' + gained + ' PV</strong> (' + escapeHtml(r.breakdown) + ').', 'heal');
    } else if (item.tipoEfeito === 'cura_pe' && item.formula) {
      const r = DICE.rollFormula(item.formula);
      const before = alliedTarget.espirito;
      alliedTarget.espirito = Math.min(alliedTarget.espiritoMax, alliedTarget.espirito + r.total);
      const gained = alliedTarget.espirito - before;
      queueFloatingNumber(alliedTarget.id, '+' + gained + ' PE', 'pe');
      playDiceAnimation(item.nome, r.total, r.primaryDieSides || 6, r.breakdown, {});
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> usou <strong>' + escapeHtml(item.nome) + '</strong>: <strong>+' + gained + ' PE</strong> (' + escapeHtml(r.breakdown) + ').', 'turn');
    } else if (item.tipoEfeito === 'limpar') {
      const idx = (alliedTarget.condicoes || []).findIndex(function (c) { return c.tipo !== 'positiva'; });
      if (idx >= 0) {
        const removed = alliedTarget.condicoes.splice(idx, 1)[0];
        addLog('<strong>' + escapeHtml(char.nome) + '</strong> usou <strong>' + escapeHtml(item.nome) + '</strong> e removeu <strong>' + escapeHtml(removed.nome) + '</strong> de ' + escapeHtml(alliedTarget.nome) + '.', 'heal');
      } else {
        addLog('<strong>' + escapeHtml(char.nome) + '</strong> usou <strong>' + escapeHtml(item.nome) + '</strong>.', 'info');
      }
      playAbilityAnimation('cura', item.nome);
    } else {
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> usou <strong>' + escapeHtml(item.nome) + '</strong>.', 'info');
    }

    item.quantidade = (Number(item.quantidade) || 1) - 1;
    if (item.quantidade <= 0) {
      char.inventario = char.inventario.filter(function (x) { return x.id !== item.id; });
    }
    saveState();
    renderAll();
  }

  // ---------- POPCORN INITIATIVE ----------
  function rollAllInitiative() {
    if (state.characters.length === 0) return;
    state.round = 1;
    let best = null;
    state.characters.forEach(function (c) {
      const mod = Math.max(getEffectiveAttr(c, 'acuidade'), getEffectiveAttr(c, 'impulso'));
      c.iniciativa = DICE.rollD20(mod, {}).total;
      c.jaAgiu = false;
      c.acoes.principal = c.acoes.principalMax;
      c.acoes.bonus = c.acoes.bonusMax;
      c.acoes.reacao = c.acoes.reacaoMax;
      if (!best || c.iniciativa > best.iniciativa) best = c;
    });

    if (best) {
      state.activeTurnId = best.id;
      if (!isPlayerView()) state.selectedId = best.id;
      playDiceAnimation('Iniciativa: ' + best.nome, best.iniciativa, 20, 'Maior iniciativa inicia', {});
      addLog('<strong>Iniciativa Pipoca (Rodada 1):</strong> <strong>' + escapeHtml(best.nome) + '</strong> (' + best.iniciativa + ') começa!', 'turn');
    }
    saveState();
    renderAll();
  }

  function startNextRound() {
    state.round += 1;
    let totalDotDmg = 0;
    let lastDotTarget = '';
    state.characters.forEach(function (c) {
      c.jaAgiu = false;
      c.acoes.principal = c.acoes.principalMax;
      c.acoes.bonus = c.acoes.bonusMax;
      c.acoes.reacao = c.acoes.reacaoMax;
      if (Array.isArray(c.condicoes) && c.condicoes.length > 0) {
        c.condicoes.forEach(function (cond) {
          if (c.vida > 0 && cond.dotFormula) {
            try {
              const r = DICE.rollFormula(cond.dotFormula);
              c.vida = Math.max(0, c.vida - r.total);
              totalDotDmg += r.total;
              lastDotTarget = c.nome;
              queueFloatingNumber(c.id, '-' + r.total, 'dmg');
              addLog('<strong>' + escapeHtml(cond.nome) + '</strong> causou <strong>-' + r.total + '</strong> em ' + escapeHtml(c.nome) + '.', 'damage');
            } catch (_e) {}
          }
        });
        c.condicoes = c.condicoes
          .map(function (cond) { return Object.assign({}, cond, { turnos: cond.turnos - 1 }); })
          .filter(function (cond) { return cond.turnos > 0; });
      }
    });
    if (totalDotDmg > 0) {
      playEffect3D('fire', totalDotDmg, lastDotTarget);
    }
    addLog('<strong>Rodada ' + state.round + ' iniciada!</strong>', 'turn');
  }

  function openInitiativePicker() {
    const visible = getVisibleCharacters();
    if (visible.length === 0) return;
    const active = getChar(state.activeTurnId) || getSelectedChar();
    if (active) active.jaAgiu = true;
    const candidates = visible.filter(function (c) { return !c.jaAgiu && c.vida > 0; });

    if (candidates.length === 0) {
      startNextRound();
      const allAlive = visible.filter(function (c) { return c.vida > 0; });
      els.pickerPromptText.textContent = 'Todos agiram! Rodada ' + state.round + ' iniciada. Escolha quem começa:';
      els.btnForceNextRound.hidden = true;
      renderPickerList(allAlive);
    } else {
      els.pickerPromptText.textContent = (active ? active.nome + ' concluiu o turno. ' : '') + 'Escolha o próximo na Iniciativa Pipoca:';
      els.btnForceNextRound.hidden = false;
      renderPickerList(candidates);
    }
    els.modalInitiativePicker.hidden = false;
    saveState();
    renderAll();
  }

  function renderPickerList(list) {
    els.pickerChoicesList.innerHTML = list.map(function (c) {
      const initText = c.iniciativa !== null && c.iniciativa !== undefined ? 'Init ' + c.iniciativa : 'Sem init';
      return (
        '<button type="button" class="picker-choice-btn" data-pick-next="' + escapeHtml(c.id) + '">' +
          '<div class="picker-choice-left">' +
            '<span class="init-chip-avatar">' + renderAvatarHtml(c) + '</span>' +
            '<div><strong>' + escapeHtml(c.nome) + '</strong><div class="subtle-hint">' + escapeHtml(c.classe) + '</div></div>' +
          '</div>' +
          '<span class="init-score">' + escapeHtml(initText) + '</span>' +
        '</button>'
      );
    }).join('');
  }

  // ---------- CRITICAL MODAL ----------
  function openCriticalModal(attacker, target) {
    state.criticalContext = { attackerId: attacker.id, attackerName: attacker.nome, targetId: target.id, targetName: target.nome };
    els.critContextText.innerHTML = '<strong>' + escapeHtml(attacker.nome) + '</strong> acertou um <strong>[20] Natural</strong> em <strong>' + escapeHtml(target.nome) + '</strong>!';
    els.modalCritical.hidden = false;
  }

  function handleCritExtraDie() {
    const formula = els.damageFormulaInput.value || '1d8';
    const extra = DICE.rollExtraCritDie(formula);
    if (state.pendingDamage) {
      state.pendingDamage.total += extra.value;
      state.pendingDamage.breakdown += ' + ' + extra.die + ' (Crítico)';
    } else {
      const base = DICE.rollFormula(formula);
      const targets = getTargets();
      state.pendingDamage = {
        attackerId: getSelectedChar().id,
        attackerName: getSelectedChar().nome,
        targetId: getPrimaryTarget().id,
        targetIds: targets.map(function (t) { return t.id; }),
        formula: formula,
        total: Math.max(0, base.total + extra.value),
        breakdown: base.breakdown + ' + ' + extra.die + ' (Crítico)'
      };
    }
    playDiceAnimation('Dado Extra Crítico', extra.value, extra.sides, extra.die + ' = ' + extra.value, { isNat20: true });
    addLog('<strong>CRÍTICO:</strong> +' + extra.value + ' (' + extra.die + ')', 'crit');
    els.modalCritical.hidden = true;
    saveState();
    renderAll();
  }

  function handleCritApplyLesion() {
    const target = getChar(state.criticalContext?.targetId) || getPrimaryTarget();
    if (!target) return;
    const condNome = els.critConditionType.value || 'Sangramento';
    const part = (els.critBodyPart.value || '').trim() || 'Membro';
    const preset = DATA.CONDICOES_PRESETS.find(function (p) { return p.nome === condNome; });
    target.condicoes.push({
      id: uid('cond'),
      nome: condNome,
      detalhe: part,
      cor: preset ? preset.cor : '#d94848',
      tipo: 'negativa',
      icone: preset ? preset.icone : 'drop',
      dotFormula: preset ? (preset.dotFormula || '') : '',
      turnos: preset ? preset.turnosPadrao : 2
    });
    addLog('<strong>CRÍTICO:</strong> ' + escapeHtml(target.nome) + ' recebeu ' + escapeHtml(condNome) + ' (' + escapeHtml(part) + ').', 'crit');
    els.modalCritical.hidden = true;
    saveState();
    renderAll();
  }

  function handleCritAdjacent() {
    els.chkSpendAction.checked = false;
    addLog('<strong>CRÍTICO:</strong> Golpe em Área liberado!', 'crit');
    els.modalCritical.hidden = true;
    saveState();
    renderAll();
  }

  // ---------- PHOTO SIZE & FRAMING ADJUST MODAL ----------
  function getDraftPhotoConfig() {
    return {
      avatarSize: Math.max(56, Math.min(160, Number(els.photoSizeRange ? els.photoSizeRange.value : 72) || 72)),
      avatarZoom: Math.max(100, Math.min(220, Number(els.photoZoomRange ? els.photoZoomRange.value : 100) || 100)),
      avatarPosX: Number.isFinite(Number(els.photoPosXRange ? els.photoPosXRange.value : 50)) ? Number(els.photoPosXRange.value) : 50,
      avatarPosY: Number.isFinite(Number(els.photoPosYRange ? els.photoPosYRange.value : 50)) ? Number(els.photoPosYRange.value) : 50,
      avatarFit: els.photoFitSelect && els.photoFitSelect.value === 'contain' ? 'contain' : 'cover'
    };
  }

  function updatePhotoAdjustPreview() {
    const ch = getSelectedChar();
    if (!ch || !els.photoAdjustPreviewFrame) return;
    const cfg = getDraftPhotoConfig();
    if (els.photoSizeValue) els.photoSizeValue.textContent = cfg.avatarSize + 'px';
    if (els.photoZoomValue) els.photoZoomValue.textContent = cfg.avatarZoom + '%';
    if (els.photoPosXValue) els.photoPosXValue.textContent = cfg.avatarPosX + '%';
    if (els.photoPosYValue) els.photoPosYValue.textContent = cfg.avatarPosY + '%';
    els.photoAdjustPreviewFrame.style.setProperty('--preview-size', cfg.avatarSize + 'px');
    els.photoAdjustPreviewFrame.innerHTML = renderAvatarHtml(ch, cfg);
  }

  function openPhotoAdjustModal() {
    const ch = getSelectedChar();
    if (!ch || !els.modalPhotoAdjust) return;
    if (isPlayerView() && !isOwnedBySessionPlayer(ch)) return;
    if (els.photoSizeRange) els.photoSizeRange.value = String(ch.avatarSize || 72);
    if (els.photoZoomRange) els.photoZoomRange.value = String(ch.avatarZoom || 100);
    if (els.photoPosXRange) els.photoPosXRange.value = String(Number.isFinite(Number(ch.avatarPosX)) ? ch.avatarPosX : 50);
    if (els.photoPosYRange) els.photoPosYRange.value = String(Number.isFinite(Number(ch.avatarPosY)) ? ch.avatarPosY : 50);
    if (els.photoFitSelect) els.photoFitSelect.value = ch.avatarFit === 'contain' ? 'contain' : 'cover';
    updatePhotoAdjustPreview();
    els.modalPhotoAdjust.hidden = false;
  }

  function savePhotoAdjust() {
    const ch = getSelectedChar();
    if (!ch) return;
    if (isPlayerView() && !isOwnedBySessionPlayer(ch)) return;
    const cfg = getDraftPhotoConfig();
    ch.avatarSize = cfg.avatarSize;
    ch.avatarZoom = cfg.avatarZoom;
    ch.avatarPosX = cfg.avatarPosX;
    ch.avatarPosY = cfg.avatarPosY;
    ch.avatarFit = cfg.avatarFit;
    if (els.modalPhotoAdjust) els.modalPhotoAdjust.hidden = true;
    saveState();
    renderAll();
    showToast('Tamanho da foto atualizado (' + cfg.avatarSize + 'px)!');
  }

  // ---------- CHARACTER CRUD MODAL ----------
  function updateCharPortraitPreview() {
    if (!els.charPortraitPreview) return;
    const urlVal = (els.charAvatarUrl.value || '').trim();
    if (draftAvatarUpload) {
      els.charPortraitPreview.innerHTML = '<img src="' + escapeHtml(draftAvatarUpload) + '" alt="Prévia" />';
    } else if (urlVal) {
      els.charPortraitPreview.innerHTML = '<img src="' + escapeHtml(urlVal) + '" alt="Prévia" />';
    } else {
      const preset = DATA.AVATAR_PRESETS[els.charAvatarPreset.value] || DATA.AVATAR_PRESETS.suporte;
      els.charPortraitPreview.innerHTML = preset.svg;
    }
  }

  function openCharacterModal(charId, defaultTipo) {
    editingCharId = charId || null;
    draftAvatarUpload = null;
    const isNew = !editingCharId;
    const char = isNew ? null : getChar(editingCharId);

    els.modalCharTitle.textContent = isNew
      ? (defaultTipo === 'enemy' ? 'Novo Inimigo' : 'Novo Jogador')
      : ('Editar: ' + char.nome);

    const specKey = char ? char.classe : (defaultTipo === 'enemy' ? 'Combatente' : 'Suporte');
    els.charNome.value = char ? char.nome : '';
    els.charTipo.value = char ? char.tipo : (defaultTipo || 'player');
    els.charClasse.value = DATA.ESPECIALIZACOES[specKey] ? specKey : 'Suporte';

    const playerChoices = state.characters.filter(function (c) {
      return c.tipo !== 'enemy' && c.id !== editingCharId;
    });
    els.charDonoSelect.innerHTML = '<option value="">Nenhum (independente)</option>' +
      playerChoices.map(function (p) {
        return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.nome) + '</option>';
      }).join('');
    els.charDonoSelect.value = char ? (char.donoId || '') : '';
    els.charVisivelCombate.checked = char ? (char.visivelEmCombate !== false) : true;
    els.charOrigem.value = char ? (char.origem || '') : '';
    els.charVidaMax.value = char ? char.vidaMax : 15;
    els.charEspiritoMax.value = char ? char.espiritoMax : 10;
    els.charAlma.value = char ? char.alma : 3;
    els.charAlmaMax.value = char ? char.almaMax : 5;
    els.charNivelAlma.value = char ? (char.nivelAlma || 1) : 1;
    if (els.charBonusProf) els.charBonusProf.value = char ? getProficiencyBonus(char) : 2;
    if (els.charResFisica) els.charResFisica.value = char ? (Number(char.resistenciaFisica) || 0) : 0;
    if (els.charMovimentosLentos) els.charMovimentosLentos.checked = Boolean(char && char.movimentosLentos);
    els.charDefesa.value = char ? char.defesa : 15;

    els.attrFisico.value = char ? char.atributos.fisico : 2;
    els.attrPresenca.value = char ? char.atributos.presenca : 2;
    els.attrIntelecto.value = char ? char.atributos.intelecto : 2;
    els.attrAcuidade.value = char ? char.atributos.acuidade : 2;
    els.attrImpulso.value = char ? char.atributos.impulso : 2;

    els.actPrincipalMax.value = char ? char.acoes.principalMax : 1;
    els.actBonusMax.value = char ? char.acoes.bonusMax : 1;
    els.actReacaoMax.value = char ? char.acoes.reacaoMax : 1;

    els.charAvatarUrl.value = '';
    if (char && char.avatarType === 'upload') {
      draftAvatarUpload = char.avatarValue;
      els.charAvatarPreset.value = (DATA.ESPECIALIZACOES[specKey]?.presetAvatar) || 'suporte';
    } else if (char && char.avatarType === 'url') {
      els.charAvatarUrl.value = char.avatarValue || '';
      els.charAvatarPreset.value = (DATA.ESPECIALIZACOES[specKey]?.presetAvatar) || 'suporte';
    } else {
      els.charAvatarPreset.value = (char && char.avatarValue) || (DATA.ESPECIALIZACOES[specKey]?.presetAvatar) || 'suporte';
    }
    updateCharPortraitPreview();

    els.charPericiasInput.value = char ? (char.pericias || []).join(', ') : 'Percepção, Reflexos';
    draftAbilities = char ? deepClone(char.habilidades || []) : [];
    renderAbilityDrafts();

    els.modalCharacter.hidden = false;
  }

  function renderAbilityDrafts() {
    if (draftAbilities.length === 0) {
      els.abilityDraftList.innerHTML = '<span class="empty-hint">Nenhuma habilidade adicionada.</span>';
      return;
    }
    const iconOptions = getAllIconOptions();
    els.abilityDraftList.innerHTML = draftAbilities.map(function (hab, idx) {
      const iconOptsHtml = iconOptions.map(function (ic) {
        return '<option value="' + escapeHtml(ic.id) + '"' + ((hab.icone || 'sparkle') === ic.id ? ' selected' : '') + '>' + escapeHtml(ic.label) + '</option>';
      }).join('');
      const animOptsHtml = DATA.ABILITY_ANIMATIONS.map(function (an) {
        return '<option value="' + escapeHtml(an.id) + '"' + ((hab.animacao || 'arcano') === an.id ? ' selected' : '') + '>' + escapeHtml(an.label) + '</option>';
      }).join('');
      const condOptsHtml = '<option value="">Sem condição</option>' + DATA.CONDICOES_PRESETS.map(function (c) {
        return '<option value="' + escapeHtml(c.nome) + '"' + (hab.condicaoAplicada === c.nome ? ' selected' : '') + '>' + escapeHtml(c.nome) + '</option>';
      }).join('');

      const attrOptsHtml = DATA.ATRIBUTOS.map(function (a) {
        return '<option value="' + escapeHtml(a.key) + '"' + ((hab.atributoAtaque || 'intelecto') === a.key ? ' selected' : '') + '>Ataque: ' + escapeHtml(a.abbr) + '</option>';
      }).join('');

      return (
        '<div class="ability-draft-card" data-hab-idx="' + idx + '">' +
          '<div class="ability-draft-row">' +
            '<input type="text" data-hab-field="nome" value="' + escapeHtml(hab.nome) + '" placeholder="Nome" />' +
            '<select data-hab-field="acao">' +
              '<option value="principal"' + (hab.acao === 'principal' ? ' selected' : '') + '>Ação Principal</option>' +
              '<option value="bonus"' + (hab.acao === 'bonus' ? ' selected' : '') + '>Ação Bônus</option>' +
              '<option value="reacao"' + (hab.acao === 'reacao' ? ' selected' : '') + '>Reação</option>' +
              '<option value="movimento"' + (hab.acao === 'movimento' ? ' selected' : '') + '>Movimento</option>' +
              '<option value="livre"' + (hab.acao === 'livre' ? ' selected' : '') + '>Livre</option>' +
            '</select>' +
            '<input type="number" data-hab-field="custoPE" min="0" value="' + (hab.custoPE || 0) + '" placeholder="PE" />' +
            '<input type="number" data-hab-field="custoAlma" min="0" value="' + (hab.custoAlma || 0) + '" placeholder="Alma" />' +
            '<input type="text" data-hab-field="formula" value="' + escapeHtml(hab.formula || '') + '" placeholder="1d8+4" />' +
            '<button type="button" class="btn-mini btn-mini-danger" data-remove-hab="' + idx + '">Remover</button>' +
          '</div>' +
          '<div class="ability-draft-row-2">' +
            '<select data-hab-field="categoria">' +
              '<option value="Habilidade"' + (hab.categoria === 'Habilidade' ? ' selected' : '') + '>Habilidade</option>' +
              '<option value="Arte Secreta"' + (hab.categoria === 'Arte Secreta' ? ' selected' : '') + '>Arte Secreta</option>' +
              '<option value="Origem / Reação"' + (hab.categoria === 'Origem / Reação' ? ' selected' : '') + '>Origem / Reação</option>' +
              '<option value="Combate"' + (hab.categoria === 'Combate' ? ' selected' : '') + '>Combate</option>' +
            '</select>' +
            '<select data-hab-field="tipoEfeito">' +
              '<option value="dano"' + (hab.tipoEfeito === 'dano' ? ' selected' : '') + '>Dano</option>' +
              '<option value="cura"' + (hab.tipoEfeito === 'cura' ? ' selected' : '') + '>Cura (PV)</option>' +
              '<option value="cura_pe"' + (hab.tipoEfeito === 'cura_pe' ? ' selected' : '') + '>Recuperar PE</option>' +
              '<option value="reducao"' + (hab.tipoEfeito === 'reducao' ? ' selected' : '') + '>Redução (Reação)</option>' +
              '<option value="extensao"' + (hab.tipoEfeito === 'extensao' ? ' selected' : '') + '>Prolongar (+1t)</option>' +
            '</select>' +
            '<select data-hab-field="condicaoAplicada">' + condOptsHtml + '</select>' +
            '<input type="text" data-hab-field="desc" value="' + escapeHtml(hab.desc || '') + '" placeholder="Descrição breve" />' +
          '</div>' +
          '<div class="ability-draft-row-3">' +
            '<select data-hab-field="icone">' + iconOptsHtml + '</select>' +
            '<select data-hab-field="animacao">' + animOptsHtml + '</select>' +
            '<select data-hab-field="atributoAtaque">' + attrOptsHtml + '</select>' +
            '<label class="checkbox-inline"><input type="checkbox" data-hab-field="requerAtaque"' + (hab.requerAtaque ? ' checked' : '') + ' /> Rolar Ataque</label>' +
            '<label class="checkbox-inline"><input type="checkbox" data-hab-field="isDefensiveReaction"' + (hab.isDefensiveReaction ? ' checked' : '') + ' /> Reduz Dano</label>' +
            '<button type="button" class="btn-mini" data-test-anim="' + idx + '">Testar FX</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function saveCharacterFromForm(evt) {
    evt.preventDefault();
    const nome = els.charNome.value.trim();
    if (!nome) return;

    const existing = editingCharId ? getChar(editingCharId) : null;
    const vidaMax = Math.max(1, parseInt(els.charVidaMax.value, 10) || 10);
    const espiritoMax = Math.max(0, parseInt(els.charEspiritoMax.value, 10) || 5);
    const almaMax = Math.max(0, parseInt(els.charAlmaMax.value, 10) || 5);
    const almaCur = Math.max(0, Math.min(almaMax, parseInt(els.charAlma.value, 10) || 0));

    const pMax = Math.max(0, parseInt(els.actPrincipalMax.value, 10) || 1);
    const bMax = Math.max(0, parseInt(els.actBonusMax.value, 10) || 1);
    const rMax = Math.max(0, parseInt(els.actReacaoMax.value, 10) || 1);

    const pericias = els.charPericiasInput.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    const urlAvatar = (els.charAvatarUrl.value || '').trim();
    const avType = draftAvatarUpload ? 'upload' : (urlAvatar ? 'url' : 'preset');
    const avValue = draftAvatarUpload || urlAvatar || els.charAvatarPreset.value;

    const nivelAlmaVal = Math.max(1, parseInt(els.charNivelAlma.value, 10) || 1);
    const payload = {
      id: existing ? existing.id : uid('char'),
      nome: nome,
      tipo: els.charTipo.value,
      donoId: els.charDonoSelect.value || '',
      visivelEmCombate: Boolean(els.charVisivelCombate.checked),
      nivelAlma: nivelAlmaVal,
      bonusProficiencia: DATA.getProficiencyByLevel(nivelAlmaVal),
      resistenciaFisica: els.charResFisica ? Math.max(0, parseInt(els.charResFisica.value, 10) || 0) : (existing ? (Number(existing.resistenciaFisica) || 0) : 0),
      movimentosLentos: els.charMovimentosLentos ? Boolean(els.charMovimentosLentos.checked) : Boolean(existing && existing.movimentosLentos),
      classe: els.charClasse.value,
      subclasse: existing ? (existing.subclasse || '') : '',
      origem: els.charOrigem.value.trim(),
      avatarType: avType,
      avatarValue: avValue,
      avatarSize: existing ? (Number(existing.avatarSize) || 72) : 72,
      avatarZoom: existing ? (Number(existing.avatarZoom) || 100) : 100,
      avatarPosX: existing && Number.isFinite(Number(existing.avatarPosX)) ? Number(existing.avatarPosX) : 50,
      avatarPosY: existing && Number.isFinite(Number(existing.avatarPosY)) ? Number(existing.avatarPosY) : 50,
      avatarFit: existing && existing.avatarFit === 'contain' ? 'contain' : 'cover',
      vida: existing ? Math.min(vidaMax, existing.vida) : vidaMax,
      vidaMax: vidaMax,
      espirito: existing ? Math.min(espiritoMax, existing.espirito) : espiritoMax,
      espiritoMax: espiritoMax,
      alma: almaCur,
      almaMax: almaMax,
      defesa: parseInt(els.charDefesa.value, 10) || 10,
      manobras: existing && typeof existing.manobrasMax === 'number' ? existing.manobras : undefined,
      manobrasMax: existing && typeof existing.manobrasMax === 'number' ? existing.manobrasMax : undefined,
      atributos: {
        fisico: parseInt(els.attrFisico.value, 10) || 0,
        presenca: parseInt(els.attrPresenca.value, 10) || 0,
        intelecto: parseInt(els.attrIntelecto.value, 10) || 0,
        acuidade: parseInt(els.attrAcuidade.value, 10) || 0,
        impulso: parseInt(els.attrImpulso.value, 10) || 0
      },
      acoes: {
        principal: existing ? Math.min(pMax, existing.acoes.principal) : pMax,
        principalMax: pMax,
        bonus: existing ? Math.min(bMax, existing.acoes.bonus) : bMax,
        bonusMax: bMax,
        reacao: existing ? Math.min(rMax, existing.acoes.reacao) : rMax,
        reacaoMax: rMax
      },
      pericias: pericias,
      habilidades: deepClone(draftAbilities.filter(function (h) { return h.nome && h.nome.trim(); })),
      condicoes: existing ? existing.condicoes : [],
      moedas: existing ? (Number(existing.moedas) || 0) : 10,
      inventario: existing && Array.isArray(existing.inventario) ? existing.inventario : [],
      iniciativa: existing ? existing.iniciativa : null,
      jaAgiu: existing ? existing.jaAgiu : false
    };

    if (existing) {
      const idx = state.characters.findIndex(function (c) { return c.id === existing.id; });
      state.characters[idx] = payload;
      showToast('Ficha de ' + payload.nome + ' atualizada!');
    } else {
      state.characters.push(payload);
      state.selectedId = payload.id;
      addLog('<strong>' + escapeHtml(payload.nome) + '</strong> (' + escapeHtml(payload.classe) + ') entrou em cena.', 'turn');
      showToast(payload.nome + ' criado!');
    }

    els.modalCharacter.hidden = true;
    saveState();
    renderAll();
  }

  function toggleTargetId(id) {
    if (!id) return;
    const idx = state.targetIds.indexOf(id);
    if (idx >= 0) state.targetIds.splice(idx, 1);
    else state.targetIds.push(id);
    state.targetId = state.targetIds[0] || '';
    saveState();
    renderAll();
  }

  // ---------- EVENTS ----------
  function bindEvents() {
    els.diceAnimOverlay.addEventListener('click', dismissDiceOverlay);
    els.fxStage.addEventListener('click', dismissFxStage);

    // Light / Dark switches
    els.btnLoginThemeToggle.addEventListener('click', function () { toggleColorScheme(); });
    els.btnToggleLightDark.addEventListener('click', function () { toggleColorScheme(); });
    els.cfgThemeModeSwitch.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-scheme]');
      if (btn) toggleColorScheme(btn.dataset.scheme);
    });

    // Login screen events
    els.loginTabSwitch.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-login-tab]');
      if (!btn) return;
      loginTab = btn.dataset.loginTab;
      renderLoginScreen();
    });

    els.btnLoginGm.addEventListener('click', function () {
      const entered = (els.loginGmPassword.value || '').trim();
      if (entered !== MASTER_PASSWORD) {
        showToast('Senha do Mestre incorreta.', true);
        return;
      }
      const typedRoom = els.loginGmRoomCode ? els.loginGmRoomCode.value : '';
      if (SYNC) {
        activeRoomCode = SYNC.setRoomCode(typedRoom || activeRoomCode);
      }
      els.loginGmPassword.value = '';
      session = { loggedIn: true, role: 'gm', playerCharId: null };
      saveSession();
      startHostSync(activeRoomCode);
      renderAll();
    });

    els.loginGmPassword.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        els.btnLoginGm.click();
      }
    });

    if (els.btnConnectRoom) {
      els.btnConnectRoom.addEventListener('click', function () {
        const typedRoom = els.loginPlayerRoomCode ? els.loginPlayerRoomCode.value : activeRoomCode;
        connectAsPlayer(typedRoom);
      });
    }

    if (els.loginPlayerRoomCode) {
      els.loginPlayerRoomCode.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          connectAsPlayer(els.loginPlayerRoomCode.value);
        }
      });
    }

    els.loginPlayerList.addEventListener('click', function (e) {
      const card = e.target.closest('[data-login-player]');
      if (!card) return;
      session = { loggedIn: true, role: 'player', playerCharId: card.dataset.loginPlayer };
      saveSession();
      if (SYNC && (!SYNC.isConnectedClient() || SYNC.getStatus().roomCode !== activeRoomCode)) {
        connectAsPlayer((els.loginPlayerRoomCode && els.loginPlayerRoomCode.value) || activeRoomCode);
      }
      renderAll();
    });

    els.btnLogout.addEventListener('click', function () {
      session = { loggedIn: false, role: null, playerCharId: null };
      saveSession();
      if (SYNC) {
        const urlRoom = SYNC.getUrlRoomCode();
        if (urlRoom) {
          loginTab = 'player';
          connectAsPlayer(urlRoom);
        } else {
          SYNC.disconnect();
        }
      }
      renderAll();
    });

    if (els.btnCopyInviteLink) {
      els.btnCopyInviteLink.addEventListener('click', function () {
        if (!SYNC) return;
        const inviteUrl = SYNC.buildInviteUrl(activeRoomCode);
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(inviteUrl).then(function () {
            showToast('Link da sala ' + activeRoomCode + ' copiado! Envie aos jogadores.');
          }).catch(function () {
            prompt('Copie o link da sala ' + activeRoomCode + ':', inviteUrl);
          });
        } else {
          prompt('Copie o link da sala ' + activeRoomCode + ':', inviteUrl);
        }
      });
    }

    // Top bar actions
    els.btnRollInitiative.addEventListener('click', rollAllInitiative);
    els.btnResetRound.addEventListener('click', function () {
      startNextRound();
      saveState();
      renderAll();
    });
    els.btnToggleGmGrid.addEventListener('click', function () {
      state.gmGridOpen = !state.gmGridOpen;
      saveState();
      renderAll();
    });
    els.btnCloseGmGrid.addEventListener('click', function () {
      state.gmGridOpen = false;
      saveState();
      renderAll();
    });
    els.btnOpenMasterConfig.addEventListener('click', function () {
      syncThemeInputs();
      renderIconsGallery();
      els.modalMasterConfig.hidden = false;
    });
    els.btnOpenClasses.addEventListener('click', function () { els.modalClasses.hidden = false; });
    els.btnOpenRules.addEventListener('click', function () { els.modalRules.hidden = false; });

    // Master Overview Grid events
    els.gmOverviewGrid.addEventListener('click', function (e) {
      const resBtn = e.target.closest('[data-gm-res]');
      if (resBtn) {
        const parts = resBtn.dataset.gmRes.split(':');
        adjustCharResource(getChar(parts[0]), parts[1], parseInt(parts[2], 10));
        return;
      }
      const openBtn = e.target.closest('[data-gm-open]');
      if (openBtn) {
        state.selectedId = openBtn.dataset.gmOpen;
        saveState();
        renderAll();
        return;
      }
      const editBtn = e.target.closest('[data-gm-edit]');
      if (editBtn) openCharacterModal(editBtn.dataset.gmEdit, 'player');
    });

    // Empty state actions
    els.btnEmptyAddPlayer.addEventListener('click', function () { openCharacterModal(null, 'player'); });
    els.btnEmptyAddEnemy.addEventListener('click', function () { openCharacterModal(null, 'enemy'); });
    els.btnEmptyImport.addEventListener('click', function () { els.importFileInput.click(); });
    function loadSampleAbel() {
      const roster = DATA.DEFAULT_ROSTER && DATA.DEFAULT_ROSTER.length ? DATA.DEFAULT_ROSTER : [DATA.SAMPLE_CHARACTER];
      let addedCount = 0;
      roster.forEach(function (tpl) {
        if (!state.characters.some(function (c) { return c.id === tpl.id; })) {
          state.characters.push(deepClone(tpl));
          addedCount += 1;
        }
      });
      if (addedCount === 0) {
        showToast('Todas as fichas padrão já estão na mesa.');
        return;
      }
      if (!state.selectedId && state.characters[0]) {
        state.selectedId = state.characters[0].id;
      }
      const sel = getSelectedChar();
      if (sel && sel.habilidades && sel.habilidades[0] && !state.selectedAbilityId) {
        state.selectedAbilityId = sel.habilidades[0].id;
      }
      saveState();
      renderAll();
      showToast(addedCount + ' ficha(s) padrão carregada(s)!');
    }
    els.btnEmptyLoadSample.addEventListener('click', loadSampleAbel);
    els.btnLoadSampleAbel.addEventListener('click', loadSampleAbel);

    // Master Config: Theme, Icons, Password, Data
    els.themePresetsGrid.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-theme-preset]');
      if (!btn) return;
      const preset = DATA.THEME_PRESETS.find(function (p) { return p.id === btn.dataset.themePreset; });
      if (!preset) return;
      state.theme = deepClone(preset.theme);
      applyTheme(state.theme);
      syncThemeInputs();
      saveState();
      showToast('Paleta "' + preset.nome + '" aplicada!');
    });

    [
      { el: els.colorAccent, key: 'accent' },
      { el: els.colorCrimson, key: 'crimson' },
      { el: els.colorSapphire, key: 'sapphire' },
      { el: els.colorAmethyst, key: 'amethyst' },
      { el: els.colorEmerald, key: 'emerald' }
    ].forEach(function (pair) {
      pair.el.addEventListener('input', function () {
        state.theme[pair.key] = pair.el.value;
        applyTheme(state.theme);
        saveState();
      });
    });

    els.btnResetTheme.addEventListener('click', function () {
      state.theme = deepClone(DATA.DEFAULT_THEME);
      applyTheme(state.theme);
      syncThemeInputs();
      saveState();
      showToast('Cores padrão restauradas.');
    });

    els.btnUploadCustomIcon.addEventListener('click', function () {
      const file = els.customIconFile.files && els.customIconFile.files[0];
      const name = (els.customIconName.value || '').trim() || (file ? file.name.replace(/\.[^.]+$/, '') : 'Ícone');
      if (!file) { showToast('Selecione um arquivo de imagem.', true); return; }
      compressImageFile(file, 96, function (dataUrl) {
        state.customIcons.push({ id: uid('icon'), nome: name, dataUrl: dataUrl });
        els.customIconName.value = '';
        els.customIconFile.value = '';
        saveState();
        renderIconsGallery();
        renderAll();
        showToast('Ícone adicionado!');
      });
    });

    els.customIconsGrid.addEventListener('click', function (e) {
      const del = e.target.closest('[data-delete-icon]');
      if (!del) return;
      state.customIcons = state.customIcons.filter(function (ic) { return ic.id !== del.dataset.deleteIcon; });
      saveState();
      renderIconsGallery();
      renderAll();
    });

    els.btnExportJson.addEventListener('click', function () {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mesa-rpg-backup.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('JSON exportado!');
    });

    els.btnImportJson.addEventListener('click', function () { els.importFileInput.click(); });
    els.importFileInput.addEventListener('change', function (e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const imported = JSON.parse(String(reader.result));
          if (!imported || !Array.isArray(imported.characters)) throw new Error('JSON inválido.');
          state = normalizeState(imported);
          saveState();
          renderAll();
          showToast('Mesa importada!');
        } catch (err) {
          showToast('Erro: ' + err.message, true);
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    els.btnResetDefault.addEventListener('click', function () {
      if (!confirm('Limpar todos os personagens e dados da mesa?')) return;
      const keepScheme = state.colorScheme;
      state = createDefaultState();
      state.colorScheme = keepScheme;
      saveState();
      renderAll();
      showToast('Mesa limpa!');
    });

    // Initiative strip
    els.initiativeStrip.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-init-char]');
      if (!btn) return;
      const cid = btn.dataset.initChar;
      const ch = getChar(cid);
      if (isPlayerView()) {
        if (ch && isOwnedBySessionPlayer(ch)) {
          state.selectedId = cid;
          saveState();
          renderAll();
        } else {
          toggleTargetId(cid);
        }
        return;
      }
      state.selectedId = cid;
      if (!state.activeTurnId) state.activeTurnId = state.selectedId;
      saveState();
      renderAll();
    });

    // Left rail
    [els.partyGroupList, els.enemyGroupList].forEach(function (listEl) {
      listEl.addEventListener('click', function (e) {
        const targetBtn = e.target.closest('[data-toggle-target]');
        if (targetBtn) {
          e.stopPropagation();
          toggleTargetId(targetBtn.dataset.toggleTarget);
          return;
        }
        const card = e.target.closest('[data-select-char]');
        if (!card) return;
        const cid = card.dataset.selectChar;
        const ch = getChar(cid);
        if (isPlayerView() && (!ch || !isOwnedBySessionPlayer(ch))) {
          toggleTargetId(cid);
          return;
        }
        state.selectedId = cid;
        saveState();
        renderAll();
      });
    });

    els.btnQuickPortraitUpload.addEventListener('click', function () { els.quickPortraitInput.click(); });
    els.quickPortraitInput.addEventListener('change', function (e) {
      const file = e.target.files && e.target.files[0];
      const char = getSelectedChar();
      if (!file || !char) return;
      compressImageFile(file, 256, function (dataUrl) {
        char.avatarType = 'upload';
        char.avatarValue = dataUrl;
        saveState();
        renderAll();
        showToast('Foto atualizada!');
      });
      e.target.value = '';
    });

    els.btnAddPlayer.addEventListener('click', function () { openCharacterModal(null, 'player'); });
    els.btnAddEnemy.addEventListener('click', function () { openCharacterModal(null, 'enemy'); });
    els.btnEditChar.addEventListener('click', function () {
      const c = getSelectedChar();
      if (c) openCharacterModal(c.id, c.tipo);
    });
    els.btnDeleteChar.addEventListener('click', function () {
      const c = getSelectedChar();
      if (!c || !confirm('Remover ' + c.nome + ' da cena?')) return;
      state.characters = state.characters.filter(function (x) { return x.id !== c.id; });
      state.targetIds = state.targetIds.filter(function (id) { return id !== c.id; });
      state.selectedId = state.characters[0]?.id || null;
      if (state.activeTurnId === c.id) state.activeTurnId = null;
      saveState();
      renderAll();
    });

    document.querySelector('.resources-panel').addEventListener('click', function (e) {
      const step = e.target.closest('[data-res]');
      if (step) {
        adjustCharResource(getSelectedChar(), step.dataset.res, parseInt(step.dataset.delta, 10));
        return;
      }
      const gem = e.target.closest('[data-alma-index]');
      if (gem && !isPlayerView()) {
        const char = getSelectedChar();
        if (!char) return;
        const idx = parseInt(gem.dataset.almaIndex, 10);
        char.alma = (idx + 1 === char.alma) ? idx : (idx + 1);
        saveState();
        renderAll();
      }
    });

    [
      { el: els.vidaText, key: 'vida', label: 'Vida atual' },
      { el: els.espiritoText, key: 'espirito', label: 'Espírito atual' }
    ].forEach(function (item) {
      item.el.addEventListener('click', function () {
        if (isPlayerView()) return;
        const char = getSelectedChar();
        if (!char) return;
        const val = prompt('Definir ' + item.label + ' de ' + char.nome + ':', String(char[item.key]));
        if (val === null) return;
        const num = parseInt(val, 10);
        if (Number.isFinite(num)) {
          char[item.key] = Math.max(0, Math.min(char[item.key + 'Max'], num));
          saveState();
          renderAll();
        }
      });
    });

    els.rollModeGroup.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      state.rollMode = btn.dataset.mode;
      saveState();
      renderAll();
    });

    els.toggleSoulD4.addEventListener('click', function () {
      const char = getSelectedChar();
      if (!state.useSoulD4 && (!char || char.alma < 1)) { showToast('Sem Pontos de Alma.', true); return; }
      state.useSoulD4 = !state.useSoulD4;
      saveState();
      renderAll();
    });

    els.attributesGrid.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-pick-attr]');
      if (!btn) return;
      state.selectedRollAttr = btn.dataset.pickAttr;
      saveState();
      const ch = getSelectedChar();
      if (ch) { renderCharacterSheet(ch); renderBottomHud(ch); }
    });

    els.skillBonusSelect.addEventListener('change', function () {
      state.skillBonus = parseInt(els.skillBonusSelect.value, 10) || 0;
      saveState();
      const ch = getSelectedChar();
      if (ch) { renderCharacterSheet(ch); renderBottomHud(ch); }
    });

    els.btnRollPureAttr.addEventListener('click', function () {
      rollAttributeTest(state.selectedRollAttr || 'intelecto');
    });

    els.skillsList.addEventListener('click', function (e) {
      const rollBtn = e.target.closest('[data-roll-skill]');
      if (rollBtn) { rollSkillTest(rollBtn.dataset.rollSkill); return; }
      const remBtn = e.target.closest('[data-remove-skill]');
      if (remBtn) {
        const char = getSelectedChar();
        if (!char) return;
        char.pericias.splice(parseInt(remBtn.dataset.removeSkill, 10), 1);
        saveState();
        renderAll();
      }
    });

    els.btnAddSkill.addEventListener('click', function () {
      const char = getSelectedChar();
      const name = (els.newSkillName.value || '').trim();
      if (!char || !name) return;
      DATA.PERICIAS_MAP[name] = els.newSkillAttr.value;
      if (!char.pericias.includes(name)) char.pericias.push(name);
      els.newSkillName.value = '';
      saveState();
      renderAll();
    });

    els.sheetAbilitiesList.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-select-ability]');
      if (!btn || btn.disabled) return;
      selectAbility(btn.dataset.selectAbility);
    });

    els.btnAddCondition.addEventListener('click', function () {
      const char = getSelectedChar();
      if (!char) return;
      const preset = DATA.CONDICOES_PRESETS.find(function (p) { return p.id === els.conditionPresetSelect.value; });
      if (!preset) return;
      const turns = Math.max(1, parseInt(els.conditionTurnsInput.value, 10) || preset.turnosPadrao || 2);
      applyConditionPresetToTargets(preset.nome, turns, [char]);
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> recebeu ' + escapeHtml(preset.nome) + ' (' + turns + 't).', 'info');
      saveState();
      renderAll();
    });

    els.conditionsList.addEventListener('click', function (e) {
      if (isPlayerView()) return;
      const char = getSelectedChar();
      if (!char) return;
      const extBtn = e.target.closest('[data-extend-cond]');
      if (extBtn) {
        const cond = char.condicoes.find(function (c) { return c.id === extBtn.dataset.extendCond; });
        if (cond) { cond.turnos += 1; saveState(); renderAll(); }
        return;
      }
      const remBtn = e.target.closest('[data-remove-cond]');
      if (remBtn) {
        char.condicoes = char.condicoes.filter(function (c) { return c.id !== remBtn.dataset.removeCond; });
        saveState();
        renderAll();
      }
    });

    els.targetSelect.addEventListener('change', function () {
      state.targetId = els.targetSelect.value;
      if (!state.targetIds.includes(state.targetId)) state.targetIds = [state.targetId];
      saveState();
      renderAll();
    });

    els.btnAddTarget.addEventListener('click', function () { toggleTargetId(els.targetSelect.value); });
    els.selectedTargetsBar.addEventListener('click', function (e) {
      const rem = e.target.closest('[data-remove-target]');
      if (rem) toggleTargetId(rem.dataset.removeTarget);
    });

    els.chkSpendAction.addEventListener('change', function () {
      const ch = getSelectedChar();
      if (ch) renderCombatPanel(ch);
    });
    els.chkAutoApplyDamage.addEventListener('change', function () { state.autoApplyDamage = els.chkAutoApplyDamage.checked; saveState(); });
    els.chkEnableAnims.addEventListener('change', function () { state.animationsEnabled = els.chkEnableAnims.checked; saveState(); });
    if (els.chkReactionPopup) {
      els.chkReactionPopup.addEventListener('change', function () { state.reactionPopupEnabled = els.chkReactionPopup.checked; saveState(); });
    }

    function handleDefenseReactionClick(choice) {
      if (isPlayerView() && SYNC && SYNC.isConnectedClient() && pendingIncomingAttack && pendingIncomingAttack.targetIdsQueue.length > 0) {
        SYNC.sendReactionChoice({
          choice: choice,
          useSpecialBlock: Boolean(els.chkUseSpecialBlock && els.chkUseSpecialBlock.checked),
          defenderId: pendingIncomingAttack.targetIdsQueue[0]
        });
        if (els.modalDefenseReaction) els.modalDefenseReaction.hidden = true;
        showToast('Reação enviada ao Mestre!');
        return;
      }
      resolveDefenseReaction(choice);
    }

    if (els.btnReactDodge) els.btnReactDodge.addEventListener('click', function () { handleDefenseReactionClick('dodge'); });
    if (els.btnReactDefend) els.btnReactDefend.addEventListener('click', function () { handleDefenseReactionClick('defend'); });
    if (els.btnReactCounter) els.btnReactCounter.addEventListener('click', function () { handleDefenseReactionClick('counter'); });
    if (els.btnReactSkip) els.btnReactSkip.addEventListener('click', function () { handleDefenseReactionClick('skip'); });

    els.selectedAbilityCard.addEventListener('click', function (e) {
      const aoeBtn = e.target.closest('[data-select-aoe-targets]');
      if (aoeBtn) {
        const ch = getSelectedChar();
        if (!ch) return;
        const isEnemyAttacker = ch.tipo === 'enemy';
        const opposingIds = getVisibleCharacters()
          .filter(function (c) {
            return c.id !== ch.id && c.vida > 0 && (isEnemyAttacker ? c.tipo !== 'enemy' : c.tipo === 'enemy');
          })
          .map(function (c) { return c.id; });
        if (opposingIds.length === 0) {
          showToast('Nenhum alvo vivo disponível para selecionar em área.', true);
          return;
        }
        state.targetIds = opposingIds;
        state.targetId = opposingIds[0];
        saveState();
        renderAll();
        showToast(opposingIds.length + ' alvo(s) selecionados na área de 1,5m!');
        return;
      }
      const modeBtn = e.target.closest('[data-zombar-mode]');
      if (!modeBtn) return;
      state.zombarReiMode = modeBtn.dataset.zombarMode === 'menos10' ? 'menos10' : 'dano';
      saveState();
      const ch = getSelectedChar();
      if (ch) renderCombatPanel(ch);
    });

    if (els.delayedAttackBanner) {
      els.delayedAttackBanner.addEventListener('click', function (e) {
        const trigBtn = e.target.closest('[data-trigger-delayed]');
        if (trigBtn) {
          triggerDelayedAttack(trigBtn.dataset.triggerDelayed);
          return;
        }
        const cancelBtn = e.target.closest('[data-cancel-delayed]');
        if (cancelBtn) {
          cancelDelayedAttack(cancelBtn.dataset.cancelDelayed);
        }
      });
    }

    els.btnExecuteSelectedAbility.addEventListener('click', function () {
      const hab = getSelectedAbility(getSelectedChar());
      if (hab) useAbility(hab.id);
    });
    els.btnRollAttack.addEventListener('click', function () { rollAttack(); });
    els.btnRollDamage.addEventListener('click', function () { rollDamage(); });
    els.btnApplyDamage.addEventListener('click', function () { applyPendingDamage(false); });
    els.btnApplyHeal.addEventListener('click', function () { applyPendingDamage(true); });

    document.querySelector('.dice-tray').addEventListener('click', function (e) {
      const btn = e.target.closest('[data-die]');
      if (!btn) return;
      const sides = parseInt(btn.dataset.die, 10);
      const r = DICE.rollFormula('1d' + sides);
      playDiceAnimation('Dado 1d' + sides, r.total, sides, r.breakdown, {
        isNat20: sides === 20 && r.total === 20,
        isNat1: sides === 20 && r.total === 1,
        percentile: r.percentile
      });
      els.quickRollResult.hidden = false;
      if (r.percentile) {
        els.quickRollResult.innerHTML = 'Percentual <strong>1d100</strong>: <strong>' + escapeHtml(r.percentile.text) + '</strong>';
        addLog('<strong>Dado rápido (1d100):</strong> ' + escapeHtml(r.percentile.text), 'info');
      } else {
        els.quickRollResult.innerHTML = 'Dado rápido <strong>1d' + sides + '</strong>: <strong>' + r.total + '</strong>';
        addLog('<strong>Dado rápido (1d' + sides + '):</strong> ' + r.total, 'info');
      }
      saveState();
      renderCombatLog();
    });

    els.btnRollCustomDice.addEventListener('click', function () {
      const f = (els.customDiceInput.value || '').trim();
      try {
        const r = DICE.rollFormula(f);
        playDiceAnimation('Fórmula: ' + f, r.total, r.primaryDieSides || 20, r.breakdown, {
          isNat20: r.isNat20,
          isNat1: r.isNat1,
          percentile: r.percentile
        });
        els.quickRollResult.hidden = false;
        els.quickRollResult.innerHTML = 'Fórmula <code>' + escapeHtml(f) + '</code>: <strong>' + r.total + '</strong> (' + escapeHtml(r.breakdown) + ')';
        addLog('<strong>Rolagem livre (<code>' + escapeHtml(f) + '</code>):</strong> <strong>' + r.total + '</strong>', r.isNat20 ? 'crit' : 'info');
        saveState();
        renderCombatLog();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    els.btnClearLog.addEventListener('click', function () { state.logs = []; saveState(); renderCombatLog(); });

    els.actionPipsBar.addEventListener('click', function (e) {
      const char = getSelectedChar();
      if (!char) return;
      const pip = e.target.closest('[data-toggle-pip]');
      if (pip) {
        const k = pip.dataset.togglePip;
        const max = Number(char.acoes[k + 'Max'] || 1);
        char.acoes[k] = char.acoes[k] > 0 ? char.acoes[k] - 1 : max;
        saveState();
        renderAll();
        return;
      }
      const gem = e.target.closest('[data-alma-index]');
      if (gem && !isPlayerView()) {
        const idx = parseInt(gem.dataset.almaIndex, 10);
        char.alma = (idx + 1 === char.alma) ? idx : (idx + 1);
        saveState();
        renderAll();
      }
    });

    els.btnRestoreActions.addEventListener('click', function () {
      const char = getSelectedChar();
      if (!char) return;
      char.acoes.principal = char.acoes.principalMax;
      char.acoes.bonus = char.acoes.bonusMax;
      char.acoes.reacao = char.acoes.reacaoMax;
      if (typeof char.manobrasMax === 'number') {
        char.manobras = char.manobrasMax;
      }
      saveState();
      renderAll();
    });

    els.hudTabBar.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-tab]');
      if (!btn) return;
      state.hudTab = btn.dataset.tab;
      saveState();
      const ch = getSelectedChar();
      if (ch) renderBottomHud(ch);
    });

    els.hudSlotGrid.addEventListener('click', function (e) {
      const slot = e.target.closest('[data-slot-action]');
      if (!slot || slot.disabled) return;
      const act = slot.dataset.slotAction;
      if (act === 'select-ability') selectAbility(slot.dataset.abilityId);
      else if (act === 'use-ability') useAbility(slot.dataset.abilityId);
      else if (act === 'use-alma') useAlmaAction(slot.dataset.usoId);
      else if (act === 'roll-skill') rollSkillTest(slot.dataset.skillName);
      else if (act === 'use-item') useInventoryItem(getSelectedChar(), slot.dataset.itemId);
      else if (act === 'equip-item') toggleEquipItem(getSelectedChar(), slot.dataset.itemId);
    });

    // Inventory & Equipment events
    document.querySelector('.sheet-column').addEventListener('click', function (e) {
      const coinBtn = e.target.closest('[data-coin-delta]');
      if (coinBtn && !isPlayerView()) {
        const ch = getSelectedChar();
        if (!ch) return;
        ch.moedas = Math.max(0, (Number(ch.moedas) || 0) + parseInt(coinBtn.dataset.coinDelta, 10));
        saveState();
        renderAll();
      }
    });

    if (els.btnOpenAddItem) {
      els.btnOpenAddItem.addEventListener('click', function () {
        if (isPlayerView() || !getSelectedChar()) return;
        els.addItemForm.reset();
        els.itemQtd.value = '1';
        els.itemBonusDefesa.value = '0';
        els.itemBonusValor.value = '0';
        els.itemIcone.innerHTML = getAllIconOptions().map(function (ic) {
          return '<option value="' + escapeHtml(ic.id) + '">' + escapeHtml(ic.label) + '</option>';
        }).join('');
        els.modalAddItem.hidden = false;
      });
    }

    if (els.btnFillItemPreset) {
      els.btnFillItemPreset.addEventListener('click', function () {
        const preset = (DATA.ITEM_PRESETS || []).find(function (p) { return p.id === els.itemPresetSelect.value; });
        if (!preset) return;
        els.itemNome.value = preset.nome || '';
        els.itemTipo.value = preset.tipo || 'item';
        els.itemIcone.value = preset.icone || 'bag';
        els.itemQtd.value = String(preset.quantidade || 1);
        els.itemBonusDefesa.value = String(preset.bonusDefesa || 0);
        els.itemBonusAtributo.value = preset.bonusAtributo || '';
        els.itemBonusValor.value = String(preset.bonusValor || 0);
        els.itemFormula.value = preset.formula || '';
        els.itemTipoEfeito.value = preset.tipoEfeito || 'dano';
        els.itemAtributoAtaque.value = preset.atributoAtaque || 'fisico';
        els.itemDesc.value = preset.desc || '';
      });
    }

    if (els.addItemForm) {
      els.addItemForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const ch = getSelectedChar();
        if (!ch || isPlayerView()) return;
        const tipo = els.itemTipo.value || 'item';
        const equipable = tipo === 'arma' || tipo === 'armadura' || tipo === 'escudo' || tipo === 'acessorio';
        const item = {
          id: uid('inv'),
          nome: els.itemNome.value.trim(),
          tipo: tipo,
          icone: els.itemIcone.value || 'bag',
          quantidade: Math.max(1, parseInt(els.itemQtd.value, 10) || 1),
          equipado: equipable && Boolean(els.itemEquipado.checked),
          bonusDefesa: parseInt(els.itemBonusDefesa.value, 10) || 0,
          bonusAtributo: els.itemBonusAtributo.value || '',
          bonusValor: parseInt(els.itemBonusValor.value, 10) || 0,
          formula: (els.itemFormula.value || '').trim(),
          tipoEfeito: els.itemTipoEfeito.value || 'dano',
          atributoAtaque: els.itemAtributoAtaque.value || 'fisico',
          desc: (els.itemDesc.value || '').trim()
        };
        if (!item.nome) return;
        if (!Array.isArray(ch.inventario)) ch.inventario = [];
        if (item.equipado) {
          ch.inventario.forEach(function (other) {
            if (other.tipo === item.tipo) other.equipado = false;
          });
        }
        ch.inventario.push(item);
        addLog('<strong>' + escapeHtml(ch.nome) + '</strong> recebeu <strong>' + escapeHtml(item.nome) + '</strong> na mochila.', 'info');
        showToast(item.nome + ' adicionado!');
        els.modalAddItem.hidden = true;
        saveState();
        renderAll();
      });
    }

    if (els.inventoryList) {
      els.inventoryList.addEventListener('click', function (e) {
        const ch = getSelectedChar();
        if (!ch) return;
        const eqBtn = e.target.closest('[data-equip-item]');
        if (eqBtn) { toggleEquipItem(ch, eqBtn.dataset.equipItem); return; }
        const useBtn = e.target.closest('[data-use-item]');
        if (useBtn) { useInventoryItem(ch, useBtn.dataset.useItem); return; }
        if (isPlayerView()) return;
        const qtyBtn = e.target.closest('[data-item-qty]');
        if (qtyBtn) {
          const parts = qtyBtn.dataset.itemQty.split(':');
          const item = (ch.inventario || []).find(function (it) { return it.id === parts[0]; });
          if (item) {
            item.quantidade = (Number(item.quantidade) || 1) + parseInt(parts[1], 10);
            if (item.quantidade <= 0) {
              ch.inventario = ch.inventario.filter(function (x) { return x.id !== item.id; });
            }
            saveState();
            renderAll();
          }
          return;
        }
        const delBtn = e.target.closest('[data-item-del]');
        if (delBtn) {
          ch.inventario = (ch.inventario || []).filter(function (it) { return it.id !== delBtn.dataset.itemDel; });
          saveState();
          renderAll();
        }
      });
    }

    els.btnPassTurn.addEventListener('click', openInitiativePicker);

    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const m = document.getElementById(btn.dataset.closeModal);
        if (m) m.hidden = true;
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop && backdrop.dataset.lockBackdrop !== 'true') {
          backdrop.hidden = true;
        }
      });
    });

    if (els.charNivelAlma && els.charBonusProf) {
      els.charNivelAlma.addEventListener('input', function () {
        els.charBonusProf.value = String(DATA.getProficiencyByLevel(els.charNivelAlma.value));
      });
    }

    els.btnAutoCalcClass.addEventListener('click', function () {
      const spec = DATA.ESPECIALIZACOES[els.charClasse.value];
      if (!spec) return;
      const fis = parseInt(els.attrFisico.value, 10) || 0;
      const pre = parseInt(els.attrPresenca.value, 10) || 0;
      els.charVidaMax.value = String(Math.max(1, spec.hpBase + fis));
      els.charEspiritoMax.value = String(Math.max(0, spec.peBase + pre));
      els.charAvatarPreset.value = spec.presetAvatar;
      updateCharPortraitPreview();
    });

    els.charAvatarPreset.addEventListener('change', function () { draftAvatarUpload = null; els.charAvatarUrl.value = ''; updateCharPortraitPreview(); });
    els.charAvatarUrl.addEventListener('input', function () { draftAvatarUpload = null; updateCharPortraitPreview(); });
    els.charAvatarUpload.addEventListener('change', function (e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      compressImageFile(file, 256, function (dataUrl) {
        draftAvatarUpload = dataUrl;
        updateCharPortraitPreview();
      });
    });

    els.btnAddAbilityDraft.addEventListener('click', function () {
      draftAbilities.push({
        id: uid('hab'),
        nome: 'Nova Habilidade',
        categoria: 'Habilidade',
        acao: 'principal',
        custoPE: 1,
        custoAlma: 0,
        duracaoTurnos: 2,
        formula: '1d6+2',
        tipoEfeito: 'dano',
        icone: 'sparkle',
        animacao: 'arcano',
        requerAtaque: false,
        atributoAtaque: 'intelecto',
        isDefensiveReaction: false,
        isExtendEffect: false,
        condicaoAplicada: '',
        desc: ''
      });
      renderAbilityDrafts();
    });

    els.abilityDraftList.addEventListener('input', function (e) {
      const card = e.target.closest('[data-hab-idx]');
      if (!card) return;
      const idx = parseInt(card.dataset.habIdx, 10);
      const field = e.target.dataset.habField;
      if (!field || !draftAbilities[idx]) return;
      if (e.target.type === 'checkbox') draftAbilities[idx][field] = e.target.checked;
      else if (e.target.type === 'number') draftAbilities[idx][field] = parseInt(e.target.value, 10) || 0;
      else draftAbilities[idx][field] = e.target.value;
      if (field === 'tipoEfeito') {
        draftAbilities[idx].isExtendEffect = e.target.value === 'extensao';
        draftAbilities[idx].isDefensiveReaction = e.target.value === 'reducao';
      }
    });

    els.abilityDraftList.addEventListener('click', function (e) {
      const rem = e.target.closest('[data-remove-hab]');
      if (rem) { draftAbilities.splice(parseInt(rem.dataset.removeHab, 10), 1); renderAbilityDrafts(); return; }
      const testAnim = e.target.closest('[data-test-anim]');
      if (testAnim) {
        const hab = draftAbilities[parseInt(testAnim.dataset.testAnim, 10)];
        if (hab) playAbilityAnimation(hab.animacao || 'arcano', hab.nome);
      }
    });

    els.characterForm.addEventListener('submit', saveCharacterFromForm);

    els.pickerChoicesList.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-pick-next]');
      if (!btn) return;
      const nextChar = getChar(btn.dataset.pickNext);
      if (!nextChar) return;
      state.activeTurnId = nextChar.id;
      if (!isPlayerView()) state.selectedId = nextChar.id;
      addLog('<strong>Turno de ' + escapeHtml(nextChar.nome) + '</strong> (Iniciativa Pipoca — Rodada ' + state.round + ').', 'turn');
      const hasPendingSlow = (state.delayedAttacks || []).some(function (d) { return d.attackerId === nextChar.id; });
      if (hasPendingSlow) {
        showToast(nextChar.nome + ' tem golpe lento pronto para descarregar neste turno!', true);
      }
      els.modalInitiativePicker.hidden = true;
      saveState();
      renderAll();
    });

    els.btnForceNextRound.addEventListener('click', function () {
      startNextRound();
      els.modalInitiativePicker.hidden = true;
      saveState();
      renderAll();
    });

    if (els.btnAdjustPhotoSize) {
      els.btnAdjustPhotoSize.addEventListener('click', openPhotoAdjustModal);
    }
    if (els.photoSizePresets) {
      els.photoSizePresets.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-photo-size]');
        if (!btn || !els.photoSizeRange) return;
        els.photoSizeRange.value = btn.dataset.photoSize;
        updatePhotoAdjustPreview();
      });
    }
    [els.photoSizeRange, els.photoZoomRange, els.photoPosXRange, els.photoPosYRange, els.photoFitSelect].forEach(function (ctrl) {
      if (!ctrl) return;
      ctrl.addEventListener('input', updatePhotoAdjustPreview);
      ctrl.addEventListener('change', updatePhotoAdjustPreview);
    });
    if (els.btnResetPhotoAdjust) {
      els.btnResetPhotoAdjust.addEventListener('click', function () {
        if (els.photoSizeRange) els.photoSizeRange.value = '72';
        if (els.photoZoomRange) els.photoZoomRange.value = '100';
        if (els.photoPosXRange) els.photoPosXRange.value = '50';
        if (els.photoPosYRange) els.photoPosYRange.value = '50';
        if (els.photoFitSelect) els.photoFitSelect.value = 'cover';
        updatePhotoAdjustPreview();
      });
    }
    if (els.btnSavePhotoAdjust) {
      els.btnSavePhotoAdjust.addEventListener('click', savePhotoAdjust);
    }

    els.btnCritExtraDie.addEventListener('click', handleCritExtraDie);
    els.btnCritApplyLesion.addEventListener('click', handleCritApplyLesion);
    els.btnCritAdjacent.addEventListener('click', handleCritAdjacent);
  }

  function init() {
    cacheElements();
    populateStaticSelects();
    bindEvents();
    if (SYNC) {
      const urlCode = SYNC.getUrlRoomCode();
      if (urlCode) {
        activeRoomCode = SYNC.setRoomCode(urlCode);
        if (!session.loggedIn) {
          loginTab = 'player';
          connectAsPlayer(activeRoomCode);
        }
      }
      if (session.loggedIn) {
        startSyncForSession();
      }
    }
    renderAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
