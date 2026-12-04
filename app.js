(function () {
  'use strict';

  const DATA = window.RPGData;
  const DICE = window.RPGDice;
  const DICE3D = window.RPGDice3D;
  const SYNC = window.RPGSync;
  const STORAGE_KEY = 'rpg_tracker_state_v6';
  const SHEET_BANK_KEY = 'rpg_sheet_bank_v1';
  const SESSION_KEY = 'rpg_tracker_session_v2';
  const LAST_PLAYER_EMAIL_KEY = 'rpg_last_player_email_v1';
  const MASTER_PASSWORD = 'Luladroid13pingareactor';

  const els = {};
  let state = normalizeState(loadRawState());
  let sheetBank = loadSheetBank();
  let bankFilter = 'all';
  let bankSearch = '';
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
  let designatedCharId = SYNC ? SYNC.getUrlDesignatedCharId() : '';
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
      skillBonus: 'auto',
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

  function buildDefaultSheetBank() {
    const base = (DATA.DEFAULT_ROSTER || []).map(function (c, i) {
      return Object.assign(deepClone(c), {
        bankId: 'bank-default-' + (c.id || i),
        donoId: '',
        iniciativa: null,
        jaAgiu: false,
        condicoes: []
      });
    });
    base.push({
      bankId: 'bank-sample-lobo-espiritual',
      id: 'tpl-lobo-espiritual',
      nome: 'Lobo Espiritual',
      tipo: 'summon',
      donoId: '',
      visivelEmCombate: true,
      nivelAlma: 1,
      bonusProficiencia: 2,
      classe: 'Combatente',
      subclasse: 'Invocação',
      origem: 'Invocação Espiritual',
      avatarType: 'preset',
      avatarValue: 'combatente',
      vida: 14,
      vidaMax: 14,
      espirito: 6,
      espiritoMax: 6,
      alma: 1,
      almaMax: 1,
      defesa: 14,
      moedas: 0,
      inventario: [],
      atributos: { fisico: 4, presenca: 2, intelecto: 1, acuidade: 4, impulso: 4 },
      acoes: { principal: 1, principalMax: 1, bonus: 1, bonusMax: 1, reacao: 1, reacaoMax: 1 },
      pericias: ['Luta', 'Percepção', 'Atletismo', 'Reflexos'],
      habilidades: [
        {
          id: 'hab-lobo-mordida',
          nome: 'Mordida Espiritual',
          categoria: 'Combate',
          acao: 'principal',
          custoPE: 0,
          custoAlma: 0,
          duracaoTurnos: 1,
          formula: '1d8+4',
          tipoEfeito: 'dano',
          damageType: 'fisico',
          icone: 'slash',
          animacao: 'corte',
          requerAtaque: true,
          atributoAtaque: 'fisico',
          condicaoAplicada: '',
          desc: 'Investida feroz da invocação usando Físico.'
        }
      ],
      condicoes: [],
      iniciativa: null,
      jaAgiu: false
    });
    base.push({
      bankId: 'bank-sample-sentinela',
      id: 'tpl-sentinela-sombria',
      nome: 'Sentinela Sombria',
      tipo: 'enemy',
      donoId: '',
      visivelEmCombate: true,
      nivelAlma: 1,
      bonusProficiencia: 2,
      classe: 'Combatente',
      subclasse: '',
      origem: 'Ameaça das Ruínas',
      avatarType: 'preset',
      avatarValue: 'inimigo',
      vida: 32,
      vidaMax: 32,
      espirito: 10,
      espiritoMax: 10,
      alma: 2,
      almaMax: 3,
      defesa: 15,
      moedas: 0,
      inventario: [],
      atributos: { fisico: 4, presenca: 3, intelecto: 2, acuidade: 4, impulso: 4 },
      acoes: { principal: 1, principalMax: 1, bonus: 1, bonusMax: 1, reacao: 1, reacaoMax: 1 },
      pericias: ['Luta', 'Percepção', 'Intimidação', 'Reflexos'],
      habilidades: [
        {
          id: 'hab-tpl-garra',
          nome: 'Garra Sombria',
          categoria: 'Combate',
          acao: 'principal',
          custoPE: 0,
          custoAlma: 0,
          duracaoTurnos: 0,
          formula: '1d8+4',
          tipoEfeito: 'dano',
          damageType: 'fisico',
          icone: 'slash',
          animacao: 'corte',
          requerAtaque: true,
          atributoAtaque: 'fisico',
          condicaoAplicada: '',
          desc: 'Investida brutal com garras de ferro e sombra.'
        }
      ],
      condicoes: [],
      iniciativa: null,
      jaAgiu: false
    });
    return base;
  }

  function loadSheetBank() {
    try {
      const raw = localStorage.getItem(SHEET_BANK_KEY);
      if (!raw) {
        const defBank = buildDefaultSheetBank();
        try { localStorage.setItem(SHEET_BANK_KEY, JSON.stringify(defBank)); } catch (_e) {}
        return defBank;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : buildDefaultSheetBank();
    } catch (_err) {
      return buildDefaultSheetBank();
    }
  }

  function saveSheetBank() {
    try {
      localStorage.setItem(SHEET_BANK_KEY, JSON.stringify(sheetBank));
    } catch (err) {
      showToast('Aviso ao salvar Banco de Fichas: ' + err.message, true);
    }
  }

  function saveCharToBank(char) {
    if (!char || isPlayerView()) return;
    const snap = deepClone(char);
    snap.vida = snap.vidaMax;
    snap.espirito = snap.espiritoMax;
    snap.alma = snap.almaMax;
    snap.condicoes = [];
    snap.jaAgiu = false;
    snap.manobraWindowOpen = false;
    snap.iniciativa = null;
    snap.donoId = '';
    if (typeof snap.manobrasMax === 'number') {
      snap.manobras = snap.manobrasMax;
    }
    const existingIdx = sheetBank.findIndex(function (b) {
      return (snap.bankId && b.bankId === snap.bankId) || (b.nome === snap.nome && b.tipo === snap.tipo);
    });
    if (existingIdx >= 0) {
      snap.bankId = sheetBank[existingIdx].bankId;
      sheetBank[existingIdx] = snap;
      showToast('Ficha "' + snap.nome + '" atualizada no Banco!');
    } else {
      snap.bankId = uid('bank');
      sheetBank.unshift(snap);
      showToast('Ficha "' + snap.nome + '" salva no Banco!');
    }
    saveSheetBank();
    if (els.modalSheetBank && !els.modalSheetBank.hidden) renderSheetBank();
  }

  function getUniqueSceneName(baseName) {
    const clean = String(baseName || 'Ficha').trim();
    if (!state.characters.some(function (c) { return c.nome === clean; })) return clean;
    let n = 2;
    while (state.characters.some(function (c) { return c.nome === (clean + ' #' + n); })) {
      n += 1;
    }
    return clean + ' #' + n;
  }

  function spawnFromBank(bankId, assignOwnerId) {
    if (isPlayerView()) return;
    const tpl = sheetBank.find(function (b) { return b.bankId === bankId; });
    if (!tpl) return;
    const cloned = deepClone(tpl);
    delete cloned.bankId;
    cloned.id = uid('char');
    cloned.nome = getUniqueSceneName(tpl.nome);
    cloned.vida = cloned.vidaMax;
    cloned.espirito = cloned.espiritoMax;
    cloned.alma = cloned.almaMax;
    cloned.condicoes = [];
    cloned.jaAgiu = false;
    cloned.manobraWindowOpen = false;
    cloned.iniciativa = null;
    if (assignOwnerId) {
      cloned.tipo = 'summon';
      cloned.donoId = assignOwnerId;
    }
    if (Array.isArray(cloned.habilidades)) {
      cloned.habilidades = cloned.habilidades.map(function (h) {
        return Object.assign({}, h, { id: uid('hab') });
      });
    }
    const normalizedArr = normalizeState({ characters: [cloned] }).characters;
    const readyChar = normalizedArr[0] || cloned;
    state.characters.push(readyChar);
    state.selectedId = readyChar.id;
    const owner = assignOwnerId ? getChar(assignOwnerId) : null;
    addLog(
      '<strong>' + escapeHtml(readyChar.nome) + '</strong> foi adicionada do Banco de Fichas' +
      (owner ? (' (designada a <strong>' + escapeHtml(owner.nome) + '</strong>)') : '') + '.',
      'turn'
    );
    showToast(readyChar.nome + (owner ? (' invocada para ' + owner.nome + '!') : ' adicionada à mesa!'));
    saveState();
    renderAll();
  }

  function deleteFromBank(bankId) {
    if (isPlayerView()) return;
    const tpl = sheetBank.find(function (b) { return b.bankId === bankId; });
    if (!tpl || !confirm('Remover "' + tpl.nome + '" do Banco de Fichas?')) return;
    sheetBank = sheetBank.filter(function (b) { return b.bankId !== bankId; });
    saveSheetBank();
    renderSheetBank();
    showToast('Ficha removida do Banco.');
  }

  function renderSheetBank() {
    if (!els.sheetBankGrid) return;
    if (els.bankFilterTabs) {
      els.bankFilterTabs.querySelectorAll('[data-bank-filter]').forEach(function (btn) {
        btn.classList.toggle('active', btn.dataset.bankFilter === bankFilter);
      });
    }
    if (els.bankAssignPlayerSelect) {
      const prevVal = els.bankAssignPlayerSelect.value;
      const owners = state.characters.filter(function (c) { return c.tipo === 'player' && !c.donoId; });
      els.bankAssignPlayerSelect.innerHTML = (owners.length ? '' : '<option value="">Nenhum jogador em cena</option>') +
        owners.map(function (p) {
          return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.nome) + '</option>';
        }).join('');
      if (prevVal && owners.some(function (p) { return p.id === prevVal; })) {
        els.bankAssignPlayerSelect.value = prevVal;
      }
    }

    const q = bankSearch.trim().toLowerCase();
    const list = sheetBank.filter(function (b) {
      if (bankFilter !== 'all' && (b.tipo || 'player') !== bankFilter) return false;
      if (!q) return true;
      return String(b.nome || '').toLowerCase().includes(q) ||
        String(b.classe || '').toLowerCase().includes(q) ||
        String(b.origem || '').toLowerCase().includes(q);
    });

    els.sheetBankGrid.innerHTML = list.length
      ? list.map(function (b) {
          const roleTag = b.tipo === 'enemy' ? 'Criatura' : (b.tipo === 'summon' ? 'Invocação' : 'Jogador');
          const habCount = Array.isArray(b.habilidades) ? b.habilidades.length : 0;
          return (
            '<div class="bank-card">' +
              '<div class="bank-card-head">' +
                '<div class="gm-card-id">' +
                  '<span class="gm-card-avatar">' + renderAvatarHtml(b) + '</span>' +
                  '<div><strong>' + escapeHtml(b.nome) + '</strong><div class="subtle-hint">' + escapeHtml(b.classe || '—') + (b.origem ? ' • ' + escapeHtml(b.origem) : '') + '</div></div>' +
                '</div>' +
                '<span class="soft-pill">' + roleTag + '</span>' +
              '</div>' +
              '<div class="bank-card-stats">' +
                '<span class="ability-tag">PV ' + escapeHtml(b.vidaMax) + '</span>' +
                '<span class="ability-tag tag-pe">PE ' + escapeHtml(b.espiritoMax) + '</span>' +
                '<span class="ability-tag">DEF ' + escapeHtml(b.defesa) + '</span>' +
                '<span class="ability-tag">Nív ' + escapeHtml(b.nivelAlma || 1) + '</span>' +
                '<span class="ability-tag">' + habCount + ' hab.</span>' +
              '</div>' +
              '<div class="bank-card-actions">' +
                '<button type="button" class="btn-primary btn-sm" data-bank-spawn="' + escapeHtml(b.bankId) + '">+ Em Cena</button>' +
                '<button type="button" class="btn-secondary btn-sm" data-bank-spawn-summon="' + escapeHtml(b.bankId) + '" title="Invocar e designar ao jogador selecionado acima">+ Invocação</button>' +
                '<button type="button" class="btn-ghost btn-sm btn-danger-subtle" data-bank-delete="' + escapeHtml(b.bankId) + '">Excluir</button>' +
              '</div>' +
            '</div>'
          );
        }).join('')
      : '<span class="empty-hint">Nenhuma ficha encontrada no banco com este filtro.</span>';
  }

  function loadRawState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_err) {
      return null;
    }
  }

  function normalizeConditionList(condList) {
    return Array.isArray(condList) ? condList.filter(Boolean).map(function (cond) {
      let mappedName = cond.nome === 'Caído' ? 'No chão (Derrubado)' : cond.nome;
      if (mappedName === 'Sangramento') mappedName = 'Sangrando';
      const preset = DATA.CONDICOES_PRESETS.find(function (p) { return p.nome === mappedName; });
      const merged = Object.assign({}, preset ? {
        dotFormula: preset.dotFormula || '',
        dotPerTurn: Boolean(preset.dotPerTurn),
        rollEffect: preset.rollEffect || '',
        rollPenalty: preset.rollPenalty || 0,
        consumeOnRoll: Boolean(preset.consumeOnRoll),
        stackable: Boolean(preset.stackable),
        maxStacks: preset.maxStacks || 0,
        damageReduction: preset.damageReduction || 0,
        blocksActions: Boolean(preset.blocksActions),
        halfMovement: Boolean(preset.halfMovement),
        isProne: Boolean(preset.isProne),
        icone: preset.icone || 'star'
      } : {}, cond, { nome: mappedName });
      if (merged.nome === 'No chão (Derrubado)' && merged.rollEffect === 'desvantagem' && !merged.isGmNextRollGrant) {
        merged.rollEffect = '';
      }
      if (merged.nome === 'No chão (Derrubado)') {
        merged.isProne = true;
        merged.halfMovement = true;
      }
      if (merged.nome === 'Agarrado') {
        merged.halfMovement = true;
      }
      if (merged.nome === 'Sangrando') {
        merged.dotPerTurn = true;
        if (!merged.dotFormula) merged.dotFormula = '1d4';
      }
      return merged;
    }) : [];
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
    merged.autoApplyDamage = true;
    merged.animationsEnabled = true;
    merged.reactionPopupEnabled = true;
    merged.selectedRollAttr = raw.selectedRollAttr || 'intelecto';
    merged.skillBonus = (raw.skillBonus === 'auto' || raw.skillBonus === undefined) ? 'auto' : (Number.isFinite(Number(raw.skillBonus)) ? Number(raw.skillBonus) : 'auto');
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
      copy.playerEmail = normalizeEmail(copy.playerEmail);
      copy.playerPassword = typeof copy.playerPassword === 'string' ? copy.playerPassword.trim() : '';
      copy.avatarSize = Math.max(56, Math.min(160, Number(copy.avatarSize) || 72));
      copy.avatarZoom = Math.max(100, Math.min(220, Number(copy.avatarZoom) || 100));
      copy.avatarPosX = Number.isFinite(Number(copy.avatarPosX)) ? Math.max(0, Math.min(100, Number(copy.avatarPosX))) : 50;
      copy.avatarPosY = Number.isFinite(Number(copy.avatarPosY)) ? Math.max(0, Math.min(100, Number(copy.avatarPosY))) : 50;
      copy.avatarFit = copy.avatarFit === 'contain' ? 'contain' : 'cover';
      copy.lastAbilityPeCost = Number.isFinite(copy.lastAbilityPeCost) ? copy.lastAbilityPeCost : null;
      copy.manobraWindowOpen = Boolean(copy.manobraWindowOpen);
      if (typeof copy.manobrasMax === 'number') {
        copy.manobras = Math.max(0, Math.min(copy.manobrasMax, Number(copy.manobras ?? copy.manobrasMax)));
      }
      copy.condicoes = normalizeConditionList(copy.condicoes);

      copy.habilidades = Array.isArray(copy.habilidades) ? copy.habilidades.map(function (hab) {
        const normalized = Object.assign({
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
          isNarrativeOnly: false,
          applyConditionToSelf: false,
          isRanged: false,
          damageType: 'fisico'
        }, hab);
        if (normalized.specialMechanic === 'lenhador_dobrar') {
          normalized.formula = '';
          normalized.requerAtaque = false;
          normalized.isNarrativeOnly = true;
          if (normalized.acao === 'livre') normalized.acao = 'principal';
        }
        if (normalized.condicaoAplicada === 'Caído') {
          normalized.condicaoAplicada = 'No chão (Derrubado)';
        }
        if (normalized.id === 'hab-dux-juramento' || String(normalized.nome || '').toLowerCase() === 'juramento escarlate') {
          normalized.condicaoAplicada = 'Juramento Escarlate';
          normalized.duracaoTurnos = 5;
          normalized.applyConditionToSelf = true;
        }
        return normalized;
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

  let lastBroadcastResourcesSig = '';

  function buildSyncPayload() {
    return {
      senderCharId: isPlayerView() ? session.playerCharId : null,
      shared: extractSharedState(),
      pendingReaction: pendingIncomingAttack ? deepClone(pendingIncomingAttack) : null
    };
  }

  function buildResourcePatchPayload() {
    return {
      syncRev: Number(state.syncRev) || 1,
      ts: Date.now(),
      resources: state.characters.map(function (c) {
        return {
          id: c.id,
          vida: Number(c.vida) || 0,
          vidaMax: Number(c.vidaMax) || 1,
          espirito: Number(c.espirito) || 0,
          espiritoMax: Number(c.espiritoMax) || 0,
          alma: Number(c.alma) || 0,
          almaMax: Number(c.almaMax) || 5,
          condicoes: deepClone(c.condicoes || [])
        };
      })
    };
  }

  function snapshotCharResources(chars) {
    const map = Object.create(null);
    (Array.isArray(chars) ? chars : []).forEach(function (c) {
      if (!c || !c.id) return;
      map[c.id] = {
        vida: Number(c.vida) || 0,
        espirito: Number(c.espirito) || 0,
        alma: Number(c.alma) || 0,
        condicoes: (c.condicoes || []).map(function (cond) {
          return {
            id: cond.id || '',
            nome: cond.nome || '',
            turnos: Number(cond.turnos) || 0,
            stacks: Number(cond.stacks) || 1
          };
        })
      };
    });
    return map;
  }

  function pulseConditionsUi() {
    [els.conditionsList, els.hudConditionsStrip].forEach(function (el) {
      if (!el) return;
      el.classList.remove('is-live-pulse');
      void el.offsetWidth;
      el.classList.add('is-live-pulse');
      clearTimeout(el._liveCondTimer);
      el._liveCondTimer = setTimeout(function () {
        el.classList.remove('is-live-pulse');
      }, 650);
    });
  }

  function pulseResourceUi(resKey, diff) {
    if (!diff) return;
    const targets = resKey === 'vida'
      ? [els.vidaFill, els.vidaText, els.hudVidaText]
      : (resKey === 'espirito' ? [els.espiritoFill, els.espiritoText, els.hudEspiritoText] : []);
    const dirClass = diff > 0 ? 'is-delta-up' : 'is-delta-down';
    targets.forEach(function (el) {
      if (!el) return;
      el.classList.remove('is-live-pulse', 'is-delta-up', 'is-delta-down');
      void el.offsetWidth;
      el.classList.add('is-live-pulse', dirClass);
      clearTimeout(el._livePulseTimer);
      el._livePulseTimer = setTimeout(function () {
        el.classList.remove('is-live-pulse', 'is-delta-up', 'is-delta-down');
      }, 650);
    });
  }

  function collectResourceChanges(prevMap) {
    let selectedVidaDiff = 0;
    let selectedPeDiff = 0;
    let selectedCondChanged = false;
    const condToasts = [];
    if (!prevMap) {
      return { selectedVidaDiff: 0, selectedPeDiff: 0, selectedCondChanged: false, condToasts: [] };
    }

    state.characters.forEach(function (c) {
      if (!c || !c.id || !prevMap[c.id]) return;
      const prev = prevMap[c.id];
      const vidaDiff = (Number(c.vida) || 0) - prev.vida;
      const peDiff = (Number(c.espirito) || 0) - prev.espirito;

      if (c.id === state.selectedId) {
        selectedVidaDiff = vidaDiff;
        selectedPeDiff = peDiff;
      }

      const prevConds = prev.condicoes || [];
      const nextConds = c.condicoes || [];
      const prevSig = JSON.stringify(prevConds);
      const nextSig = JSON.stringify(nextConds.map(function (cond) {
        return {
          id: cond.id || '',
          nome: cond.nome || '',
          turnos: Number(cond.turnos) || 0,
          stacks: Number(cond.stacks) || 1
        };
      }));
      let condBadgeText = '';
      if (prevSig !== nextSig) {
        if (c.id === state.selectedId) selectedCondChanged = true;
        const added = nextConds.filter(function (nc) {
          const pc = prevConds.find(function (x) { return (x.id && x.id === nc.id) || x.nome === nc.nome; });
          return !pc || (Number(nc.stacks) || 1) > (Number(pc.stacks) || 1);
        });
        const removed = prevConds.filter(function (pc) {
          return !nextConds.some(function (nc) { return (pc.id && pc.id === nc.id) || nc.nome === pc.nome; });
        });
        if (added.length > 0) {
          const first = added[0];
          condBadgeText = '+ ' + first.nome;
          if (condToasts.length < 2) {
            condToasts.push('Condição em ' + c.nome + ': +' + first.nome + ' (' + (first.turnos || 1) + 't)');
          }
        } else if (removed.length > 0) {
          condBadgeText = '- ' + removed[0].nome;
          if (condToasts.length < 2) {
            condToasts.push('Condição encerrada em ' + c.nome + ': ' + removed[0].nome);
          }
        }
      }

      if (!shouldHideCharStats(c)) {
        if (vidaDiff !== 0 && peDiff !== 0) {
          const vText = (vidaDiff > 0 ? '+' : '') + vidaDiff + ' PV';
          const pText = (peDiff > 0 ? '+' : '') + peDiff + ' PE';
          queueFloatingNumber(c.id, vText + ' • ' + pText, vidaDiff > 0 ? 'heal' : 'dmg');
          return;
        }
        if (vidaDiff !== 0) {
          queueFloatingNumber(c.id, (vidaDiff > 0 ? '+' : '') + vidaDiff + ' PV', vidaDiff > 0 ? 'heal' : 'dmg');
          return;
        }
        if (peDiff !== 0) {
          queueFloatingNumber(c.id, (peDiff > 0 ? '+' : '') + peDiff + ' PE', 'pe');
          return;
        }
      }

      if (condBadgeText) {
        queueFloatingNumber(c.id, condBadgeText, 'cond');
      }
    });

    return {
      selectedVidaDiff: selectedVidaDiff,
      selectedPeDiff: selectedPeDiff,
      selectedCondChanged: selectedCondChanged,
      condToasts: condToasts
    };
  }

  function applyResourcePatch(patch) {
    if (!patch || !Array.isArray(patch.resources)) return;
    const prevMap = snapshotCharResources(state.characters);
    const byId = Object.create(null);
    patch.resources.forEach(function (item) {
      if (item && item.id) byId[item.id] = item;
    });

    let changed = false;
    isApplyingRemoteSync = true;
    try {
      state.characters.forEach(function (c) {
        const item = byId[c.id];
        if (!item) return;
        const nextVidaMax = Math.max(1, Number(item.vidaMax) || Number(c.vidaMax) || 1);
        const nextPeMax = Math.max(0, Number.isFinite(Number(item.espiritoMax)) ? Number(item.espiritoMax) : Number(c.espiritoMax) || 0);
        const nextAlmaMax = Math.max(0, Number.isFinite(Number(item.almaMax)) ? Number(item.almaMax) : Number(c.almaMax) || 5);
        const nextVida = Math.max(0, Math.min(nextVidaMax, Number(item.vida) || 0));
        const nextPe = Math.max(0, Math.min(nextPeMax, Number(item.espirito) || 0));
        const nextAlma = Math.max(0, Math.min(nextAlmaMax, Number(item.alma) || 0));

        if (c.vida !== nextVida || c.vidaMax !== nextVidaMax || c.espirito !== nextPe || c.espiritoMax !== nextPeMax || c.alma !== nextAlma || c.almaMax !== nextAlmaMax) {
          c.vidaMax = nextVidaMax;
          c.vida = nextVida;
          c.espiritoMax = nextPeMax;
          c.espirito = nextPe;
          c.almaMax = nextAlmaMax;
          c.alma = nextAlma;
          changed = true;
        }

        if (Array.isArray(item.condicoes)) {
          const nextConds = normalizeConditionList(item.condicoes);
          if (JSON.stringify(c.condicoes || []) !== JSON.stringify(nextConds)) {
            c.condicoes = nextConds;
            changed = true;
          }
        }
      });

      if (Number(patch.syncRev) > Number(state.syncRev || 0)) {
        state.syncRev = Number(patch.syncRev);
      }

      if (!changed) return;
      const deltas = collectResourceChanges(prevMap);
      saveState({ localOnly: true });
      renderAll();
      if (deltas.selectedVidaDiff) pulseResourceUi('vida', deltas.selectedVidaDiff);
      if (deltas.selectedPeDiff) pulseResourceUi('espirito', deltas.selectedPeDiff);
      if (deltas.selectedCondChanged) pulseConditionsUi();
      deltas.condToasts.forEach(function (msg) { showToast(msg); });
    } finally {
      isApplyingRemoteSync = false;
    }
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

  let hadLoginSyncToast = false;

  function applySharedState(remoteShared, remotePendingReaction, opts) {
    if (!remoteShared || !Array.isArray(remoteShared.characters)) return;
    const prevActiveTurnId = state.activeTurnId;
    const prevResourceMap = snapshotCharResources(state.characters);
    const skipStorageWrite = Boolean(opts && opts.skipStorageWrite);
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
      const deltas = collectResourceChanges(prevResourceMap);
      pendingIncomingAttack = remotePendingReaction ? deepClone(remotePendingReaction) : null;
      saveState({ localOnly: true, skipStorageWrite: skipStorageWrite });
      refreshReactionModalAfterSync();
      renderAll();
      if (deltas.selectedVidaDiff) pulseResourceUi('vida', deltas.selectedVidaDiff);
      if (deltas.selectedPeDiff) pulseResourceUi('espirito', deltas.selectedPeDiff);
      if (deltas.selectedCondChanged) pulseConditionsUi();
      deltas.condToasts.forEach(function (msg) { showToast(msg); });
      if (!session.loggedIn && !hadLoginSyncToast) {
        hadLoginSyncToast = true;
        showToast('Conectado à sala ' + activeRoomCode + '! Fichas sincronizadas.');
      }
      if (isPlayerView() && state.activeTurnId && state.activeTurnId !== prevActiveTurnId) {
        const nextTurnChar = getChar(state.activeTurnId);
        if (nextTurnChar && isOwnedBySessionPlayer(nextTurnChar)) {
          showToast('É o seu turno! (' + nextTurnChar.nome + ')');
        }
      }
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
      els.syncStatusPill.title = 'Clique para sincronizar PV/PE agora';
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
      getSyncRev: function () { return Number(state.syncRev) || 0; },
      getPayload: function () { return buildSyncPayload(); },
      onPlayerSync: function (payload) {
        if (!payload || !payload.shared) return;
        const senderId = payload.senderCharId || null;
        const incomingShared = deepClone(payload.shared);
        const playerAdvancedRound = Number(incomingShared.round) > Number(state.round);
        if (playerAdvancedRound) {
          startNextRound();
          incomingShared.round = state.round;
          incomingShared.logs = deepClone(state.logs);
        }
        if (Array.isArray(incomingShared.characters)) {
          incomingShared.characters = incomingShared.characters.map(function (rc) {
            if (!rc) return null;
            const localChar = getChar(rc.id);
            if (!localChar) return null;
            const isSenderOwned = Boolean(senderId && rc.tipo !== 'enemy' && (rc.id === senderId || rc.donoId === senderId));
            if (!isSenderOwned || playerAdvancedRound) {
              const incomingPe = Number(rc.espirito);
              const nextPe = (!playerAdvancedRound && rc.tipo !== 'enemy' && Number.isFinite(incomingPe) && incomingPe > Number(localChar.espirito || 0))
                ? Math.max(0, Math.min(localChar.espiritoMax, incomingPe))
                : localChar.espirito;
              return Object.assign({}, deepClone(localChar), {
                vida: playerAdvancedRound
                  ? localChar.vida
                  : (Number.isFinite(Number(rc.vida)) ? Math.max(0, Math.min(localChar.vidaMax, Number(rc.vida))) : localChar.vida),
                espirito: playerAdvancedRound ? localChar.espirito : nextPe,
                condicoes: playerAdvancedRound
                  ? localChar.condicoes
                  : (Array.isArray(rc.condicoes) ? rc.condicoes : localChar.condicoes)
              });
            }
            return Object.assign({}, rc, {
              nome: localChar.nome,
              tipo: localChar.tipo,
              donoId: localChar.donoId,
              classe: localChar.classe,
              subclasse: localChar.subclasse,
              origem: localChar.origem,
              defesa: localChar.defesa,
              vidaMax: localChar.vidaMax,
              espiritoMax: localChar.espiritoMax,
              almaMax: localChar.almaMax,
              nivelAlma: localChar.nivelAlma,
              bonusProficiencia: localChar.bonusProficiencia,
              resistenciaFisica: localChar.resistenciaFisica,
              movimentosLentos: localChar.movimentosLentos,
              visivelEmCombate: localChar.visivelEmCombate,
              playerEmail: localChar.playerEmail,
              playerPassword: localChar.playerPassword,
              atributos: deepClone(localChar.atributos),
              pericias: deepClone(localChar.pericias),
              habilidades: deepClone(localChar.habilidades),
              manobrasMax: localChar.manobrasMax
            });
          }).filter(Boolean);
        }
        applySharedState(incomingShared, payload.pendingReaction);
        const hostPatch = buildResourcePatchPayload();
        lastBroadcastResourcesSig = JSON.stringify(hostPatch.resources);
        SYNC.broadcastResourcePatch(hostPatch);
        SYNC.broadcastState(buildSyncPayload());
      },
      onReactionChoice: function (msg) {
        if (!msg || !pendingIncomingAttack || pendingIncomingAttack.targetIdsQueue.length === 0) return;
        const nextDefId = pendingIncomingAttack.targetIdsQueue[0];
        const defender = getChar(nextDefId);
        if (!defender || defender.tipo === 'enemy') return;
        if (msg.defenderId && nextDefId !== msg.defenderId) return;
        if (msg.senderCharId && defender.id !== msg.senderCharId && defender.donoId !== msg.senderCharId) return;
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
      getSyncRev: function () { return Number(state.syncRev) || 0; },
      onResourcePatch: function (patch) {
        applyResourcePatch(patch);
      },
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

  function isCharDead(c) {
    return Boolean(c && Number(c.vida) <= 0);
  }

  function getWaitingTurnBlocker() {
    if (!isPlayerView()) return null;
    const activeTurn = getChar(state.activeTurnId);
    if (activeTurn && !isOwnedBySessionPlayer(activeTurn)) {
      return activeTurn;
    }
    return null;
  }

  function blockIfWaitingTurn() {
    const blocker = getWaitingTurnBlocker();
    if (!blocker) return false;
    showToast('Aguardando a sua vez (turno de ' + blocker.nome + ').', true);
    return true;
  }

  function triggerTurnStartEffects(char) {
    if (!char || isCharDead(char) || !Array.isArray(char.condicoes) || char.condicoes.length === 0) return;
    let totalTurnDmg = 0;
    let tickedAny = false;
    char.condicoes.forEach(function (cond) {
      if (!cond || !cond.dotPerTurn || !cond.dotFormula) return;
      if (Number(cond.lastTickRound) === Number(state.round)) return;
      if (char.vida <= 0) return;
      try {
        const r = DICE.rollFormula(cond.dotFormula);
        const before = char.vida;
        char.vida = Math.max(0, char.vida - r.total);
        cond.lastTickRound = state.round;
        cond.turnos = (Number(cond.turnos) || 1) - 1;
        totalTurnDmg += r.total;
        tickedAny = true;
        queueFloatingNumber(char.id, '-' + r.total + ' PV', 'dmg');
        addLog(
          '<strong>' + escapeHtml(cond.nome) + '</strong> causou <strong>-' + r.total + ' de dano</strong> em <strong>' + escapeHtml(char.nome) + '</strong> (' + before + ' → ' + char.vida + ' PV • ' + escapeHtml(r.breakdown) + ').',
          'damage'
        );
        showToast(char.nome + ' sofreu -' + r.total + ' PV de ' + cond.nome + '!', true);
      } catch (_e) {}
    });
    if (tickedAny) {
      char.condicoes = char.condicoes.filter(function (cond) {
        return !(cond && cond.dotPerTurn && Number(cond.turnos) <= 0);
      });
      if (totalTurnDmg > 0) {
        playEffect3D('fire', totalTurnDmg, char.nome);
      }
    }
  }

  function passTurnRandomlyFromDead(deadChar) {
    if (!deadChar) return;
    deadChar.jaAgiu = true;
    deadChar.manobraWindowOpen = false;
    const livingVisible = state.characters.filter(function (c) {
      return !isCharDead(c) && c.visivelEmCombate !== false;
    });
    let candidates = livingVisible.filter(function (c) { return !c.jaAgiu; });
    if (candidates.length === 0 && livingVisible.length > 0) {
      startNextRound();
      candidates = state.characters.filter(function (c) {
        return !isCharDead(c) && c.visivelEmCombate !== false && !c.jaAgiu;
      });
    }
    if (candidates.length > 0) {
      const nextChar = candidates[Math.floor(Math.random() * candidates.length)];
      state.activeTurnId = nextChar.id;
      if (!isPlayerView() && state.selectedId === deadChar.id) {
        state.selectedId = nextChar.id;
      }
      addLog('<strong>' + escapeHtml(deadChar.nome) + '</strong> foi derrotado (0 PV) e passou a vez aleatoriamente para <strong>' + escapeHtml(nextChar.nome) + '</strong>!', 'turn');
      showToast(deadChar.nome + ' foi derrotado! Vez passou aleatoriamente para ' + nextChar.nome + '.');
      triggerTurnStartEffects(nextChar);
    } else {
      state.activeTurnId = null;
    }
  }

  function ensureActiveTurnNotDead() {
    let changed = false;
    const maxSteps = Math.max(1, state.characters.length + 1);
    for (let step = 0; step < maxSteps; step += 1) {
      const active = getChar(state.activeTurnId);
      if (!active || !isCharDead(active)) break;
      passTurnRandomlyFromDead(active);
      changed = true;
    }
    return changed;
  }

  function saveState(opts) {
    const localOnly = Boolean(opts && opts.localOnly);
    const skipStorageWrite = Boolean(opts && opts.skipStorageWrite);
    if (!isApplyingRemoteSync && !localOnly) {
      ensureActiveTurnNotDead();
      state.syncRev = (Number(state.syncRev) || 0) + 1;
    }
    if (!skipStorageWrite) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (err) {
        showToast('Aviso: limite de armazenamento atingido (' + err.message + ').', true);
      }
    }
    if (!isApplyingRemoteSync && !localOnly && SYNC && session.loggedIn) {
      if (session.role === 'gm') {
        const resPatch = buildResourcePatchPayload();
        const sig = JSON.stringify(resPatch.resources);
        if (sig !== lastBroadcastResourcesSig) {
          lastBroadcastResourcesSig = sig;
          SYNC.broadcastResourcePatch(resPatch);
        }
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

  function normalizeEmail(raw) {
    return String(raw || '').trim().toLowerCase();
  }

  function isPlayerView() {
    return session.loggedIn && session.role === 'player';
  }

  function isOwnedBySessionPlayer(c) {
    if (!c) return false;
    if (!isPlayerView()) return true;
    if (c.tipo === 'enemy') return false;
    if (c.id === session.playerCharId || c.donoId === session.playerCharId) return true;
    if (session.playerEmail && normalizeEmail(c.playerEmail) === normalizeEmail(session.playerEmail)) return true;
    return false;
  }

  function shouldHideCharStats(c) {
    return isPlayerView() && !isOwnedBySessionPlayer(c);
  }

  function getVisibleCharacters() {
    if (!isPlayerView()) return state.characters;
    return state.characters.filter(function (c) {
      return isOwnedBySessionPlayer(c) || (c.tipo === 'player' && !c.donoId) || c.visivelEmCombate !== false;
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
          isRanged: Boolean(item.isRanged || item.icone === 'bow' || /disparo|tiro|arco|besta|flecha|arremess/i.test(String(item.nome || ''))),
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

  function getEffectiveSkillBonus(char) {
    if (isPlayerView()) {
      return getProficiencyBonus(char);
    }
    if (state.skillBonus === 'auto' || state.skillBonus === undefined || !Number.isFinite(Number(state.skillBonus))) {
      return getProficiencyBonus(char);
    }
    return Number(state.skillBonus) || 0;
  }

  function isManeuverAbility(hab) {
    if (!hab) return false;
    return hab.grupoCarga === 'manobras' || /^manobra:/i.test(String(hab.nome || '').trim());
  }

  function isPhysicalAttackAbility(hab) {
    if (!hab || !hab.requerAtaque || isManeuverAbility(hab)) return false;
    if ((hab.damageType || 'fisico') === 'psiquico') return false;
    return Boolean(hab.isWeaponItem || hab.categoria === 'Combate' || hab.atributoAtaque === 'fisico' || hab.atributoAtaque === 'acuidade');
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

  function consumeAfterRollConditions(char, attrKey) {
    if (!char || !Array.isArray(char.condicoes)) return;
    const before = char.condicoes.length;
    char.condicoes = char.condicoes.filter(function (c) {
      if (!c.consumeOnRoll) return true;
      if (c.attrKey && c.attrKey !== (attrKey || '')) return true;
      return false;
    });
    if (char.condicoes.length !== before) {
      addLog('Efeito temporário de rolagem em <strong>' + escapeHtml(char.nome) + '</strong> foi consumido.', 'info');
    }
  }

  function isCharProne(char) {
    return Boolean(char && Array.isArray(char.condicoes) && char.condicoes.some(function (cond) {
      return cond && (cond.isProne || cond.nome === 'No chão (Derrubado)' || cond.nome === 'Caído');
    }));
  }

  function getGrappledCondition(char) {
    if (!char || !Array.isArray(char.condicoes)) return null;
    return char.condicoes.find(function (cond) {
      return cond && cond.nome === 'Agarrado';
    }) || null;
  }

  function hasHalfMovement(char) {
    if (!char || !Array.isArray(char.condicoes)) return false;
    return isCharProne(char) || Boolean(getGrappledCondition(char)) || char.condicoes.some(function (cond) {
      return Boolean(cond && cond.halfMovement);
    });
  }

  function isRangedAttackProfile(hab, label) {
    if (hab && (hab.isRanged || hab.icone === 'bow')) return true;
    const text = String((hab && ((hab.nome || '') + ' ' + (hab.desc || ''))) || label || '');
    return /disparo|tiro|arco|besta|flecha|arremess|mira|longa\s*dist/i.test(text);
  }

  function getTargetAttackModifiers(attacker, defender, isRanged) {
    let advantage = false;
    let disadvantage = false;
    const reasons = [];
    if (!defender) return { advantage: false, disadvantage: false, reasons: reasons };

    const grap = getGrappledCondition(defender);
    if (grap) {
      if (isRanged) {
        disadvantage = true;
        reasons.push('Disparo contra Agarrado (Desvantagem)');
      } else if (attacker && grap.sourceId && grap.sourceId === attacker.id) {
        advantage = true;
        reasons.push('Agarrando o alvo (Vantagem)');
      }
    }

    if (isCharProne(defender)) {
      if (isRanged) {
        disadvantage = true;
        reasons.push('Disparo contra No chão/Derrubado (Desvantagem)');
      } else if (attacker && !isCharProne(attacker)) {
        advantage = true;
        reasons.push('Alvo No chão/Derrubado (Vantagem)');
      }
    }

    return { advantage: advantage, disadvantage: disadvantage, reasons: reasons };
  }

  function combineRollModes(baseMode, extraMod) {
    const base = baseMode || { advantage: false, disadvantage: false, penalty: 0, reasons: [] };
    const extra = extraMod || { advantage: false, disadvantage: false, reasons: [] };
    const hasAdv = Boolean(base.advantage || extra.advantage);
    const hasDis = Boolean(base.disadvantage || extra.disadvantage);
    const reasons = (base.reasons || []).concat(extra.reasons || []);
    if (hasAdv && hasDis) {
      return {
        advantage: false,
        disadvantage: false,
        penalty: Number(base.penalty) || 0,
        reasons: reasons.concat('Vantagem/Desvantagem anuladas')
      };
    }
    return {
      advantage: hasAdv,
      disadvantage: hasDis,
      penalty: Number(base.penalty) || 0,
      reasons: reasons
    };
  }

  function getEffectiveRollMode(char, attrKey) {
    let hasAdv = !isPlayerView() && state.rollMode === 'vantagem';
    let hasDis = !isPlayerView() && state.rollMode === 'desvantagem';
    const reasons = [];
    const condFx = getConditionRollEffects(char);

    if (condFx.forceDisadvantage) {
      hasDis = true;
    }
    condFx.reasons.forEach(function (r) { reasons.push(r); });

    if (char && Array.isArray(char.condicoes)) {
      char.condicoes.forEach(function (cond) {
        if (cond.attrKey && (!attrKey || cond.attrKey !== attrKey)) return;
        if (cond.rollEffect === 'vantagem' || cond.nome === 'Vantagem') {
          hasAdv = true;
          reasons.push(cond.isGmNextRollGrant ? cond.nome : 'Vantagem (Condição)');
        }
        if (cond.rollEffect === 'desvantagem' || cond.nome === 'Desvantagem') {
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

  function grantNextRollEffect(targetChar, effectKind, attrKey) {
    if (isPlayerView() || !targetChar) return;
    const cleanAttr = attrKey || '';
    const attrMeta = cleanAttr ? DATA.ATRIBUTOS.find(function (a) { return a.key === cleanAttr; }) : null;
    const attrLabel = attrMeta ? attrMeta.label : 'Qualquer Teste';
    const isAdv = effectKind === 'vantagem';
    const condName = (isAdv ? 'Vantagem' : 'Desvantagem') + ' (Próx. ' + attrLabel + ')';
    if (!Array.isArray(targetChar.condicoes)) targetChar.condicoes = [];
    targetChar.condicoes = targetChar.condicoes.filter(function (c) {
      return !(c.isGmNextRollGrant && (c.attrKey || '') === cleanAttr);
    });
    targetChar.condicoes.push({
      id: uid('cond'),
      nome: condName,
      cor: isAdv ? '#3c98c9' : '#8e4c9c',
      tipo: isAdv ? 'positiva' : 'negativa',
      icone: isAdv ? 'star' : 'eye',
      rollEffect: isAdv ? 'vantagem' : 'desvantagem',
      attrKey: cleanAttr,
      consumeOnRoll: true,
      isGmNextRollGrant: true,
      turnos: 99,
      detalhe: ''
    });
    queueFloatingNumber(targetChar.id, '+ ' + (isAdv ? 'Vantagem' : 'Desvant.') + ' (' + (attrMeta ? attrMeta.abbr : 'Teste') + ')', 'cond');
    addLog('<strong>Mestre</strong> concedeu <strong>' + escapeHtml(condName) + '</strong> para <strong>' + escapeHtml(targetChar.nome) + '</strong>.', 'turn');
    showToast(condName + ' aplicada em ' + targetChar.nome + '!');
    saveState();
    renderAll();
    pulseConditionsUi();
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
      'loginPlayerPanel', 'loginPlayerRoomCode', 'btnConnectRoom', 'loginSyncStatus',
      'loginPlayerEmail', 'loginPlayerPassword', 'btnLoginPlayerEmail', 'loginPlayerList',
      'appShell',
      'roundBadge', 'popcornProgress', 'turnStatusText', 'initiativeStrip',
      'btnRollInitiative', 'btnResetRound', 'btnToggleGmGrid', 'btnOpenSheetBank', 'btnOpenMasterConfig',
      'btnOpenClasses', 'btnOpenRules', 'btnToggleLightDark', 'syncStatusPill', 'btnCopyInviteLink', 'sessionBadge', 'btnLogout',
      'partyGroupList', 'enemyGroupList', 'btnAddSummon', 'btnAddPlayer', 'btnAddEnemy',
      'gmOverviewPanel', 'btnCloseGmGrid', 'gmOverviewGrid',
      'emptyWorkspaceState', 'btnEmptyAddPlayer', 'btnEmptyAddEnemy', 'btnEmptyImport', 'btnEmptyLoadSample',
      'mainStage',
      'sheetPortrait', 'btnQuickPortraitUpload', 'quickPortraitInput',
      'sheetName', 'sheetClassBadge', 'sheetOrigin', 'sheetNivelAlma', 'sheetProficiencia', 'sheetMundanoWarning',
      'sheetDefense', 'btnCopyPlayerLink', 'btnSaveSheetToBank', 'btnEditChar', 'btnDeleteChar',
      'vidaText', 'vidaFill', 'espiritoText', 'espiritoFill', 'almaText', 'almaGems', 'soulActionsBar',
      'autoCondNotice',
      'rollModeGroup', 'gmRollGrantBar', 'gmRollGrantAttr', 'btnGrantAdvantage', 'btnGrantDisadvantage', 'toggleSoulD4', 'attributesGrid',
      'skillRollerPanel', 'skillStepBadge', 'skillProfBadge', 'skillBonusSelect', 'btnRollPureAttr', 'skillRollPreview',
      'newSkillName', 'newSkillAttr', 'btnAddSkill', 'skillsList',
      'sheetAbilitiesList',
      'conditionPresetSelect', 'conditionTurnsInput', 'btnAddCondition', 'conditionsList',
      'sheetCoinsText', 'btnOpenAddItem', 'equippedSlotsGrid', 'inventoryList',
      'attackerNameBadge', 'selectedAbilityCard', 'targetSelect', 'btnAddTarget', 'selectedTargetsBar',
      'combatActionType',
      'targetInfoBadge', 'gmDiceFudgeBar', 'chkGmFudgeOnce', 'btnExecuteSelectedAbility', 'abilityExecHint',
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
      'charDonoSelect', 'charVisivelCombate', 'charPlayerEmail', 'charPlayerPassword',
      'charPericiasInput', 'btnAddAbilityDraft', 'abilityDraftList',
      'modalInitiativePicker', 'pickerPromptText', 'pickerChoicesList', 'btnForceNextRound',
      'modalCritical', 'critContextText', 'btnCritExtraDie', 'critConditionType', 'critBodyPart',
      'btnCritApplyLesion', 'btnCritAdjacent',
      'modalClasses', 'classesFlowchartGrid', 'modalRules',
      'modalAddItem', 'addItemForm', 'itemPresetSelect', 'btnFillItemPreset',
      'itemNome', 'itemTipo', 'itemIcone', 'itemQtd', 'itemBonusDefesa', 'itemBonusAtributo',
      'itemBonusValor', 'itemFormula', 'itemTipoEfeito', 'itemAtributoAtaque', 'itemEquipado', 'itemDesc',
      'modalDefenseReaction', 'reactionModalTitle', 'reactionPipsBadge', 'reactionMatchupBox', 'gmReactFudgeBar',
      'btnReactDodge', 'reactDodgeDesc', 'btnReactDefend', 'reactDefendDesc',
      'btnReactCounter', 'reactCounterDesc', 'reactSpecialBlockWrap', 'chkUseSpecialBlock', 'reactSpecialBlockText',
      'reactionNoPipHint', 'btnReactSkip', 'reactSkipDesc',
      'btnAdjustPhotoSize', 'modalPhotoAdjust', 'photoAdjustPreviewFrame', 'photoSizePresets',
      'photoSizeRange', 'photoSizeValue', 'photoZoomRange', 'photoZoomValue',
      'photoPosXRange', 'photoPosXValue', 'photoPosYRange', 'photoPosYValue',
      'photoFitSelect', 'btnResetPhotoAdjust', 'btnSavePhotoAdjust',
      'modalSheetBank', 'bankSearchInput', 'bankFilterTabs', 'btnBankSaveCurrent',
      'btnExportBankJson', 'btnImportBankJson', 'importBankFileInput', 'bankAssignPlayerSelect', 'sheetBankGrid',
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
    if (els.loginPlayerEmail && !els.loginPlayerEmail.value) {
      try {
        els.loginPlayerEmail.value = localStorage.getItem(LAST_PLAYER_EMAIL_KEY) || '';
      } catch (_e) {}
    }
    updateSyncStatusUi();

    const allPlayers = state.characters.filter(function (c) { return c.tipo === 'player' && !c.donoId; });
    const scopedPlayers = designatedCharId
      ? allPlayers.filter(function (c) { return c.id === designatedCharId; })
      : allPlayers;
    const unassignedPlayers = scopedPlayers.filter(function (c) { return !normalizeEmail(c.playerEmail); });
    const hasEmailProtected = scopedPlayers.some(function (c) { return Boolean(normalizeEmail(c.playerEmail)); });

    els.loginPlayerList.innerHTML = unassignedPlayers.length
      ? unassignedPlayers.map(function (p) {
          const isDesig = designatedCharId && p.id === designatedCharId;
          return (
            '<button type="button" class="login-player-card" data-login-player="' + escapeHtml(p.id) + '">' +
              '<div class="login-player-left">' +
                '<span class="init-chip-avatar">' + renderAvatarHtml(p) + '</span>' +
                '<div><strong>' + escapeHtml(p.nome) + '</strong><div class="subtle-hint">' + escapeHtml(p.classe) + ' (Sem e-mail)</div></div>' +
              '</div>' +
              '<span class="soft-pill">' + (isDesig ? 'Ficha Designada' : 'Entrar') + '</span>' +
            '</button>'
          );
        }).join('')
      : '<span class="empty-hint">' + (hasEmailProtected ? 'Fichas protegidas por e-mail. Use o campo de e-mail acima para entrar.' : (designatedCharId ? 'Aguardando sincronizar sua ficha designada com o Mestre...' : 'Aguarde o Mestre criar sua ficha para entrar.')) + '</span>';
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
    els.sessionBadge.title = isPlayerView() && session.playerEmail ? session.playerEmail : '';

    renderTopBar();
    renderPartyRail();

    const isEmpty = state.characters.length === 0;
    els.emptyWorkspaceState.hidden = !isEmpty;
    els.mainStage.hidden = isEmpty;
    els.bg3Hud.hidden = isEmpty;

    const showGmGrid = !isPlayerView() && state.gmGridOpen && !isEmpty;
    els.gmOverviewPanel.hidden = !showGmGrid;
    if (showGmGrid) renderGmOverview();
    if (!isPlayerView() && els.modalSheetBank && !els.modalSheetBank.hidden) {
      renderSheetBank();
    }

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
        isCharDead(c) ? 'is-dead' : '',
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

  function renderMiniConditionPills(condicoes, maxCount, gmCharId) {
    const list = Array.isArray(condicoes) ? condicoes : [];
    if (list.length === 0) return '';
    const slice = typeof maxCount === 'number' && maxCount > 0 ? list.slice(0, maxCount) : list;
    const html = slice.map(function (cond) {
      const stackTxt = (cond.stacks && cond.stacks > 1) ? (' ×' + cond.stacks) : '';
      const gmX = gmCharId
        ? '<button type="button" class="mini-cond-remove" data-gm-remove-cond="' + escapeHtml(gmCharId + ':' + cond.id) + '" title="Remover condição">&times;</button>'
        : '';
      return (
        '<span class="mini-cond-pill" title="' + escapeHtml(cond.nome + stackTxt + ' • ' + (cond.turnos || 0) + 't') + '">' +
          '<span class="mini-cond-dot" style="background:' + escapeHtml(cond.cor || '#64748b') + '"></span>' +
          '<span>' + escapeHtml(cond.nome + stackTxt + ' ' + (cond.turnos || 0) + 't') + '</span>' +
          gmX +
        '</span>'
      );
    }).join('');
    const extra = list.length - slice.length;
    return extra > 0 ? (html + '<span class="mini-cond-pill">+' + extra + '</span>') : html;
  }

  function renderPartyCard(c) {
    const selected = getSelectedChar();
    const isSelected = selected && c.id === selected.id;
    const isActiveTurn = c.id === state.activeTurnId;
    const isTargeted = (state.targetIds || []).includes(c.id);
    const hideStats = shouldHideCharStats(c);

    const vidaPct = c.vidaMax > 0 ? Math.max(0, Math.min(100, (c.vida / c.vidaMax) * 100)) : 0;
    const pePct = c.espiritoMax > 0 ? Math.max(0, Math.min(100, (c.espirito / c.espiritoMax) * 100)) : 0;

    const statusesHtml = renderMiniConditionPills(c.condicoes, 4, '');

    const popup = pendingFloatPopups[c.id];
    const popupHtml = popup
      ? '<span class="floating-number is-' + escapeHtml(popup.kind) + '">' + escapeHtml(popup.text) + '</span>'
      : '';

    const effDef = getEffectiveDefense(c);
    const qualStatus = getEnemyQualitativeStatus(c);
    const hpText = hideStats ? qualStatus : (c.vida + '/' + c.vidaMax);
    const classSub = hideStats
      ? (c.tipo === 'enemy' ? ('Estado: ' + qualStatus) : (c.classe + ' • ' + qualStatus))
      : (c.classe + ' • DEF ' + effDef);

    const railPortraitPx = Math.max(44, Math.min(64, Math.round(44 + (((Number(c.avatarSize) || 72) - 72) * 0.22))));
    const ownerChar = c.donoId ? getChar(c.donoId) : null;
    const ownerPill = c.donoId
      ? (' <span class="soft-pill">' + ((isPlayerView() && isOwnedBySessionPlayer(c)) ? 'Sua Invocação' : ('Invoc. de ' + escapeHtml(ownerChar ? ownerChar.nome : 'Jogador'))) + '</span>')
      : ((isPlayerView() && isOwnedBySessionPlayer(c)) ? ' <span class="soft-pill">Você</span>' : '');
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
          '<div class="party-card-name">' + escapeHtml(c.nome) + ownerPill + '</div>' +
          '<div class="party-card-class">' + escapeHtml(classSub) + '</div>' +
          (!hideStats ? (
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
    const ownerChoices = state.characters.filter(function (p) { return p.tipo === 'player' && !p.donoId; });
    els.gmOverviewGrid.innerHTML = state.characters.map(function (c) {
      const roleLabel = c.tipo === 'enemy' ? 'Inimigo' : (c.tipo === 'summon' || c.donoId ? 'Invocação' : 'Jogador');
      const assignOpts = '<option value="">Nenhum (Só Mestre)</option>' +
        ownerChoices
          .filter(function (p) { return p.id !== c.id; })
          .map(function (p) {
            return '<option value="' + escapeHtml(p.id) + '"' + (c.donoId === p.id ? ' selected' : '') + '>' + escapeHtml(p.nome) + '</option>';
          }).join('');
      const showAssignRow = c.tipo !== 'player' || Boolean(c.donoId);
      return (
        '<div class="gm-card">' +
          '<div class="gm-card-head">' +
            '<div class="gm-card-id">' +
              '<span class="gm-card-avatar">' + renderAvatarHtml(c) + '</span>' +
              '<div><strong>' + escapeHtml(c.nome) + '</strong><div class="subtle-hint">' + escapeHtml(c.classe) + ' • DEF ' + getEffectiveDefense(c) + (c.tipo === 'player' && !c.donoId ? (' • ' + escapeHtml(c.playerEmail || 'Sem e-mail')) : '') + '</div></div>' +
            '</div>' +
            '<span class="soft-pill">' + roleLabel + '</span>' +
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
          (c.condicoes && c.condicoes.length ? '<div class="gm-card-conds">' + renderMiniConditionPills(c.condicoes, 8, c.id) + '</div>' : '') +
          '<div class="gm-card-grant-row">' +
            '<select data-gm-grant-attr="' + escapeHtml(c.id) + '" aria-label="Atributo para vantagem ou desvantagem">' +
              '<option value="">Próx. Qualquer</option>' +
              '<option value="fisico">Físico</option>' +
              '<option value="presenca">Presença</option>' +
              '<option value="intelecto">Intelecto</option>' +
              '<option value="acuidade">Acuidade</option>' +
              '<option value="impulso">Impulso</option>' +
            '</select>' +
            '<button type="button" class="btn-mini btn-grant-adv" data-gm-grant="' + escapeHtml(c.id) + ':vantagem">+ Vant.</button>' +
            '<button type="button" class="btn-mini btn-grant-dis" data-gm-grant="' + escapeHtml(c.id) + ':desvantagem">+ Desv.</button>' +
          '</div>' +
          (showAssignRow ? (
            '<div class="gm-assign-row">' +
              '<span>Designar a:</span>' +
              '<select class="gm-assign-select" data-gm-assign="' + escapeHtml(c.id) + '">' + assignOpts + '</select>' +
            '</div>'
          ) : '') +
          '<div class="gm-card-footer">' +
            '<span class="subtle-hint">Ações: ' + c.acoes.principal + 'P / ' + c.acoes.bonus + 'B / ' + c.acoes.reacao + 'R</span>' +
            '<div class="inline-adder">' +
              (c.tipo === 'player' && !c.donoId ? '<button type="button" class="btn-secondary btn-sm" data-gm-copy-link="' + escapeHtml(c.id) + '" title="Copiar link exclusivo desta ficha">Link</button>' : '') +
              '<button type="button" class="btn-ghost btn-sm" data-gm-save-bank="' + escapeHtml(c.id) + '" title="Salvar esta ficha no Banco">Banco</button>' +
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
    if (els.btnCopyPlayerLink) {
      els.btnCopyPlayerLink.hidden = isPlayerView() || char.tipo !== 'player' || Boolean(char.donoId);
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

    if (els.soulActionsBar) {
      const canControlSoul = !isPlayerView() || isOwnedBySessionPlayer(char);
      els.soulActionsBar.hidden = !canControlSoul;
      if (canControlSoul) {
        const deadChar = isCharDead(char);
        const waitingTurn = Boolean(getWaitingTurnBlocker());
        const noAlma = (Number(char.alma) || 0) <= 0;
        const hasNegCond = (char.condicoes || []).some(function (c) { return c.tipo !== 'positiva'; });
        els.soulActionsBar.querySelectorAll('[data-soul-use]').forEach(function (btn) {
          const actionKey = btn.dataset.soulUse;
          if (actionKey === 'heal_pv') {
            btn.disabled = deadChar || waitingTurn || noAlma || char.vida >= char.vidaMax;
          } else if (actionKey === 'heal_pe') {
            btn.disabled = deadChar || waitingTurn || noAlma || isMundano(char) || char.espirito >= char.espiritoMax;
          } else if (actionKey === 'clear_cond') {
            btn.disabled = deadChar || waitingTurn || noAlma || !hasNegCond;
          } else if (actionKey === 'd4_test') {
            btn.disabled = deadChar || waitingTurn || (noAlma && !state.useSoulD4);
            btn.classList.toggle('is-active', Boolean(state.useSoulD4));
          } else {
            btn.disabled = deadChar || waitingTurn || noAlma;
          }
        });
      }
    }

    const effMode = getEffectiveRollMode(char);
    const notes = [];
    const waitingBlocker = getWaitingTurnBlocker();
    if (waitingBlocker) notes.push('Aguardando a sua vez (turno de ' + waitingBlocker.nome + ')');
    if (isCharDead(char)) notes.unshift('DERROTADO (0 PV) — Não pode agir');
    (char.condicoes || []).forEach(function (c) {
      if (c && c.isGmNextRollGrant) notes.push('Mestre concedeu: ' + c.nome);
    });
    if (effMode.reasons.length > 0) notes.push('Condição automática de dado: ' + effMode.reasons.join(', '));
    if ((char.condicoes || []).some(function (c) { return c.blocksActions || c.nome === 'Atordoado'; })) notes.push('Atordoado ativo');
    if ((char.condicoes || []).some(function (c) { return c.damageReduction > 0 || c.nome === 'Protegido'; })) notes.push('Protegido (-2 dano)');
    if (Number(char.resistenciaFisica) > 0) notes.push('Pele Grossa (-' + Number(char.resistenciaFisica) + ' dano físico)');
    if ((char.condicoes || []).some(function (c) { return c && (c.nome === 'Sangrando' || c.dotPerTurn); })) {
      notes.push('Sangrando (-1d4 PV por turno)');
    }
    if (hasHalfMovement(char)) notes.push('Deslocamento reduzido pela metade');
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
    const profBonus = getProficiencyBonus(char);
    const bonus = getEffectiveSkillBonus(char);
    els.skillBonusSelect.value = state.skillBonus === 'auto' ? 'auto' : String(state.skillBonus);
    els.skillBonusSelect.disabled = isPlayerView();
    if (els.skillProfBadge) {
      els.skillProfBadge.textContent = 'Proficiência ' + formatSigned(profBonus);
      els.skillProfBadge.hidden = !isPlayerView() && state.skillBonus !== 'auto';
    }
    els.skillStepBadge.textContent = 'Atributo: ' + pickedAttr.label + ' (' + formatSigned(pickedVal) + ')';
    els.btnRollPureAttr.textContent = 'Rolar só ' + pickedAttr.abbr;
    els.skillRollPreview.textContent =
      'Clique em uma perícia para rolar: 1d20 ' + formatSigned(pickedVal) +
      ' (' + pickedAttr.abbr + ')' + (bonus ? ' + ' + bonus + ' (Proficiência)' : '');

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
          const isManobra = isManeuverAbility(hab);
          const manobraCls = isManobra ? (char.manobraWindowOpen ? ' is-manobra-ready' : ' is-manobra-locked') : '';
          const isSelectedHab = activeHab && activeHab.id === hab.id;
          const effPe = getEffectiveAbilityPeCost(char, hab, currentTargets);
          const costTag = hab.custoAlma > 0
            ? '<span class="ability-tag tag-alma">' + hab.custoAlma + ' Alma' + (effPe > 0 ? ' + ' + effPe + ' PE' : (hab.specialMechanic === 'zombar_do_rei' ? ' (+PE/marca)' : '')) + '</span>'
            : '<span class="ability-tag tag-pe">' + effPe + ' PE</span>';
          const actLabel = formatActionLabel(hab.acao, true);
          return (
            '<div class="ability-card' + (blockedMundano ? ' is-blocked' : '') + manobraCls + (isSelectedHab ? ' is-selected' : '') + '" data-select-ability="' + escapeHtml(hab.id) + '">' +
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
                '<span class="subtle-hint">' + escapeHtml(
                  hab.condicaoAplicada
                    ? ((hab.applyConditionToSelf ? 'Em si: ' : 'Aplica: ') + hab.condicaoAplicada + (hab.duracaoTurnos ? (' (' + hab.duracaoTurnos + 't)') : ''))
                    : hab.categoria
                ) + '</span>' +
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

          const lockedTurn = isCharDead(char) || Boolean(getWaitingTurnBlocker());
          const disAttr = lockedTurn ? ' disabled' : '';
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
                (isEquipable ? '<button type="button" class="' + (it.equipado ? 'btn-secondary' : 'btn-primary') + ' btn-sm" data-equip-item="' + escapeHtml(it.id) + '"' + disAttr + '>' + (it.equipado ? 'Desequipar' : 'Equipar') + '</button>' : '') +
                (isConsumable ? '<button type="button" class="btn-success btn-sm" data-use-item="' + escapeHtml(it.id) + '"' + disAttr + '>Usar</button>' : '') +
                (it.equipado && it.tipo === 'arma' && it.formula ? '<button type="button" class="btn-danger btn-sm" data-use-item="' + escapeHtml(it.id) + '"' + disAttr + '>Atacar</button>' : '') +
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
      return '<option value="' + escapeHtml(c.id) + '"' + (c.id === state.targetId ? ' selected' : '') + '>' +
        escapeHtml(c.nome + ' ' + tag) +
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
          const condsHtml = renderMiniConditionPills(t.condicoes, 3, '');
          return '<strong>' + escapeHtml(t.nome) + '</strong>' + (condsHtml ? (' ' + condsHtml) : '');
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
      const isManobra = isManeuverAbility(hab);
      const missingAttackForManobra = isManobra && !char.manobraWindowOpen;
      const isNarr = Boolean(hab.isNarrativeOnly || hab.specialMechanic === 'lenhador_dobrar');
      const condNeedsTarget = Boolean(hab.condicaoAplicada && !hab.applyConditionToSelf);
      const needsTarget = !isNarr && Boolean(hab.requerAtaque || hab.specialMechanic === 'escarnecer' || hab.specialMechanic === 'zombar_do_rei' || (hab.tipoEfeito !== 'reducao' && !hab.isExtendEffect && (hab.formula || condNeedsTarget)));
      const missingTarget = needsTarget && targets.length === 0;
      const noZombarMarks = hab.specialMechanic === 'zombar_do_rei' && primaryTarget && targetMarks === 0;
      const hasPipCheck = hab.acao === 'principal' || hab.acao === 'bonus' || hab.acao === 'reacao';
      const missingAction = hasPipCheck && Number(char.acoes[hab.acao] || 0) <= 0;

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
      const habIsRanged = Boolean(hab.requerAtaque && isRangedAttackProfile(hab, hab.nome));
      let targetModPreviewHtml = '';
      if (hab.requerAtaque && primaryTarget) {
        const tMod = getTargetAttackModifiers(char, primaryTarget, habIsRanged);
        if (tMod.advantage && !tMod.disadvantage) {
          targetModPreviewHtml = '<span class="ability-tag tag-heal" title="' + escapeHtml(tMod.reasons.join(' • ')) + '">Vantagem vs alvo</span>';
        } else if (tMod.disadvantage && !tMod.advantage) {
          targetModPreviewHtml = '<span class="ability-tag tag-cond" title="' + escapeHtml(tMod.reasons.join(' • ')) + '">Desvantagem vs alvo</span>';
        } else if (tMod.advantage && tMod.disadvantage) {
          targetModPreviewHtml = '<span class="ability-tag" title="' + escapeHtml(tMod.reasons.join(' • ')) + '">Vant./Desv. anuladas</span>';
        }
      }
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
          (isManobra ? (char.manobraWindowOpen ? '<span class="ability-tag tag-heal">Liberada pós-Ataque!</span>' : '<span class="ability-tag tag-cond">Requer Ataque Físico Prévio</span>') : '') +
          (hab.requerAtaque
            ? '<span class="ability-tag">Teste: 1d20 ' + formatSigned(atkMod) + ' (' + attrMeta.abbr + ')</span>'
            : (isNarr ? '<span class="ability-tag">Uso Narrativo</span>' : (!hab.isPassive ? '<span class="ability-tag">Efeito Direto</span>' : ''))) +
          (habIsRanged ? '<span class="ability-tag">Disparo (Longa Dist.)</span>' : '') +
          targetModPreviewHtml +
          (isDelayedHit ? '<span class="ability-tag tag-cond">Chega no Próx. Turno</span>' : '') +
          (hab.formula && !isNarr ? '<span class="ability-tag ' + formulaTagClass + '">' + escapeHtml(formulaLabel) + '</span>' : '') +
          (hab.condicaoAplicada ? '<span class="ability-tag tag-cond">' + (hab.applyConditionToSelf ? 'Em si: ' : 'Aplica: ') + escapeHtml(hab.condicaoAplicada) + (hab.duracaoTurnos ? (' (' + hab.duracaoTurnos + 't)') : '') + '</span>' : '') +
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
      } else if (hab.specialMechanic === 'lenhador_dobrar' || hab.isNarrativeOnly) {
        btnLabel = 'Usar Habilidade (Narrativo • ' + peCost + ' PE + Ação)';
        btnVariant += ' is-utility';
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

      const isDead = isCharDead(char);
      const waitingOn = getWaitingTurnBlocker();
      let blockReason = '';
      if (isDead) blockReason = char.nome + ' está derrotado (0 PV) e não pode agir.';
      else if (waitingOn && !hab.isDefensiveReaction && hab.acao !== 'reacao') blockReason = 'Aguardando a sua vez (turno de ' + waitingOn.nome + ').';
      else if (hab.isPassive) blockReason = 'Esta passiva funciona automaticamente durante todo o combate.';
      else if (blockedMundano) blockReason = 'Bloqueado: personagem Mundano não possui Arte Secreta.';
      else if (missingAlma) blockReason = 'Pontos de Alma insuficientes.';
      else if (missingPE) blockReason = 'Espírito (PE) insuficiente (' + peCost + ' PE necessário).';
      else if (missingManobras) blockReason = 'Sem Manobras de Combate restantes (5x por descanso curto).';
      else if (missingAttackForManobra) blockReason = 'Manobras de combate só podem ser usadas logo após um ataque físico.';
      else if (missingAction) blockReason = 'Sem "' + actLabel + '" restante neste turno.';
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
      const gmVerdictHtml = !isPlayerView()
        ? (
          '<div class="gm-verdict-row">' +
            '<span class="subtle-hint">Decisão do Mestre:</span>' +
            '<button type="button" class="btn-mini" data-gm-verdict="hit"' + (a.hit ? ' disabled' : '') + '>&#10004; Pegou no Alvo</button>' +
            '<button type="button" class="btn-mini btn-ghost" data-gm-verdict="miss"' + (!a.hit ? ' disabled' : '') + '>&#10006; Errou o Alvo</button>' +
          '</div>'
        )
        : '';
      els.attackResultBox.innerHTML = (a.summaryHtml || '') + gmVerdictHtml;
    } else {
      els.attackResultBox.hidden = true;
    }
    syncGmFudgeUi();

    let showingWaitBanner = false;
    if (isPlayerView() && pendingIncomingAttack && Array.isArray(pendingIncomingAttack.targetIdsQueue) && pendingIncomingAttack.targetIdsQueue.length > 0) {
      const waitDef = getChar(pendingIncomingAttack.targetIdsQueue[0]);
      if (waitDef && (waitDef.tipo === 'enemy' || !isOwnedBySessionPlayer(waitDef))) {
        showingWaitBanner = true;
        els.reactionBanner.hidden = false;
        els.reactionBanner.innerHTML = waitDef.tipo === 'enemy'
          ? ('<span><strong>Aguardando Mestre:</strong> Somente o Mestre pode escolher a reação de <strong>' + escapeHtml(waitDef.nome) + '</strong>...</span>')
          : ('<span><strong>Aguardando reação:</strong> ' + escapeHtml(waitDef.nome) + ' está escolhendo a defesa...</span>');
      }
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
      const canControlTargetReaction = !isPlayerView() || (reactTarget && reactTarget.tipo !== 'enemy' && isOwnedBySessionPlayer(reactTarget));
      const defReaction = reactTarget && (reactTarget.habilidades || []).find(function (h) {
        return h.isDefensiveReaction && h.formula;
      });
      if (!showingWaitBanner && reactTarget && canControlTargetReaction && defReaction && !pendingReactionReduced && reactTarget.acoes.reacao > 0 && reactTarget.espirito >= (defReaction.custoPE || 0)) {
        els.reactionBanner.hidden = false;
        els.reactionBanner.innerHTML =
          '<span><strong>Reação (' + escapeHtml(reactTarget.nome) + '):</strong> ' + escapeHtml(defReaction.nome) + ' (-' + escapeHtml(defReaction.formula) + ')</span>' +
          '<button id="btnTriggerTargetReaction" type="button" class="btn-primary btn-sm">Usar Reação</button>';
        const reactBtn = document.getElementById('btnTriggerTargetReaction');
        if (reactBtn) reactBtn.addEventListener('click', function () { triggerTargetReaction(reactTarget, defReaction); });
      } else if (!showingWaitBanner) {
        els.reactionBanner.hidden = true;
      }
    } else {
      els.damageResultBox.hidden = true;
      els.pendingDamageActions.hidden = true;
      if (!showingWaitBanner) els.reactionBanner.hidden = true;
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

    els.hudConditionsStrip.innerHTML = renderMiniConditionPills(char.condicoes, 5, '');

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
    const waitingOn = getWaitingTurnBlocker();
    els.btnPassTurn.disabled = Boolean(waitingOn);
    els.btnPassTurn.classList.toggle('is-waiting-turn', Boolean(waitingOn));
    els.btnPassTurn.title = waitingOn
      ? ('Aguardando a sua vez — turno de ' + waitingOn.nome)
      : 'Passar turno (Iniciativa Estratégica)';
    els.hudTurnHint.classList.toggle('is-waiting-turn', Boolean(waitingOn));
    els.hudTurnHint.textContent = waitingOn
      ? 'Aguardando a sua vez'
      : (remainingCount <= 1 ? 'Fim da Rodada' : 'Passar Turno');
    els.hudTurnHint.title = waitingOn ? ('Turno atual: ' + waitingOn.nome) : '';
  }

  function renderHudSlots(char) {
    const activeHab = getSelectedAbility(char);
    const activeHabId = activeHab ? activeHab.id : null;
    const lockedTurn = Boolean(getWaitingTurnBlocker()) || isCharDead(char);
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
        const isManobra = isManeuverAbility(hab);
        const manobraCls = isManobra ? (char.manobraWindowOpen ? ' is-manobra-ready' : ' is-manobra-locked') : '';
        const costText = hab.custoAlma > 0 ? (hab.custoAlma + ' Alma') : ((hab.custoPE || 0) + ' PE');
        return {
          action: 'select-ability',
          compactAbility: true,
          extraClass: manobraCls,
          selected: hab.id === activeHabId,
          abilityId: hab.id,
          icone: hab.icone || 'sparkle',
          title: hab.nome,
          tooltip: hab.nome + ' • ' + costText + (hab.formula ? ' • ' + hab.formula : '') + (isManobra && !char.manobraWindowOpen ? ' (Requer ataque físico prévio)' : ''),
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
            cost: 'Usar',
            disabled: lockedTurn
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
            cost: it.equipado ? 'Equip.' : 'Equipar',
            disabled: lockedTurn
          };
        }
        return {
          action: 'use-item',
          itemId: it.id,
          icone: it.icone || 'bag',
          title: it.nome + (it.quantidade > 1 ? ' ×' + it.quantidade : ''),
          sub: it.desc || 'Item de mochila',
          cost: 'Item',
          disabled: lockedTurn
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
          disabled: lockedTurn || char.alma < 1 || blocked
        };
      });
    } else if (state.hudTab === 'pericias') {
      const pickedAttr = state.selectedRollAttr || 'intelecto';
      const mod = getEffectiveAttr(char, pickedAttr) + getEffectiveSkillBonus(char);
      slots = (char.pericias || []).map(function (sk) {
        return {
          action: 'roll-skill',
          skillName: sk,
          icone: 'eye',
          title: sk,
          sub: '1d20 ' + formatSigned(mod) + ' (' + pickedAttr.slice(0, 3).toUpperCase() + ')',
          cost: pickedAttr.slice(0, 3).toUpperCase(),
          disabled: lockedTurn
        };
      });
    }

    els.hudSlotGrid.innerHTML = slots.length
      ? slots.map(function (s) {
          if (s.compactAbility) {
            return (
              '<button type="button" class="hud-slot is-compact-ability' + (s.extraClass || '') + (s.selected ? ' is-selected' : '') + '"' +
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
  function useSoulPointAction(actionKey) {
    const char = getSelectedChar();
    if (!char) return;
    if (isPlayerView() && (char.tipo === 'enemy' || !isOwnedBySessionPlayer(char))) {
      showToast('Você só pode usar Pontos de Alma da sua própria ficha.', true);
      return;
    }
    if (isCharDead(char)) {
      showToast(char.nome + ' está derrotado (0 PV) e não pode agir.', true);
      return;
    }
    if (blockIfWaitingTurn()) return;

    if (actionKey === 'd4_test') {
      if (!state.useSoulD4 && (Number(char.alma) || 0) <= 0) {
        showToast('Sem Pontos de Alma disponíveis.', true);
        return;
      }
      state.useSoulD4 = !state.useSoulD4;
      showToast(state.useSoulD4 ? '+1d4 por Alma armado para o próximo teste.' : '+1d4 por Alma desmarcado.');
      saveState();
      renderAll();
      return;
    }

    if ((Number(char.alma) || 0) <= 0) {
      showToast('Sem Pontos de Alma disponíveis.', true);
      return;
    }

    if (actionKey === 'heal_pv') {
      if (char.vida >= char.vidaMax) {
        showToast('Vitalidade já está cheia.');
        return;
      }
      char.alma -= 1;
      const r = DICE.rollFormula('1d8');
      const before = char.vida;
      char.vida = Math.min(char.vidaMax, char.vida + r.total);
      const gained = char.vida - before;
      queueFloatingNumber(char.id, '+' + gained + ' PV', 'heal');
      playDiceAnimation('Alma: +1d8 PV', r.total, 8, r.breakdown, {});
      playEffect3D('heal', gained || r.total, char.nome);
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> gastou <strong>1 Alma</strong> e recuperou <strong>+' + gained + ' PV</strong> (' + escapeHtml(r.breakdown) + ').', 'heal');
      showToast(char.nome + ' gastou 1 Alma: +' + gained + ' PV!');
      saveState();
      renderAll();
      if (gained > 0) pulseResourceUi('vida', gained);
      return;
    }

    if (actionKey === 'heal_pe') {
      if (isMundano(char)) {
        showToast('Mundano não pode recuperar Espírito por Ponto de Alma.', true);
        return;
      }
      if (char.espirito >= char.espiritoMax) {
        showToast('Espírito já está cheio.');
        return;
      }
      char.alma -= 1;
      const r = DICE.rollFormula('1d8');
      const before = char.espirito;
      char.espirito = Math.min(char.espiritoMax, char.espirito + r.total);
      const gained = char.espirito - before;
      queueFloatingNumber(char.id, '+' + gained + ' PE', 'pe');
      playDiceAnimation('Alma: +1d8 PE', r.total, 8, r.breakdown, {});
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> gastou <strong>1 Alma</strong> e recuperou <strong>+' + gained + ' PE</strong> (' + escapeHtml(r.breakdown) + ').', 'turn');
      showToast(char.nome + ' gastou 1 Alma: +' + gained + ' PE!');
      saveState();
      renderAll();
      if (gained > 0) pulseResourceUi('espirito', gained);
      return;
    }

    if (actionKey === 'clear_cond') {
      const idx = (char.condicoes || []).findIndex(function (c) { return c.tipo !== 'positiva'; });
      if (idx < 0) {
        showToast('Nenhuma condição negativa ativa.');
        return;
      }
      char.alma -= 1;
      const removed = char.condicoes.splice(idx, 1)[0];
      queueFloatingNumber(char.id, '- ' + removed.nome, 'cond');
      playAbilityAnimation('cura', 'Alma: ' + removed.nome);
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> gastou <strong>1 Alma</strong> para interromper <strong>' + escapeHtml(removed.nome) + '</strong>.', 'heal');
      showToast('1 Alma gasta: condição "' + removed.nome + '" interrompida!');
      saveState();
      renderAll();
      pulseConditionsUi();
      return;
    }

    if (actionKey === 'impossible') {
      char.alma -= 1;
      const r = DICE.rollD20(0, {});
      playDiceAnimation('Alma: Ato Impossível', r.total, 20, r.breakdown, { isNat20: r.isNat20, isNat1: r.isNat1 });
      playAbilityAnimation('arcano', 'Atitude Impossível!');
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> gastou <strong>1 Alma</strong> em uma <strong>Atitude Impossível</strong>: rolou <strong>' + r.total + '</strong> (' + escapeHtml(r.breakdown) + ').', r.isNat20 ? 'crit' : 'turn');
      showToast('Atitude Impossível: rolou ' + r.total + '!');
      saveState();
      renderAll();
    }
  }

  function rollAttributeTest(attrKey) {
    const char = getSelectedChar();
    const attr = DATA.ATRIBUTOS.find(function (a) { return a.key === attrKey; });
    if (!char || !attr) return;
    if (isPlayerView() && (char.tipo === 'enemy' || !isOwnedBySessionPlayer(char))) return;
    if (isCharDead(char)) { showToast(char.nome + ' está derrotado (0 PV) e não pode agir.', true); return; }
    if (blockIfWaitingTurn()) return;
    performD20Roll(char, attr.label, getEffectiveAttr(char, attrKey), attrKey);
  }

  function rollSkillTest(skillName) {
    const char = getSelectedChar();
    if (!char) return;
    if (isPlayerView() && (char.tipo === 'enemy' || !isOwnedBySessionPlayer(char))) return;
    if (isCharDead(char)) { showToast(char.nome + ' está derrotado (0 PV) e não pode agir.', true); return; }
    if (blockIfWaitingTurn()) return;
    const attrKey = state.selectedRollAttr || getSkillAttributeKey(skillName);
    const attrMeta = DATA.ATRIBUTOS.find(function (a) { return a.key === attrKey; }) || DATA.ATRIBUTOS[2];
    const bonus = getEffectiveSkillBonus(char);
    const mod = getEffectiveAttr(char, attrKey) + bonus;
    performD20Roll(char, skillName + ' (' + attrMeta.abbr + (bonus ? ' +' + bonus : '') + ')', mod, attrKey);
  }

  function performD20Roll(char, label, modifier, attrKey) {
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

    const effMode = getEffectiveRollMode(char, attrKey);
    const netMod = (Number(modifier) || 0) - (effMode.penalty || 0);
    const res = DICE.rollD20(netMod, {
      advantage: effMode.advantage,
      disadvantage: effMode.disadvantage,
      soulD4: usedSoul
    });

    const penNote = effMode.penalty > 0 ? (' [Penalidade -' + effMode.penalty + ']') : '';
    consumeAfterRollConditions(char, attrKey);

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
      queueFloatingNumber(char.id, (diff > 0 ? '+' : '') + diff + ' PV', diff > 0 ? 'heal' : 'dmg');
      playEffect3D(diff > 0 ? 'heal' : 'fire', Math.abs(diff), char.nome);
    } else if (diff !== 0 && resKey === 'espirito') {
      queueFloatingNumber(char.id, (diff > 0 ? '+' : '') + diff + ' PE', 'pe');
    }
    saveState();
    renderAll();
    if (diff !== 0 && char.id === state.selectedId && (resKey === 'vida' || resKey === 'espirito')) {
      pulseResourceUi(resKey, diff);
    }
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
        formula: eqWeapon.formula,
        isRanged: isRangedAttackProfile(eqWeapon, eqWeapon.nome)
      };
    }
    const fis = Math.max(0, getEffectiveAttr(defender, 'fisico'));
    return {
      nome: 'Golpe Desarmado',
      atributoAtaque: 'fisico',
      formula: '1d4' + (fis > 0 ? '+' + fis : ''),
      isRanged: false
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
      isRanged: Boolean(ctx.isRanged),
      formula: ctx.formula || '',
      tipoEfeito: ctx.tipoEfeito || 'dano',
      damageType: ctx.damageType || 'fisico',
      condicaoAplicada: ctx.condicaoAplicada || '',
      duracaoTurnos: Number(ctx.duracaoTurnos) || 2,
      animacao: ctx.animacao || 'corte',
      targetIdsQueue: ctx.targets.map(function (t) { return t.id; }),
      allTargetIds: ctx.targets.map(function (t) { return t.id; }),
      appliedEffects: [],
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
    if (defender.id === attacker.id || isCharDead(defender)) {
      resolveDefenseReaction('skip', true);
      openNextReactionPopup();
      return;
    }
    if (isPlayerView() && (defender.tipo === 'enemy' || !isOwnedBySessionPlayer(defender))) {
      if (els.modalDefenseReaction) els.modalDefenseReaction.hidden = true;
      if (SYNC && SYNC.isConnectedClient()) {
        showToast(
          defender.tipo === 'enemy'
            ? ('Aguardando o Mestre escolher a reação de ' + defender.nome + '...')
            : ('Aguardando ' + defender.nome + ' escolher reação...'),
          false
        );
        renderAll();
      } else {
        resolveDefenseReaction('skip', true);
        openNextReactionPopup();
      }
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

    const hideAttackerStats = shouldHideCharStats(attacker);
    const atkFormulaBadge = pendingIncomingAttack.formula ? (' • Dano: ' + escapeHtml(pendingIncomingAttack.formula)) : '';
    const atkModBadge = hideAttackerStats ? '' : ('1d20 ' + formatSigned(pendingIncomingAttack.baseMod));
    const defBadge = shouldHideCharStats(defender) ? 'DEF ?' : ('DEF ' + defEffective + ' • ' + defender.vida + '/' + defender.vidaMax + ' PV');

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

    syncGmFudgeUi();
    els.modalDefenseReaction.hidden = false;
  }

  let gmDiceFudgeMode = 'normal'; // 'normal' | 'hit' | 'miss' | 'crit'

  function syncGmFudgeUi() {
    if (isPlayerView()) return;
    [els.gmDiceFudgeBar, els.gmReactFudgeBar].forEach(function (bar) {
      if (!bar) return;
      bar.classList.toggle('is-armed', gmDiceFudgeMode !== 'normal');
      bar.querySelectorAll('[data-gm-fudge]').forEach(function (btn) {
        btn.classList.toggle('is-active', btn.dataset.gmFudge === gmDiceFudgeMode);
      });
    });
  }

  function setGmFudgeMode(mode) {
    if (isPlayerView()) return;
    const valid = ['normal', 'hit', 'miss', 'crit'];
    gmDiceFudgeMode = valid.includes(mode) ? mode : 'normal';
    syncGmFudgeUi();
  }

  function computeForcedD20(mode, netMod, targetDef, soulRoll) {
    if (mode === 'crit') return 20;
    const needed = (Number(targetDef) || 10) - (Number(netMod) || 0) - (Number(soulRoll) || 0);
    if (mode === 'hit') {
      if (needed >= 20) return 20;
      const lo = Math.max(2, needed);
      const hi = Math.min(19, lo + 4);
      return lo + Math.floor(Math.random() * Math.max(1, hi - lo + 1));
    }
    if (mode === 'miss') {
      if (needed <= 2) return 1;
      const hi = Math.min(19, needed - 1);
      const lo = Math.max(2, hi - 4);
      return lo + Math.floor(Math.random() * Math.max(1, hi - lo + 1));
    }
    return null;
  }

  function rollAttackD20(netMod, rollOpts, targetDef) {
    if (!isPlayerView() && gmDiceFudgeMode !== 'normal') {
      const soulRoll = (rollOpts && rollOpts.soulD4) ? DICE.randInt(4) : 0;
      const forcedD20 = computeForcedD20(gmDiceFudgeMode, netMod, targetDef, soulRoll);
      const res = DICE.rollD20(netMod, Object.assign({}, rollOpts, {
        forcedD20: forcedD20,
        forcedSoulRoll: soulRoll
      }));
      if (!els.chkGmFudgeOnce || els.chkGmFudgeOnce.checked) {
        gmDiceFudgeMode = 'normal';
        syncGmFudgeUi();
      }
      return res;
    }
    return DICE.rollD20(netMod, rollOpts);
  }

  function overrideLastAttackVerdict(forceHit) {
    if (isPlayerView() || !state.lastAttack) return;
    const a = state.lastAttack;
    if (Boolean(a.hit) === Boolean(forceHit)) return;

    const attacker = getChar(a.attackerId);
    const targetIds = (Array.isArray(a.targetIds) && a.targetIds.length)
      ? a.targetIds
      : (a.targetId ? [a.targetId] : []);
    const targetList = targetIds.map(getChar).filter(Boolean);
    const attackerName = (attacker && attacker.nome) || a.attackerName || 'Atacante';
    const labelName = a.label || 'Ataque';

    if (forceHit) {
      a.hit = true;
      a.appliedEffects = [];
      const effectParts = [];

      targetList.forEach(function (t) {
        let condAdded = '';
        if (a.condicaoAplicada) {
          applyConditionPresetToTargets(a.condicaoAplicada, a.duracaoTurnos || 2, [t], { sourceId: a.attackerId, sourceName: attackerName });
          condAdded = a.condicaoAplicada;
          addLog('<strong>' + escapeHtml(a.condicaoAplicada) + '</strong> aplicada em ' + escapeHtml(t.nome) + '.', 'info');
        }
        if (a.formula) {
          try {
            const dmgRoll = DICE.rollFormula(a.formula);
            const isHeal = a.tipoEfeito === 'cura';
            if (state.autoApplyDamage) {
              const before = t.vida;
              if (isHeal) {
                t.vida = Math.min(t.vidaMax, t.vida + dmgRoll.total);
                const gained = t.vida - before;
                queueFloatingNumber(t.id, '+' + gained + ' PV', 'heal');
                playEffect3D('heal', gained || dmgRoll.total, t.nome);
                a.appliedEffects.push({ targetId: t.id, deltaVida: gained, condName: condAdded });
                effectParts.push(escapeHtml(t.nome) + ': Cura <strong>+' + gained + '</strong>');
              } else {
                const redInfo = getTargetDamageReduction(t, a.damageType || 'fisico');
                const finalDmg = Math.max(0, dmgRoll.total - redInfo.total);
                t.vida = Math.max(0, t.vida - finalDmg);
                const delta = t.vida - before;
                queueFloatingNumber(t.id, '-' + finalDmg + ' PV', 'dmg');
                playEffect3D('fire', finalDmg, t.nome);
                a.appliedEffects.push({ targetId: t.id, deltaVida: delta, condName: condAdded });
                addLog('<strong>' + escapeHtml(t.nome) + '</strong> sofreu <strong>-' + finalDmg + ' de dano</strong> (' + before + ' → ' + t.vida + ' PV).', 'damage');
                effectParts.push(escapeHtml(t.nome) + ': <strong>-' + finalDmg + ' PV</strong>');
              }
            } else {
              state.pendingDamage = {
                attackerId: a.attackerId,
                attackerName: attackerName,
                targetId: t.id,
                targetIds: targetList.map(function (x) { return x.id; }),
                formula: a.formula,
                damageType: a.damageType || 'fisico',
                total: Math.max(0, dmgRoll.total),
                breakdown: dmgRoll.breakdown
              };
              if (condAdded) a.appliedEffects.push({ targetId: t.id, deltaVida: 0, condName: condAdded });
              effectParts.push(escapeHtml(t.nome) + ': <strong>ACERTO</strong>');
            }
          } catch (_err) {
            if (condAdded) a.appliedEffects.push({ targetId: t.id, deltaVida: 0, condName: condAdded });
            effectParts.push(escapeHtml(t.nome) + ': <strong>ACERTO</strong>');
          }
        } else {
          if (condAdded) a.appliedEffects.push({ targetId: t.id, deltaVida: 0, condName: condAdded });
          effectParts.push(escapeHtml(t.nome) + ': <strong>ACERTO</strong>');
        }
      });

      const namesSummary = targetList.map(function (t) { return escapeHtml(t.nome); }).join(', ') || 'Alvo';
      a.summaryHtml = '<strong>ACERTO!</strong> — ' + escapeHtml(attackerName) + ' (' + escapeHtml(labelName) + ': <strong>' + (a.total ?? '?') + '</strong>) → ' + (effectParts.join(' | ') || namesSummary);
      addLog('<strong>' + escapeHtml(attackerName) + '</strong> acertou <strong>' + namesSummary + '</strong> (' + escapeHtml(labelName) + ').', 'info');
      showToast('Decisão aplicada: golpe acertou!');
    } else {
      a.hit = false;
      a.isNat20 = false;
      if (state.pendingDamage && state.pendingDamage.attackerId === a.attackerId) {
        state.pendingDamage = null;
      }
      if (Array.isArray(a.appliedEffects)) {
        a.appliedEffects.forEach(function (eff) {
          const t = getChar(eff.targetId);
          if (!t) return;
          if (eff.deltaVida) {
            const reversed = Number(t.vida || 0) - Number(eff.deltaVida);
            t.vida = Math.max(0, Math.min(t.vidaMax, reversed));
            if (eff.deltaVida < 0) {
              queueFloatingNumber(t.id, '+' + Math.abs(eff.deltaVida) + ' PV', 'heal');
            }
          }
          if (eff.condName && Array.isArray(t.condicoes)) {
            const idx = t.condicoes.map(function (c) { return c.nome; }).lastIndexOf(eff.condName);
            if (idx >= 0) t.condicoes.splice(idx, 1);
          }
        });
      }
      a.appliedEffects = [];
      const namesSummary = targetList.map(function (t) { return escapeHtml(t.nome); }).join(', ') || 'Alvo';
      a.summaryHtml = '<strong>ERROU</strong> — ' + escapeHtml(attackerName) + ' (' + escapeHtml(labelName) + ': <strong>' + (a.total ?? '?') + '</strong>) → ' + namesSummary + ': Errou';
      addLog('<strong>' + escapeHtml(attackerName) + '</strong> não acertou <strong>' + namesSummary + '</strong> (' + escapeHtml(labelName) + ').', 'info');
      showToast('Decisão aplicada: golpe errou!');
    }

    saveState();
    renderAll();
  }

  function resolveDefenseReaction(choice, silentAdvance, opts) {
    const ctx = pendingIncomingAttack;
    if (!ctx || ctx.targetIdsQueue.length === 0) return;

    const targetId = ctx.targetIdsQueue[0];
    const attacker = getChar(ctx.attackerId);
    const defender = getChar(targetId);
    if (!silentAdvance && isPlayerView() && defender && (defender.tipo === 'enemy' || !isOwnedBySessionPlayer(defender))) {
      if (els.modalDefenseReaction) els.modalDefenseReaction.hidden = true;
      showToast('Somente o Mestre pode escolher a reação dos monstros.', true);
      return;
    }
    ctx.targetIdsQueue.shift();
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

    const baseAtkMode = getEffectiveRollMode(attacker, ctx.attrKey);
    const targetAtkMod = getTargetAttackModifiers(attacker, defender, Boolean(ctx.isRanged));
    const atkMode = combineRollModes(baseAtkMode, targetAtkMod);
    const atkNetMod = ctx.baseMod - (atkMode.penalty || 0);
    const defBase = getEffectiveDefense(defender);
    const prof = getProficiencyBonus(defender);
    const effectiveTargetDef = (picked === 'dodge') ? (defBase + prof) : defBase;
    const atkRes = rollAttackD20(atkNetMod, {
      advantage: atkMode.advantage,
      disadvantage: atkMode.disadvantage,
      soulD4: ctx.usedSoulD4
    }, effectiveTargetDef);
    const atkPenNote = (atkMode.penalty > 0 ? (' [-' + atkMode.penalty + ']') : '') +
      (targetAtkMod.reasons.length > 0 ? (' [' + targetAtkMod.reasons.join(' • ') + ']') : '');
    ctx.usedSoulD4 = false;
    consumeAfterRollConditions(attacker, ctx.attrKey);

    const defShown = shouldHideCharStats(defender) ? '?' : defBase;
    let hit = false;
    let outcomeSummary = '';
    let diceDisplay = { label: ctx.label, total: atkRes.total, breakdown: atkRes.breakdown + atkPenNote, isNat20: atkRes.isNat20, isNat1: atkRes.isNat1 };
    let blockReduction = 0;

    if (picked === 'dodge') {
      defender.acoes.reacao -= 1;
      const dodgeDef = defBase + prof;
      hit = atkRes.isNat20 || (!atkRes.isNat1 && atkRes.total >= dodgeDef);
      const dodgeDefShown = shouldHideCharStats(defender) ? '?' : dodgeDef;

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
        const defBaseMode = getEffectiveRollMode(defender, counterProfile.atributoAtaque);
        const defTargetMod = getTargetAttackModifiers(defender, attacker, Boolean(counterProfile.isRanged));
        const defMode = combineRollModes(defBaseMode, defTargetMod);
        const cMod = getEffectiveAttr(defender, counterProfile.atributoAtaque) - (defMode.penalty || 0);
        const counterRes = DICE.rollD20(cMod, { advantage: defMode.advantage, disadvantage: defMode.disadvantage });
        consumeAfterRollConditions(defender, counterProfile.atributoAtaque);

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
      ctx.appliedEffects = ctx.appliedEffects || [];
      let recordedDelta = 0;
      let recordedCond = '';
      if (atkRes.isNat20) {
        ctx.anyCrit = true;
        ctx.critTargetId = defender.id;
      }
      if (ctx.condicaoAplicada) {
        applyConditionPresetToTargets(ctx.condicaoAplicada, ctx.duracaoTurnos || 2, [defender], { sourceId: attacker.id, sourceName: attacker.nome });
        recordedCond = ctx.condicaoAplicada;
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
              recordedDelta = gained;
              queueFloatingNumber(defender.id, '+' + gained, 'heal');
              clearTimeout(fxDeferTimer);
              fxDeferTimer = setTimeout(function () { playEffect3D('heal', gained || dmgRoll.total, defender.nome); }, 950);
              outcomeSummary += ' — Cura: <strong>+' + gained + '</strong>';
            } else {
              const redInfo = getTargetDamageReduction(defender, ctx.damageType || 'fisico');
              const finalDmg = Math.max(0, netBeforeProt - redInfo.total);
              const before = defender.vida;
              defender.vida = Math.max(0, defender.vida - finalDmg);
              recordedDelta = defender.vida - before;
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
      ctx.appliedEffects.push({
        targetId: defender.id,
        deltaVida: recordedDelta,
        condName: recordedCond
      });
    }

    ctx.summaries.push(outcomeSummary);
    ctx.lastAttackerRoll = atkRes.total;

    state.lastAttack = {
      attackerId: attacker.id,
      attackerName: attacker.nome,
      targetId: defender.id,
      targetIds: deepClone(ctx.allTargetIds || [defender.id]),
      label: ctx.label || 'Ataque',
      formula: ctx.formula || '',
      tipoEfeito: ctx.tipoEfeito || 'dano',
      damageType: ctx.damageType || 'fisico',
      condicaoAplicada: ctx.condicaoAplicada || '',
      duracaoTurnos: Number(ctx.duracaoTurnos) || 2,
      appliedEffects: deepClone(ctx.appliedEffects || []),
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
    if (isPlayerView() && (!attacker || attacker.tipo === 'enemy' || !isOwnedBySessionPlayer(attacker))) {
      showToast('Somente o Mestre pode controlar os monstros.', true);
      return null;
    }
    if (!attacker || targets.length === 0) {
      showToast('Selecione ao menos um alvo primeiro.', true);
      return null;
    }
    if (isCharDead(attacker)) {
      showToast(attacker.nome + ' está derrotado (0 PV) e não pode agir.', true);
      return null;
    }
    if (blockIfWaitingTurn()) return null;

    const actionType = els.combatActionType ? els.combatActionType.value : 'principal';
    if (!options.skipActionCheck && !customLabel && !spendActionCost(attacker, actionType)) {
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
    const isRangedAtk = Boolean(options.isRanged || isRangedAttackProfile(null, label));
    if (attrKey === 'fisico' || attrKey === 'acuidade') {
      attacker.manobraWindowOpen = true;
    }

    if (!options.bypassReaction && state.reactionPopupEnabled) {
      const queued = queueAttackWithReactions({
        attackerId: attacker.id,
        targets: targets,
        label: label,
        attrKey: attrKey,
        baseMod: baseMod + extraCustom,
        isRanged: isRangedAtk,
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

    const baseAtkMode = getEffectiveRollMode(attacker, attrKey);
    const targetAtkMod = getTargetAttackModifiers(attacker, targets[0], isRangedAtk);
    const effMode = combineRollModes(baseAtkMode, targetAtkMod);
    const totalMod = baseMod + extraCustom - (effMode.penalty || 0);
    const primaryTargetDef = targets[0] ? getEffectiveDefense(targets[0]) : 10;
    const res = rollAttackD20(totalMod, {
      advantage: effMode.advantage,
      disadvantage: effMode.disadvantage,
      soulD4: usedSoul
    }, primaryTargetDef);
    const penNote = (effMode.penalty > 0 ? (' [-' + effMode.penalty + ']') : '') +
      (targetAtkMod.reasons.length > 0 ? (' [' + targetAtkMod.reasons.join(' • ') + ']') : '');
    consumeAfterRollConditions(attacker, attrKey);

    playDiceAnimation(label, res.total, 20, res.breakdown + penNote, { isNat20: res.isNat20, isNat1: res.isNat1 });

    const outcomes = targets.map(function (t) {
      const def = getEffectiveDefense(t);
      return { target: t, def: def, hit: res.isNat20 || (!res.isNat1 && res.total >= def) };
    });
    const anyHit = outcomes.some(function (o) { return o.hit; });
    const summaryParts = outcomes.map(function (o) {
      const defShown = shouldHideCharStats(o.target) ? '?' : o.def;
      return escapeHtml(o.target.nome) + ' (DEF ' + defShown + '): ' + (o.hit ? '<strong>ACERTO</strong>' : 'Errou');
    });

    state.lastAttack = {
      attackerId: attacker.id,
      attackerName: attacker.nome,
      targetId: targets[0].id,
      targetIds: targets.map(function (t) { return t.id; }),
      label: label,
      formula: '',
      tipoEfeito: 'dano',
      damageType: 'fisico',
      condicaoAplicada: '',
      duracaoTurnos: 2,
      appliedEffects: [],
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
    if (isCharDead(attacker)) {
      showToast(attacker.nome + ' está derrotado (0 PV) e não pode agir.', true);
      return null;
    }
    if (blockIfWaitingTurn()) return null;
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
    if (isCharDead(target)) {
      showToast((target ? target.nome : 'Alvo') + ' está derrotado (0 PV) e não pode reagir.', true);
      return;
    }
    if (isPlayerView() && (!target || target.tipo === 'enemy' || !isOwnedBySessionPlayer(target))) {
      showToast('Somente o Mestre pode escolher a reação dos monstros.', true);
      return;
    }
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

  function applyConditionPresetToTargets(condName, duration, targets, opts) {
    if (!condName || !targets || targets.length === 0) return;
    const options = opts || {};
    let mappedName = condName === 'Caído' ? 'No chão (Derrubado)' : condName;
    if (mappedName === 'Sangramento') mappedName = 'Sangrando';
    const preset = DATA.CONDICOES_PRESETS.find(function (p) { return p.nome === mappedName; }) || {
      nome: mappedName, cor: '#64748b', tipo: 'negativa', turnosPadrao: duration || 2
    };
    const dur = Math.max(1, Number(duration) || preset.turnosPadrao || 2);
    const sourceId = options.sourceId || '';
    const sourceName = options.sourceName || '';
    targets.forEach(function (t) {
      if (preset.stackable) {
        const existing = t.condicoes.find(function (c) { return c.nome === preset.nome; });
        if (existing) {
          existing.stacks = Math.min(preset.maxStacks || 3, (Number(existing.stacks) || 1) + 1);
          existing.turnos = Math.max(existing.turnos || 1, dur);
          return;
        }
      } else if (preset.unique || preset.nome === 'Agarrado' || preset.isProne) {
        const existingUnique = t.condicoes.find(function (c) { return c.nome === preset.nome; });
        if (existingUnique) {
          existingUnique.turnos = Math.max(existingUnique.turnos || 1, dur);
          if (sourceId) existingUnique.sourceId = sourceId;
          if (sourceName) {
            existingUnique.sourceName = sourceName;
            if (preset.nome === 'Agarrado') existingUnique.detalhe = 'por ' + sourceName;
          }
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
        dotPerTurn: Boolean(preset.dotPerTurn),
        lastTickRound: 0,
        rollEffect: preset.rollEffect || '',
        rollPenalty: preset.rollPenalty || 0,
        consumeOnRoll: Boolean(preset.consumeOnRoll),
        stackable: Boolean(preset.stackable),
        maxStacks: preset.maxStacks || 0,
        stacks: preset.stackable ? 1 : 0,
        damageReduction: preset.damageReduction || 0,
        blocksActions: Boolean(preset.blocksActions),
        halfMovement: Boolean(preset.halfMovement),
        isProne: Boolean(preset.isProne),
        sourceId: sourceId,
        sourceName: sourceName,
        turnos: dur,
        detalhe: (preset.nome === 'Agarrado' && sourceName) ? ('por ' + sourceName) : ''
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
    if (isPlayerView()) {
      showToast('Somente o Mestre pode controlar os monstros.', true);
      return;
    }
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

    if (attacker && isCharDead(attacker)) {
      addLog('<strong>' + escapeHtml(attacker.nome) + '</strong> foi derrotado (0 PV) antes de descarregar <strong>' + escapeHtml(entry.label) + '</strong>.', 'info');
      showToast(attacker.nome + ' foi derrotado (0 PV) e não pode concluir o golpe.', true);
      saveState();
      renderAll();
      return;
    }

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
      isRanged: Boolean(entry.isRanged),
      formula: entry.formula || '',
      tipoEfeito: entry.tipoEfeito || 'dano',
      damageType: entry.damageType || 'fisico',
      condicaoAplicada: entry.condicaoAplicada || '',
      duracaoTurnos: entry.duracaoTurnos || 2,
      animacao: entry.animacao || 'corte'
    });
  }

  function cancelDelayedAttack(delayedId) {
    if (isPlayerView()) {
      showToast('Somente o Mestre pode controlar os monstros.', true);
      return;
    }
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
    if (isCharDead(char)) {
      showToast(char.nome + ' está derrotado (0 PV) e não pode agir.', true);
      return;
    }
    if (isPlayerView() && (char.tipo === 'enemy' || !isOwnedBySessionPlayer(char))) {
      showToast('Somente o Mestre pode controlar os monstros.', true);
      return;
    }
    const hab = getSelectableAbilities(char).find(function (h) { return h.id === abilityId; });
    if (!hab) return;
    if (!hab.isDefensiveReaction && hab.acao !== 'reacao' && blockIfWaitingTurn()) return;

    if (hab.isPassive) {
      showToast(hab.nome + ' é uma habilidade passiva ativa automaticamente.', false);
      return;
    }

    if (isMundano(char) && hab.categoria === 'Arte Secreta') {
      showToast('Personagens Mundano não possuem Arte Secreta.', true);
      return;
    }

    const isNarr = Boolean(hab.isNarrativeOnly || hab.specialMechanic === 'lenhador_dobrar');
    const condNeedsTarget = Boolean(hab.condicaoAplicada && !hab.applyConditionToSelf);
    const needsTarget = !isNarr && Boolean(hab.requerAtaque || hab.specialMechanic === 'escarnecer' || hab.specialMechanic === 'zombar_do_rei' || (hab.tipoEfeito !== 'reducao' && !hab.isExtendEffect && (hab.formula || condNeedsTarget)));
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

    if (isManeuverAbility(hab) && !char.manobraWindowOpen) {
      showToast('Manobras de combate só podem ser usadas logo após um ataque físico.', true);
      return;
    }

    if (hab.grupoCarga === 'manobras' && typeof char.manobras === 'number' && char.manobras <= 0) {
      showToast('Sem Manobras de Combate restantes (5x por descanso curto).', true);
      return;
    }

    if (char.alma < almaCost) { showToast('Pontos de Alma insuficientes.', true); return; }
    if (char.espirito < peCost) { showToast('Espírito insuficiente (' + peCost + ' PE).', true); return; }
    if (hab.acao && hab.acao !== 'livre' && hab.acao !== 'movimento' && !spendActionCost(char, hab.acao)) return;

    char.espirito -= peCost;
    char.alma -= almaCost;
    if (hab.grupoCarga === 'manobras' && typeof char.manobras === 'number') {
      char.manobras = Math.max(0, char.manobras - 1);
    }
    if (isPhysicalAttackAbility(hab)) {
      char.manobraWindowOpen = true;
      if (typeof char.manobrasMax === 'number' && char.manobras > 0) {
        showToast('Manobra de Combate liberada (Ação Bônus)!');
      }
    } else {
      char.manobraWindowOpen = false;
    }
    if (!hab.isExtendEffect) {
      char.lastAbilityPeCost = peCost;
    }
    playAbilityAnimation(hab.animacao || 'arcano', hab.nome);

    if (hab.applyConditionToSelf && hab.condicaoAplicada) {
      const selfDur = Number(hab.duracaoTurnos) || 5;
      applyConditionPresetToTargets(hab.condicaoAplicada, selfDur, [char]);
      queueFloatingNumber(char.id, '+ ' + hab.condicaoAplicada, 'cond');
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> ativou <strong>' + escapeHtml(hab.condicaoAplicada) + '</strong> em si mesmo (' + selfDur + 't).', 'turn');
      pulseConditionsUi();
    }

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

    // Special Mechanic 3: Kalcharo - Lenhador (Narrativo: apenas gasta PE + Ação, sem ataque/dano no site)
    if (hab.specialMechanic === 'lenhador_dobrar' || hab.isNarrativeOnly) {
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> usou <strong>' + escapeHtml(hab.nome) + '</strong> (' + peCost + ' PE + ação — efeito narrativo em objeto).', 'info');
      showToast(hab.nome + ': ' + peCost + ' PE e ação gastos (uso narrativo).');
      saveState();
      renderAll();
      return;
    }

    if (hab.requerAtaque) {
      const habIsRanged = isRangedAttackProfile(hab, hab.nome);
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
          isRanged: habIsRanged,
          formula: hab.formula || '',
          tipoEfeito: hab.tipoEfeito || 'dano',
          damageType: hab.damageType || 'fisico',
          condicaoAplicada: hab.applyConditionToSelf ? '' : (hab.condicaoAplicada || ''),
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
        isRanged: habIsRanged,
        formula: hab.formula || '',
        tipoEfeito: hab.tipoEfeito || 'dano',
        damageType: hab.damageType || 'fisico',
        condicaoAplicada: hab.applyConditionToSelf ? '' : (hab.condicaoAplicada || ''),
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

    if (hab.condicaoAplicada && !hab.applyConditionToSelf && targets.length > 0) {
      applyConditionPresetToTargets(hab.condicaoAplicada, hab.duracaoTurnos || 2, targets, { sourceId: char.id, sourceName: char.nome });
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
    if (isPlayerView() && (char.tipo === 'enemy' || !isOwnedBySessionPlayer(char))) return;
    if (isCharDead(char)) { showToast(char.nome + ' está derrotado (0 PV) e não pode agir.', true); return; }
    if (blockIfWaitingTurn()) return;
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
    if (isCharDead(char)) {
      showToast(char.nome + ' está derrotado (0 PV) e não pode agir.', true);
      return;
    }
    if (isPlayerView() && (char.tipo === 'enemy' || !isOwnedBySessionPlayer(char))) return;
    if (blockIfWaitingTurn()) return;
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
    if (isCharDead(char)) {
      showToast(char.nome + ' está derrotado (0 PV) e não pode agir.', true);
      return;
    }
    if (isPlayerView() && (char.tipo === 'enemy' || !isOwnedBySessionPlayer(char))) return;
    if (blockIfWaitingTurn()) return;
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
      c.jaAgiu = isCharDead(c);
      c.manobraWindowOpen = false;
      c.acoes.principal = c.acoes.principalMax;
      c.acoes.bonus = c.acoes.bonusMax;
      c.acoes.reacao = c.acoes.reacaoMax;
      if (!isCharDead(c) && (!best || c.iniciativa > best.iniciativa)) best = c;
    });

    if (best) {
      state.activeTurnId = best.id;
      if (!isPlayerView()) state.selectedId = best.id;
      playDiceAnimation('Iniciativa: ' + best.nome, best.iniciativa, 20, 'Maior iniciativa inicia', {});
      addLog('<strong>Iniciativa Estratégica (Rodada 1):</strong> <strong>' + escapeHtml(best.nome) + '</strong> (' + best.iniciativa + ') começa!', 'turn');
      triggerTurnStartEffects(best);
    }
    saveState();
    renderAll();
  }

  function startNextRound() {
    const finishedRound = state.round;
    state.round += 1;
    let totalDotDmg = 0;
    let lastDotTarget = '';
    state.characters.forEach(function (c) {
      c.jaAgiu = false;
      c.manobraWindowOpen = false;
      c.acoes.principal = c.acoes.principalMax;
      c.acoes.bonus = c.acoes.bonusMax;
      c.acoes.reacao = c.acoes.reacaoMax;
      if (Array.isArray(c.condicoes) && c.condicoes.length > 0) {
        const nextConds = [];
        c.condicoes.forEach(function (cond) {
          if (cond.dotPerTurn && Number(cond.lastTickRound) === Number(finishedRound)) {
            if (cond.turnos > 0) nextConds.push(cond);
            return;
          }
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
          const updated = Object.assign({}, cond, { turnos: (Number(cond.turnos) || 1) - 1 });
          if (updated.dotPerTurn) updated.lastTickRound = finishedRound;
          if (updated.turnos > 0) nextConds.push(updated);
        });
        c.condicoes = nextConds;
      }
      if (isCharDead(c)) {
        c.jaAgiu = true;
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
    if (isPlayerView() && active && !isOwnedBySessionPlayer(active)) {
      showToast(
        active.tipo === 'enemy'
          ? ('Somente o Mestre pode concluir o turno de ' + active.nome + '.')
          : ('Aguarde ' + active.nome + ' concluir o turno.'),
        true
      );
      return;
    }
    if (active && isCharDead(active)) {
      passTurnRandomlyFromDead(active);
      saveState();
      renderAll();
      return;
    }
    if (active) {
      active.jaAgiu = true;
      active.manobraWindowOpen = false;
    }
    const candidates = visible.filter(function (c) { return !c.jaAgiu && c.vida > 0; });

    if (candidates.length === 0) {
      startNextRound();
      const allAlive = visible.filter(function (c) { return c.vida > 0; });
      els.pickerPromptText.textContent = 'Todos agiram! Rodada ' + state.round + ' iniciada. Escolha para qual jogador ou participante passar o turno:';
      els.btnForceNextRound.hidden = true;
      renderPickerList(allAlive);
    } else {
      els.pickerPromptText.textContent = (active ? active.nome + ' concluiu o turno. ' : '') + 'Escolha para qual jogador ou participante passar o turno (Iniciativa Estratégica):';
      els.btnForceNextRound.hidden = isPlayerView();
      renderPickerList(candidates);
    }
    els.modalInitiativePicker.hidden = false;
    saveState();
    renderAll();
  }

  function renderPickerList(list) {
    const ordered = list.slice().sort(function (a, b) {
      const aIsEnemy = a.tipo === 'enemy' ? 1 : 0;
      const bIsEnemy = b.tipo === 'enemy' ? 1 : 0;
      if (aIsEnemy !== bIsEnemy) return aIsEnemy - bIsEnemy;
      return (b.iniciativa ?? -999) - (a.iniciativa ?? -999);
    });
    els.pickerChoicesList.innerHTML = ordered.map(function (c) {
      const initText = c.iniciativa !== null && c.iniciativa !== undefined ? 'Init ' + c.iniciativa : 'Sem init';
      const roleTag = c.tipo === 'enemy' ? 'Inimigo' : (c.donoId || c.tipo === 'summon' ? 'Invocação' : 'Jogador');
      return (
        '<button type="button" class="picker-choice-btn" data-pick-next="' + escapeHtml(c.id) + '">' +
          '<div class="picker-choice-left">' +
            '<span class="init-chip-avatar">' + renderAvatarHtml(c) + '</span>' +
            '<div><strong>' + escapeHtml(c.nome) + '</strong><div class="subtle-hint">' + roleTag + ' • ' + escapeHtml(c.classe) + '</div></div>' +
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
    let condNome = els.critConditionType.value || 'Sangrando';
    if (condNome === 'Sangramento') condNome = 'Sangrando';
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
      dotPerTurn: Boolean(preset && preset.dotPerTurn),
      lastTickRound: 0,
      turnos: preset ? preset.turnosPadrao : 2
    });
    addLog('<strong>CRÍTICO:</strong> ' + escapeHtml(target.nome) + ' recebeu ' + escapeHtml(condNome) + ' (' + escapeHtml(part) + ').', 'crit');
    els.modalCritical.hidden = true;
    saveState();
    renderAll();
  }

  function handleCritAdjacent() {
    const atk = getChar(state.criticalContext && state.criticalContext.attackerId) || getSelectedChar();
    if (atk && atk.acoes) {
      atk.acoes.principal = (Number(atk.acoes.principal) || 0) + 1;
    }
    addLog('<strong>CRÍTICO:</strong> Golpe em Área liberado (+1 Ação Principal)!', 'crit');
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
      ? (defaultTipo === 'enemy' ? 'Novo Inimigo' : (defaultTipo === 'summon' ? 'Nova Invocação' : 'Novo Jogador'))
      : ('Editar: ' + char.nome);

    const specKey = char ? char.classe : ((defaultTipo === 'enemy' || defaultTipo === 'summon') ? 'Combatente' : 'Suporte');
    els.charNome.value = char ? char.nome : '';
    els.charTipo.value = char ? char.tipo : (defaultTipo || 'player');
    els.charClasse.value = DATA.ESPECIALIZACOES[specKey] ? specKey : 'Suporte';

    const playerChoices = state.characters.filter(function (c) {
      return c.tipo === 'player' && !c.donoId && c.id !== editingCharId;
    });
    els.charDonoSelect.innerHTML = '<option value="">Nenhum (independente)</option>' +
      playerChoices.map(function (p) {
        return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.nome) + '</option>';
      }).join('');
    els.charDonoSelect.value = char ? (char.donoId || '') : (defaultTipo === 'summon' && playerChoices[0] ? playerChoices[0].id : '');
    els.charVisivelCombate.checked = char ? (char.visivelEmCombate !== false) : true;
    if (els.charPlayerEmail) els.charPlayerEmail.value = char ? (char.playerEmail || '') : '';
    if (els.charPlayerPassword) els.charPlayerPassword.value = char ? (char.playerPassword || '') : '';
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
      playerEmail: els.charPlayerEmail ? normalizeEmail(els.charPlayerEmail.value) : (existing ? (existing.playerEmail || '') : ''),
      playerPassword: els.charPlayerPassword ? els.charPlayerPassword.value.trim() : (existing ? (existing.playerPassword || '') : ''),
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
      manobraWindowOpen: existing ? Boolean(existing.manobraWindowOpen) : false,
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

    function loginPlayerByEmail() {
      const enteredEmail = normalizeEmail(els.loginPlayerEmail ? els.loginPlayerEmail.value : '');
      const enteredPassword = (els.loginPlayerPassword ? els.loginPlayerPassword.value : '').trim();
      if (!enteredEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enteredEmail)) {
        showToast('Digite um e-mail válido.', true);
        return;
      }
      const match = state.characters.find(function (c) {
        if (c.tipo === 'enemy') return false;
        if (designatedCharId && c.id !== designatedCharId) return false;
        return normalizeEmail(c.playerEmail) === enteredEmail;
      });
      if (!match) {
        showToast('E-mail não vinculado a nenhuma ficha. Peça ao Mestre para cadastrar seu e-mail na sua ficha.', true);
        return;
      }
      if (match.playerPassword && enteredPassword !== match.playerPassword) {
        showToast('Senha incorreta para esta ficha.', true);
        return;
      }
      try { localStorage.setItem(LAST_PLAYER_EMAIL_KEY, enteredEmail); } catch (_e) {}
      if (els.loginPlayerPassword) els.loginPlayerPassword.value = '';
      session = { loggedIn: true, role: 'player', playerCharId: match.id, playerEmail: enteredEmail };
      saveSession();
      if (SYNC) {
        const typedRoom = SYNC.sanitizeRoomCode((els.loginPlayerRoomCode && els.loginPlayerRoomCode.value) || activeRoomCode);
        if (!SYNC.isP2pOpen() || SYNC.getStatus().roomCode !== typedRoom) {
          connectAsPlayer(typedRoom);
        } else {
          SYNC.requestSync();
        }
      }
      showToast('Bem-vindo, ' + match.nome + '!');
      renderAll();
    }

    if (els.btnLoginPlayerEmail) {
      els.btnLoginPlayerEmail.addEventListener('click', loginPlayerByEmail);
    }
    if (els.loginPlayerEmail) {
      els.loginPlayerEmail.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          loginPlayerByEmail();
        }
      });
    }
    if (els.loginPlayerPassword) {
      els.loginPlayerPassword.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          loginPlayerByEmail();
        }
      });
    }

    els.loginPlayerList.addEventListener('click', function (e) {
      const card = e.target.closest('[data-login-player]');
      if (!card) return;
      const chosenId = card.dataset.loginPlayer;
      const targetChar = getChar(chosenId);
      if (targetChar && normalizeEmail(targetChar.playerEmail)) {
        showToast('Esta ficha exige login por e-mail.', true);
        return;
      }
      if (designatedCharId && chosenId !== designatedCharId) {
        showToast('Você só pode entrar com a sua ficha designada.', true);
        return;
      }
      session = { loggedIn: true, role: 'player', playerCharId: chosenId, playerEmail: '' };
      saveSession();
      if (SYNC) {
        const typedRoom = SYNC.sanitizeRoomCode((els.loginPlayerRoomCode && els.loginPlayerRoomCode.value) || activeRoomCode);
        if (!SYNC.isP2pOpen() || SYNC.getStatus().roomCode !== typedRoom) {
          connectAsPlayer(typedRoom);
        } else {
          SYNC.requestSync();
        }
      }
      renderAll();
    });

    function copyInviteUrl(charId, charName) {
      if (!SYNC) return;
      const inviteUrl = SYNC.buildInviteUrl(activeRoomCode, charId || '');
      const okMsg = charName
        ? ('Link exclusivo de ' + charName + ' (sala ' + activeRoomCode + ') copiado!')
        : ('Link da sala ' + activeRoomCode + ' copiado! Envie aos jogadores.');
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(inviteUrl).then(function () {
          showToast(okMsg);
        }).catch(function () {
          prompt('Copie o link da sala ' + activeRoomCode + ':', inviteUrl);
        });
      } else {
        prompt('Copie o link da sala ' + activeRoomCode + ':', inviteUrl);
      }
    }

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
        copyInviteUrl('', '');
      });
    }

    if (els.btnCopyPlayerLink) {
      els.btnCopyPlayerLink.addEventListener('click', function () {
        if (isPlayerView()) return;
        const ch = getSelectedChar();
        if (!ch || ch.tipo === 'enemy') return;
        copyInviteUrl(ch.id, ch.nome);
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
    if (els.btnOpenSheetBank) {
      els.btnOpenSheetBank.addEventListener('click', function () {
        if (isPlayerView()) return;
        renderSheetBank();
        els.modalSheetBank.hidden = false;
      });
    }
    if (els.btnSaveSheetToBank) {
      els.btnSaveSheetToBank.addEventListener('click', function () {
        saveCharToBank(getSelectedChar());
      });
    }
    if (els.btnBankSaveCurrent) {
      els.btnBankSaveCurrent.addEventListener('click', function () {
        saveCharToBank(getSelectedChar());
      });
    }
    if (els.bankSearchInput) {
      els.bankSearchInput.addEventListener('input', function () {
        bankSearch = els.bankSearchInput.value || '';
        renderSheetBank();
      });
    }
    if (els.bankFilterTabs) {
      els.bankFilterTabs.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-bank-filter]');
        if (!btn) return;
        bankFilter = btn.dataset.bankFilter || 'all';
        renderSheetBank();
      });
    }
    if (els.sheetBankGrid) {
      els.sheetBankGrid.addEventListener('click', function (e) {
        if (isPlayerView()) return;
        const spawnBtn = e.target.closest('[data-bank-spawn]');
        if (spawnBtn) {
          spawnFromBank(spawnBtn.dataset.bankSpawn, '');
          return;
        }
        const sumBtn = e.target.closest('[data-bank-spawn-summon]');
        if (sumBtn) {
          const ownerId = els.bankAssignPlayerSelect ? els.bankAssignPlayerSelect.value : '';
          if (!ownerId) {
            showToast('Adicione um jogador em cena antes de invocar para ele.', true);
            return;
          }
          spawnFromBank(sumBtn.dataset.bankSpawnSummon, ownerId);
          return;
        }
        const delBtn = e.target.closest('[data-bank-delete]');
        if (delBtn) {
          deleteFromBank(delBtn.dataset.bankDelete);
        }
      });
    }
    if (els.btnExportBankJson) {
      els.btnExportBankJson.addEventListener('click', function () {
        const blob = new Blob([JSON.stringify(sheetBank, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'banco-fichas-rpg.json';
        a.click();
        URL.revokeObjectURL(url);
        showToast('Banco de fichas exportado!');
      });
    }
    if (els.btnImportBankJson && els.importBankFileInput) {
      els.btnImportBankJson.addEventListener('click', function () { els.importBankFileInput.click(); });
      els.importBankFileInput.addEventListener('change', function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () {
          try {
            const parsed = JSON.parse(String(reader.result));
            const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.characters) ? parsed.characters : null);
            if (!arr) throw new Error('JSON de banco inválido.');
            let count = 0;
            arr.forEach(function (tpl) {
              if (tpl && tpl.nome) {
                sheetBank.unshift(Object.assign(deepClone(tpl), { bankId: tpl.bankId || uid('bank') }));
                count += 1;
              }
            });
            saveSheetBank();
            renderSheetBank();
            showToast(count + ' ficha(s) importada(s) para o Banco!');
          } catch (err) {
            showToast('Erro: ' + err.message, true);
          }
        };
        reader.readAsText(file);
        e.target.value = '';
      });
    }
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
      if (editBtn) { openCharacterModal(editBtn.dataset.gmEdit, 'player'); return; }
      const linkBtn = e.target.closest('[data-gm-copy-link]');
      if (linkBtn) {
        const targetChar = getChar(linkBtn.dataset.gmCopyLink);
        if (targetChar) copyInviteUrl(targetChar.id, targetChar.nome);
        return;
      }
      const bankBtn = e.target.closest('[data-gm-save-bank]');
      if (bankBtn) {
        saveCharToBank(getChar(bankBtn.dataset.gmSaveBank));
        return;
      }
      const gmRemCondBtn = e.target.closest('[data-gm-remove-cond]');
      if (gmRemCondBtn) {
        if (isPlayerView()) return;
        const parts = gmRemCondBtn.dataset.gmRemoveCond.split(':');
        const targetChar = getChar(parts[0]);
        if (!targetChar) return;
        targetChar.condicoes = (targetChar.condicoes || []).filter(function (c) { return c.id !== parts[1]; });
        saveState();
        renderAll();
        pulseConditionsUi();
        return;
      }
      const gmGrantBtn = e.target.closest('[data-gm-grant]');
      if (gmGrantBtn) {
        if (isPlayerView()) return;
        const parts = gmGrantBtn.dataset.gmGrant.split(':');
        const targetChar = getChar(parts[0]);
        if (!targetChar) return;
        const cardEl = gmGrantBtn.closest('.gm-card');
        const attrSel = cardEl ? cardEl.querySelector('[data-gm-grant-attr]') : null;
        grantNextRollEffect(targetChar, parts[1], attrSel ? attrSel.value : '');
      }
    });

    els.gmOverviewGrid.addEventListener('change', function (e) {
      if (isPlayerView()) return;
      const assignSel = e.target.closest('[data-gm-assign]');
      if (!assignSel) return;
      const targetChar = getChar(assignSel.dataset.gmAssign);
      if (!targetChar) return;
      const newOwnerId = assignSel.value || '';
      targetChar.donoId = newOwnerId;
      if (newOwnerId && targetChar.tipo === 'enemy') {
        targetChar.tipo = 'summon';
      }
      const owner = newOwnerId ? getChar(newOwnerId) : null;
      addLog(
        '<strong>' + escapeHtml(targetChar.nome) + '</strong> ' +
        (owner ? ('foi designada ao jogador <strong>' + escapeHtml(owner.nome) + '</strong>.') : 'voltou para controle exclusivo do Mestre.'),
        'turn'
      );
      showToast(owner ? (targetChar.nome + ' designada para ' + owner.nome + '!') : (targetChar.nome + ' sem jogador designado.'));
      saveState();
      renderAll();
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
      if (!state.activeTurnId && ch && !isCharDead(ch)) state.activeTurnId = state.selectedId;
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

    if (els.btnAddSummon) {
      els.btnAddSummon.addEventListener('click', function () { openCharacterModal(null, 'summon'); });
    }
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
      if (isPlayerView()) return;
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      state.rollMode = btn.dataset.mode;
      saveState();
      renderAll();
    });

    if (els.btnGrantAdvantage) {
      els.btnGrantAdvantage.addEventListener('click', function () {
        grantNextRollEffect(getSelectedChar(), 'vantagem', els.gmRollGrantAttr ? els.gmRollGrantAttr.value : '');
      });
    }
    if (els.btnGrantDisadvantage) {
      els.btnGrantDisadvantage.addEventListener('click', function () {
        grantNextRollEffect(getSelectedChar(), 'desvantagem', els.gmRollGrantAttr ? els.gmRollGrantAttr.value : '');
      });
    }

    els.toggleSoulD4.addEventListener('click', function () {
      useSoulPointAction('d4_test');
    });

    if (els.soulActionsBar) {
      els.soulActionsBar.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-soul-use]');
        if (!btn || btn.disabled) return;
        useSoulPointAction(btn.dataset.soulUse);
      });
    }

    els.attributesGrid.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-pick-attr]');
      if (!btn) return;
      state.selectedRollAttr = btn.dataset.pickAttr;
      saveState();
      const ch = getSelectedChar();
      if (ch) { renderCharacterSheet(ch); renderBottomHud(ch); }
    });

    els.skillBonusSelect.addEventListener('change', function () {
      if (isPlayerView()) return;
      state.skillBonus = els.skillBonusSelect.value === 'auto' ? 'auto' : (parseInt(els.skillBonusSelect.value, 10) || 0);
      saveState({ localOnly: true });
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
      if (isPlayerView()) return;
      const char = getSelectedChar();
      if (!char) return;
      const preset = DATA.CONDICOES_PRESETS.find(function (p) { return p.id === els.conditionPresetSelect.value; });
      if (!preset) return;
      const turns = Math.max(1, parseInt(els.conditionTurnsInput.value, 10) || preset.turnosPadrao || 2);
      applyConditionPresetToTargets(preset.nome, turns, [char]);
      queueFloatingNumber(char.id, '+ ' + preset.nome, 'cond');
      addLog('<strong>' + escapeHtml(char.nome) + '</strong> recebeu ' + escapeHtml(preset.nome) + ' (' + turns + 't).', 'info');
      saveState();
      renderAll();
      pulseConditionsUi();
    });

    els.conditionsList.addEventListener('click', function (e) {
      if (isPlayerView()) return;
      const char = getSelectedChar();
      if (!char) return;
      const extBtn = e.target.closest('[data-extend-cond]');
      if (extBtn) {
        const cond = char.condicoes.find(function (c) { return c.id === extBtn.dataset.extendCond; });
        if (cond) {
          cond.turnos += 1;
          saveState();
          renderAll();
          pulseConditionsUi();
        }
        return;
      }
      const remBtn = e.target.closest('[data-remove-cond]');
      if (remBtn) {
        char.condicoes = char.condicoes.filter(function (c) { return c.id !== remBtn.dataset.removeCond; });
        saveState();
        renderAll();
        pulseConditionsUi();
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

    function handleDefenseReactionClick(choice) {
      if (isPlayerView() && pendingIncomingAttack && pendingIncomingAttack.targetIdsQueue.length > 0) {
        const def = getChar(pendingIncomingAttack.targetIdsQueue[0]);
        if (!def || def.tipo === 'enemy' || !isOwnedBySessionPlayer(def)) {
          if (els.modalDefenseReaction) els.modalDefenseReaction.hidden = true;
          showToast('Somente o Mestre pode escolher a reação dos monstros.', true);
          return;
        }
        if (SYNC && SYNC.isConnectedClient()) {
          SYNC.sendReactionChoice({
            choice: choice,
            useSpecialBlock: Boolean(els.chkUseSpecialBlock && els.chkUseSpecialBlock.checked),
            defenderId: pendingIncomingAttack.targetIdsQueue[0],
            senderCharId: session.playerCharId
          });
          if (els.modalDefenseReaction) els.modalDefenseReaction.hidden = true;
          showToast('Reação enviada ao Mestre!');
          return;
        }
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

    els.btnClearLog.addEventListener('click', function () {
      if (isPlayerView()) return;
      state.logs = [];
      saveState();
      renderCombatLog();
    });

    els.actionPipsBar.addEventListener('click', function (e) {
      const char = getSelectedChar();
      if (!char) return;
      if (isPlayerView() && !isOwnedBySessionPlayer(char)) return;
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
      if (isPlayerView()) return;
      const char = getSelectedChar();
      if (!char) return;
      char.acoes.principal = char.acoes.principalMax;
      char.acoes.bonus = char.acoes.bonusMax;
      char.acoes.reacao = char.acoes.reacaoMax;
      if (typeof char.manobrasMax === 'number') {
        char.manobras = char.manobrasMax;
      }
      char.manobraWindowOpen = false;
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
      if (!nextChar || isCharDead(nextChar)) return;
      nextChar.manobraWindowOpen = false;
      state.activeTurnId = nextChar.id;
      if (!isPlayerView()) state.selectedId = nextChar.id;
      addLog('<strong>Turno de ' + escapeHtml(nextChar.nome) + '</strong> (Iniciativa Estratégica — Rodada ' + state.round + ').', 'turn');
      triggerTurnStartEffects(nextChar);
      const hasPendingSlow = (state.delayedAttacks || []).some(function (d) { return d.attackerId === nextChar.id; });
      if (hasPendingSlow) {
        showToast(nextChar.nome + ' tem golpe lento pronto para descarregar neste turno!', true);
      }
      els.modalInitiativePicker.hidden = true;
      saveState();
      renderAll();
    });

    els.btnForceNextRound.addEventListener('click', function () {
      if (isPlayerView()) return;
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

    [els.gmDiceFudgeBar, els.gmReactFudgeBar].forEach(function (bar) {
      if (!bar) return;
      bar.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-gm-fudge]');
        if (!btn) return;
        setGmFudgeMode(btn.dataset.gmFudge);
      });
    });

    if (els.attackResultBox) {
      els.attackResultBox.addEventListener('click', function (e) {
        const verdictBtn = e.target.closest('[data-gm-verdict]');
        if (!verdictBtn) return;
        overrideLastAttackVerdict(verdictBtn.dataset.gmVerdict === 'hit');
      });
    }

    if (els.syncStatusPill) {
      els.syncStatusPill.addEventListener('click', function () {
        if (!SYNC || !session.loggedIn) return;
        SYNC.requestSync();
        showToast(isPlayerView() ? 'Sincronizando ficha com o Mestre...' : 'Sincronização enviada aos jogadores.');
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && SYNC && session.loggedIn) {
        SYNC.requestSync();
      }
    });

    window.addEventListener('online', function () {
      if (SYNC && session.loggedIn) {
        SYNC.requestSync();
      }
    });

    window.addEventListener('storage', function (e) {
      if (!e || e.key !== STORAGE_KEY || !e.newValue) return;
      if ((!isPlayerView() && session.loggedIn) || isApplyingRemoteSync) return;
      try {
        const parsed = JSON.parse(e.newValue);
        if (!parsed || !Array.isArray(parsed.characters)) return;
        if (Number(parsed.syncRev || 0) <= Number(state.syncRev || 0)) return;
        applySharedState(parsed, pendingIncomingAttack, { skipStorageWrite: true });
      } catch (_err) {}
    });
  }

  function init() {
    cacheElements();
    populateStaticSelects();
    bindEvents();
    if (SYNC) {
      const urlCode = SYNC.getUrlRoomCode();
      designatedCharId = SYNC.getUrlDesignatedCharId();
      if (designatedCharId && session.loggedIn && session.role === 'player' && session.playerCharId !== designatedCharId) {
        session = { loggedIn: false, role: null, playerCharId: null };
        saveSession();
      }
      if (urlCode) {
        activeRoomCode = SYNC.setRoomCode(urlCode);
        if (!session.loggedIn) {
          loginTab = 'player';
          connectAsPlayer(activeRoomCode);
        }
      } else if (designatedCharId && !session.loggedIn) {
        loginTab = 'player';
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
