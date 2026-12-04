(function (global) {
  'use strict';

  const ESPECIALIZACOES = {
    Combatente: {
      nome: 'Combatente',
      desc: 'Foco em combate direto, geralmente tem proeza física elevada ou arsenal de batalha ampliado, possui talento nato para brigas ou tiroteios',
      exemplos: 'Atirador, Lutador, Guerreiro, Espadachim, etc.',
      hpBase: 12,
      peBase: 4,
      formulaVida: '12 + Fís',
      formulaEspirito: '4 + Pre',
      atributosChave: ['Impulso', 'Acuidade', 'Intelecto'],
      atributosChaveTexto: 'Impulso, Acuidade ou Intelecto',
      semArteSecreta: false,
      cor: '#c44536',
      presetAvatar: 'combatente'
    },
    Magista: {
      nome: 'Magista',
      desc: 'Foco em habilidades sobrenaturais diretas e mais refinado em aspecto de feitiço e arte secreta.',
      exemplos: 'Uso de habilidades sobrenaturais e especialização na arte secreta',
      hpBase: 10,
      peBase: 6,
      formulaVida: '10 + Fís',
      formulaEspirito: '6 + Pre',
      atributosChave: ['Presença', 'Intelecto'],
      atributosChaveTexto: 'Presença ou Intelecto',
      semArteSecreta: false,
      cor: '#4e89c8',
      presetAvatar: 'magista'
    },
    Manipulador: {
      nome: 'Manipulador',
      desc: 'Interage com objetos e ferramentas ou animais, criaturas, geralmente característico por lidar com objetos ou criaturas respectivo da sua área de atuação',
      exemplos: 'Artífice; Invocador; marionetista etc.',
      hpBase: 10,
      peBase: 5,
      formulaVida: '10 + Fís',
      formulaEspirito: '5 + Pre',
      atributosChave: ['Presença', 'Intelecto'],
      atributosChaveTexto: 'Presença ou Intelecto',
      semArteSecreta: false,
      cor: '#a864c8',
      presetAvatar: 'manipulador'
    },
    Investigador: {
      nome: 'Investigador',
      desc: 'Foco na investigação e obtenção de informações, técnica geralmente envolve achar pistas ou tirar informação dos outros',
      exemplos: 'Detetive, interrogador, perito, etc.',
      hpBase: 10,
      peBase: 5,
      formulaVida: '10 + Fís',
      formulaEspirito: '5 + Pre',
      atributosChave: ['Intelecto'],
      atributosChaveTexto: 'Intelecto',
      semArteSecreta: false,
      cor: '#d4a34b',
      presetAvatar: 'investigador'
    },
    Mundano: {
      nome: 'Mundano',
      desc: 'Sem Arte Secreta (não pode recuperar espírito por alma e também não possui arte secreta). Compensa ausência de habilidades sobrenaturais com talento, perspicácia e proatividade acima da média.',
      exemplos: 'Esforçado, informante, físico aprimorado, investigador, versátil, etc.',
      hpBase: 10,
      peBase: 5,
      formulaVida: '10 + Fís',
      formulaEspirito: '5 + Pre',
      atributosChave: ['Qualquer um'],
      atributosChaveTexto: 'Qualquer um',
      semArteSecreta: true,
      cor: '#8c949e',
      presetAvatar: 'mundano'
    },
    Suporte: {
      nome: 'Suporte',
      desc: 'Foco em dar apoio ao grupo curando e lidando com condições que estejam afetando seus aliados ou inimigos. Geralmente responsável pela cura ou aplicação de vantagens e desvantagens em combate',
      exemplos: 'Alquimista, médico, controle de campo etc',
      hpBase: 10,
      peBase: 5,
      formulaVida: '10 + Fís',
      formulaEspirito: '5 + Pre',
      atributosChave: ['Intelecto'],
      atributosChaveTexto: 'Intelecto',
      semArteSecreta: false,
      cor: '#4ca66b',
      presetAvatar: 'suporte'
    }
  };

  const ATRIBUTOS = [
    { key: 'fisico', label: 'Físico', abbr: 'FÍS' },
    { key: 'presenca', label: 'Presença', abbr: 'PRE' },
    { key: 'intelecto', label: 'Intelecto', abbr: 'INT' },
    { key: 'acuidade', label: 'Acuidade', abbr: 'ACU' },
    { key: 'impulso', label: 'Impulso', abbr: 'IMP' }
  ];

  const PERICIAS_MAP = {
    'Percepção': 'intelecto',
    'Literatura': 'intelecto',
    'Mecânica': 'intelecto',
    'Pilotagem': 'acuidade',
    'Prestidigitação': 'acuidade',
    'Reflexos': 'acuidade',
    'Mira': 'acuidade',
    'Parkour': 'impulso',
    'Atletismo': 'fisico',
    'Luta': 'fisico',
    'Furtividade': 'acuidade',
    'Intimidação': 'presenca',
    'Persuasão': 'presenca',
    'Investigação': 'intelecto',
    'Medicina': 'intelecto',
    'Ocultismo': 'intelecto',
    'Enganação': 'presenca',
    'Vontade': 'presenca',
    'Persistência': 'fisico',
    'Sobrevivência': 'intelecto',
    'Tolerância': 'fisico',
    'Religião': 'intelecto',
    'Determinação': 'presenca',
    'Amizade': 'presenca'
  };

  const ICON_LIBRARY = {
    sword: {
      id: 'sword',
      label: 'Espada',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/></svg>'
    },
    slash: {
      id: 'slash',
      label: 'Corte',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20L20 4"/><path d="M9 4h11v11"/></svg>'
    },
    shield: {
      id: 'shield',
      label: 'Escudo',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 5-3.5 8-7 9-3.5-1-7-4-7-9V6l7-3z"/><path d="M12 8v8M8.5 12h7"/></svg>'
    },
    flask: {
      id: 'flask',
      label: 'Alquimia',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v5l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-3.5L14 8V3"/><path d="M7 16h10"/></svg>'
    },
    flame: {
      id: 'flame',
      label: 'Chama',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c2 3 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.3-4.7 3-6.5.3 1.7 1.3 2.5 2 2.5 0-2 .3-4 0-6z"/></svg>'
    },
    bolt: {
      id: 'bolt',
      label: 'Raio',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 4 14 11 14 10 22 20 10 13 10 13 2"/></svg>'
    },
    orbit: {
      id: 'orbit',
      label: 'Inércia / Órbita',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-25 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(35 12 12)"/></svg>'
    },
    skull: {
      id: 'skull',
      label: 'Crânio',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 11a6 6 0 1 1 12 0c0 2.5-1.2 4.1-2 5v3H8v-3c-.8-.9-2-2.5-2-5z"/><circle cx="9.5" cy="11.5" r="1"/><circle cx="14.5" cy="11.5" r="1"/></svg>'
    },
    drop: {
      id: 'drop',
      label: 'Sangue',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></svg>'
    },
    eye: {
      id: 'eye',
      label: 'Olho',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.8"/></svg>'
    },
    gear: {
      id: 'gear',
      label: 'Engrenagem',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>'
    },
    hourglass: {
      id: 'hourglass',
      label: 'Ampulheta',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/></svg>'
    },
    crown: {
      id: 'crown',
      label: 'Coroa',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18h18l-2-10-4.5 4L12 6l-2.5 6L5 8l-2 10z"/></svg>'
    },
    star: {
      id: 'star',
      label: 'Estrela',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15 9 22 9.5 16.8 14.2 18.5 21 12 17.3 5.5 21 7.2 14.2 2 9.5 9 9"/></svg>'
    },
    target: {
      id: 'target',
      label: 'Mira / Alvo',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>'
    },
    bow: {
      id: 'bow',
      label: 'Arco / Disparo',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19L19 5M19 5h-5M19 5v5"/><path d="M7 4c5 3 10 8 13 13"/></svg>'
    },
    fist: {
      id: 'fist',
      label: 'Punho',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 11V7a2 2 0 0 1 4 0v2m0-2a2 2 0 0 1 4 0v2m0-1a2 2 0 0 1 4 0v6a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6v-3a2 2 0 0 1 4 0"/></svg>'
    },
    book: {
      id: 'book',
      label: 'Tomo',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5z"/><path d="M8 7h8M8 11h6"/></svg>'
    },
    sparkle: {
      id: 'sparkle',
      label: 'Alma / Brilho',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z"/></svg>'
    },
    heart: {
      id: 'heart',
      label: 'Vitalidade',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z"/></svg>'
    },
    armor: {
      id: 'armor',
      label: 'Armadura',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4l2 2h4l2-2 4 3-2 4v9H6v-9L4 7l4-3z"/><path d="M12 6v14"/></svg>'
    },
    bag: {
      id: 'bag',
      label: 'Mochila',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6V5a3 3 0 0 1 6 0v1"/><rect x="5" y="6" width="14" height="14" rx="3"/><path d="M5 12h14"/><path d="M10 12v2h4v-2"/></svg>'
    },
    ring: {
      id: 'ring',
      label: 'Acessório / Anel',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="14" r="6"/><path d="M9 7l3-4 3 4-3 2-3-2z"/></svg>'
    },
    coin: {
      id: 'coin',
      label: 'Moedas / Ouro',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v8M10 10h4M10 14h4"/></svg>'
    },
    potion: {
      id: 'potion',
      label: 'Poção / Elixir',
      svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3h4M10 3v3l-4.5 6.5A4 4 0 0 0 8.8 19h6.4a4 4 0 0 0 3.3-6.5L14 6V3"/><path d="M8 14h8"/></svg>'
    }
  };

  const ABILITY_ANIMATIONS = [
    { id: 'inercia', label: 'Ondas de Inércia' },
    { id: 'escudo', label: 'Barreira Defensiva' },
    { id: 'prolongar', label: 'Ampulheta Temporal' },
    { id: 'corte', label: 'Corte Carmesim' },
    { id: 'fogo', label: 'Explosão Ígnea' },
    { id: 'cura', label: 'Luz Restauradora' },
    { id: 'arcano', label: 'Selo Arcano' },
    { id: 'sangue', label: 'Pulso Sanguíneo' },
    { id: 'nenhuma', label: 'Sem Animação' }
  ];

  const DEFAULT_THEME = {
    accent: '#8a6220',
    crimson: '#9e2b25',
    sapphire: '#24588a',
    amethyst: '#6b3fa0',
    emerald: '#256f49'
  };

  const THEME_PRESETS = [
    {
      id: 'fresh',
      nome: 'Pergaminho & Latão',
      theme: Object.assign({}, DEFAULT_THEME)
    },
    {
      id: 'torre',
      nome: 'Torre das Ruínas',
      theme: {
        accent: '#b08b32',
        crimson: '#c23b34',
        sapphire: '#3b738f',
        amethyst: '#8d3ea8',
        emerald: '#6a9928'
      }
    },
    {
      id: 'oceano',
      nome: 'Céu & Safira',
      theme: {
        accent: '#2563eb',
        crimson: '#dc2626',
        sapphire: '#0284c7',
        amethyst: '#7c3aed',
        emerald: '#059669'
      }
    },
    {
      id: 'ambar',
      nome: 'Dourado Suave',
      theme: {
        accent: '#b7791f',
        crimson: '#c53030',
        sapphire: '#2b6cb0',
        amethyst: '#805ad5',
        emerald: '#2f855a'
      }
    },
    {
      id: 'ametista',
      nome: 'Ametista Limpo',
      theme: {
        accent: '#7c3aed',
        crimson: '#e11d48',
        sapphire: '#2563eb',
        amethyst: '#9333ea',
        emerald: '#10b981'
      }
    }
  ];

  const CONDICOES_PRESETS = [
    { id: 'sangramento', nome: 'Sangrando', tipo: 'negativa', cor: '#c93838', turnosPadrao: 2, icone: 'drop', dotFormula: '1d4', dotPerTurn: true, desc: 'Recebe 1d4 pontos de dano de sangramento por turno.' },
    { id: 'lesao', nome: 'Lesão', tipo: 'negativa', cor: '#a84432', turnosPadrao: 3, icone: 'slash', desc: 'Trauma localizado no membro atingido.' },
    { id: 'atordoado', nome: 'Atordoado', tipo: 'negativa', cor: '#d19a34', turnosPadrao: 1, icone: 'bolt', blocksActions: true, desc: 'Impedido de agir normalmente (alerta automático ao gastar ação).' },
    { id: 'queimando', nome: 'Queimando', tipo: 'negativa', cor: '#df6628', turnosPadrao: 2, icone: 'flame', dotFormula: '1d6', desc: 'Sofre 1d6 de dano ígneo automático a cada rodada.' },
    { id: 'envenenado', nome: 'Envenenado', tipo: 'negativa', cor: '#5aa84f', turnosPadrao: 3, icone: 'skull', dotFormula: '1d4', desc: 'Sofre 1d4 de dano tóxico automático por rodada.' },
    { id: 'desvantagem', nome: 'Desvantagem', tipo: 'negativa', cor: '#8e4c9c', turnosPadrao: 2, icone: 'eye', rollEffect: 'desvantagem', desc: 'Aplica Desvantagem automática em rolagens de d20.' },
    { id: 'vantagem', nome: 'Vantagem', tipo: 'positiva', cor: '#3c98c9', turnosPadrao: 2, icone: 'star', rollEffect: 'vantagem', desc: 'Aplica Vantagem automática em rolagens de d20.' },
    { id: 'inercia', nome: 'Domínio da Inércia', tipo: 'positiva', cor: '#c8a464', turnosPadrao: 2, icone: 'orbit', desc: 'Controle cinético ativo sobre o campo.' },
    { id: 'protegido', nome: 'Protegido', tipo: 'positiva', cor: '#4ca66b', turnosPadrao: 1, icone: 'shield', damageReduction: 2, desc: 'Reduz automaticamente em 2 qualquer dano recebido.' },
    { id: 'marca_zombaria', nome: 'Marca de Zombaria', tipo: 'negativa', cor: '#9333ea', turnosPadrao: 5, icone: 'crown', stackable: true, maxStacks: 3, desc: '1 marca: -1 em testes | 2 marcas: -2 em testes | 3 marcas: -1 dado (Desvantagem).' },
    { id: 'caos_menos10', nome: 'Caos (-10 na Ação)', tipo: 'negativa', cor: '#be123c', turnosPadrao: 1, icone: 'skull', rollPenalty: 10, consumeOnRoll: true, desc: 'Impõe -10 automático na próxima ação/teste do alvo.' },
    { id: 'juramento_escarlate', nome: 'Juramento Escarlate', tipo: 'positiva', cor: '#b91c1c', turnosPadrao: 5, unique: true, icone: 'flame', desc: 'Juramento Escarlate ativo no usuário (Dux) por 5 turnos.' },
    { id: 'agarrado', nome: 'Agarrado', tipo: 'negativa', cor: '#b45309', turnosPadrao: 1, icone: 'fist', halfMovement: true, desc: 'Deslocamento reduzido pela metade. Quem agarrou tem Vantagem em ataques contra o alvo; ataques de longa distância/disparo têm Desvantagem.' },
    { id: 'empurrado', nome: 'Empurrado', tipo: 'negativa', cor: '#0369a1', turnosPadrao: 1, icone: 'bolt', desc: 'Reposicionado à força pela manobra Empurrar.' },
    { id: 'caido', nome: 'No chão (Derrubado)', tipo: 'negativa', cor: '#7c2d12', turnosPadrao: 1, icone: 'skull', halfMovement: true, isProne: true, desc: 'Deslocamento reduzido pela metade. Atacantes que não estejam derrubados têm Vantagem contra o alvo; ataques de longa distância/disparo têm Desvantagem.' },
    { id: 'golpe_iminente', nome: 'Golpe Iminente (Próx. Turno)', tipo: 'negativa', cor: '#d97706', turnosPadrao: 1, icone: 'hourglass', desc: 'Na área de um ataque lento (ex.: Glong). Saia do alcance antes do próximo turno!' }
  ];

  const ITEM_PRESETS = [
    { id: 'preset-espada-longa', nome: 'Espada Longa', tipo: 'arma', icone: 'sword', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d8+3', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Lâmina medieval versátil de aço temperado.' },
    { id: 'preset-machado-lenhador', nome: 'Machado de Lenhador', tipo: 'arma', icone: 'slash', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d10+5', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Machado pesado de gume largo ideal para golpes brutais.' },
    { id: 'preset-lanca-guarda', nome: 'Lança de Guarda', tipo: 'arma', icone: 'sword', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d8+2', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Haste longa de patrulha com bom alcance tático.' },
    { id: 'preset-besta-compacta', nome: 'Besta Compacta', tipo: 'arma', icone: 'bow', isRanged: true, quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d8+3', tipoEfeito: 'dano', atributoAtaque: 'acuidade', desc: 'Disparo preciso com virotes leves de caça.' },
    { id: 'preset-adaga-ornamentada', nome: 'Adaga Ornamentada', tipo: 'arma', icone: 'slash', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d6+3', tipoEfeito: 'dano', atributoAtaque: 'acuidade', desc: 'Lâmina oculta rápida e balanceada para Acuidade.' },
    { id: 'preset-armadura-couro', nome: 'Armadura de Couro', tipo: 'armadura', icone: 'armor', quantidade: 1, equipado: false, bonusDefesa: 1, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Proteção leve e silenciosa (+1 DEF).' },
    { id: 'preset-cota-couro-ferro', nome: 'Cota de Couro e Ferro', tipo: 'armadura', icone: 'armor', quantidade: 1, equipado: false, bonusDefesa: 2, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Placas reforçadas sobre gibão espesso (+2 DEF).' },
    { id: 'preset-cota-malha', nome: 'Cota de Malha', tipo: 'armadura', icone: 'armor', quantidade: 1, equipado: false, bonusDefesa: 3, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Malha de anéis metálicos entrelaçados (+3 DEF).' },
    { id: 'preset-manto-arcano', nome: 'Manto Arcano', tipo: 'armadura', icone: 'armor', quantidade: 1, equipado: false, bonusDefesa: 1, bonusAtributo: 'intelecto', bonusValor: 1, formula: '', tipoEfeito: 'dano', atributoAtaque: 'intelecto', desc: 'Manto rúnico tecido (+1 DEF, +1 Intelecto).' },
    { id: 'preset-escudo-madeira', nome: 'Escudo de Madeira', tipo: 'escudo', icone: 'shield', quantidade: 1, equipado: false, bonusDefesa: 1, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Broquel leve reforçado com aro de latão (+1 DEF).' },
    { id: 'preset-escudo-patrulha', nome: 'Escudo de Patrulha', tipo: 'escudo', icone: 'shield', quantidade: 1, equipado: false, bonusDefesa: 2, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Escudo pesado heráldico da guarda (+2 DEF).' },
    { id: 'preset-brasao-guarda', nome: 'Brasão de Guarda', tipo: 'acessorio', icone: 'ring', quantidade: 1, equipado: false, bonusDefesa: 1, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'presenca', desc: 'Insígnia protetora gravada com selo real (+1 DEF).' },
    { id: 'preset-amuleto-alma', nome: 'Amuleto da Alma', tipo: 'acessorio', icone: 'ring', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: 'presenca', bonusValor: 1, formula: '', tipoEfeito: 'dano', atributoAtaque: 'presenca', desc: 'Relíquia antiga (+1 Presença).' },
    { id: 'preset-anel-acuidade', nome: 'Anel de Acuidade', tipo: 'acessorio', icone: 'ring', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: 'acuidade', bonusValor: 1, formula: '', tipoEfeito: 'dano', atributoAtaque: 'acuidade', desc: 'Anel fino de prata equilibrada (+1 Acuidade).' },
    { id: 'preset-pocao-vitalidade', nome: 'Poção de Vitalidade', tipo: 'consumivel', icone: 'potion', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d8+2', tipoEfeito: 'cura', atributoAtaque: 'intelecto', desc: 'Elixir alquímico que restaura 1d8+2 PV ao ser consumido.' },
    { id: 'preset-tonico-espiritual', nome: 'Tônico Espiritual', tipo: 'consumivel', icone: 'flask', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d6+1', tipoEfeito: 'cura_pe', atributoAtaque: 'intelecto', desc: 'Destilado revigorante que recupera 1d6+1 PE.' },
    { id: 'preset-balsamo-antidoto', nome: 'Bálsamo Antídoto', tipo: 'consumivel', icone: 'heart', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'limpar', atributoAtaque: 'intelecto', desc: 'Purifica venenos ou estanca sangramento (remove 1 condição negativa).' },
    { id: 'preset-kit-mecanica', nome: 'Kit de Mecânica & Alquimia', tipo: 'item', icone: 'gear', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'intelecto', desc: 'Ferramentas de precisão, pinças e frascos de reagentes.' },
    { id: 'preset-tocha', nome: 'Tocha', tipo: 'item', icone: 'flame', quantidade: 2, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Ilumina masmorras e corredores escuros por 1 hora.' },
    { id: 'preset-corda', nome: 'Corda (15m)', tipo: 'item', icone: 'bag', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Corda trançada resistente para escalada e amarrações.' }
  ];

  const ALMA_USOS = [
    {
      id: 'habilidade',
      titulo: 'Utilizar Habilidade Específica',
      desc: 'Gasta 1 Ponto de Alma para ativar uma habilidade ou Arte Secreta que exija Alma.',
      custoAlma: 1,
      tipo: 'habilidade',
      icone: 'sparkle'
    },
    {
      id: 'interromper',
      titulo: 'Interromper Condição Negativa',
      desc: 'Interrompe uma condição negativa ativa (Critério do Mestre).',
      custoAlma: 1,
      tipo: 'limpar_condicao',
      icone: 'shield'
    },
    {
      id: 'recuperar_vida',
      titulo: 'Recuperar 1d8 de Vitalidade',
      desc: 'Gasta 1 Ponto de Alma para recuperar 1d8 de Vitalidade.',
      custoAlma: 1,
      tipo: 'cura_vida',
      icone: 'heart'
    },
    {
      id: 'recuperar_espirito',
      titulo: 'Recuperar 1d8 de Espírito',
      desc: 'Gasta 1 Ponto de Alma para recuperar 1d8 de Espírito (Bloqueado para Mundano).',
      custoAlma: 1,
      tipo: 'cura_espirito',
      icone: 'flask'
    },
    {
      id: 'bonus_teste',
      titulo: 'Adicionar +1d4 em Teste',
      desc: 'Adiciona +1d4 ao resultado do próximo teste ou rolagem de d20.',
      custoAlma: 1,
      tipo: 'bonus_d4',
      icone: 'star'
    },
    {
      id: 'impossivel',
      titulo: 'Atitude Considerada Impossível',
      desc: 'Realiza uma atitude considerada impossível (Depender do dado / critério do Mestre).',
      custoAlma: 1,
      tipo: 'impossivel',
      icone: 'crown'
    }
  ];

  const CRITICO_OPCOES = [
    {
      id: 'extra_die',
      titulo: 'Dado Adicional de Dano',
      desc: 'Adiciona um dado do mesmo tipo ao total de dano causado pelo golpe.'
    },
    {
      id: 'lesao_sangramento',
      titulo: 'Lesão ou Sangramento',
      desc: 'Aplica uma Lesão ou ponto de Sangramento no membro atingido.'
    },
    {
      id: 'ataque_adjacente',
      titulo: 'Golpe em Área (Alvo Adjacente)',
      desc: 'Realiza um ataque adicional gratuito contra um alvo adjacente.'
    }
  ];

  const AVATAR_PRESETS = {
    suporte: {
      label: 'Alquimista / Suporte',
      bg: '#1c2b24',
      accent: '#4ca66b',
      svg: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="gS" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#355e47"/><stop offset="100%" stop-color="#111915"/></radialGradient></defs><rect width="64" height="64" fill="url(#gS)"/><path d="M26 14h12v4l-2 2v8l11 19a4 4 0 0 1-3.4 6H20.4a4 4 0 0 1-3.4-6l11-19v-8l-2-2v-4z" fill="#18241d" stroke="#c8a464" stroke-width="2"/><path d="M22 41h20l3 7a2 2 0 0 1-1.8 3H20.8a2 2 0 0 1-1.8-3l3-7z" fill="#4ca66b" opacity="0.85"/><circle cx="30" cy="45" r="2" fill="#d9f7e4"/><circle cx="36" cy="48" r="1.5" fill="#d9f7e4"/><path d="M32 22v10M27 27h10" stroke="#e4c98b" stroke-width="2" stroke-linecap="round"/></svg>'
    },
    combatente: {
      label: 'Combatente / Lâmina',
      bg: '#2c1716',
      accent: '#c44536',
      svg: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="gC" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#5c2420"/><stop offset="100%" stop-color="#140c0c"/></radialGradient></defs><rect width="64" height="64" fill="url(#gC)"/><path d="M46 14L38 16 20 34l4 4 18-18 4-6z" fill="#d8cfc0" stroke="#c8a464" stroke-width="1.6"/><path d="M18 14l8 2 18 18-4 4-18-18-4-6z" fill="#b8aea0" stroke="#c8a464" stroke-width="1.6"/><path d="M17 37l8 8M47 37l-8 8" stroke="#c8a464" stroke-width="3" stroke-linecap="round"/><path d="M14 48l5-5M50 48l-5-5" stroke="#8a3028" stroke-width="3.5" stroke-linecap="round"/></svg>'
    },
    magista: {
      label: 'Magista / Arcano',
      bg: '#162235',
      accent: '#4e89c8',
      svg: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="gM" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#274775"/><stop offset="100%" stop-color="#0b1019"/></radialGradient></defs><rect width="64" height="64" fill="url(#gM)"/><circle cx="32" cy="32" r="18" fill="none" stroke="#c8a464" stroke-width="1.8" stroke-dasharray="4 3"/><polygon points="32,12 37,26 52,26 40,35 44,50 32,41 20,50 24,35 12,26 27,26" fill="#4e89c8" fill-opacity="0.35" stroke="#e4c98b" stroke-width="1.8"/><circle cx="32" cy="32" r="5" fill="#90c8ff"/></svg>'
    },
    investigador: {
      label: 'Investigador / Olho',
      bg: '#2b2416',
      accent: '#d4a34b',
      svg: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="gI" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#5a4926"/><stop offset="100%" stop-color="#14110b"/></radialGradient></defs><rect width="64" height="64" fill="url(#gI)"/><path d="M10 32s9-14 22-14 22 14 22 14-9 14-22 14S10 32 10 32z" fill="#17130d" stroke="#c8a464" stroke-width="2.2"/><circle cx="32" cy="32" r="8" fill="#d4a34b" stroke="#f0d9a0" stroke-width="1.5"/><circle cx="32" cy="32" r="3.5" fill="#120e09"/><circle cx="34.5" cy="29.5" r="1.4" fill="#fff"/></svg>'
    },
    manipulador: {
      label: 'Manipulador / Fios',
      bg: '#25172e',
      accent: '#a864c8',
      svg: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="gP" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#4b2963"/><stop offset="100%" stop-color="#110b16"/></radialGradient></defs><rect width="64" height="64" fill="url(#gP)"/><path d="M16 18h32M22 18v18M42 18v18M32 14v28" stroke="#c8a464" stroke-width="1.8"/><circle cx="22" cy="40" r="4" fill="#a864c8" stroke="#e4c98b" stroke-width="1.5"/><circle cx="42" cy="40" r="4" fill="#a864c8" stroke="#e4c98b" stroke-width="1.5"/><polygon points="32,36 39,47 32,53 25,47" fill="#c8a464"/></svg>'
    },
    mundano: {
      label: 'Mundano / Baluarte',
      bg: '#1f2328',
      accent: '#8c949e',
      svg: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="gMu" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#3c434d"/><stop offset="100%" stop-color="#111317"/></radialGradient></defs><rect width="64" height="64" fill="url(#gMu)"/><path d="M32 12l16 6v14c0 11-7 18-16 22-9-4-16-11-16-22V18l16-6z" fill="#232830" stroke="#c8a464" stroke-width="2.2"/><path d="M32 18v30M22 28h20" stroke="#9ea7b2" stroke-width="2.2" stroke-linecap="round"/></svg>'
    },
    inimigo: {
      label: 'Ameaça / Sombra',
      bg: '#230d12',
      accent: '#e04848',
      svg: '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="gE" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="#5c1724"/><stop offset="100%" stop-color="#0d0709"/></radialGradient></defs><rect width="64" height="64" fill="url(#gE)"/><path d="M20 28c0-9 5-15 12-15s12 6 12 15c0 5-2 9-4 12l-2 9H26l-2-9c-2-3-4-7-4-12z" fill="#170b0e" stroke="#c8a464" stroke-width="2"/><path d="M24 27l5 3-5 2zM40 27l-5 3 5 2z" fill="#e04848"/><path d="M28 41h8M30 41v6M34 41v6" stroke="#c8a464" stroke-width="1.6"/></svg>'
    }
  };

  const SAMPLE_CHARACTER = {
    id: 'char-abel-graves',
    nome: 'Abel Graves',
    tipo: 'player',
    donoId: '',
    visivelEmCombate: true,
    nivelAlma: 1,
    bonusProficiencia: 2,
    classe: 'Suporte',
    subclasse: '',
    origem: 'Desgarrado',
    avatarType: 'preset',
    avatarValue: 'suporte',
    vida: 23,
    vidaMax: 23,
    espirito: 16,
    espiritoMax: 16,
    alma: 4,
    almaMax: 5,
    defesa: 17,
    moedas: 18,
    inventario: [
      { id: 'inv-abel-casaco', nome: 'Casaco de Desgarrado', tipo: 'armadura', icone: 'armor', quantidade: 1, equipado: true, bonusDefesa: 2, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'acuidade', desc: 'Sobretudo reforçado com placas discretas de couro (+2 DEF).' },
      { id: 'inv-abel-besta', nome: 'Besta Compacta', tipo: 'arma', icone: 'bow', isRanged: true, quantidade: 1, equipado: true, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d8+3', tipoEfeito: 'dano', atributoAtaque: 'acuidade', desc: 'Besta leve calibrada para disparos de precisão com Mira.' },
      { id: 'inv-abel-kit', nome: 'Kit de Mecânica & Alquimia', tipo: 'item', icone: 'gear', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'intelecto', desc: 'Estojo completo de engrenagens, calibres e reagentes.' },
      { id: 'inv-abel-pocao', nome: 'Poção de Vitalidade', tipo: 'consumivel', icone: 'potion', quantidade: 2, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d8+2', tipoEfeito: 'cura', atributoAtaque: 'intelecto', desc: 'Restaura 1d8+2 PV ao ser consumida.' }
    ],
    atributos: {
      fisico: 2,
      presenca: 1,
      intelecto: 7,
      acuidade: 9,
      impulso: 2
    },
    acoes: {
      principal: 1,
      principalMax: 1,
      bonus: 1,
      bonusMax: 1,
      reacao: 1,
      reacaoMax: 1
    },
    pericias: [
      'Percepção',
      'Literatura',
      'Mecânica',
      'Pilotagem',
      'Prestidigitação',
      'Reflexos',
      'Mira',
      'Parkour'
    ],
    habilidades: [
      {
        id: 'hab-abel-inercia-impulso',
        nome: 'Domínio da Inércia: Impulso',
        categoria: 'Arte Secreta',
        acao: 'principal',
        custoPE: 2,
        custoAlma: 0,
        duracaoTurnos: 2,
        formula: '1d8+7',
        tipoEfeito: 'dano',
        icone: 'orbit',
        animacao: 'inercia',
        requerAtaque: true,
        atributoAtaque: 'intelecto',
        isDefensiveReaction: false,
        isExtendEffect: false,
        condicaoAplicada: 'Domínio da Inércia',
        desc: 'Arte Secreta de controle cinético sobre o campo ou alvo. Causa impacto cinético e aplica Domínio da Inércia.'
      },
      {
        id: 'hab-abel-inercia-freio',
        nome: 'Domínio da Inércia: Frenagem',
        categoria: 'Arte Secreta',
        acao: 'principal',
        custoPE: 2,
        custoAlma: 0,
        duracaoTurnos: 2,
        formula: '',
        tipoEfeito: 'dano',
        icone: 'orbit',
        animacao: 'inercia',
        requerAtaque: false,
        atributoAtaque: 'intelecto',
        isDefensiveReaction: false,
        isExtendEffect: false,
        condicaoAplicada: 'Desvantagem',
        desc: 'Reduz a inércia do alvo impondo Desvantagem automática em seus testes por 2 turnos.'
      },
      {
        id: 'hab-abel-inercia-amortecer',
        nome: 'Domínio da Inércia: Amortecer',
        categoria: 'Arte Secreta',
        acao: 'bonus',
        custoPE: 2,
        custoAlma: 0,
        duracaoTurnos: 2,
        formula: '',
        tipoEfeito: 'dano',
        icone: 'shield',
        animacao: 'inercia',
        requerAtaque: false,
        atributoAtaque: 'intelecto',
        isDefensiveReaction: false,
        isExtendEffect: false,
        condicaoAplicada: 'Protegido',
        desc: 'Amortece impactos sobre um aliado selecionado, concedendo Protegido (-2 de dano) por 2 turnos.'
      },
      {
        id: 'hab-abel-disparo',
        nome: 'Disparo Preciso (Mira)',
        categoria: 'Combate',
        acao: 'principal',
        custoPE: 0,
        custoAlma: 0,
        duracaoTurnos: 0,
        formula: '1d8+3',
        tipoEfeito: 'dano',
        icone: 'bow',
        animacao: 'corte',
        requerAtaque: true,
        isRanged: true,
        atributoAtaque: 'acuidade',
        isDefensiveReaction: false,
        isExtendEffect: false,
        condicaoAplicada: '',
        desc: 'Ataque programado à distância utilizando Acuidade / Mira.'
      },
      {
        id: 'hab-abel-bloquear',
        nome: 'Desgarrado: Bloquear',
        categoria: 'Origem / Reação',
        acao: 'reacao',
        custoPE: 1,
        custoAlma: 0,
        duracaoTurnos: 0,
        formula: '1d4+1',
        tipoEfeito: 'reducao',
        icone: 'shield',
        animacao: 'escudo',
        requerAtaque: false,
        atributoAtaque: 'acuidade',
        isDefensiveReaction: true,
        isExtendEffect: false,
        condicaoAplicada: '',
        desc: 'Reduz 1d4+1 de dano recebido [Reação].'
      },
      {
        id: 'hab-abel-prolongado',
        nome: 'Efeito Prolongado',
        categoria: 'Habilidade',
        acao: 'bonus',
        custoPE: 2,
        custoAlma: 0,
        duracaoTurnos: 0,
        formula: '',
        tipoEfeito: 'extensao',
        icone: 'hourglass',
        animacao: 'prolongar',
        requerAtaque: false,
        atributoAtaque: 'intelecto',
        isDefensiveReaction: false,
        isExtendEffect: true,
        dynamicLastCost: true,
        condicaoAplicada: '',
        desc: 'Custo: igual ao custo da última habilidade usada. Efeito: Adiciona +1 Turno à mais ao efeito da Habilidade utilizada.'
      }
    ],
    condicoes: [],
    iniciativa: null,
    jaAgiu: false
  };

  const DEFAULT_ROSTER = [
    SAMPLE_CHARACTER,
    {
      id: 'char-kalcharo',
      nome: 'Kalcharo',
      tipo: 'player',
      donoId: '',
      visivelEmCombate: true,
      nivelAlma: 1,
      bonusProficiencia: 2,
      classe: 'Combatente',
      subclasse: '',
      origem: 'Lenhador',
      avatarType: 'preset',
      avatarValue: 'combatente',
      vida: 17,
      vidaMax: 17,
      espirito: 7,
      espiritoMax: 7,
      alma: 5,
      almaMax: 5,
      defesa: 15,
      moedas: 12,
      manobras: 5,
      manobrasMax: 5,
      inventario: [
        { id: 'inv-kal-cota', nome: 'Cota de Couro e Ferro', tipo: 'armadura', icone: 'armor', quantidade: 1, equipado: true, bonusDefesa: 2, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Proteção rústica de couro curtido e ombreiras de ferro (+2 DEF).' },
        { id: 'inv-kal-machado', nome: 'Machado de Lenhador', tipo: 'arma', icone: 'slash', quantidade: 1, equipado: true, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d10+5', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Machado pesado de cabo longo capaz de partir madeira e escudos.' },
        { id: 'inv-kal-pedra', nome: 'Pedra de Amolar', tipo: 'item', icone: 'gear', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Mantém o gume do machado afiado durante viagens.' },
        { id: 'inv-kal-pocao', nome: 'Poção de Vitalidade', tipo: 'consumivel', icone: 'potion', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d8+2', tipoEfeito: 'cura', atributoAtaque: 'fisico', desc: 'Restaura 1d8+2 PV em combate.' }
      ],
      atributos: {
        fisico: 5,
        presenca: 3,
        intelecto: 2,
        acuidade: 2,
        impulso: 4
      },
      acoes: {
        principal: 1,
        principalMax: 1,
        bonus: 1,
        bonusMax: 1,
        reacao: 1,
        reacaoMax: 1
      },
      pericias: [
        'Persistência',
        'Luta',
        'Atletismo',
        'Sobrevivência',
        'Tolerância',
        'Religião'
      ],
      habilidades: [
        {
          id: 'hab-kalcharo-machado',
          nome: 'Golpe de Machado',
          categoria: 'Combate',
          acao: 'principal',
          custoPE: 0,
          custoAlma: 0,
          duracaoTurnos: 0,
          formula: '1d10+5',
          tipoEfeito: 'dano',
          icone: 'sword',
          animacao: 'corte',
          requerAtaque: true,
          atributoAtaque: 'fisico',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: '',
          desc: 'Golpe pesado com arma de combate corpo a corpo usando Físico.'
        },
        {
          id: 'hab-kalcharo-retalhar',
          nome: 'Manobra: Retalhar',
          categoria: 'Habilidade',
          acao: 'bonus',
          custoPE: 1,
          custoAlma: 0,
          duracaoTurnos: 0,
          grupoCarga: 'manobras',
          formula: '1d4',
          tipoEfeito: 'dano',
          icone: 'slash',
          animacao: 'sangue',
          requerAtaque: false,
          atributoAtaque: 'fisico',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: '',
          desc: 'Manobra de combate (5x por descanso curto, 1 PE, Ação Bônus após ataque): adiciona +1d4 de dano ao alvo.'
        },
        {
          id: 'hab-kalcharo-agarrar',
          nome: 'Manobra: Agarrar',
          categoria: 'Habilidade',
          acao: 'bonus',
          custoPE: 1,
          custoAlma: 0,
          duracaoTurnos: 1,
          grupoCarga: 'manobras',
          formula: '',
          tipoEfeito: 'dano',
          icone: 'fist',
          animacao: 'corte',
          requerAtaque: true,
          atributoAtaque: 'fisico',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: 'Agarrado',
          desc: 'Manobra de combate (5x/descanso curto, 1 PE, Ação Bônus): agarra e imobiliza o alvo.'
        },
        {
          id: 'hab-kalcharo-empurrar',
          nome: 'Manobra: Empurrar',
          categoria: 'Habilidade',
          acao: 'bonus',
          custoPE: 1,
          custoAlma: 0,
          duracaoTurnos: 1,
          grupoCarga: 'manobras',
          formula: '',
          tipoEfeito: 'dano',
          icone: 'bolt',
          animacao: 'inercia',
          requerAtaque: true,
          atributoAtaque: 'fisico',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: 'Empurrado',
          desc: 'Manobra de combate (5x/descanso curto, 1 PE, Ação Bônus): empurra e afasta o alvo.'
        },
        {
          id: 'hab-kalcharo-derrubar',
          nome: 'Manobra: Derrubar',
          categoria: 'Habilidade',
          acao: 'bonus',
          custoPE: 1,
          custoAlma: 0,
          duracaoTurnos: 1,
          grupoCarga: 'manobras',
          formula: '',
          tipoEfeito: 'dano',
          icone: 'skull',
          animacao: 'corte',
          requerAtaque: true,
          atributoAtaque: 'fisico',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: 'No chão (Derrubado)',
          desc: 'Manobra de combate (5x/descanso curto, 1 PE, Ação Bônus): derruba o alvo ao chão (Deslocamento pela metade; Vantagem corpo a corpo / Desvantagem à distância).'
        },
        {
          id: 'hab-kalcharo-lenhador',
          nome: 'Lenhador: Dobrar Dano (Objeto)',
          categoria: 'Origem / Narrativo',
          acao: 'principal',
          custoPE: 2,
          custoAlma: 0,
          duracaoTurnos: 0,
          specialMechanic: 'lenhador_dobrar',
          isNarrativeOnly: true,
          formula: '',
          tipoEfeito: 'dano',
          icone: 'flame',
          animacao: 'fogo',
          requerAtaque: false,
          atributoAtaque: 'fisico',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: '',
          desc: 'Origem Lenhador (uso narrativo): gasta 2 PE e 1 Ação ao acertar um golpe em um objeto ou construção para dobrar o dano narrativamente (não aplica dano em combate no app).'
        }
      ],
      condicoes: [],
      iniciativa: null,
      jaAgiu: false
    },
    {
      id: 'char-dux-lancea',
      nome: 'Dux de Lancea',
      tipo: 'player',
      donoId: '',
      visivelEmCombate: true,
      nivelAlma: 1,
      bonusProficiencia: 2,
      classe: 'Combatente',
      subclasse: 'Guerreiro',
      origem: 'Guarda',
      avatarType: 'preset',
      avatarValue: 'mundano',
      vida: 14,
      vidaMax: 14,
      espirito: 9,
      espiritoMax: 9,
      alma: 5,
      almaMax: 5,
      defesa: 12,
      moedas: 15,
      manobras: 5,
      manobrasMax: 5,
      inventario: [
        { id: 'inv-dux-brasao', nome: 'Brasão de Guarda', tipo: 'acessorio', icone: 'ring', quantidade: 1, equipado: true, bonusDefesa: 1, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'presenca', desc: 'Insígnia tradicional de defesa da guarda (+1 DEF).' },
        { id: 'inv-dux-lanca', nome: 'Lança de Guarda', tipo: 'arma', icone: 'sword', quantidade: 1, equipado: true, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d8+2', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Lança longa de aço polido usada nas muralhas.' },
        { id: 'inv-dux-escudo', nome: 'Escudo de Patrulha', tipo: 'escudo', icone: 'shield', quantidade: 1, equipado: false, bonusDefesa: 2, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'fisico', desc: 'Escudo pesado da guarda (+2 DEF quando equipado).' },
        { id: 'inv-dux-pocao', nome: 'Poção de Vitalidade', tipo: 'consumivel', icone: 'potion', quantidade: 1, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d8+2', tipoEfeito: 'cura', atributoAtaque: 'presenca', desc: 'Restaura 1d8+2 PV ao ser ingerida.' }
      ],
      atributos: {
        fisico: 2,
        presenca: 5,
        intelecto: 2,
        acuidade: 3,
        impulso: 4
      },
      acoes: {
        principal: 1,
        principalMax: 1,
        bonus: 1,
        bonusMax: 1,
        reacao: 1,
        reacaoMax: 1
      },
      pericias: [
        'Determinação',
        'Amizade',
        'Luta',
        'Atletismo',
        'Reflexos',
        'Tolerância'
      ],
      habilidades: [
        {
          id: 'hab-dux-lanca',
          nome: 'Golpe de Lança',
          categoria: 'Combate',
          acao: 'principal',
          custoPE: 0,
          custoAlma: 0,
          duracaoTurnos: 0,
          formula: '1d8+2',
          tipoEfeito: 'dano',
          icone: 'sword',
          animacao: 'corte',
          requerAtaque: true,
          atributoAtaque: 'fisico',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: '',
          desc: 'Ataque direto com lança utilizando Físico.'
        },
        {
          id: 'hab-dux-juramento',
          nome: 'Juramento Escarlate',
          categoria: 'Arte Secreta',
          acao: 'principal',
          custoPE: 2,
          custoAlma: 0,
          duracaoTurnos: 5,
          formula: '1d10+5',
          tipoEfeito: 'dano',
          icone: 'flame',
          animacao: 'sangue',
          requerAtaque: true,
          atributoAtaque: 'presenca',
          isDefensiveReaction: false,
          isExtendEffect: false,
          applyConditionToSelf: true,
          condicaoAplicada: 'Juramento Escarlate',
          desc: 'Arte Secreta de Dux de Lancea: ativa Juramento Escarlate no usuário por 5 turnos e desfere o golpe escarlate.'
        },
        {
          id: 'hab-dux-protecao',
          nome: 'Guarda: Estilo Proteção',
          categoria: 'Origem / Reação',
          acao: 'reacao',
          custoPE: 3,
          custoAlma: 0,
          duracaoTurnos: 1,
          formula: '',
          tipoEfeito: 'dano',
          icone: 'shield',
          animacao: 'escudo',
          requerAtaque: false,
          atributoAtaque: 'presenca',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: 'Desvantagem',
          desc: 'Se um oponente realizar um golpe a um aliado até 1,5m de você, pode pagar 3 PE para impor uma Desvantagem no teste.'
        },
        {
          id: 'hab-dux-retalhar',
          nome: 'Manobra: Retalhar',
          categoria: 'Habilidade',
          acao: 'bonus',
          custoPE: 1,
          custoAlma: 0,
          duracaoTurnos: 0,
          grupoCarga: 'manobras',
          formula: '1d4',
          tipoEfeito: 'dano',
          icone: 'slash',
          animacao: 'sangue',
          requerAtaque: false,
          atributoAtaque: 'fisico',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: '',
          desc: 'Manobra de combate (5x por descanso curto, 1 PE, Ação Bônus após ataque): +1d4 de dano.'
        },
        {
          id: 'hab-dux-agarrar',
          nome: 'Manobra: Agarrar',
          categoria: 'Habilidade',
          acao: 'bonus',
          custoPE: 1,
          custoAlma: 0,
          duracaoTurnos: 1,
          grupoCarga: 'manobras',
          formula: '',
          tipoEfeito: 'dano',
          icone: 'fist',
          animacao: 'corte',
          requerAtaque: true,
          atributoAtaque: 'fisico',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: 'Agarrado',
          desc: 'Manobra de combate (5x/descanso curto, 1 PE, Ação Bônus): agarra o alvo.'
        },
        {
          id: 'hab-dux-empurrar',
          nome: 'Manobra: Empurrar',
          categoria: 'Habilidade',
          acao: 'bonus',
          custoPE: 1,
          custoAlma: 0,
          duracaoTurnos: 1,
          grupoCarga: 'manobras',
          formula: '',
          tipoEfeito: 'dano',
          icone: 'bolt',
          animacao: 'inercia',
          requerAtaque: true,
          atributoAtaque: 'fisico',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: 'Empurrado',
          desc: 'Manobra de combate (5x/descanso curto, 1 PE, Ação Bônus): empurra o alvo.'
        },
        {
          id: 'hab-dux-derrubar',
          nome: 'Manobra: Derrubar',
          categoria: 'Habilidade',
          acao: 'bonus',
          custoPE: 1,
          custoAlma: 0,
          duracaoTurnos: 1,
          grupoCarga: 'manobras',
          formula: '',
          tipoEfeito: 'dano',
          icone: 'skull',
          animacao: 'corte',
          requerAtaque: true,
          atributoAtaque: 'fisico',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: 'No chão (Derrubado)',
          desc: 'Manobra de combate (5x/descanso curto, 1 PE, Ação Bônus): derruba o alvo ao chão (Deslocamento pela metade; Vantagem corpo a corpo / Desvantagem à distância).'
        }
      ],
      condicoes: [],
      iniciativa: null,
      jaAgiu: false
    },
    {
      id: 'char-lilith',
      nome: 'Lilith',
      tipo: 'player',
      donoId: '',
      visivelEmCombate: true,
      nivelAlma: 1,
      bonusProficiencia: 2,
      classe: 'Manipulador',
      subclasse: '',
      origem: 'Zombaria Viciosa',
      avatarType: 'preset',
      avatarValue: 'manipulador',
      vida: 12,
      vidaMax: 12,
      espirito: 10,
      espiritoMax: 10,
      alma: 5,
      almaMax: 5,
      defesa: 13,
      moedas: 20,
      inventario: [
        { id: 'inv-lilith-manto', nome: 'Manto da Corte Sombria', tipo: 'armadura', icone: 'armor', quantidade: 1, equipado: true, bonusDefesa: 1, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'presenca', desc: 'Vestes leves de veludo escuro (+1 DEF).' },
        { id: 'inv-lilith-adaga', nome: 'Adaga Ornamentada', tipo: 'arma', icone: 'slash', quantidade: 1, equipado: true, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d6+3', tipoEfeito: 'dano', atributoAtaque: 'acuidade', desc: 'Adaga prateada leve para estocadas rápidas.' },
        { id: 'inv-lilith-mascara', nome: 'Máscara do Bufão', tipo: 'acessorio', icone: 'ring', quantidade: 1, equipado: true, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '', tipoEfeito: 'dano', atributoAtaque: 'presenca', desc: 'Máscara teatral de porcelana rachada que oculta intenções.' },
        { id: 'inv-lilith-tonico', nome: 'Tônico Espiritual', tipo: 'consumivel', icone: 'flask', quantidade: 2, equipado: false, bonusDefesa: 0, bonusAtributo: '', bonusValor: 0, formula: '1d6+1', tipoEfeito: 'cura_pe', atributoAtaque: 'presenca', desc: 'Recupera 1d6+1 de Espírito (PE) ao consumir.' }
      ],
      atributos: {
        fisico: 1,
        presenca: 5,
        intelecto: 3,
        acuidade: 3,
        impulso: 2
      },
      acoes: {
        principal: 1,
        principalMax: 1,
        bonus: 1,
        bonusMax: 1,
        reacao: 1,
        reacaoMax: 1
      },
      pericias: [
        'Enganação',
        'Persuasão',
        'Intimidação',
        'Percepção',
        'Reflexos',
        'Ocultismo'
      ],
      habilidades: [
        {
          id: 'hab-lilith-escarnecer',
          nome: 'Escarnecer (Técnica Menor)',
          categoria: 'Arte Secreta',
          acao: 'movimento',
          custoPE: 1,
          custoAlma: 0,
          duracaoTurnos: 5,
          specialMechanic: 'escarnecer',
          formula: '',
          tipoEfeito: 'dano',
          icone: 'crown',
          animacao: 'arcano',
          requerAtaque: false,
          atributoAtaque: 'presenca',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: 'Marca de Zombaria',
          desc: 'Zombaria Viciosa (1 PE, Movimento): coloca +1 Marca de Zombaria no alvo (1 marca: -1 em testes | 2 marcas: -2 em testes | 3 marcas: -1 dado).'
        },
        {
          id: 'hab-lilith-zombar-rei',
          nome: 'Zombar do Rei (Técnica Maior)',
          categoria: 'Arte Secreta',
          acao: 'bonus',
          custoPE: 0,
          custoAlma: 1,
          duracaoTurnos: 1,
          specialMechanic: 'zombar_do_rei',
          formula: '',
          tipoEfeito: 'dano',
          icone: 'skull',
          animacao: 'fogo',
          requerAtaque: false,
          atributoAtaque: 'presenca',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: '',
          desc: 'Custo: 1 Alma (+1 PE por marca). Reação ou Ação Bônus. Consome marcas do alvo: 1 marca = 2 dano psíquico; 2 marcas = Pre dano psíquico; 3 marcas = -10 na ação ou Pre+Nível dano psíquico.'
        },
        {
          id: 'hab-lilith-golpe',
          nome: 'Golpe Rápido',
          categoria: 'Combate',
          acao: 'principal',
          custoPE: 0,
          custoAlma: 0,
          duracaoTurnos: 0,
          formula: '1d6+3',
          tipoEfeito: 'dano',
          icone: 'slash',
          animacao: 'corte',
          requerAtaque: true,
          atributoAtaque: 'acuidade',
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: '',
          desc: 'Ataque ágil utilizando Acuidade.'
        }
      ],
      condicoes: [],
      iniciativa: null,
      jaAgiu: false
    },
    {
      id: 'char-glong',
      nome: 'Glong',
      tipo: 'enemy',
      donoId: '',
      visivelEmCombate: true,
      nivelAlma: 1,
      bonusProficiencia: 2,
      classe: 'Combatente',
      subclasse: 'Criatura',
      origem: 'Criatura',
      avatarType: 'preset',
      avatarValue: 'inimigo',
      vida: 45,
      vidaMax: 45,
      espirito: 17,
      espiritoMax: 17,
      alma: 4,
      almaMax: 4,
      defesa: 15,
      resistenciaFisica: 4,
      movimentosLentos: true,
      moedas: 0,
      inventario: [],
      atributos: {
        fisico: 7,
        presenca: 3,
        intelecto: 1,
        acuidade: 0,
        impulso: 7
      },
      acoes: {
        principal: 1,
        principalMax: 1,
        bonus: 1,
        bonusMax: 1,
        reacao: 1,
        reacaoMax: 1
      },
      pericias: [
        'Luta',
        'Atletismo',
        'Tolerância'
      ],
      habilidades: [
        {
          id: 'hab-glong-golpe',
          nome: 'Golpe Esmagador (Ataque Padrão)',
          categoria: 'Combate',
          acao: 'principal',
          custoPE: 0,
          custoAlma: 0,
          duracaoTurnos: 0,
          formula: '1d10+7',
          tipoEfeito: 'dano',
          damageType: 'fisico',
          icone: 'fist',
          animacao: 'corte',
          requerAtaque: true,
          atributoAtaque: 'fisico',
          isAoE: false,
          delayedTelegraph: true,
          isPassive: false,
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: '',
          desc: 'Ataque físico padrão de Glong. Por Movimentos Lentos, o impacto só chega no turno seguinte caso o alvo permaneça no alcance.'
        },
        {
          id: 'hab-glong-pisao',
          nome: 'Pisão em Área (1,5m)',
          categoria: 'Arte Secreta',
          acao: 'principal',
          custoPE: 2,
          custoAlma: 0,
          duracaoTurnos: 0,
          formula: '1d10+7',
          tipoEfeito: 'dano',
          damageType: 'fisico',
          icone: 'bolt',
          animacao: 'fogo',
          requerAtaque: true,
          atributoAtaque: 'fisico',
          isAoE: true,
          delayedTelegraph: true,
          isPassive: false,
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: '',
          desc: 'Por 2 PE, Glong dá um pisão no chão e acerta todos os seres num raio de 1,5m com um ataque padrão de uma vez só (chega no turno seguinte por Movimentos Lentos).'
        },
        {
          id: 'hab-glong-lento',
          nome: 'Passiva • Movimentos Lentos',
          categoria: 'Passiva',
          acao: 'livre',
          custoPE: 0,
          custoAlma: 0,
          duracaoTurnos: 0,
          formula: '',
          tipoEfeito: 'dano',
          damageType: 'fisico',
          icone: 'hourglass',
          animacao: 'prolongar',
          requerAtaque: false,
          atributoAtaque: 'fisico',
          isAoE: false,
          delayedTelegraph: false,
          isPassive: true,
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: '',
          desc: 'Quando utiliza um ataque ou ação física de combate, o ataque só chega no turno seguinte, caso o alvo ainda esteja na área de alcance.'
        },
        {
          id: 'hab-glong-pele',
          nome: 'Passiva • Pele Grossa',
          categoria: 'Passiva',
          acao: 'livre',
          custoPE: 0,
          custoAlma: 0,
          duracaoTurnos: 0,
          formula: '',
          tipoEfeito: 'reducao',
          damageType: 'fisico',
          icone: 'shield',
          animacao: 'escudo',
          requerAtaque: false,
          atributoAtaque: 'fisico',
          isAoE: false,
          delayedTelegraph: false,
          isPassive: true,
          isDefensiveReaction: false,
          isExtendEffect: false,
          condicaoAplicada: '',
          desc: 'Glong tem 4 de resistência à dano físico (reduz automaticamente 4 de todo dano físico recebido).'
        }
      ],
      condicoes: [],
      iniciativa: null,
      jaAgiu: false
    }
  ];

  const PROFICIENCY_TABLE = [
    { min: 1, max: 4, bonus: 2 },
    { min: 5, max: 9, bonus: 3 },
    { min: 10, max: 14, bonus: 4 },
    { min: 15, max: 20, bonus: 5 }
  ];

  function getProficiencyByLevel(level) {
    const lvl = Math.max(1, Number(level) || 1);
    if (lvl <= 4) return 2;
    if (lvl <= 9) return 3;
    if (lvl <= 14) return 4;
    return 5;
  }

  global.RPGData = {
    ESPECIALIZACOES,
    ATRIBUTOS,
    PERICIAS_MAP,
    ICON_LIBRARY,
    ABILITY_ANIMATIONS,
    DEFAULT_THEME,
    THEME_PRESETS,
    CONDICOES_PRESETS,
    ITEM_PRESETS,
    PROFICIENCY_TABLE,
    getProficiencyByLevel,
    ALMA_USOS,
    CRITICO_OPCOES,
    AVATAR_PRESETS,
    SAMPLE_CHARACTER,
    DEFAULT_ROSTER
  };
})(typeof window !== 'undefined' ? window : globalThis);
