export type BelPoseName = 'idle' | 'cheer' | 'flex' | 'sleep' | 'coin' | 'wave';

export type BelExpressionName =
  'idle' | 'happy' | 'determined' | 'effort' | 'sleepy' | 'surprised' | 'talk' | 'cheeky';

export type BelSetOptions = {
  expr?: BelExpressionName;
  actions?: string[];
  fx?: string[];
  exprDelay?: number;
  instant?: boolean;
};

export type CreateBelOptions = {
  manual?: boolean;
  reduceMotion?: boolean | 'auto';
  autoPause?: boolean;
  pose?: BelPoseName;
  seed?: number;
  speed?: number;
};

export type BelApi = {
  motion: {
    reduced: boolean;
    poseName: string;
  };
  set(pose: BelPoseName, options?: BelSetOptions): BelApi;
  play(name: string, options?: { cycles?: number; then?: BelPoseName | null }): Promise<string>;
  stop(name: string): BelApi;
  greet(options?: { cycles?: number; then?: BelPoseName | null }): Promise<string>;
  say(ms?: number): BelApi;
  setExpression(name: BelExpressionName, options?: { delay?: number; instant?: boolean }): BelApi;
  blink(): BelApi;
  setSpeed(speed: number): BelApi;
  setReducedMotion(enabled: boolean): void;
  update(dt: number): BelApi;
  render(): void;
  pause(): BelApi;
  resume(): BelApi;
  destroy(): void;
};

export function createBel(svg: Element, options?: CreateBelOptions): BelApi;
