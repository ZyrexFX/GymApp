export type BarbellMotionOptions = {
  tier?: number;
  seed?: number;
  reduceMotion?: boolean;
  assemble?: boolean;
  speed?: number;
};

export type CreateBarbellOptions = {
  manual?: boolean;
  reduceMotion?: boolean | 'auto';
  autoPause?: boolean;
  seed?: number;
  speed?: number;
  tier?: number;
  level?: number;
  animate?: 'assemble';
};

export type BarbellApi = {
  motion: {
    reduced: boolean;
    tier: number;
    shown: number;
  };
  setTier(tier: number, options?: { animate?: boolean }): BarbellApi;
  setLevel(level: number, options?: { animate?: boolean }): BarbellApi;
  celebrate(): BarbellApi;
  replay(): BarbellApi;
  setSpeed(speed: number): BarbellApi;
  setReducedMotion(enabled: boolean): void;
  update(dt: number): BarbellApi;
  render(): void;
  pause(): BarbellApi;
  resume(): BarbellApi;
  destroy(): void;
};

export function createBarbell(svg: Element, options?: CreateBarbellOptions): BarbellApi;

export class BarbellMotion {
  constructor(options?: BarbellMotionOptions);
  update(dt: number): void;
  setTier(tier: number, options?: { animate?: boolean }): void;
  setLevel(level: number, options?: { animate?: boolean }): void;
  setReducedMotion(enabled: boolean): void;
  snapshot(): unknown;
}

export function tierOfLevel(level: number): 1 | 2 | 3 | 4;
