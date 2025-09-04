// src/core/rng.ts
export class RNG {
  private _next: () => number;
  constructor(seed: number) {
    this._next = mulberry32(seed >>> 0);
  }
  next(): number {
    return this._next();
  }
  float(min = 0, max = 1): number {
    return min + (max - min) * this.next();
  }
  int(min: number, max: number): number {
    const a = Math.ceil(min);
    const b = Math.floor(max);
    return Math.floor(this.float(a, b + 1));
  }
  pick<T>(arr: T[]): T {
    return arr[Math.floor(this.float(0, arr.length))];
  }
  weightedPick<T>(options: T[], weights?: number[]): T {
    if (!weights || weights.length !== options.length) return this.pick(options);
    const total = weights.reduce((a, b) => a + b, 0);
    let r = this.float(0, total);
    for (let i = 0; i < options.length; i++) {
      if ((r -= weights[i]) <= 0) return options[i];
    }
    return options[options.length - 1];
  }
}

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
