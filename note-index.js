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
    review: entry => entry.attention
  };
  function select(entries, filter, query, order) {
    const words = query.trim().toLocaleLowerCase().split(/\s+/);
    return entries.filter(entry=>!entry.local?.trashed || filter==='trash' || filter==='review').filter(filters[filter]).filter(entry => {
      if (!words[0]) return true;
      const content = [entry.title,entry.remote?.title,entry.local?.body,entry.local?.collection].join('\n').toLocaleLowerCase();
      return words.every(word => content.includes(word));
    }).sort((a,b) => Number(!!b.local?.pinned) - Number(!!a.local?.pinned) ||
      (order === 'recent' && b.time - a.time) || a.title.localeCompare(b.title, undefined, {numeric:true}));
  }
  return {merge,select,removable};
})();
