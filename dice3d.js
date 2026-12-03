(function (global) {
  'use strict';

  const PHI = (1 + Math.sqrt(5)) / 2;

  function norm(v) {
    const len = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / len, v[1] / len, v[2] / len];
  }

  function sub(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  }

  function cross(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }

  function dot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  function scaleUniform(vertices) {
    let maxR = 1e-6;
    for (let i = 0; i < vertices.length; i += 1) {
      const r = Math.hypot(vertices[i][0], vertices[i][1], vertices[i][2]);
      if (r > maxR) maxR = r;
    }
    return vertices.map(function (v) {
      return [v[0] / maxR, v[1] / maxR, v[2] / maxR];
    });
  }

  function ensureOutwardWinding(vertices, faces) {
    return faces.map(function (face) {
      const c = [0, 0, 0];
      for (let i = 0; i < face.length; i += 1) {
        const v = vertices[face[i]];
        c[0] += v[0];
        c[1] += v[1];
        c[2] += v[2];
      }
      c[0] /= face.length;
      c[1] /= face.length;
      c[2] /= face.length;

      const e1 = sub(vertices[face[1]], vertices[face[0]]);
      const e2 = sub(vertices[face[2]], vertices[face[0]]);
      const n = cross(e1, e2);
      if (dot(n, c) < 0) {
        return face.slice().reverse();
      }
      return face.slice();
    });
  }

  function buildMesh(sides) {
    const s = Number(sides) || 20;

    if (s === 4) {
      const reg = [
        norm([1, 1, 1]),
        norm([-1, -1, 1]),
        norm([-1, 1, -1]),
        norm([1, -1, -1])
      ];
      const faces = ensureOutwardWinding(reg, [
        [0, 1, 2],
        [0, 3, 1],
        [0, 2, 3],
        [1, 3, 2]
      ]);
      return { vertices: reg, faces: faces };
    }

    if (s === 6) {
      const vertices = [
        norm([-1, -1, -1]),
        norm([1, -1, -1]),
        norm([1, 1, -1]),
        norm([-1, 1, -1]),
        norm([-1, -1, 1]),
        norm([1, -1, 1]),
        norm([1, 1, 1]),
        norm([-1, 1, 1])
      ];
      const faces = ensureOutwardWinding(vertices, [
        [7, 6, 5, 4],
        [3, 2, 1, 0],
        [0, 4, 7, 3],
        [5, 1, 2, 6],
        [3, 7, 6, 2],
        [0, 1, 5, 4]
      ]);
      return { vertices: vertices, faces: faces };
    }

    if (s === 8) {
      const vertices = [
        [0, 1, 0],
        [0, -1, 0],
        [1, 0, 0],
        [-1, 0, 0],
        [0, 0, 1],
        [0, 0, -1]
      ];
      const faces = ensureOutwardWinding(vertices, [
        [0, 4, 2],
        [0, 2, 5],
        [0, 5, 3],
        [0, 3, 4],
        [1, 2, 4],
        [1, 5, 2],
        [1, 3, 5],
        [1, 4, 3]
      ]);
      return { vertices: vertices, faces: faces };
    }

    if (s === 10 || s === 100) {
      // Authentic Pentagonal Trapezohedron (10 strictly planar kite faces)
      const cos36 = Math.cos(Math.PI / 5);
      const R = 0.98;
      const h = (1 - cos36) / (1 + cos36);
      const rawVerts = [
        [0, 1, 0],
        [0, -1, 0]
      ];
      for (let k = 0; k < 5; k += 1) {
        const angU = (k * 2 * Math.PI) / 5;
        rawVerts.push([R * Math.cos(angU), h, R * Math.sin(angU)]);
      }
      for (let k = 0; k < 5; k += 1) {
        const angL = (k * 2 * Math.PI) / 5 + Math.PI / 5;
        rawVerts.push([R * Math.cos(angL), -h, R * Math.sin(angL)]);
      }

      const vertices = scaleUniform(rawVerts);
      const rawFaces = [];
      for (let k = 0; k < 5; k += 1) {
        const uk = 2 + k;
        const ukNext = 2 + ((k + 1) % 5);
        const lk = 7 + k;
        const lkNext = 7 + ((k + 1) % 5);
        rawFaces.push([0, uk, lk, ukNext]);
        rawFaces.push([1, lk, ukNext, lkNext]);
      }
      return { vertices: vertices, faces: ensureOutwardWinding(vertices, rawFaces) };
    }

    if (s === 12) {
      const invPhi = 1 / PHI;
      const rawVerts = [];
      [-1, 1].forEach(function (sx) {
        [-1, 1].forEach(function (sy) {
          [-1, 1].forEach(function (sz) {
            rawVerts.push([sx, sy, sz]);
          });
        });
      });
      [-1, 1].forEach(function (sa) {
        [-1, 1].forEach(function (sb) {
          rawVerts.push([0, sa * invPhi, sb * PHI]);
          rawVerts.push([sa * invPhi, sb * PHI, 0]);
          rawVerts.push([sa * PHI, 0, sb * invPhi]);
        });
      });
      const vertices = rawVerts.map(norm);

      const faceCenters = [];
      [-1, 1].forEach(function (sa) {
        [-1, 1].forEach(function (sb) {
          faceCenters.push(norm([0, sa * PHI, sb]));
          faceCenters.push(norm([sa * PHI, sb, 0]));
          faceCenters.push(norm([sa, 0, sb * PHI]));
        });
      });

      const rawFaces = faceCenters.map(function (center) {
        const ranked = vertices.map(function (v, idx) {
          return { idx: idx, d: dot(v, center) };
        }).sort(function (a, b) { return b.d - a.d; }).slice(0, 5);

        const refUp = Math.abs(center[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        const t1 = norm(cross(refUp, center));
        const t2 = cross(center, t1);

        ranked.sort(function (a, b) {
          const va = vertices[a.idx];
          const vb = vertices[b.idx];
          return Math.atan2(dot(va, t2), dot(va, t1)) - Math.atan2(dot(vb, t2), dot(vb, t1));
        });

        return ranked.map(function (r) { return r.idx; });
      });

      return { vertices: vertices, faces: ensureOutwardWinding(vertices, rawFaces) };
    }

    // Default: Regular Icosahedron (d20)
    const rawIco = [
      [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
      [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
      [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]
    ];
    const vertices = rawIco.map(norm);
    const faces = ensureOutwardWinding(vertices, [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
    ]);
    return { vertices: vertices, faces: faces };
  }

  function rotatePoint(p, rx, ry, rz) {
    let x = p[0];
    let y = p[1];
    let z = p[2];

    const cy = Math.cos(rx);
    const sy = Math.sin(rx);
    const y1 = y * cy - z * sy;
    const z1 = y * sy + z * cy;
    y = y1;
    z = z1;

    const cx = Math.cos(ry);
    const sx = Math.sin(ry);
    const x2 = x * cx + z * sx;
    const z2 = -x * sx + z * cx;
    x = x2;
    z = z2;

    const cz = Math.cos(rz);
    const sz = Math.sin(rz);
    const x3 = x * cz - y * sz;
    const y3 = x * sz + y * cz;
    return [x3, y3, z];
  }

  function computeRestAngles(mesh, sides) {
    const f = mesh.faces[0];
    const c = [0, 0, 0];
    for (let i = 0; i < f.length; i += 1) {
      c[0] += mesh.vertices[f[i]][0];
      c[1] += mesh.vertices[f[i]][1];
      c[2] += mesh.vertices[f[i]][2];
    }
    c[0] /= f.length;
    c[1] /= f.length;
    c[2] /= f.length;

    const n = norm(c);
    const rxBase = Math.atan2(n[1], n[2]);
    const nAfterX = rotatePoint(n, rxBase, 0, 0);
    const ryBase = -Math.atan2(nAfterX[0], nAfterX[2]);

    const refPoint = (sides === 6)
      ? [
          (mesh.vertices[f[0]][0] + mesh.vertices[f[1]][0]) * 0.5,
          (mesh.vertices[f[0]][1] + mesh.vertices[f[1]][1]) * 0.5,
          (mesh.vertices[f[0]][2] + mesh.vertices[f[1]][2]) * 0.5
        ]
      : mesh.vertices[f[0]];
    const dir = rotatePoint(sub(refPoint, c), rxBase, ryBase, 0);
    const rzBase = -Math.PI / 2 - Math.atan2(dir[1], dir[0]);

    if (sides === 6) {
      return { rx: rxBase + 0.36, ry: ryBase - 0.42, rz: rzBase };
    }
    if (sides === 4) {
      return { rx: rxBase + 0.24, ry: ryBase + 0.28, rz: rzBase };
    }
    return { rx: rxBase + 0.06, ry: ryBase - 0.06, rz: rzBase };
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  // Cel-shaded palettes inspired by the comic/anime tower illustration
  const PALETTES = {
    stoneIvory: {
      bandLight: '#f4f1e6',
      bandMid: '#d2d4c7',
      bandShadow: '#7c8988',
      ink: '#141618',
      trim: '#d8b24c',
      hatch: 'rgba(20, 22, 24, 0.22)',
      glow: 'rgba(226, 224, 200, 0.28)',
      text: '#141618',
      textOutline: '#fff9e6',
      spark: 'rgba(255, 255, 255, '
    },
    tensIvoryGold: {
      bandLight: '#f6f2e4',
      bandMid: '#e1d3a8',
      bandShadow: '#8c8062',
      ink: '#141618',
      trim: '#c23b34',
      hatch: 'rgba(20, 22, 24, 0.24)',
      glow: 'rgba(240, 223, 153, 0.30)',
      text: '#141618',
      textOutline: '#fff9e6',
      spark: 'rgba(255, 255, 255, '
    },
    unitsAmethyst: {
      bandLight: '#a657c2',
      bandMid: '#6e2e85',
      bandShadow: '#2e163d',
      ink: '#141618',
      trim: '#e6c86e',
      hatch: 'rgba(14, 8, 22, 0.35)',
      glow: 'rgba(141, 62, 168, 0.34)',
      text: '#f5eefc',
      textOutline: '#141618',
      spark: 'rgba(240, 223, 153, '
    },
    critGold: {
      bandLight: '#fff8d6',
      bandMid: '#ebd06b',
      bandShadow: '#b88e2e',
      ink: '#141618',
      trim: '#ffffff',
      hatch: 'rgba(110, 74, 12, 0.22)',
      glow: 'rgba(255, 226, 122, 0.45)',
      text: '#141618',
      textOutline: '#fffdf2',
      spark: 'rgba(255, 246, 204, '
    },
    fumbleAmethyst: {
      bandLight: '#9441ad',
      bandMid: '#4d2061',
      bandShadow: '#1b1124',
      ink: '#141618',
      trim: '#c93832',
      hatch: 'rgba(12, 6, 16, 0.4)',
      glow: 'rgba(201, 56, 50, 0.38)',
      text: '#ffe6e3',
      textOutline: '#141618',
      spark: 'rgba(235, 92, 84, '
    }
  };

  function drawCelPolyhedron(ctx, mesh, rest, stateRot, cx, cy, dieScale, displayText, palette, bounceY, isCrit, landed, idleT) {
    const camZ = 4.5;
    const transformed = mesh.vertices.map(function (v) {
      return rotatePoint(v, stateRot.rx, stateRot.ry, stateRot.rz);
    });

    const lightDir = norm([-0.5, -0.62, 0.72]);
    const projected = transformed.map(function (v) {
      const persp = camZ / (camZ - v[2]);
      return [cx + v[0] * dieScale * persp, cy + v[1] * dieScale * persp, v[2]];
    });

    // Cel ambient halo
    const rad = ctx.createRadialGradient(cx, cy, 8, cx, cy, dieScale * 1.45);
    rad.addColorStop(0, palette.glow);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(cx - dieScale * 1.6, cy - dieScale * 1.6, dieScale * 3.2, dieScale * 3.2);

    // Inked sunburst rays on Natural 20
    if (isCrit && landed) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(idleT * 0.35);
      for (let r = 0; r < 12; r += 1) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.fillStyle = 'rgba(255, 240, 170, 0.16)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-6, -dieScale * 1.55);
        ctx.lineTo(6, -dieScale * 1.55);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Ground contact shadow ellipse
    const shadowScale = Math.max(0.55, 1 - Math.abs(bounceY) / 30);
    ctx.save();
    ctx.fillStyle = 'rgba(14, 18, 20, 0.56)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + dieScale * 1.18 - bounceY, dieScale * 0.76 * shadowScale, 7.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const renderFaces = [];
    for (let i = 0; i < mesh.faces.length; i += 1) {
      const face = mesh.faces[i];
      const v0 = transformed[face[0]];
      const v1 = transformed[face[1]];
      const v2 = transformed[face[2]];
      const faceNormal = norm(cross(sub(v1, v0), sub(v2, v0)));

      let cx3 = 0, cy3 = 0, cz3 = 0;
      let pCx = 0, pCy = 0;
      for (let j = 0; j < face.length; j += 1) {
        cx3 += transformed[face[j]][0];
        cy3 += transformed[face[j]][1];
        cz3 += transformed[face[j]][2];
        pCx += projected[face[j]][0];
        pCy += projected[face[j]][1];
      }
      cx3 /= face.length;
      cy3 /= face.length;
      cz3 /= face.length;

      const viewDir = [-cx3, -cy3, camZ - cz3];
      if (dot(faceNormal, viewDir) <= 0) continue;

      renderFaces.push({
        idx: i,
        face: face,
        normal: faceNormal,
        avgZ: cz3,
        center2D: [pCx / face.length, pCy / face.length]
      });
    }

    renderFaces.sort(function (a, b) { return a.avgZ - b.avgZ; });

    let bestFrontFace = null;
    let bestNz = -2;

    for (let i = 0; i < renderFaces.length; i += 1) {
      const rf = renderFaces[i];
      if (rf.normal[2] > bestNz) {
        bestNz = rf.normal[2];
        bestFrontFace = rf;
      }

      // Stepped 3-band cel shading
      const diff = Math.max(0, dot(rf.normal, lightDir));
      const spec = Math.pow(Math.max(0, rf.normal[2]), 3) * 0.25;
      const shade = diff * 0.78 + spec;

      let fillHex = palette.bandMid;
      let isShadowBand = false;
      if (shade >= 0.64) {
        fillHex = palette.bandLight;
      } else if (shade < 0.36) {
        fillHex = palette.bandShadow;
        isShadowBand = true;
      }

      ctx.beginPath();
      for (let j = 0; j < rf.face.length; j += 1) {
        const pt = projected[rf.face[j]];
        if (j === 0) ctx.moveTo(pt[0], pt[1]);
        else ctx.lineTo(pt[0], pt[1]);
      }
      ctx.closePath();
      ctx.fillStyle = fillHex;
      ctx.fill();

      // Subtle comic ink hatching on shadow facets
      if (isShadowBand) {
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = palette.hatch;
        ctx.lineWidth = 1.1;
        const rSpan = dieScale * 1.3;
        for (let h = -rSpan; h <= rSpan; h += 6) {
          ctx.beginPath();
          ctx.moveTo(rf.center2D[0] + h - 18, rf.center2D[1] - 24);
          ctx.lineTo(rf.center2D[0] + h + 18, rf.center2D[1] + 24);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Inner accent trim line
      ctx.beginPath();
      for (let j = 0; j < rf.face.length; j += 1) {
        const pt = projected[rf.face[j]];
        const ix = rf.center2D[0] + (pt[0] - rf.center2D[0]) * 0.85;
        const iy = rf.center2D[1] + (pt[1] - rf.center2D[1]) * 0.85;
        if (j === 0) ctx.moveTo(ix, iy);
        else ctx.lineTo(ix, iy);
      }
      ctx.closePath();
      ctx.strokeStyle = palette.trim;
      ctx.lineWidth = 1.05;
      ctx.stroke();

      // Bold comic ink outer outline
      ctx.beginPath();
      for (let j = 0; j < rf.face.length; j += 1) {
        const pt = projected[rf.face[j]];
        if (j === 0) ctx.moveTo(pt[0], pt[1]);
        else ctx.lineTo(pt[0], pt[1]);
      }
      ctx.closePath();
      ctx.strokeStyle = palette.ink;
      ctx.lineWidth = 2.0;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    if (bestFrontFace) {
      ctx.save();
      const str = String(displayText);
      const fontSize = str.length >= 3 ? 17 : str.length === 2 ? 20 : 23;
      ctx.font = '800 ' + fontSize + 'px Cinzel, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.strokeStyle = palette.textOutline;
      ctx.strokeText(str, bestFrontFace.center2D[0], bestFrontFace.center2D[1] + 1);
      ctx.fillStyle = palette.text;
      ctx.fillText(str, bestFrontFace.center2D[0], bestFrontFace.center2D[1] + 1);
      ctx.restore();
    }
  }

  function startDice3D(canvas, options) {
    if (!canvas || typeof canvas.getContext !== 'function') {
      return { stop: function () {} };
    }
    const opts = options || {};
    const sides = Number(opts.sides) || 20;
    const isD100 = sides === 100;
    const finalTotal = opts.finalTotal !== undefined ? opts.finalTotal : sides;
    const isNat20 = Boolean(opts.isNat20);
    const isNat1 = Boolean(opts.isNat1);
    const onLand = typeof opts.onLand === 'function' ? opts.onLand : null;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = isD100 ? 288 : 180;
    const height = isD100 ? 176 : 180;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');

    // Floating white comic dust specks (inspired by reference image atmosphere)
    const specks = [];
    for (let i = 0; i < 20; i += 1) {
      specks.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vy: -0.18 - Math.random() * 0.38,
        vx: (Math.random() - 0.5) * 0.16,
        r: 0.9 + Math.random() * 1.4,
        a: 0.35 + Math.random() * 0.55
      });
    }

    let stopped = false;
    let rafId = null;

    if (isD100) {
      // Double d10 percentile pair (Tens 00..90 + Units 0..9)
      const pct = opts.percentile || (function () {
        const clamped = Math.max(1, Math.min(100, Math.round(Number(finalTotal) || 100)));
        if (clamped === 100) return { tensLabel: '00', unitsLabel: '0' };
        const t = Math.floor(clamped / 10) * 10;
        return { tensLabel: t === 0 ? '00' : String(t), unitsLabel: String(clamped % 10) };
      })();

      const mesh = buildMesh(10);
      const rest = computeRestAngles(mesh, 10);

      const spinTens = {
        rx: 2 * Math.PI * 2 + 0.25,
        ry: 2 * Math.PI * 3 - 0.2,
        rz: 2 * Math.PI * 1.2
      };
      const spinUnits = {
        rx: 2 * Math.PI * 2.4 - 0.2,
        ry: 2 * Math.PI * 3.4 + 0.3,
        rz: -2 * Math.PI * 1.3
      };

      const tensValues = ['00', '10', '20', '30', '40', '50', '60', '70', '80', '90'];
      let dispTens = tensValues[Math.floor(Math.random() * 10)];
      let dispUnits = String(Math.floor(Math.random() * 10));
      let landedTens = false;
      let landedUnits = false;

      const startTime = performance.now();
      const durTens = 820;
      const durUnits = 1020;
      let lastTickTens = startTime;
      let lastTickUnits = startTime;

      function frameD100(now) {
        if (stopped) return;
        const elapsed = now - startTime;

        const t1 = Math.min(1, elapsed / durTens);
        const e1 = easeOutCubic(t1);
        if (t1 < 1 && now - lastTickTens > 65) {
          dispTens = tensValues[Math.floor(Math.random() * 10)];
          lastTickTens = now;
        }
        if (t1 >= 1 && !landedTens) {
          landedTens = true;
          dispTens = pct.tensLabel;
        }

        const t2 = Math.min(1, elapsed / durUnits);
        const e2 = easeOutCubic(t2);
        if (t2 < 1 && now - lastTickUnits > 65) {
          dispUnits = String(Math.floor(Math.random() * 10));
          lastTickUnits = now;
        }
        if (t2 >= 1 && !landedUnits) {
          landedUnits = true;
          dispUnits = pct.unitsLabel;
          if (onLand) onLand();
        }

        const idle1 = Math.max(0, (elapsed - durTens) / 1000);
        const idle2 = Math.max(0, (elapsed - durUnits) / 1000);

        const rot1 = {
          rx: rest.rx - (1 - e1) * spinTens.rx + (landedTens ? Math.sin(idle1 * 1.8) * 0.05 : 0),
          ry: rest.ry - (1 - e1) * spinTens.ry + (landedTens ? Math.cos(idle1 * 1.4) * 0.07 : 0),
          rz: rest.rz - (1 - e1) * spinTens.rz
        };
        const rot2 = {
          rx: rest.rx - (1 - e2) * spinUnits.rx + (landedUnits ? Math.sin(idle2 * 1.8 + 1) * 0.05 : 0),
          ry: rest.ry - (1 - e2) * spinUnits.ry + (landedUnits ? Math.cos(idle2 * 1.4 + 1) * 0.07 : 0),
          rz: rest.rz - (1 - e2) * spinUnits.rz
        };

        const b1 = t1 < 1 ? -Math.abs(Math.sin(t1 * Math.PI * 2.1)) * (1 - t1) * 16 : Math.sin(idle1 * 2.2) * 2;
        const b2 = t2 < 1 ? -Math.abs(Math.sin(t2 * Math.PI * 2.2)) * (1 - t2) * 18 : Math.sin(idle2 * 2.2 + 0.8) * 2;

        const imp1 = landedTens && idle1 < 0.24 ? 1 + Math.sin((idle1 / 0.24) * Math.PI) * 0.1 : 1;
        const imp2 = landedUnits && idle2 < 0.24 ? 1 + Math.sin((idle2 / 0.24) * Math.PI) * 0.1 : 1;

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        // Floating atmospheric dust specks
        for (let i = 0; i < specks.length; i += 1) {
          const sp = specks[i];
          sp.y += sp.vy;
          sp.x += sp.vx;
          if (sp.y < 0) sp.y = height;
          if (sp.x < 0) sp.x = width;
          if (sp.x > width) sp.x = 0;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, ' + sp.a + ')';
          ctx.fill();
        }

        drawCelPolyhedron(ctx, mesh, rest, rot1, 78, 76 + b1, 47 * imp1, dispTens, PALETTES.tensIvoryGold, b1, false, landedTens, idle1);
        drawCelPolyhedron(ctx, mesh, rest, rot2, 210, 76 + b2, 47 * imp2, dispUnits, PALETTES.unitsAmethyst, b2, false, landedUnits, idle2);

        // Plus sign between Tens & Units
        ctx.save();
        ctx.font = '800 18px Cinzel, Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f0df99';
        ctx.strokeStyle = '#141618';
        ctx.lineWidth = 3;
        ctx.strokeText('+', width / 2, 78);
        ctx.fillText('+', width / 2, 78);

        // Sub-labels under each d10
        ctx.font = '700 10px Inter, sans-serif';
        ctx.fillStyle = '#e1d3a8';
        ctx.fillText('DEZENAS', 78, 158);
        ctx.fillStyle = '#d39ff0';
        ctx.fillText('UNIDADES', 210, 158);
        ctx.restore();

        ctx.restore();
        rafId = requestAnimationFrame(frameD100);
      }

      rafId = requestAnimationFrame(frameD100);
      return {
        stop: function () {
          stopped = true;
          if (rafId !== null) cancelAnimationFrame(rafId);
        }
      };
    }

    // Single Polyhedral Die Mode
    const mesh = buildMesh(sides);
    const rest = computeRestAngles(mesh, sides);
    const palette = isNat20 ? PALETTES.critGold : isNat1 ? PALETTES.fumbleAmethyst : PALETTES.stoneIvory;

    const spinTurnsX = 2 * Math.PI * 2 + (Math.random() * 0.5 - 0.25);
    const spinTurnsY = 2 * Math.PI * 3 + (Math.random() * 0.5 - 0.25);
    const spinTurnsZ = 2 * Math.PI * 1.25;

    const startTime = performance.now();
    const spinDuration = 880;
    let landed = false;
    let displayNum = Math.floor(Math.random() * sides) + 1;
    let lastNumTick = startTime;

    function frameSingle(now) {
      if (stopped) return;
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / spinDuration);
      const eased = easeOutCubic(t);

      if (t < 1 && now - lastNumTick > 65) {
        displayNum = Math.floor(Math.random() * sides) + 1;
        lastNumTick = now;
      }
      if (t >= 1 && !landed) {
        landed = true;
        displayNum = finalTotal;
        if (onLand) onLand();
      }

      const idleT = Math.max(0, (elapsed - spinDuration) / 1000);
      const rot = {
        rx: rest.rx - (1 - eased) * spinTurnsX + (landed ? Math.sin(idleT * 1.8) * 0.05 : 0),
        ry: rest.ry - (1 - eased) * spinTurnsY + (landed ? Math.cos(idleT * 1.4) * 0.07 : 0),
        rz: rest.rz - (1 - eased) * spinTurnsZ
      };

      const bounceY = t < 1
        ? -Math.abs(Math.sin(t * Math.PI * 2.1)) * (1 - t) * 18
        : Math.sin(idleT * 2.2) * 2.2;
      const impactScale = landed && idleT < 0.24
        ? 1 + Math.sin((idleT / 0.24) * Math.PI) * 0.1
        : 1;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Floating white dust specks
      for (let i = 0; i < specks.length; i += 1) {
        const sp = specks[i];
        sp.y += sp.vy * (isNat1 ? -1 : 1);
        sp.x += sp.vx;
        if (sp.y < 0) sp.y = height;
        if (sp.y > height) sp.y = 0;
        if (sp.x < 0) sp.x = width;
        if (sp.x > width) sp.x = 0;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fillStyle = palette.spark + sp.a + ')';
        ctx.fill();
      }

      const baseScale = sides === 4 ? 54 : sides === 6 ? 48 : 54;
      drawCelPolyhedron(
        ctx,
        mesh,
        rest,
        rot,
        width / 2,
        height / 2 - 4 + bounceY,
        baseScale * impactScale,
        displayNum,
        palette,
        bounceY,
        isNat20,
        landed,
        idleT
      );

      ctx.restore();
      rafId = requestAnimationFrame(frameSingle);
    }

    rafId = requestAnimationFrame(frameSingle);

    return {
      stop: function () {
        stopped = true;
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
        }
      }
    };
  }

  function startEffect3D(canvas, options) {
    if (!canvas || typeof canvas.getContext !== 'function') {
      return { stop: function () {} };
    }
    const opts = options || {};
    const kind = opts.kind === 'heal' ? 'heal' : 'fire';
    const isFire = kind === 'fire';

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 260;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');

    const coreMesh = buildMesh(8);
    const shardMesh = buildMesh(4);

    const corePalette = isFire
      ? {
          bandLight: '#fff3b0',
          bandMid: '#ff8c24',
          bandShadow: '#c92e26',
          ink: '#141618',
          trim: '#ffe07d',
          hatch: 'rgba(60, 12, 8, 0.28)',
          glow: 'rgba(255, 118, 36, 0.45)',
          text: '#fffbe8',
          textOutline: '#141618'
        }
      : {
          bandLight: '#e8fff1',
          bandMid: '#4fd18b',
          bandShadow: '#1d7a4a',
          ink: '#141618',
          trim: '#f0df99',
          hatch: 'rgba(12, 48, 28, 0.24)',
          glow: 'rgba(79, 209, 139, 0.42)',
          text: '#f5fff8',
          textOutline: '#141618'
        };

    const shardPalette = isFire
      ? {
          bandLight: '#ffe184',
          bandMid: '#ff5d2e',
          bandShadow: '#8f1d1d',
          ink: '#141618',
          trim: '#fff0ad',
          hatch: 'rgba(40, 8, 8, 0.25)',
          glow: 'rgba(255, 90, 30, 0)',
          text: '#fff',
          textOutline: '#141618'
        }
      : {
          bandLight: '#fff8d6',
          bandMid: '#6be3a4',
          bandShadow: '#236e48',
          ink: '#141618',
          trim: '#ffffff',
          hatch: 'rgba(12, 40, 24, 0.2)',
          glow: 'rgba(79, 209, 139, 0)',
          text: '#fff',
          textOutline: '#141618'
        };

    const shards = [];
    for (let i = 0; i < 12; i += 1) {
      shards.push({
        angle: (i / 12) * Math.PI * 2,
        radius: 56 + (i % 3) * 14,
        yOffset: ((i % 4) - 1.5) * 22,
        speed: (isFire ? 3.2 : 2.1) + (i % 3) * 0.4,
        scale: 13 + (i % 3) * 3,
        rx: i * 0.7,
        ry: i * 1.1
      });
    }

    const embers = [];
    for (let i = 0; i < 24; i += 1) {
      embers.push({
        x: (Math.random() - 0.5) * 180,
        y: (Math.random() - 0.5) * 180,
        vy: -0.7 - Math.random() * 1.4,
        vx: (Math.random() - 0.5) * 0.5,
        r: 1.5 + Math.random() * 2.2,
        a: 0.4 + Math.random() * 0.55
      });
    }

    const startTime = performance.now();
    let stopped = false;
    let rafId = null;

    function frame(now) {
      if (stopped) return;
      const t = (now - startTime) / 1000;
      const cx = size / 2;
      const cy = size / 2 + Math.sin(t * 4.5) * 4;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      // Core 3D radial aura
      const aura = ctx.createRadialGradient(cx, cy, 10, cx, cy, 118);
      aura.addColorStop(0, corePalette.glow);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, size, size);

      // Compute orbiting 3D shards sorted by Z depth
      const shardDrawList = shards.map(function (sh, idx) {
        const ang = sh.angle + t * sh.speed;
        const x3 = Math.cos(ang) * sh.radius;
        const z3 = Math.sin(ang) * sh.radius;
        const y3 = sh.yOffset + Math.sin(t * 3.5 + idx) * 12;
        return {
          x: cx + x3,
          y: cy + y3,
          z: z3,
          scale: sh.scale * (1 + z3 / 240),
          rot: { rx: sh.rx + t * 3.1, ry: sh.ry + t * 2.6, rz: t * 1.5 }
        };
      }).sort(function (a, b) { return a.z - b.z; });

      // Back shards (behind core)
      for (let i = 0; i < shardDrawList.length; i += 1) {
        if (shardDrawList[i].z >= 0) continue;
        drawCelPolyhedron(ctx, shardMesh, { rx: 0, ry: 0, rz: 0 }, shardDrawList[i].rot, shardDrawList[i].x, shardDrawList[i].y, shardDrawList[i].scale, '', shardPalette, 0, false, false, t);
      }

      // Central 3D Fire Core or Healing Crystal
      const pulse = 1 + Math.sin(t * 7) * 0.08;
      const coreRot = isFire
        ? { rx: t * 3.4, ry: t * 4.2, rz: Math.sin(t * 3) * 0.4 }
        : { rx: 0.25 + Math.sin(t * 2) * 0.14, ry: t * 2.4, rz: 0 };
      drawCelPolyhedron(ctx, coreMesh, { rx: 0, ry: 0, rz: 0 }, coreRot, cx, cy, 46 * pulse, '', corePalette, 0, !isFire, true, t);

      // Front shards (in front of core)
      for (let i = 0; i < shardDrawList.length; i += 1) {
        if (shardDrawList[i].z < 0) continue;
        drawCelPolyhedron(ctx, shardMesh, { rx: 0, ry: 0, rz: 0 }, shardDrawList[i].rot, shardDrawList[i].x, shardDrawList[i].y, shardDrawList[i].scale, '', shardPalette, 0, false, false, t);
      }

      // Rising 3D sparks / healing motes
      for (let i = 0; i < embers.length; i += 1) {
        const em = embers[i];
        em.y += em.vy;
        em.x += em.vx + Math.sin(t * 5 + i) * 0.35;
        if (em.y < -115) em.y = 115;
        ctx.beginPath();
        ctx.arc(cx + em.x, cy + em.y, em.r, 0, Math.PI * 2);
        ctx.fillStyle = isFire
          ? ('rgba(255, 210, 102, ' + em.a + ')')
          : ('rgba(170, 255, 204, ' + em.a + ')');
        ctx.fill();
      }

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);
    return {
      stop: function () {
        stopped = true;
        if (rafId !== null) cancelAnimationFrame(rafId);
      }
    };
  }

  global.RPGDice3D = {
    buildMesh: buildMesh,
    startDice3D: startDice3D,
    startEffect3D: startEffect3D
  };
})(typeof window !== 'undefined' ? window : globalThis);
