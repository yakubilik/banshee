import type { Action } from './trace';

export interface Target {
  element: Element;
  selector: string;
  kinds: Action['kind'][];
}

export interface TargetOptions {
  root?: ParentNode;
  origin?: string;
}

export function collectTargets(doc: Document, opts?: TargetOptions): Target[] {
  const root = opts?.root ?? doc;
  const origin = opts?.origin ?? doc.location?.origin ?? 'http://localhost';
  const targets: Target[] = [];

  // Compute layout status once per call
  const rect = doc.documentElement.getBoundingClientRect();
  const noLayout = rect.width === 0 && rect.height === 0;

  const elements = root.querySelectorAll(
    'button, a[href], input, textarea, select, [role=button], [tabindex], [onclick]'
  );

  for (const el of elements) {
    if (!isValidTarget(el, origin, doc, noLayout)) {
      continue;
    }

    const kinds = determineKinds(el);
    if (kinds.length === 0) {
      continue;
    }

    const selector = selectorFor(el, doc);
    targets.push({ element: el, selector, kinds });
  }

  return targets;
}

function isValidTarget(
  el: Element,
  origin: string,
  doc: Document,
  noLayout: boolean
): boolean {
  // 1. Connected
  if (!el.isConnected) {
    return false;
  }

  // 3. Not inside data-banshee-ignore or data-banshee-ui
  if (el.closest('[data-banshee-ignore], [data-banshee-ui]') !== null) {
    return false;
  }

  // Check disabled attribute or property
  if (el.matches(':disabled') || el.hasAttribute('disabled')) {
    return false;
  }

  // 4. Not hidden attribute
  if (el.hasAttribute('hidden')) {
    return false;
  }

  // 5. Visibility check
  if (noLayout) {
    // In jsdom or no-layout env: check style attributes
    if (!isVisibleComputedStyle(el, doc)) {
      return false;
    }
  } else {
    // In real layout env: check bounding box
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return false;
    }
  }

  // 6. For anchors: check href validity
  if (el.tagName === 'A') {
    const href = (el as HTMLAnchorElement).href;
    if (!href) {
      return false;
    }

    // Skip javascript: hrefs
    if (href.toLowerCase().startsWith('javascript:')) {
      return false;
    }

    // Parse and check origin
    try {
      const url = new URL(href, doc.baseURI);
      if (url.origin !== origin) {
        return false;
      }
      // Skip _blank targets
      if (url.hash === '_blank' || (el as HTMLAnchorElement).target === '_blank') {
        return false;
      }
    } catch {
      // Invalid URL
      return false;
    }
  }

  // For input type=hidden
  if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'hidden') {
    return false;
  }

  return true;
}

function isVisibleComputedStyle(el: Element, doc: Document): boolean {
  let current: Element | null = el;
  while (current && current !== doc.documentElement) {
    const style = doc.defaultView?.getComputedStyle(current);
    if (style) {
      if (style.display === 'none' || style.visibility === 'hidden') {
        return false;
      }
    } else {
      // In jsdom or environments without computed styles, assume visible
      // if no inline style or attribute indicates otherwise
      const inlineDisplay = current.getAttribute('style');
      if (inlineDisplay && (inlineDisplay.includes('display:none') || inlineDisplay.includes('display: none'))) {
        return false;
      }
      if (current.hasAttribute('hidden')) {
        return false;
      }
    }
    current = current.parentElement;
  }
  return true;
}

function determineKinds(el: Element): Action['kind'][] {
  const tag = el.tagName.toLowerCase();

  // Buttons, links, role=button, onclick handlers
  if (
    tag === 'button' ||
    tag === 'a' ||
    el.getAttribute('role') === 'button' ||
    el.hasAttribute('onclick')
  ) {
    return ['click', 'key'];
  }

  // Text-like inputs
  if (tag === 'input') {
    const input = el as HTMLInputElement;
    const type = input.type?.toLowerCase();
    const textLike = ['text', 'search', 'email', 'url', 'tel', 'password', 'number'];
    if (!type || textLike.includes(type)) {
      return ['type', 'key', 'click'];
    }
  }

  // Textarea
  if (tag === 'textarea') {
    return ['type', 'key', 'click'];
  }

  // Select elements
  if (tag === 'select') {
    return ['select', 'key'];
  }

  // Any other focusable element
  if (el.hasAttribute('tabindex')) {
    return ['key'];
  }

  return [];
}

// Escape CSS selector value safely
function escapeCss(value: string): string {
  // CSS.escape is standard in modern browsers
  if (typeof CSS !== 'undefined' && 'escape' in CSS && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  // Fallback: manual escaping
  return value.replace(/["\\]/g, '\\$&');
}

export function selectorFor(el: Element, doc: Document): string {
  // 1. Prefer data-testid if unique
  if (el.hasAttribute('data-testid')) {
    const value = el.getAttribute('data-testid')!;
    const selector = `[data-testid="${escapeCss(value)}"]`;
    const matches = doc.querySelectorAll(selector);
    if (matches.length === 1 && matches[0] === el) {
      return selector;
    }
  }

  // 2. Use id if available and unique
  if (el.id) {
    const selector = `#${escapeCss(el.id)}`;
    const matches = doc.querySelectorAll(selector);
    if (matches.length === 1 && matches[0] === el) {
      return selector;
    }
  }

  // 3. Generate CSS path with :nth-of-type
  return generateCssPath(el, doc);
}

function generateCssPath(el: Element, doc: Document): string {
  const segments: string[] = [];
  let current: Element | null = el;

  while (current && current !== doc.documentElement) {
    const tag = current.tagName.toLowerCase();
    const parent = current.parentElement as HTMLElement | null;

    if (parent) {
      // Count siblings of same tag before this element
      let nth = 1;
      for (const sibling of parent.children) {
        if (sibling.tagName.toLowerCase() === tag) {
          if (sibling === current) {
            break;
          }
          nth++;
        }
      }
      segments.unshift(`${tag}:nth-of-type(${nth})`);
    } else {
      segments.unshift(tag);
    }

    current = parent;
  }

  segments.unshift('html');
  return segments.join(' > ');
}