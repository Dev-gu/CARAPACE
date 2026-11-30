/* CARAPACE — fixed object pooling.
   Everything spawned in the hot loop comes from one of these. When a pool is
   exhausted we refuse the spawn instead of allocating mid-frame. */
'use strict';

class Pool {
  constructor(size, factory) {
    this.size = size;
    this.items = new Array(size);
    this.cursor = 0;
    this.live = 0;
    for (let i = 0; i < size; i++) {
      const o = factory(i);
      o.alive = false;
      this.items[i] = o;
    }
  }

  spawn() {
    const items = this.items;
    // Linear probe from the cursor; O(1) amortised and cache-friendly.
    for (let n = 0; n < this.size; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.size;
      const o = items[i];
      // `dying` objects are mid-way through a death handler; recycling them
      // there would rewrite their fields under the handler's feet.
      if (!o.alive && !o.dying) {
        o.alive = true;
        this.live++;
        return o;
      }
    }
    return null;
  }

  clear() {
    for (let i = 0; i < this.size; i++) { this.items[i].alive = false; this.items[i].dying = false; }
    this.live = 0;
    this.cursor = 0;
  }

  count() {
    let n = 0;
    for (let i = 0; i < this.size; i++) if (this.items[i].alive) n++;
    return n;
  }
}

/* A stable unique id used to prevent a piercing projectile hitting one enemy
   repeatedly on the same frame. */
let _uid = 1;
function nextUid() { return _uid++; }
