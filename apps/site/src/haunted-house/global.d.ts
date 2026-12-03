import { type State } from './state.js';

declare global {
  interface Window {
    hauntedHouse: {
      cartTotal(): number;
      getState(): State;
      reset(): void;
    };
    bansheeInvariants: { name: string; fn: () => boolean }[];
  }
}

export {};
