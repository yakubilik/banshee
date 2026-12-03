import type { Action } from './trace';

export interface DispatchOptions {
  allowSubmit?: boolean;
}

export async function dispatch(action: Action, doc: Document, opts?: DispatchOptions): Promise<boolean> {
  const el = doc.querySelector(action.selector);
  if (!el) {
    return false;
  }

  const eventOpts = { bubbles: true, cancelable: true, composed: true };

  switch (action.kind) {
    case 'click': {
      dispatchClick(el, eventOpts);
      await settle(doc.defaultView || window);
      break;
    }

    case 'type': {
      dispatchType(el, action.text);
      await settle(doc.defaultView || window);
      break;
    }

    case 'select': {
      const select = el as HTMLSelectElement;
      const index = clampIndex(action.index, select.options.length);
      select.selectedIndex = index;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
      await settle(doc.defaultView || window);
      break;
    }

    case 'key': {
      dispatchKey(el, action.key);
      await settle(doc.defaultView || window);
      break;
    }

    default:
      return false;
  }

  return true;
}

function dispatchClick(el: Element, opts: EventInit): void {
  const hasPointerEvent = typeof PointerEvent !== 'undefined';
  const he = el as HTMLElement;

  if (hasPointerEvent) {
    el.dispatchEvent(new PointerEvent('pointerdown', opts));
  }
  el.dispatchEvent(new MouseEvent('mousedown', opts));

  he.focus();

  if (hasPointerEvent) {
    el.dispatchEvent(new PointerEvent('pointerup', opts));
  }
  el.dispatchEvent(new MouseEvent('mouseup', opts));
  el.dispatchEvent(new MouseEvent('click', opts));
}

function dispatchType(el: Element, text: string): void {
  const he = el as HTMLElement;
  he.focus();

  // Set value through prototype setter for React/Vue compatibility
  const proto = Object.getPrototypeOf(el);
  const desc = Object.getOwnPropertyDescriptor(proto, 'value');

  if (desc?.set) {
    desc.set.call(el, text);
  } else {
    (el as HTMLInputElement).value = text;
  }

  // Dispatch input event
  const inputEventOpts: InputEventInit = { bubbles: true, inputType: 'insertText', data: text };
  if (typeof InputEvent !== 'undefined') {
    el.dispatchEvent(new InputEvent('input', inputEventOpts));
  } else {
    // Fallback if InputEvent is not available
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Dispatch change event
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function dispatchKey(el: Element, key: 'Tab' | 'Enter' | 'Escape'): void {
  const code = getKeyboardEventCode(key);
  const opts = { key, code, bubbles: true, cancelable: true };

  el.dispatchEvent(new KeyboardEvent('keydown', opts));

  if (key === 'Enter') {
    el.dispatchEvent(new KeyboardEvent('keypress', opts));
  }

  el.dispatchEvent(new KeyboardEvent('keyup', opts));
}

function getKeyboardEventCode(key: 'Tab' | 'Enter' | 'Escape'): string {
  switch (key) {
    case 'Tab':
      return 'Tab';
    case 'Enter':
      return 'Enter';
    case 'Escape':
      return 'Escape';
    default:
      return key;
  }
}

function clampIndex(index: number, length: number): number {
  if (length === 0) {
    return 0;
  }
  if (index < 0) {
    return 0;
  }
  if (index >= length) {
    return length - 1;
  }
  return index;
}

export function settle(win?: Window): Promise<void> {
  return new Promise<void>(resolve => {
    const target = win || (typeof window !== 'undefined' ? window : undefined);
    if (target && typeof target.requestAnimationFrame === 'function') {
      target.requestAnimationFrame(() => {
        setTimeout(resolve, 0);
      });
    } else {
      setTimeout(resolve, 0);
    }
  });
}