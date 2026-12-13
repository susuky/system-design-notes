
(() => {
  if (!/\/(?:data-structures-algorithms-notes|system-design-notes)\/course\/(?:index\.html|offline\.html)?$/.test(location.pathname)) return;
  const rewrite = () => {
    for (const a of document.querySelectorAll('a[href]')) {
      const h = a.getAttribute('href');
      if (/^\.\.\/(?:data-structures-algorithms-notes|system-design-notes)\/index\.html(?:[?#]|$)/.test(h))
        a.setAttribute('href', h.replace(/^\.\.\/([^/]+)\/index\.html/, '../../$1/course/index.html'));
    }
  };
  rewrite();
  new MutationObserver(rewrite).observe(document.body, {childList:true, subtree:true});
})();
