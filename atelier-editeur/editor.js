(() => {
  const stage = document.querySelector('#stage');
  const empty = document.querySelector('#empty');
  const properties = document.querySelector('#properties');
  const textField = document.querySelector('#element-text');
  const colorField = document.querySelector('#element-color');
  const bgField = document.querySelector('#element-bg');
  const widthField = document.querySelector('#element-width');
  const undoButton = document.querySelector('#undo');
  const redoButton = document.querySelector('#redo');
  let selected = null, history = [], future = [], restoring = false;

  const snapshot = () => stage.innerHTML;
  const save = () => {
    if (restoring) return;
    history.push(snapshot());
    if (history.length > 50) history.shift();
    future = [];
    updateHistory();
    try { localStorage.setItem('majestik-editor-draft', snapshot()); } catch {}
    document.querySelector('#save-state').textContent = 'Brouillon enregistré localement';
  };
  const updateHistory = () => {
    undoButton.disabled = history.length < 2;
    redoButton.disabled = future.length === 0;
  };
  const restore = html => {
    restoring = true; stage.innerHTML = html; restoring = false;
    selected = null; showEmpty(); bindSelection(); updateHistory();
    try { localStorage.setItem('majestik-editor-draft', html); } catch {}
  };
  const showEmpty = () => {
    empty.hidden = false; properties.hidden = true;
  };
  const bindSelection = () => {
    stage.querySelectorAll('[data-editable="true"],.added-element').forEach(el => {
      el.addEventListener('click', event => {
        if (stage.classList.contains('preview')) return;
        event.stopPropagation(); select(el);
      });
    });
  };
  const select = el => {
    stage.querySelectorAll('.selected').forEach(node => node.classList.remove('selected'));
    selected = el; selected.classList.add('selected');
    empty.hidden = true; properties.hidden = false;
    textField.value = selected.innerText;
    colorField.value = toHex(getComputedStyle(selected).color) || '#f5f3ed';
    bgField.value = toHex(getComputedStyle(selected).backgroundColor) || '#142b3b';
    widthField.value = Math.max(30, Math.min(100, Math.round(selected.getBoundingClientRect().width / selected.parentElement.getBoundingClientRect().width * 100)));
  };
  const toHex = value => {
    const m = value.match(/\d+/g); if (!m || m.length < 3) return null;
    return '#' + m.slice(0,3).map(n => Number(n).toString(16).padStart(2,'0')).join('');
  };
  textField.addEventListener('input', () => { if (selected) { selected.innerText = textField.value; save(); } });
  colorField.addEventListener('input', () => { if (selected) { selected.style.color = colorField.value; save(); } });
  bgField.addEventListener('input', () => { if (selected) { selected.style.backgroundColor = bgField.value; save(); } });
  widthField.addEventListener('input', () => { if (selected) { selected.style.width = widthField.value + '%'; save(); } });
  document.querySelectorAll('[data-add]').forEach(button => button.addEventListener('click', () => {
    const type = button.dataset.add, el = document.createElement(type === 'text' ? 'p' : type === 'button' ? 'button' : 'div');
    el.className = 'added-element'; el.dataset.editable = 'true';
    el.textContent = type === 'text' ? 'Nouveau texte' : type === 'button' ? 'NOUVEAU BOUTON' : 'Nouveau bloc';
    el.style.cssText = 'display:block;margin:14px 0;padding:18px;border:1px solid #efc078;background:#142b3b;color:#f5f3ed;border-radius:6px;max-width:100%';
    if (type === 'button') el.type = 'button';
    stage.querySelector('.demo-page').append(el); bindSelection(); select(el); save();
  }));
  document.querySelector('#delete').addEventListener('click', () => {
    if (!selected || !selected.classList.contains('added-element')) return;
    selected.remove(); selected = null; showEmpty(); save();
  });
  undoButton.addEventListener('click', () => {
    if (history.length < 2) return;
    future.push(history.pop()); restore(history[history.length - 1]);
  });
  redoButton.addEventListener('click', () => {
    if (!future.length) return;
    const html = future.pop(); history.push(html); restore(html);
  });
  document.querySelector('#preview').addEventListener('click', event => {
    stage.classList.toggle('preview');
    event.currentTarget.textContent = stage.classList.contains('preview') ? 'Modifier' : 'Aperçu';
    if (stage.classList.contains('preview')) { selected?.classList.remove('selected'); selected = null; showEmpty(); }
  });
  stage.addEventListener('click', () => { selected?.classList.remove('selected'); selected = null; showEmpty(); });
  try {
    const draft = localStorage.getItem('majestik-editor-draft');
    if (draft) stage.innerHTML = draft;
  } catch {}
  history = [snapshot()]; bindSelection(); updateHistory();
})();