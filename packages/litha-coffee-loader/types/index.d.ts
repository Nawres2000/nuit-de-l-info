export type Drink = 'espresso' | 'lungo' | 'cappuccino';

export interface CoffeeColors {
  machine?: string;
  accent?: string;
  coffee?: string;
  crema?: string;
  cup?: string;
  background?: string;
  text?: string;
}

export interface CoffeeLoaderOptions {
  /** Drink type: changes the cup and the foam. Default: 'espresso'. */
  drink?: Drink;
  title?: string;
  doneTitle?: string;
  closeLabel?: string;
  /** Text printed on the machine display. Default: 'LITHA'. */
  brand?: string;
  /** Messages rotated while pouring. */
  messages?: string[];
  messageInterval?: number;
  /** Milliseconds before auto-closing once done; false to keep it open. Default 1800. */
  autoClose?: number | false;
  /** Close with Escape. Default true. */
  dismissible?: boolean;
  /** Render inline (no modal popup). Default false. */
  inline?: boolean;
  /** Ambient sound (Web Audio). Default false. */
  sound?: boolean;
  colors?: CoffeeColors;
  /** Pass a number to start in determinate mode. */
  progress?: number;
}

export type CoffeeEvent = 'start' | 'progress' | 'ready' | 'close';

export declare class LithaCoffeeLoader extends HTMLElement {
  readonly progress: number;
  readonly state: 'idle' | 'pouring' | 'done';
  configure(options: CoffeeLoaderOptions): this;
  start(options?: CoffeeLoaderOptions): this;
  setProgress(value: number): this;
  done(): this;
  stop(): this;
  on(event: CoffeeEvent, callback: (detail: { progress: number }) => void): () => void;
}

export declare const DRINKS: Record<Drink, { label: string; cupHeight: number; cupWidth: number; foam: boolean }>;
export declare const DEFAULT_MESSAGES: string[];
export declare const DEFAULT_COLORS: Required<CoffeeColors>;
export declare const DEFAULTS: Required<Omit<CoffeeLoaderOptions, 'progress'>>;
export declare function clampProgress(value: unknown): number;
export declare function nextIndeterminate(progress: number, rate?: number): number;
export declare function mergeOptions(options?: CoffeeLoaderOptions): Required<Omit<CoffeeLoaderOptions, 'progress'>>;
export declare function milestone(previous: number, next: number): 25 | 50 | 75 | null;
export declare function cupPath(drink: Drink): { top: number; bottom: number; body: string; handle: string };
export declare function defineCoffeeLoader(tagName?: string): string;
export declare function createCoffeeLoader(options?: CoffeeLoaderOptions, container?: HTMLElement): LithaCoffeeLoader;
export declare function withCoffee<T>(work: Promise<T> | ((setProgress: (p: number) => void) => Promise<T>), options?: CoffeeLoaderOptions & { container?: HTMLElement }): Promise<T>;

declare global {
  interface HTMLElementTagNameMap {
    'litha-coffee-loader': LithaCoffeeLoader;
  }
}
