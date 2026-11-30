/* CARAPACE — spatial hash.
   Rebuilt every simulation step. Enemies are the only inserted type; weapons,
   projectiles and separation all query the same structure. */
'use strict';

class SpatialGrid {
  constructor(w, h, cell) {
    this.cell = cell || 96;
    this.cols = Math.ceil(w / this.cell);
    this.rows = Math.ceil(h / this.cell);
    this.cells = new Array(this.cols * this.rows);
    for (let i = 0; i < this.cells.length; i++) this.cells[i] = [];
    this.minX = 0;
    this.minY = 0;
    this.maxX = w;
    this.maxY = h;
  }

  clear() {
    const c = this.cells;
    for (let i = 0; i < c.length; i++) if (c[i].length) c[i].length = 0;
  }

  cx(x) {
    return U.clamp(Math.floor((x - this.minX) / this.cell), 0, this.cols - 1);
  }
  cy(y) {
    return U.clamp(Math.floor((y - this.minY) / this.cell), 0, this.rows - 1);
  }

  insert(e) {
    const i = this.cy(e.y) * this.cols + this.cx(e.x);
    this.cells[i].push(e);
  }

  // Calls cb(enemy) for each enemy whose centre lies in the query box.
  query(x, y, r, cb) {
    const c0 = this.cx(x - r), c1 = this.cx(x + r);
    const r0 = this.cy(y - r), r1 = this.cy(y + r);
    const r2 = r * r;
    for (let ry = r0; ry <= r1; ry++) {
      const row = ry * this.cols;
      for (let rx = c0; rx <= c1; rx++) {
        const arr = this.cells[row + rx];
        for (let i = 0; i < arr.length; i++) {
          const e = arr[i];
          if (!e.alive) continue;
          const dx = e.x - x, dy = e.y - y;
          const rr = r + e.r;
          if (dx * dx + dy * dy <= rr * rr) cb(e);
        }
      }
    }
  }

  // Nearest living enemy within maxR. `filter` optionally rejects candidates.
  nearest(x, y, maxR, filter) {
    let best = null, bestD = maxR * maxR;
    const c0 = this.cx(x - maxR), c1 = this.cx(x + maxR);
    const r0 = this.cy(y - maxR), r1 = this.cy(y + maxR);
    for (let ry = r0; ry <= r1; ry++) {
      const row = ry * this.cols;
      for (let rx = c0; rx <= c1; rx++) {
        const arr = this.cells[row + rx];
        for (let i = 0; i < arr.length; i++) {
          const e = arr[i];
          if (!e.alive) continue;
          if (filter && !filter(e)) continue;
          const dx = e.x - x, dy = e.y - y;
          const d = dx * dx + dy * dy;
          if (d < bestD) { bestD = d; best = e; }
        }
      }
    }
    return best;
  }
}
