/* 皖味春节 · 影像长卷滚动驱动
   - 以 document scroll 为唯一状态源，把整卷的滚动进度映射为镜头进度（0..n-1）
   - 每个镜头在自己的 110svh 滚动区间内入场 / 停留 / 交叉叠化出场；不劫持滚轮
   - 键盘：↓ / PageDown 下一镜，↑ / PageUp 上一镜，← → 同效，Home / End 首末镜（弹窗、标签栏、桑基图内不抢占）
   - 共享 #main 内的 .shot 元素，站点其余交互仍由 js/site.js 负责
   - 当 prefers-reduced-motion: reduce 时不启用 cinema，镜头按普通流逐屏堆叠
*/
(function () {
  'use strict';

  var reel = document.querySelector('[data-reel]');
  if (!reel) return;

  var shots = Array.prototype.slice.call(reel.querySelectorAll('.shot'));
  var n = shots.length;
  var reduceQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  if (n < 2) return;

  function prefersReduce() { return !!(reduceQuery && reduceQuery.matches); }

  if (prefersReduce()) {
    reel.classList.add('is-static');
    return;
  }

  var stage = reel.querySelector('[data-stage]');
  var hudDots = reel.querySelector('[data-hud-dots]');
  var hudLoc = reel.querySelector('[data-hud-loc]');
  var hudShot = reel.querySelector('[data-hud-shot]');
  var hudTc = reel.querySelector('[data-hud-tc]');
  var cueText = document.querySelector('[data-cue-text]');
  var cueBar = document.querySelector('[data-cue-bar]');
  function setCue(shotEl) {
    if (!cueText) return;
    var t = shotEl ? (shotEl.getAttribute('data-cue') || '') : '';
    cueText.textContent = t || '向下滑动 · 继续下一镜';
    if (cueBar && shotEl) {
      cueBar.classList.remove('is-pulse');
      void cueBar.offsetWidth;
      cueBar.classList.add('is-pulse');
    }
  }
  var dots = [];
  var activeIdx = -1;
  var reelTop = 0;
  var stageH = 0;
  var unit = 1;
  var range = 1;
  var isCinema = false;
  var ticking = false;
  var resizeRaf = 0;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function pad2(v) { return v < 10 ? '0' + v : String(v); }

  /* ---------- 镜头点导航 ---------- */
  if (hudDots) {
    shots.forEach(function (s, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'hud-dot';
      b.setAttribute('aria-label', '第 ' + (i + 1) + ' 镜 / 共 ' + n + ' 镜：' + (s.getAttribute('data-label') || '镜头'));
      b.addEventListener('click', function () { goShot(i, true); });
      hudDots.appendChild(b);
      dots.push(b);
    });
  }

  /* ---------- 量测 ---------- */
  function measure() {
    if (!stage) return;
    reelTop = reel.getBoundingClientRect().top + (window.pageYOffset || window.scrollY || 0);
    stageH = stage.getBoundingClientRect().height || window.innerHeight;
    var total = reel.offsetHeight || reel.getBoundingClientRect().height;
    range = Math.max(1, total - stageH);
    unit = range / (n - 1);
  }

  /* ---------- 由滚动进度更新所有镜头 ---------- */
  function update() {
    if (!isCinema) return;
    var y = window.pageYOffset || window.scrollY || 0;
    var q = clamp(y - reelTop, 0, range);
    var s = unit > 0 ? q / unit : 0;
    var nearest = clamp(Math.round(s), 0, n - 1);

    for (var i = 0; i < n; i++) {
      var el = shots[i];
      var fadeIn = i === 0 ? 1 : smooth((s - (i - 0.72)) / 0.48);
      var fadeOut = i === n - 1 ? 1 : 1 - smooth((s - (i + 0.24)) / 0.48);
      var o = fadeIn * fadeOut;
      if (o < 0.003) o = 0;
      if (o > 0.997) o = 1;
      el.style.opacity = o.toFixed(3);

      var live = o > 0.004;
      if (live !== el.__cinLive) {
        el.classList.toggle('is-live', live);
        el.__cinLive = live;
      }

      /* 镜头自身进度：进入前 0.72 屏 → 离开后 0.72 屏，总长 1.44 单元 */
      var p = clamp((s - i + 0.72) / 1.44, 0, 1);
      el.style.setProperty('--p', p.toFixed(4));

      var act = i === nearest;
      if (act !== el.__cinActive) {
        el.classList.toggle('is-active', act);
        el.__cinActive = act;
        if (act) {
          el.removeAttribute('aria-hidden');
          try { el.inert = false; } catch (e) {}
          if (el.hasAttribute('inert')) el.removeAttribute('inert');
          /* 小屏镜内可滚动：进入镜头时回到顶部，避免沿用上一轮滚动位置 */
          var frames = el.querySelectorAll('.shot-frame');
          for (var fi = 0; fi < frames.length; fi++) frames[fi].scrollTop = 0;
        } else {
          el.setAttribute('aria-hidden', 'true');
          try { el.inert = true; } catch (e) {}
          el.setAttribute('inert', '');
        }
      }
    }

    if (nearest !== activeIdx) {
      activeIdx = nearest;
      var cur = shots[nearest];
      if (hudLoc) hudLoc.textContent = cur.getAttribute('data-loc') || '';
      if (hudShot) hudShot.textContent = pad2(nearest + 1) + ' / ' + pad2(n);
      setCue(cur);
      if (document.body) document.body.classList.toggle('is-past-first', nearest > 0);
      dots.forEach(function (d, i) {
        var on = i === nearest;
        d.classList.toggle('is-on', on);
        if (on) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current');
      });
      /* 移动端圆点轨道可横向滑动：把当前镜头点滚到轨道中央 */
      if (hudDots && dots[nearest] && hudDots.scrollWidth > hudDots.clientWidth + 1) {
        var curDot = dots[nearest];
        var dotRect = curDot.getBoundingClientRect();
        var trackRect = hudDots.getBoundingClientRect();
        var dotLeft = hudDots.scrollLeft + (dotRect.left - trackRect.left) - (trackRect.width - dotRect.width) / 2;
        dotLeft = Math.max(0, Math.min(hudDots.scrollWidth - hudDots.clientWidth, dotLeft));
        if (hudDots.scrollTo) {
          /* 即时跟随：快速滚动时不让上一枚圆点的平滑滚动排队拖慢当前点 */
          try { hudDots.scrollTo({ left: dotLeft, behavior: 'auto' }); }
          catch (e) { hudDots.scrollLeft = dotLeft; }
        } else { hudDots.scrollLeft = dotLeft; }
      }
    }
    if (hudTc) {
      var sec = s * 11;
      var ss = Math.floor(sec);
      var ff = Math.floor((sec - ss) * 24);
      hudTc.textContent = 'TC 00:' + pad2(ss) + ':' + pad2(ff);
    }
  }

  /* ---------- 滚动到第 i 镜 ---------- */
  function goShot(i, smoothScroll) {
    i = clamp(i, 0, n - 1);
    var target = Math.round(reelTop + i * unit);
    if (!smoothScroll || prefersReduce()) {
      /* 深度链接首屏定位与 HUD 跳转必须即时落位：CSS scroll-behavior:smooth 会让 behavior:'auto' 也变慢滑 */
      var root = document.documentElement;
      var prev = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      window.scrollTo(0, target);
      root.style.scrollBehavior = prev;
      return;
    }
    try {
      window.scrollTo({ top: target, behavior: 'smooth' });
    } catch (e) {
      window.scrollTo(0, target);
    }
  }

  /* ---------- 解析 hash，找到它所属的镜头 ---------- */
  function hashIndex() {
    var raw = window.location.hash || '';
    if (raw.length < 2) return -1;
    var id = raw.slice(1);
    try { id = decodeURIComponent(id); } catch (e) {}
    var el;
    try { el = document.getElementById(id); } catch (e) { el = null; }
    if (!el || !reel.contains(el)) return -1;
    var shotEl = el.classList.contains('shot') ? el : (el.closest ? el.closest('.shot') : null);
    if (!shotEl) return -1;
    return shots.indexOf(shotEl);
  }

  function handleHash(instant) {
    var idx = hashIndex();
    if (idx < 0) return false;
    window.setTimeout(function () {
      measure();
      goShot(idx, !instant);
      update();
      /* 再校对一次：等待 site.js 的 selectByHash 完成面板切换 */
      window.setTimeout(function () { measure(); goShot(idx, false); update(); }, 180);
    }, instant ? 140 : 80);
    return true;
  }

  /* ---------- 同页锚点点击：拦截到镜头跳转（避免 sticky 舞台导致原生锚点错位） ---------- */
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href*="#"]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var cut = href.indexOf('#');
    if (cut < 0) return;
    var base = href.slice(0, cut);
    var id = href.slice(cut + 1);
    if (!id) return;
    var here = (window.location.pathname.split('/').pop() || 'index.html');
    if (base && base !== here) return;

    var el;
    try { el = document.getElementById(decodeURIComponent(id)); } catch (err) { el = document.getElementById(id); }
    if (!el || !reel.contains(el)) return;
    var shotEl = el.classList.contains('shot') ? el : (el.closest ? el.closest('.shot') : null);
    if (!shotEl) return;
    var target = shots.indexOf(shotEl);
    if (target < 0) return;
    e.preventDefault();

    /* 如果目标在某个 tab 面板内（如 qiyu.html#dim-3），先切到对应标签 */
    if (!el.classList.contains('shot')) {
      var panel = el.closest('[role="tabpanel"]');
      if (panel) {
        var root = panel.closest('[data-tabs]');
        if (root) {
          var key = panel.getAttribute('data-panel');
          var tab = root.querySelector('[role="tab"][data-tab="' + key + '"]');
          if (tab) tab.click();
        }
      }
    }
    goShot(target, true);
    if (window.history && window.history.replaceState) {
      try { window.history.replaceState(null, '', '#' + id); } catch (err2) {}
    }
  });

  /* ---------- 键盘切镜：方向键 / PageUp / PageDown / Home / End ---------- */
  function activeScrollFrame() {
    if (activeIdx < 0 || !shots[activeIdx]) return null;
    var frames = shots[activeIdx].querySelectorAll('.shot-frame');
    for (var fi = 0; fi < frames.length; fi++) {
      var fr = frames[fi];
      if (!fr.getClientRects().length) continue;
      var oy = window.getComputedStyle ? window.getComputedStyle(fr).overflowY : '';
      if (oy === 'auto' || oy === 'scroll') return fr;
    }
    return null;
  }

  document.addEventListener('keydown', function (e) {
    if (!isCinema || prefersReduce()) return;
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (document.documentElement.classList.contains('modal-open')) return;
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"], dialog[open]')) return;
    var k = e.key;
    /* 标签栏与桑基图内部自行处理方向键 / Home / End，避免同时切镜 */
    if (t && t.closest && t.closest('[role="tablist"], [role="tab"], [data-sankey]')) return;

    /* 小屏镜内可滚动：先把本镜内容读到底，再切到下一镜 */
    var frame = activeScrollFrame();
    if (frame && (k === 'ArrowDown' || k === 'PageDown') && frame.scrollTop + frame.clientHeight < frame.scrollHeight - 2) {
      e.preventDefault();
      var stepDown = Math.max(160, Math.round(frame.clientHeight * 0.8));
      try { frame.scrollBy({ top: stepDown, behavior: 'smooth' }); }
      catch (errDown) { frame.scrollTop += stepDown; }
      return;
    }
    if (frame && (k === 'ArrowUp' || k === 'PageUp') && frame.scrollTop > 2) {
      e.preventDefault();
      var stepUp = Math.max(160, Math.round(frame.clientHeight * 0.8));
      try { frame.scrollBy({ top: -stepUp, behavior: 'smooth' }); }
      catch (errUp) { frame.scrollTop -= stepUp; }
      return;
    }

    var next = null;
    if (k === 'ArrowDown' || k === 'PageDown' || k === 'ArrowRight') next = Math.min(n - 1, activeIdx + 1);
    else if (k === 'ArrowUp' || k === 'PageUp' || k === 'ArrowLeft') next = Math.max(0, activeIdx - 1);
    else if (k === 'Home') next = 0;
    else if (k === 'End') next = n - 1;
    if (next === null) return;
    e.preventDefault();
    if (next !== activeIdx) goShot(next, true);
  });

  /* ---------- 初始化 ---------- */
  function activate() {
    if (isCinema) return;
    isCinema = true;
    reel.classList.add('is-cinema');
    shots.forEach(function (s, i) {
      s.style.zIndex = String(i + 1);
      s.__cinLive = null;
      s.__cinActive = null;
    });
    measure();
    if (n > 0) setCue(shots[0]);
    update();
    if (!handleHash(true)) {
      /* 若无 hash，但浏览器恢复了滚动位置，update 已把它落到正确镜头 */
    }
  }

  window.addEventListener('scroll', function () {
    if (!isCinema) return;
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(function () { ticking = false; update(); });
    }
  }, { passive: true });

  window.addEventListener('resize', function () {
    if (!isCinema) return;
    window.cancelAnimationFrame(resizeRaf);
    resizeRaf = window.requestAnimationFrame(function () {
      var idx = activeIdx;
      measure();
      /* 视口变化后把当前镜重新对齐，避免停在两镜之间 */
      if (idx >= 0 && unit > 0) {
        var curY = (window.pageYOffset || window.scrollY || 0) - reelTop;
        var loc = curY / unit;
        if (Math.abs(loc - idx) > 0.35) goShot(idx, false);
      }
      update();
    });
  });

  window.addEventListener('hashchange', function () { handleHash(false); });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', activate);
  } else {
    activate();
  }
  window.addEventListener('load', function () {
    if (!isCinema) return;
    measure();
    var idx = hashIndex();
    if (idx >= 0) goShot(idx, false);
    update();
  });

  /* 若系统在浏览中切换为“减少动态效果”，直接退回普通流 */
  if (reduceQuery) {
    var onReduceChange = function () {
      if (reduceQuery.matches) {
        reel.classList.remove('is-cinema');
        reel.classList.add('is-static');
        shots.forEach(function (s) {
          s.style.opacity = ''; s.style.zIndex = ''; s.style.removeProperty('--p');
          s.classList.remove('is-live', 'is-active');
          s.removeAttribute('aria-hidden');
          s.removeAttribute('inert');
          try { s.inert = false; } catch (e) {}
        });
        if (document.body) document.body.classList.remove('is-past-first');
        isCinema = false;
      }
    };
    if (typeof reduceQuery.addEventListener === 'function') reduceQuery.addEventListener('change', onReduceChange);
    else if (typeof reduceQuery.addListener === 'function') reduceQuery.addListener(onReduceChange);
  }
})();