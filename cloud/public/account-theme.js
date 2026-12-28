// Apply the same saved appearance when the confirmation opens outside the editor.
(()=>{
  try{
    const {palette='iris',scheme='dark'}=JSON.parse(localStorage.getItem('dueldoc:studio:v2'))||{};
    const root=document.documentElement;
    root.dataset.palette=palette;
    root.dataset.light=String(scheme==='light'||scheme==='auto'&&matchMedia('(prefers-color-scheme:light)').matches);
  }catch{}
})();
