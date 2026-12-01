// Renders /opensource from data/opensource.json (refreshed by the deploy workflow).
(function () {
  var list = document.getElementById("oss-list");
  var meta = document.getElementById("oss-meta");

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }

  var labels = { merged: "Merged", open: "Open", closed: "Closed" };

  Promise.all([
    fetch("/data/opensource.json").then(function (r) { return r.json(); }),
    fetch("/data/opensource.config.json").then(function (r) { return r.json(); })
  ]).then(function (res) {
    var data = res[0], cfg = res[1];
    var prs = data.prs.filter(function (p) {
      return !(cfg.hide_closed_unmerged && p.state === "closed");
    });

    var groups = {};
    prs.forEach(function (p) { (groups[p.repo] = groups[p.repo] || []).push(p); });
    var order = (cfg.order || []).filter(function (r) { return groups[r]; })
      .concat(Object.keys(groups).filter(function (r) { return (cfg.order || []).indexOf(r) < 0; }).sort());

    var merged = prs.filter(function (p) { return p.state === "merged"; }).length;
    meta.textContent = prs.length + " pull requests across " + order.length + " projects" +
      (data.source === "github-api" ? ", " + merged + " merged" : "") + ".";

    list.textContent = "";
    order.forEach(function (repo) {
      var info = (cfg.orgs || {})[repo] || {};
      var sec = el("section", { "class": "org", "aria-label": info.name || repo });
      var h = el("h2");
      h.appendChild(el("a", { href: "https://github.com/" + repo }, info.name || repo));
      sec.appendChild(h);
      if (info.blurb) sec.appendChild(el("p", {}, info.blurb));

      var ul = el("ul", { "class": "prs" });
      groups[repo].sort(function (a, b) { return b.opened.localeCompare(a.opened); }).forEach(function (p) {
        var li = el("li");
        var left = el("div");
        left.appendChild(el("a", { href: p.url }, p.title));
        left.appendChild(el("div", { "class": "num" }, "#" + p.number + ", opened " + p.opened));
        li.appendChild(left);
        if (p.state && labels[p.state]) {
          li.appendChild(el("span", { "class": "state state-" + p.state }, labels[p.state]));
        }
        ul.appendChild(li);
      });
      sec.appendChild(ul);
      list.appendChild(sec);
    });
  }).catch(function () {
    list.textContent = "";
    var p = el("p", { "class": "status-note" }, "The pull request list didn't load. You can see everything on ");
    p.appendChild(el("a", { href: "https://github.com/pulls?q=is%3Apr+author%3Aiabhi4+-user%3Aiabhi4" }, "GitHub"));
    p.appendChild(document.createTextNode("."));
    list.appendChild(p);
  });
})();
