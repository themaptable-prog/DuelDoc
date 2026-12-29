// Pure presentation logic shared by the editor and release tests.
globalThis.noteIndex = (() => {
  const matches = (local, remote, owner) => !!owner && local.account === owner &&
    !!remote && local.remoteId === remote.id;

  function removable(local, remote, owner) {
    return !!local && matches(local, remote, owner) && local.dirty === false && !local.issue &&
      local.rev > 0 && local.rev === remote.rev;
  }

  function merge(locals, cloud, owner) {
    const available = new Map(owner ? cloud.map(note => [note.id, note]) : []);
    const entries = locals.map(local => {
      const remote = owner && owner === local.account ? available.get(local.remoteId) : null;
      if (remote) available.delete(remote.id);
      const pending = Boolean(local.account && local.dirty);
      let state = 'Device only';
      if (local.account) {
        if (local.issue) state = local.issue;
        else if (pending) state = 'Waiting to sync';
        else if (!owner) state = 'Offline copy';
        else if (owner !== local.account) state = 'Other account';
        else state = removable(local, remote, owner) ? 'Synced' : 'Checking cloud';
      }
      return {local,remote,state,title:local.title,attention:pending || !!local.issue,
        time:local.updated || (remote?.updated || 0)*1000};
    });
    for (const remote of available.values()) {
      entries.push({remote,title:remote.title,time:(remote.updated || 0)*1000,state:'Cloud only'});
    }
    return entries;
  }

  const filters = {
    all: () => true,
    trash: entry => !!entry.local?.trashed,
    pinned: entry => !!entry.local?.pinned,
    device: entry => !!entry.local,
    cloud: entry => !!entry.remote,
    shared: entry => !!(entry.local?.shared || entry.remote?.shared || entry.local?.former),
    review: entry => entry.attention
  };
  function select(entries, filter, query, order) {
    const words = query.trim().toLocaleLowerCase().split(/\s+/);
    return entries.filter(entry=>!entry.local?.trashed || filter==='trash' || filter==='review').filter(filters[filter]).filter(entry => {
      if (!words[0]) return true;
      const content = [entry.title,entry.remote?.title,(globalThis.DDShop?.read(entry.local?.body)?.items.map(i=>i.name).join(' '))??entry.local?.body,entry.local?.collection].join('\n').toLocaleLowerCase();
      return words.every(word => content.includes(word));
    }).sort((a,b) => Number(!!b.local?.pinned) - Number(!!a.local?.pinned) ||
      (order === 'recent' && b.time - a.time) || a.title.localeCompare(b.title, undefined, {numeric:true}));
  }
  // Merge two non-overlapping plain-text edits. Ambiguity, linked ranges
  // or competing renames always go to manual review.
  function reconcile(base,local,other){
    if(!base||base.links||local.links||other.links)return null;
    if([base,local,other].some(n=>globalThis.DDShop&&n.body.startsWith(DDShop.prefix)))return DDShop.merge(base,local,other);
    const title=local.title===base.title?other.title:local.title;
    if(other.title!==base.title && title!==other.title)return null;
    const old=base.body;
    if(local.body===other.body || other.body===old)return {title,body:local.body};
    if(local.body===old)return {title,body:other.body};
    function edit(value){
      let a=0,b=old.length,c=value.length;
      while(a<b&&a<c&&old[a]===value[a])a++;
      while(b>a&&c>a&&old[b-1]===value[c-1]){b--;c--}
      return {a,b,text:value.slice(a,c)};
    }
    const [x,y]=[edit(local.body),edit(other.body)].sort((a,b)=>a.a-b.a);
    if(x.b>=y.a)return null;
    return {title,body:old.slice(0,x.a)+x.text+old.slice(x.b,y.a)+y.text+old.slice(y.b)};
  }
  return {merge,select,removable,reconcile};
})();
