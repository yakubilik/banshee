---
inclusion: fileMatch
fileMatchPattern: 'packages/core/**'
---
# DOM Event Dispatch Recipes

These are the exact recipes the generator/dispatcher must use. Consistency is critical for deterministic replay.

## Click

Dispatch the following events in order, all with `{bubbles: true, cancelable: true, composed: true}`:

1. `pointerdown`
2. `mousedown`
3. Focus the element via `element.focus()`
4. `pointerup`
5. `mouseup`
6. `click`

```typescript
const opts = { bubbles: true, cancelable: true, composed: true };
el.dispatchEvent(new PointerEvent('pointerdown', opts));
el.dispatchEvent(new MouseEvent('mousedown', opts));
el.focus();
el.dispatchEvent(new PointerEvent('pointerup', opts));
el.dispatchEvent(new MouseEvent('mouseup', opts));
el.dispatchEvent(new MouseEvent('click', opts));
```

Fallback: when `PointerEvent` is not available (older browsers, jsdom), use `MouseEvent` for both.

## Typing into input/textarea (React/Vue controlled components)

1. Focus the element.
2. Set the value through the prototype setter so React's value tracker notices:
   ```typescript
   const proto = Object.getPrototypeOf(el);
   const desc = Object.getOwnPropertyDescriptor(proto, 'value');
   if (desc?.set) {
     desc.set.call(el, newValue);
   } else {
     el.value = newValue;
   }
   ```
3. Dispatch an `input` event:
   ```typescript
   el.dispatchEvent(new InputEvent('input', {
     bubbles: true,
     inputType: 'insertText',
     data: newValue
   }));
   ```
4. Dispatch a `change` event:
   ```typescript
   el.dispatchEvent(new Event('change', { bubbles: true }));
   ```

## Select

1. Set `selectedIndex` (or `value` for `<select multiple>`).
2. Dispatch `input` and `change` events (bubbles: true).
   ```typescript
   el.selectedIndex = idx;
   el.dispatchEvent(new Event('input', { bubbles: true }));
   el.dispatchEvent(new Event('change', { bubbles: true }));
   ```

## Keys (Tab, Enter, Escape)

Dispatch as `KeyboardEvent` with `key`, `code`, `bubbles: true`:

1. `keydown`
2. (Only for Enter) `keypress`
3. `keyup`

```typescript
const opts = { key, code, bubbles: true };
el.dispatchEvent(new KeyboardEvent('keydown', opts));
if (key === 'Enter') {
  el.dispatchEvent(new KeyboardEvent('keypress', opts));
}
el.dispatchEvent(new KeyboardEvent('keyup', opts));
```

**For Enter on a form control**: additionally call `form.requestSubmit()` ONLY if:
- The form has no `action` attribute pointing off‑origin, AND
- We are explicitly configured to allow submits (default: NO).

## Settle‑wait after each action

Wait for the DOM to settle before the next action:
```typescript
await new Promise<void>(resolve => {
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => setTimeout(resolve, 0));
  } else {
    setTimeout(resolve, 0);
  }
});
```

Fallback to `setTimeout` when `requestAnimationFrame` is missing (jsdom).

## Target Validity

An element is a valid action target only when:

1. **Connected**: `el.isConnected === true`
2. **Visible**:
   - Non‑zero bounding box (`el.getBoundingClientRect().width > 0 && height > 0`), OR
   - In jsdom (where layout is absent): computed style is not `display: none`, `visibility: hidden`, and `hidden` attribute is absent.
3. **Not disabled**: `!el.disabled` (for form controls)
4. **Not inside `data‑banshee‑ignore`**: no ancestor has `dataset.bansheeIgnore`
5. **Not inside Banshee UI**: no ancestor has `dataset.bansheeUi`
6. **For anchors**: `href` resolves to the same origin (use `new URL(href, window.location.origin).origin === window.location.origin`)

## Evil Strings for Typing

Include these strings in the generator's pool:
- Empty string `""`
- Very long string (1000+ chars)
- `"-1"`, `"0"`, `"1"`
- `"1e309"` (Infinity when parsed as number)
- `"NaN"`
- Unicode/emoji: `"🎉🙂👩‍💻"`
- RTL text: `"זה בדיקה"`
- HTML injection: `"<script>alert(1)</script>"`
- SQL‑like: `"' OR 1=1 --"`
- Format string: `"%s%n"`
- Null‑ish strings: `"null"`, `"undefined"`
- Whitespace‑only: `" \t\n "`