(function (global) {
  'use strict';

  function randInt(sides) {
    return Math.floor(Math.random() * sides) + 1;
  }

  /**
   * Splits a 1..100 percentile value into Tens ("00".."90") and Units ("0".."9").
   */
  function splitPercentile(total) {
    const clamped = Math.max(1, Math.min(100, Math.round(Number(total) || 100)));
    if (clamped === 100) {
      return {
        tens: 0,
        tensLabel: '00',
        units: 0,
        unitsLabel: '0',
        total: 100,
        text: '00 + 0 = 100'
      };
    }
    const tens = Math.floor(clamped / 10) * 10;
    const units = clamped % 10;
    const tensLabel = tens === 0 ? '00' : String(tens);
    const unitsLabel = String(units);
    return {
      tens: tens,
      tensLabel: tensLabel,
      units: units,
      unitsLabel: unitsLabel,
      total: clamped,
      text: tensLabel + ' + ' + unitsLabel + ' = ' + clamped
    };
  }

  /**
   * Parses dice formulas like "1d20+9", "2d6 + 1d4 - 2", "1d4+1", or flat "5".
   */
  function rollFormula(formulaStr) {
    const raw = String(formulaStr || '').trim();
    if (!raw) {
      throw new Error('Fórmula vazia.');
    }

    const cleaned = raw.replace(/\s+/g, '').toLowerCase();
    const tokenRegex = /([+-]?(?:\d*d\d+|\d+))/g;
    const tokens = [];
    let matchedLen = 0;
    let match;

    while ((match = tokenRegex.exec(cleaned)) !== null) {
      if (match.index !== matchedLen) {
        throw new Error('Fórmula inválida: ' + raw);
      }
      tokens.push(match[1]);
      matchedLen = tokenRegex.lastIndex;
    }

    if (matchedLen !== cleaned.length || tokens.length === 0) {
      throw new Error('Fórmula inválida: ' + raw);
    }

    let total = 0;
    let primaryDieSides = null;
    let firstDieResult = null;
    const parts = [];
    const allRolls = [];

    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i];
      const sign = token.startsWith('-') ? -1 : 1;
      const body = token.replace(/^[+-]/, '');
      const signPrefix = i === 0 ? (sign < 0 ? '-' : '') : (sign < 0 ? ' - ' : ' + ');

      if (body.includes('d')) {
        const split = body.split('d');
        const count = split[0] === '' ? 1 : parseInt(split[0], 10);
        const sides = parseInt(split[1], 10);

        if (!Number.isFinite(count) || !Number.isFinite(sides) || count < 1 || count > 100 || sides < 2 || sides > 1000) {
          throw new Error('Dado inválido na fórmula: ' + token);
        }

        if (primaryDieSides === null) {
          primaryDieSides = sides;
        }

        const diceResults = [];
        let termSum = 0;
        for (let r = 0; r < count; r += 1) {
          const val = randInt(sides);
          diceResults.push(val);
          allRolls.push({ sides: sides, value: val, sign: sign });
          termSum += val;
          if (firstDieResult === null && sides === 20 && count === 1) {
            firstDieResult = val;
          }
        }

        total += sign * termSum;
        if (sides === 100 && count === 1) {
          const pct = splitPercentile(diceResults[0]);
          parts.push(signPrefix + '1d100 [' + pct.text + ']');
        } else {
          parts.push(signPrefix + count + 'd' + sides + ' [' + diceResults.join(', ') + ']');
        }
      } else {
        const num = parseInt(body, 10);
        if (!Number.isFinite(num)) {
          throw new Error('Número inválido na fórmula: ' + token);
        }
        total += sign * num;
        parts.push(signPrefix + num);
      }
    }

    const isNat20 = primaryDieSides === 20 && allRolls.filter(function (r) { return r.sides === 20; }).length === 1 && firstDieResult === 20;
    const isNat1 = primaryDieSides === 20 && allRolls.filter(function (r) { return r.sides === 20; }).length === 1 && firstDieResult === 1;
    const d100Rolls = allRolls.filter(function (r) { return r.sides === 100; });
    const percentile = (primaryDieSides === 100 && d100Rolls.length === 1)
      ? splitPercentile(d100Rolls[0].value)
      : null;

    return {
      formula: raw,
      rolls: allRolls,
      total: total,
      primaryDieSides: primaryDieSides,
      isNat20: isNat20,
      isNat1: isNat1,
      percentile: percentile,
      breakdown: parts.join('') + ' = ' + total
    };
  }

  /**
   * Rolls 1d20 (or 2d20 with advantage/disadvantage) + modifier + optional 1d4 from Soul Point.
   */
  function rollD20(modifier, options) {
    const opts = options || {};
    const mod = Number(modifier) || 0;
    const advantage = Boolean(opts.advantage);
    const disadvantage = Boolean(opts.disadvantage);
    const soulD4 = Boolean(opts.soulD4);
    const hasForcedD20 = opts.forcedD20 !== undefined && opts.forcedD20 !== null && Number.isFinite(Number(opts.forcedD20));
    const hasForcedSoul = opts.forcedSoulRoll !== undefined && opts.forcedSoulRoll !== null && Number.isFinite(Number(opts.forcedSoulRoll));

    let d20Rolls;
    let keptD20;
    let modeLabel = 'Normal';

    if (hasForcedD20) {
      const forced = Math.max(1, Math.min(20, Math.round(Number(opts.forcedD20))));
      keptD20 = forced;
      if (advantage && !disadvantage) {
        const other = randInt(forced);
        d20Rolls = Math.random() < 0.5 ? [forced, other] : [other, forced];
        modeLabel = 'Vantagem';
      } else if (disadvantage && !advantage) {
        const other = forced + Math.floor(Math.random() * (21 - forced));
        d20Rolls = Math.random() < 0.5 ? [forced, other] : [other, forced];
        modeLabel = 'Desvantagem';
      } else {
        d20Rolls = [forced];
      }
    } else if (advantage && !disadvantage) {
      const a = randInt(20);
      const b = randInt(20);
      d20Rolls = [a, b];
      keptD20 = Math.max(a, b);
      modeLabel = 'Vantagem';
    } else if (disadvantage && !advantage) {
      const a = randInt(20);
      const b = randInt(20);
      d20Rolls = [a, b];
      keptD20 = Math.min(a, b);
      modeLabel = 'Desvantagem';
    } else {
      const a = randInt(20);
      d20Rolls = [a];
      keptD20 = a;
    }

    const soulRoll = soulD4
      ? (hasForcedSoul ? Math.max(1, Math.min(4, Math.round(Number(opts.forcedSoulRoll)))) : randInt(4))
      : 0;
    const total = keptD20 + mod + soulRoll;
    const modText = mod >= 0 ? ' + ' + mod : ' - ' + Math.abs(mod);
    const d20Text = d20Rolls.length > 1
      ? '2d20 [' + d20Rolls.join(', ') + ' -> ' + keptD20 + ']'
      : '1d20 [' + keptD20 + ']';
    const soulText = soulD4 ? ' + 1d4(Alma) [' + soulRoll + ']' : '';

    return {
      mode: modeLabel,
      d20Rolls: d20Rolls,
      keptD20: keptD20,
      modifier: mod,
      soulRoll: soulRoll,
      total: total,
      isNat20: keptD20 === 20,
      isNat1: keptD20 === 1,
      breakdown: d20Text + modText + soulText + ' = ' + total
    };
  }

  /**
   * Critical [20] Natural rule: rolls 1 extra die of the same primary die type in formulaStr.
   */
  function rollExtraCritDie(formulaStr) {
    let sides = 6;
    const match = String(formulaStr || '').toLowerCase().match(/\d*d(\d+)/);
    if (match && match[1]) {
      const parsed = parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed >= 2) {
        sides = parsed;
      }
    }
    const rolled = randInt(sides);
    return {
      sides: sides,
      die: '1d' + sides,
      value: rolled
    };
  }

  global.RPGDice = {
    randInt: randInt,
    splitPercentile: splitPercentile,
    rollFormula: rollFormula,
    rollD20: rollD20,
    rollExtraCritDie: rollExtraCritDie
  };
})(typeof window !== 'undefined' ? window : globalThis);
