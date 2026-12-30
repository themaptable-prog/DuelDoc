// Each pane owns its history. A step stores changed text and both selection ranges.
function createEditorHistory(editor, onChange, readLinks=()=>null, restoreLinks=()=>{}) {
  let metadata=readLinks();
  const past = [], future = [];
  let text = editor.value, before = null, previousType = '', lastTime = 0;
  let composing = false, compositionStart = false;

  const selection = () => [editor.selectionStart, editor.selectionEnd, editor.selectionDirection];
  const sameCaret = (a, b) => a[0] === a[1] && b[0] === a[0] && b[1] === a[1];

  function record(type = '',group=null) {
    const next = editor.value;
    if (next === text && readLinks()===metadata) return;
    let start = 0, oldEnd = text.length, newEnd = next.length;
    while (start < oldEnd && start < newEnd && text[start] === next[start]) start++;
    while (oldEnd > start && newEnd > start && text[oldEnd - 1] === next[newEnd - 1]) {
      oldEnd--; newEnd--;
    }
    const edit = { start, removed: text.slice(start, oldEnd), added: next.slice(start, newEnd) };
    const from = before || [start, oldEnd, 'forward'];
    const now = performance.now(), last = past.at(-1);
    const consecutive = type === previousType && now - lastTime < 900 &&
      /^(insertText|deleteContentBackward|deleteContentForward)$/.test(type) &&
      last && sameCaret(from, last.after);
    if (last && last.edits.length < 200 && (consecutive || (composing && !compositionStart))) {
      last.edits.push(edit);
      last.after = selection();
    } else {
      past.push({ group, fromLinks:metadata, before: from, after: selection(), edits: [edit] });
      if (past.length > 150) {
        const oldest=past.shift();
        if(oldest.group)for(const h of oldest.group)h.release(oldest.group);
      }
    }
    const latest=past.at(-1);
    latest.time=Date.now();
    const excerpt=t=>t.length>70?t.slice(0,69)+'…':t;
    latest.lines=group?['Linked reply change']:[latest.edits.map(e=>e.added).join('')?'Entered “'+excerpt(latest.edits.map(e=>e.added).join(''))+'”':'Removed “'+excerpt(latest.edits.map(e=>e.removed).join(''))+'”'];
    const beforeRange=before&&[...before,type];
    compositionStart = false;
    previousType = type;
    lastTime = now;
    text = next;
    before = null;
    for(const step of future)if(step.group)step.group.find(h=>h!==api)?.cancelRedo(step.group);
    future.length = 0;
    onChange(false, beforeRange);
    past.at(-1).toLinks=metadata=readLinks();
  }

  function travel(redo, paired=false) {
    const step = (redo ? future : past).at(-1);
    if(step?.group&&!paired){
      const group=step.group;
      const other=group.find(h=>h!==api);
      if(other?.top(redo)!==group){
        window.dispatchEvent(new Event('dueldoc-undo-order'));return;
      }
      other.travel(redo,true);
    }
    if(step)(redo?future:past).pop();
    if (!step) return;
    const edits = redo ? step.edits : step.edits.slice().reverse();
    for (const edit of edits) {
      const remove = redo ? edit.removed : edit.added;
      const insert = redo ? edit.added : edit.removed;
      text = text.slice(0, edit.start) + insert + text.slice(edit.start + remove.length);
    }
    editor.value = text;
    editor.focus({ preventScroll: true });
    editor.setSelectionRange(...(redo ? step.after : step.before));
    (redo ? past : future).push(step);
    previousType = '';
    before = null;
    metadata=redo?step.toLinks:step.fromLinks;
    restoreLinks(metadata);
    onChange(true);
  }

  editor.addEventListener('beforeinput', event => {
    if (/^history(Undo|Redo)$/.test(event.inputType) && event.cancelable) {
      event.preventDefault();
      travel(event.inputType === 'historyRedo');
    } else {
      before = selection();
    }
  });
  editor.addEventListener('input', event => record(event.inputType));
  editor.addEventListener('compositionstart', () => { composing = compositionStart = true; });
  editor.addEventListener('compositionend', () => { composing = compositionStart = false; previousType = ''; });
  editor.addEventListener('blur', () => { previousType = ''; });

  const api={
    travel,
    recent:()=>past.slice(),
    rewind(n){
      if(n<1||n>past.length||past.slice(-n).some(step=>step.group))return;
      const chosen=past.splice(-n);
      const step={...chosen[0],edits:chosen.flatMap(x=>x.edits),after:chosen.at(-1).after,toLinks:chosen.at(-1).toLinks,lines:chosen.flatMap(x=>x.lines),time:Date.now()};
      past.push(step);travel(false);
    },
    top:redo=>(redo?future:past).at(-1)?.group,
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
    beginCommand() { before = selection(); },
    finishCommand(group) { record('command',group); },
    cancelRedo(group){
      const i=future.findIndex(step=>step.group===group);
      if(i>=0)future.splice(0,i+1);
    },
    release(group){for(const step of [...past,...future])if(step.group===group)step.group=null},
    reset() {
      for(const step of [...past,...future])if(step.group){
        for(const h of step.group)h.release(step.group);
      }
      metadata=readLinks();
      past.length = future.length = 0;
      text = editor.value;
      previousType = '';
      before = null;
      composing = compositionStart = false;
    }
  };
  return api;
}
