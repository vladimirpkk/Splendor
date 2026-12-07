// A single floating hint serves both market cards and the active player's revealed hand.
export function installPurchaseHint(describe) {
  const selector = '[data-action="card"], [data-cmd="hand-card"]';
  const cardAt = target => target instanceof Element ? target.closest(selector) : null;
  const hint = document.createElement('div');
  hint.id = 'purchase-hint';
  hint.hidden = true;
  hint.setAttribute('role', 'tooltip');
  const title = document.createElement('strong');
  const detail = document.createElement('span');
  hint.append(title, detail);
  document.body.append(hint);

  let anchor = null;
  let press = null;
  let consumed = null;
  let keyboard = false;

  function cancelPress() {
    if (press) clearTimeout(press.timer);
    press = null;
  }
  function hide() {
    cancelPress();
    if (anchor) anchor.removeAttribute('aria-describedby');
    anchor = null;
    hint.hidden = true;
    title.textContent = detail.textContent = '';
  }
  function show(card) {
    const info = card?.isConnected && describe(card);
    if (!info) return;
    if (anchor !== card) anchor?.removeAttribute('aria-describedby');
    anchor = card;
    title.textContent = info.title;
    detail.textContent = info.detail;
    card.setAttribute('aria-describedby', hint.id);
    hint.classList.toggle('can-buy', info.canBuy);
    hint.classList.toggle('is-rotated', info.rotated);
    hint.hidden = false;
    const rect = card.getBoundingClientRect();
    const gap = 8, width = hint.offsetWidth, height = hint.offsetHeight;
    const above = rect.top - height - gap, below = rect.bottom + gap;
    const useAbove = info.rotated ? below + height > innerHeight - gap : above >= gap;
    const clamp = (value, max) => Math.max(gap, Math.min(value, max - gap));
    hint.style.left = clamp(rect.left + (rect.width - width) / 2, innerWidth - width) + 'px';
    hint.style.top = clamp(useAbove ? above : below, innerHeight - height) + 'px';
  }

  document.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch' || event.buttons) return;
    const card = cardAt(event.target);
    if (card && card !== cardAt(event.relatedTarget)) show(card);
  });
  document.addEventListener('pointerout', event => {
    if (event.pointerType !== 'touch' && anchor && cardAt(event.target) === anchor &&
        cardAt(event.relatedTarget) !== anchor) hide();
  });
  document.addEventListener('pointerdown', event => {
    keyboard = false;
    hide();
    consumed = null;
    const card = cardAt(event.target);
    if (!card || event.pointerType === 'mouse' || event.button !== 0 || !event.isPrimary) return;
    press = {id:event.pointerId, x:event.clientX, y:event.clientY, timer:setTimeout(() => {
      show(card);
      if (anchor === card) consumed = card;
    }, 430)};
  }, true);
  document.addEventListener('pointermove', event => {
    if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 10) hide();
  });
  document.addEventListener('pointerup', event => {
    if (press?.id === event.pointerId) cancelPress();
  });
  document.addEventListener('pointercancel', event => {
    if (press?.id === event.pointerId) hide();
  });
  document.addEventListener('contextmenu', event => {
    if ((press || consumed) && cardAt(event.target)) event.preventDefault();
  });
  document.addEventListener('click', event => {
    if (consumed && cardAt(event.target) === consumed && event.detail !== 0) {
      event.preventDefault();
      event.stopPropagation();
      consumed = null;
    }
  }, true);
  document.addEventListener('keydown', event => {
    keyboard = true;
    if (anchor && event.key === 'Escape') {
      hide();
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  document.addEventListener('focusin', event => {
    if (keyboard) show(cardAt(event.target));
  });
  document.addEventListener('focusout', event => {
    if (anchor && cardAt(event.target) === anchor) hide();
  });
  window.addEventListener('blur', hide);
  window.addEventListener('resize', hide);
  window.addEventListener('scroll', hide, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); });
  return hide;
}
