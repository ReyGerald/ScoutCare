// ScoutCare PH — Pure-JS 100% Offline QR Code Generator (ISO/IEC 18004 Versions 1–5, Level L Byte Mode)
// Generates real scannable SVG QR codes without internet or external APIs.

const OfflineQR = (() => {
  // GF(256) with primitive polynomial 0x11D
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeEC(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(data.length + ecLen);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Version specs for EC Level L (Single-block versions V1..V5, max 106 bytes)
  const SPECS = [
    { ver: 1, size: 21, dataBytes: 19, ecBytes: 7, maxPayload: 17, align: [] },
    { ver: 2, size: 25, dataBytes: 34, ecBytes: 10, maxPayload: 32, align: [6, 18] },
    { ver: 3, size: 29, dataBytes: 55, ecBytes: 15, maxPayload: 53, align: [6, 22] },
    { ver: 4, size: 33, dataBytes: 80, ecBytes: 20, maxPayload: 78, align: [6, 26] },
    { ver: 5, size: 37, dataBytes: 108, ecBytes: 26, maxPayload: 106, align: [6, 30] }
  ];

  // Format strings for EC Level L ('01') + Mask 0..7 (already XORed with 0x5412)
  const FORMAT_L = [0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976];
  const MASK_FNS = [
    (r, c) => (r + c) % 2 === 0,
    (r, c) => r % 2 === 0,
    (r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  ];

  function encodeMatrix(text) {
    const encoder = new TextEncoder();
    let bytes = Array.from(encoder.encode(String(text || 'SCOUTCARE-PH')));
    if (bytes.length > 106) bytes = bytes.slice(0, 106);

    const spec = SPECS.find(s => bytes.length <= s.maxPayload) || SPECS[SPECS.length - 1];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    // Byte mode indicator (0100) + 8-bit character count
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    bytes.forEach(b => pushBits(b, 8));

    // Terminator + zero pad to byte boundary
    const maxBits = spec.dataBytes * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    pushBits(0, termLen);
    while (bits.length % 8 !== 0) bits.push(0);

    // Pad codewords 0xEC, 0x11
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i + b];
      codewords.push(byte);
    }
    let padIdx = 0;
    while (codewords.length < spec.dataBytes) {
      codewords.push(padIdx % 2 === 0 ? 0xec : 0x11);
      padIdx++;
    }

    const ec = rsComputeEC(new Uint8Array(codewords), spec.ecBytes);
    const fullStream = [...codewords, ...ec];

    // Build base matrix (-1 = unreserved data module, 0/1 = fixed functional module)
    const n = spec.size;
    const base = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
    const fixed = Array.from({ length: n }, () => new Uint8Array(n));

    const setFixed = (r, c, val) => {
      if (r >= 0 && r < n && c >= 0 && c < n) {
        base[r][c] = val;
        fixed[r][c] = 1;
      }
    };

    const drawFinder = (top, left) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = top + r;
          const cc = left + c;
          if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
          if (r === -1 || r === 7 || c === -1 || c === 7) {
            setFixed(rr, cc, 0);
          } else if (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)) {
            setFixed(rr, cc, 1);
          } else {
            setFixed(rr, cc, 0);
          }
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    // Alignment pattern for V2+
    if (spec.align.length >= 2) {
      const center = spec.align[1];
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          const val = (Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)) ? 1 : 0;
          setFixed(center + r, center + c, val);
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < n - 8; i++) {
      const val = i % 2 === 0 ? 1 : 0;
      setFixed(6, i, val);
      setFixed(i, 6, val);
    }

    // Dark module & Reserve Format Info zones
    setFixed(4 * spec.ver + 9, 8, 1);
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        if (!fixed[8][i]) fixed[8][i] = 1;
        if (!fixed[i][8]) fixed[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      if (!fixed[8][n - 1 - i]) fixed[8][n - 1 - i] = 1;
      if (i < 7 && !fixed[n - 1 - i][8]) fixed[n - 1 - i][8] = 1;
    }

    // Place data bits in zig-zag
    const dataBits = [];
    fullStream.forEach(byte => {
      for (let b = 7; b >= 0; b--) dataBits.push((byte >> b) & 1);
    });

    let bitPtr = 0;
    let upward = true;
    for (let col = n - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let idx = 0; idx < n; idx++) {
        const r = upward ? (n - 1 - idx) : idx;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (!fixed[r][c]) {
            base[r][c] = bitPtr < dataBits.length ? dataBits[bitPtr++] : 0;
          }
        }
      }
      upward = !upward;
    }

    // Evaluate Masks 0..7 & pick lowest penalty
    let bestGrid = null;
    let bestScore = Infinity;

    for (let m = 0; m < 8; m++) {
      const grid = base.map((row, r) => row.map((v, c) => (fixed[r][c] ? v : (v ^ (MASK_FNS[m](r, c) ? 1 : 0)))));
      const fmt = FORMAT_L[m];

      // Write format bits
      for (let i = 0; i < 15; i++) {
        const bit = (fmt >> (14 - i)) & 1;
        // Horizontal
        if (i < 6) grid[8][i] = bit;
        else if (i < 8) grid[8][i + 1] = bit;
        else grid[8][n - 15 + i] = bit;
        // Vertical
        if (i < 7) grid[n - 1 - i][8] = bit;
        else if (i < 9) grid[15 - i][8] = bit;
        else grid[14 - i][8] = bit;
      }
      grid[n - 8][8] = 1; // Dark module guarantee

      const score = evaluatePenalty(grid, n);
      if (score < bestScore) {
        bestScore = score;
        bestGrid = grid;
      }
    }

    return bestGrid;
  }

  function evaluatePenalty(grid, n) {
    let penalty = 0;
    for (let r = 0; r < n; r++) {
      let runLen = 1;
      for (let c = 1; c < n; c++) {
        if (grid[r][c] === grid[r][c - 1]) runLen++;
        else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    for (let c = 0; c < n; c++) {
      let runLen = 1;
      for (let r = 1; r < n; r++) {
        if (grid[r][c] === grid[r - 1][c]) runLen++;
        else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const s = grid[r][c] + grid[r + 1][c] + grid[r][c + 1] + grid[r + 1][c + 1];
        if (s === 0 || s === 4) penalty += 3;
      }
    }
    return penalty;
  }

  function toSvg(text, pxSize = 140) {
    const matrix = encodeMatrix(text);
    const n = matrix.length;
    const quiet = 2;
    const total = n + quiet * 2;
    let paths = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c] === 1) {
          paths += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#0F291E"/>`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${pxSize}" height="${pxSize}" role="img" aria-label="Offline QR Code" style="background:#FFFFFF; border-radius:8px; shape-rendering:crispEdges;">${paths}</svg>`;
  }

  return { encodeMatrix, toSvg };
})();

window.OfflineQR = OfflineQR;
