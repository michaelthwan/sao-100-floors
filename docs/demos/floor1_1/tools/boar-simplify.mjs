// 二次誤差邊收縮。weight(x,y,z) 為該處誤差的倍數
export function simplify(P, I, target, weight) {
  const n = P.length / 3, pos = Float64Array.from(P), Q = new Float64Array(n * 10), tri = Array.from({ length:I.length / 3 }, (_, i) => [I[i * 3], I[i * 3 + 1], I[i * 3 + 2]]), of = Array.from({ length:n }, () => new Set()), ver = new Int32Array(n), dead = new Uint8Array(n), alive = new Uint8Array(tri.length).fill(1);
  const nrm = (a, b, c) => { const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2]; return [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2]; }, at = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  let count = 0;
  tri.forEach((t, k) => { if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) { alive[k] = 0; return; } count++; const v = nrm(...t.map(at)), l = Math.hypot(...v); for (const i of t) of[i].add(k); if (!l) return; const [a, b, c] = v.map(e => e / l), p = at(t[0]), d = -(a * p[0] + b * p[1] + c * p[2]), w = l * weight(...p), q = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d]; for (const i of t) for (let j = 0; j < 10; j++) Q[i * 10 + j] += q[j] * w; });
  const err = (i, j, x, y, z) => { const q = k => Q[i * 10 + k] + Q[j * 10 + k]; return q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9); };
  const heap = [], swap = (a, b) => { const t = heap[a]; heap[a] = heap[b]; heap[b] = t; };
  const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = i - 1 >> 1; if (heap[p].e <= heap[i].e) break; swap(i, p); i = p; } }, pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].e < heap[c].e) c++; if (heap[i].e <= heap[c].e) break; swap(i, c); i = c; } } return r; };
  function edge(i, j) {
    const s = k => Q[i * 10 + k] + Q[j * 10 + k], a = at(i), b = at(j), m = [0, 1, 2].map(k => (a[k] + b[k]) / 2), L = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), A = [[s(0), s(1), s(2)], [s(1), s(4), s(5)], [s(2), s(5), s(7)]], h = [-s(3), -s(6), -s(8)];
    const det = M => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]), D = det(A), list = [a, b, m];
    if (Math.abs(D) > 1e-12) { const x = [0, 1, 2].map(k => det(A.map((r, q) => r.map((v, c) => c === k ? h[q] : v))) / D); if (Math.hypot(x[0] - m[0], x[1] - m[1], x[2] - m[2]) < L) list.push(x); }
    let best = 1e9, pick = m; for (const p of list) { const e = err(i, j, ...p); if (e < best) { best = e; pick = p; } }
    push({ e:Math.max(best, 0) + L * L * L * L * .002, i, j, p:pick, a:ver[i], b:ver[j] });
  }
  const seen = new Set(); for (const t of tri) for (let k = 0; k < 3; k++) { const i = Math.min(t[k], t[(k + 1) % 3]), j = Math.max(t[k], t[(k + 1) % 3]), key = i * n + j; if (i !== j && !seen.has(key)) { seen.add(key); edge(i, j); } }
  while (count > target && heap.length) {
    const { i, j, p, a, b } = pop(); if (dead[i] || dead[j] || ver[i] !== a || ver[j] !== b) continue;
    // 共用的鄰點多於兩個時會破壞曲面；面翻轉時也不收
    const ring = v => { const r = new Set(); for (const k of of[v]) for (const q of tri[k]) if (q !== v) r.add(q); return r; }, ri = ring(i), rj = ring(j); let both = 0; for (const v of ri) if (rj.has(v)) both++; if (both > 2) continue;
    let bad = false; for (const [v, o] of [[i, j], [j, i]]) for (const k of of[v]) { const t = tri[k]; if (t.includes(o)) continue; const old = nrm(...t.map(at)), now = nrm(...t.map(q => q === v ? p : at(q))), l = Math.hypot(...old) * Math.hypot(...now); if (old[0] * now[0] + old[1] * now[1] + old[2] * now[2] < .25 * l) { bad = true; break; } }
    if (bad) continue;
    pos.set(p, i * 3); for (let k = 0; k < 10; k++) Q[i * 10 + k] += Q[j * 10 + k]; dead[j] = 1; ver[i]++;
    for (const k of of[j]) { const t = tri[k]; if (t.includes(i)) { alive[k] = 0; count--; for (const q of t) if (q !== j) of[q].delete(k); } else { t[t.indexOf(j)] = i; of[i].add(k); } }
    for (const v of ring(i)) edge(Math.min(i, v), Math.max(i, v));
  }
  const map = new Map(), outP = [], outI = []; tri.forEach((t, k) => { if (!alive[k]) return; for (const v of t) { if (!map.has(v)) { map.set(v, outP.length / 3); outP.push(...at(v)); } outI.push(map.get(v)); } });
  return { pos:outP, index:outI };
}
