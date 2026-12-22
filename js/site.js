/* =============================================================
   site.js —— 皖味春节 2026 改年版交互
   仅使用浏览器原生能力：无依赖、无自动播放、无滚动劫持。
   1 进度与顶栏  2 卷目弹窗  3 通用内容切换（Tabs）  4 淮河剖面
   5 年食筛选与详注  6 八手五事由 Tabs 承担  7 年礼红包翻面
   8 饭桌菜品悬停/点选  9 灯火开关  10 年话灯墙  11 年味符号卡
   12 大图弹窗  13 行内小注  14 桑基图  15 入场动效
   ============================================================= */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hoverFine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  document.documentElement.classList.add('js');

  /* ---------- 1. 阅读进度 / 顶栏状态 / 回到顶部 ---------- */
  var progress = $('.progress');
  var topbar = $('.topbar');
  var toTop = $('.to-top');
  var ticking = false;

  function onScroll() {
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    if (progress) progress.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    if (toTop) toTop.classList.toggle('is-on', window.scrollY > 480);
    if (topbar) topbar.classList.toggle('is-scrolled', window.scrollY > 24);
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(onScroll);
    }
  }, { passive: true });
  onScroll();

  if (toTop) {
    toTop.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* ---------- 2. 卷目弹窗 ---------- */
  var tocDialog = $('#tocDialog');
  if (tocDialog) {
    var openToc = function () {
      if (typeof tocDialog.showModal === 'function') {
        if (!tocDialog.open) tocDialog.showModal();
      } else {
        tocDialog.setAttribute('open', '');
      }
      document.documentElement.classList.add('modal-open');
    };
    var closeToc = function () {
      if (typeof tocDialog.close === 'function') {
        if (tocDialog.open) tocDialog.close();
      } else {
        tocDialog.removeAttribute('open');
      }
      document.documentElement.classList.remove('modal-open');
    };
    $$('[data-toc-open]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        openToc();
      });
    });
    $$('[data-toc-close]', tocDialog).forEach(function (btn) {
      btn.addEventListener('click', closeToc);
    });
    tocDialog.addEventListener('click', function (e) {
      if (e.target === tocDialog) closeToc();
    });
    tocDialog.addEventListener('close', function () {
      document.documentElement.classList.remove('modal-open');
    });
    tocDialog.addEventListener('cancel', function () {
      document.documentElement.classList.remove('modal-open');
    });
    /* 卷目内链接点击后关闭弹窗，再正常跳转 */
    $$('a', tocDialog).forEach(function (a) {
      a.addEventListener('click', function () {
        document.documentElement.classList.remove('modal-open');
      });
    });
  }

  /* ---------- 3. 通用内容切换（Tabs） ---------- */
  $$('[data-tabs]').forEach(function (root) {
    var tabs = $$('[role="tab"]', root);
    var panels = $$('[role="tabpanel"]', root);
    if (!tabs.length || !panels.length) return;

    function select(key, focusTab) {
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-tab') === key;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        if (on && focusTab) t.focus();
      });
      panels.forEach(function (p) {
        var on = p.getAttribute('data-panel') === key;
        p.hidden = !on;
      });
      root.setAttribute('data-active', key);
    }

    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () {
        select(t.getAttribute('data-tab'));
      });
      t.addEventListener('keydown', function (e) {
        var idx = i;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') idx = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') idx = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') idx = 0;
        else if (e.key === 'End') idx = tabs.length - 1;
        else return;
        e.preventDefault();
        tabs[idx].focus();
        select(tabs[idx].getAttribute('data-tab'));
      });
    });

    /* 支持 qiyu.html#dim-3 这类直达链接：加载时或站内哈希变化时，切到对应标签并滚到面板 */
    function selectByHash() {
      var hash = '';
      try { hash = decodeURIComponent((window.location.hash || '').replace('#', '')); } catch (err) { hash = (window.location.hash || '').replace('#', ''); }
      if (!hash) return false;
      var targetPanel = panels.filter(function (p) { return p.id === hash; })[0];
      if (!targetPanel) return false;
      var tab = tabs.filter(function (t) { return t.getAttribute('data-tab') === targetPanel.getAttribute('data-panel'); })[0];
      if (!tab) return false;
      select(tab.getAttribute('data-tab'));
      window.setTimeout(function () {
        targetPanel.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
      }, 80);
      return true;
    }
    if (!selectByHash()) {
      var initial = tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0];
      select(initial.getAttribute('data-tab'));
    }
    window.addEventListener('hashchange', function () { selectByHash(); });
  });

  /* ---------- 4. 淮河剖面：悬停预览，移出恢复；点击/键盘锁定 ---------- */
  var hx = $('[data-hx]');
  if (hx) {
    var zones = $$('[data-hx-zone]', hx);
    var hxPanels = $$('[data-hx-panel]', hx);
    var hxCurrent = (zones.filter(function (z) { return z.classList.contains('is-active'); })[0] || zones[0]);
    var pinnedZone = hxCurrent ? hxCurrent.getAttribute('data-hx-zone') : '';

    function renderZone(key) {
      zones.forEach(function (z) {
        var on = z.getAttribute('data-hx-zone') === key;
        z.classList.toggle('is-active', on);
        z.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      hxPanels.forEach(function (p) {
        p.hidden = p.getAttribute('data-hx-panel') !== key;
      });
    }
    function pinZone(key) {
      pinnedZone = key;
      renderZone(key);
    }

    zones.forEach(function (z) {
      var key = z.getAttribute('data-hx-zone');
      z.addEventListener('click', function () { pinZone(key); });
      z.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          pinZone(key);
        }
      });
      if (hoverFine) {
        z.addEventListener('mouseenter', function () { renderZone(key); });
        z.addEventListener('focus', function () { renderZone(key); });
      }
    });
    if (hoverFine) {
      hx.addEventListener('mouseleave', function () { renderZone(pinnedZone); });
      hx.addEventListener('focusout', function (e) {
        if (!hx.contains(e.relatedTarget)) renderZone(pinnedZone);
      });
    }
    if (pinnedZone) renderZone(pinnedZone);
  }

  /* ---------- 5. 年食筛选 + 详注开合（悬停由 CSS 负责，触屏/键盘用 is-open） ---------- */
  var foodGrid = $('[data-food-grid]');
  if (foodGrid) {
    var filterBtns = $$('[data-filter]');
    var foodCards = $$('.food-card', foodGrid);
    var foodCount = $('[data-food-count]');
    var foodLive = $('[data-food-live]');

    filterBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var f = btn.getAttribute('data-filter');
        filterBtns.forEach(function (b) {
          var on = b === btn;
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        var visible = 0;
        foodCards.forEach(function (card) {
          var show = (f === 'all' || card.getAttribute('data-side') === f);
          card.hidden = !show;
          if (show) {
            visible += 1;
            card.classList.add('in');
          } else {
            setFoodOpen(card, false);
          }
        });
        if (foodCount) foodCount.textContent = String(visible);
        if (foodLive) foodLive.textContent = '已显示 ' + visible + ' 样年食';
      });
    });

    function setFoodOpen(card, on) {
      card.classList.toggle('is-open', on);
      var toggle = $('.food-toggle', card);
      var detail = $('.food-detail', card);
      if (toggle) toggle.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (detail) detail.setAttribute('aria-hidden', on ? 'false' : 'true');
    }

    foodCards.forEach(function (card) {
      var toggle = $('.food-toggle', card);
      if (toggle) {
        toggle.addEventListener('click', function (e) {
          e.preventDefault();
          setFoodOpen(card, !card.classList.contains('is-open'));
        });
      }
      $$('[data-food-close]', card).forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.preventDefault();
          setFoodOpen(card, false);
          if (toggle) toggle.focus();
        });
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && card.classList.contains('is-open')) {
          setFoodOpen(card, false);
          if (toggle) toggle.focus();
        }
      });
    });

    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('.food-card')) {
        $$('.food-card.is-open').forEach(function (card) { setFoodOpen(card, false); });
      }
    });
  }

  /* ---------- 6. 两张饭桌：悬停预览，离开恢复；点击/聚焦固定 ---------- */
  $$('[data-dish-layout]').forEach(function (layout) {
    var map = $('[data-dish-map]', layout);
    if (!map) return;
    var btns = $$('.dish-btn', map);
    if (!btns.length) return;
    var hubName = $('[data-dish-hub]', map);
    var detailRole = $('[data-dish-role]', layout);
    var detailName = $('[data-dish-name]', layout);
    var detailDesc = $('[data-dish-desc]', layout);
    var pinned = btns.filter(function (b) { return b.classList.contains('is-active'); })[0] || btns[0];

    function render(btn) {
      btns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (hubName) hubName.textContent = btn.getAttribute('data-name') || '';
      if (detailRole) detailRole.textContent = btn.getAttribute('data-role') || '';
      if (detailName) detailName.textContent = btn.getAttribute('data-name') || '';
      if (detailDesc) detailDesc.textContent = btn.getAttribute('data-desc') || '';
    }

    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        pinned = b;
        render(b);
      });
      if (hoverFine) {
        b.addEventListener('mouseenter', function () { render(b); });
      }
      b.addEventListener('focus', function () { render(b); });
    });
    if (hoverFine) {
      layout.addEventListener('mouseleave', function () { render(pinned); });
    }
    render(pinned);
  });

  /* ---------- 6b. 同屏两张饭桌：悬停预览，离开还原；点按固定 ---------- */
  $$('[data-duo-board]').forEach(function (board) {
    var btns = $$('.duo-dish', board);
    if (!btns.length) return;
    var wrap = $('.duo-dishes', board);
    var detailRole = $('[data-duo-role]', board);
    var detailName = $('[data-duo-name]', board);
    var detailDesc = $('[data-duo-desc]', board);
    var pinned = btns.filter(function (b) { return b.classList.contains('is-active'); })[0] || btns[0];

    function render(btn) {
      btns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (detailRole) detailRole.textContent = btn.getAttribute('data-role') || '';
      if (detailName) detailName.textContent = btn.getAttribute('data-name') || '';
      if (detailDesc) detailDesc.textContent = btn.getAttribute('data-desc') || '';
    }

    btns.forEach(function (b) {
      b.addEventListener('click', function () { pinned = b; render(b); });
      if (hoverFine) b.addEventListener('mouseenter', function () { render(b); });
      b.addEventListener('focus', function () { render(b); });
    });
    if (hoverFine && wrap) {
      wrap.addEventListener('mouseleave', function () { render(pinned); });
    }
    board.addEventListener('focusout', function (e) {
      if (!board.contains(e.relatedTarget)) render(pinned);
    });
    render(pinned);
  });

  /* ---------- 7. 年礼红包：仅点击翻面，再点合上 ---------- */
  $$('.envelope').forEach(function (env) {
    env.addEventListener('click', function () {
      var open = env.classList.toggle('is-flipped');
      env.setAttribute('aria-pressed', open ? 'true' : 'false');
      var state = $('.env-state', env);
      if (state) state.textContent = open ? '再点合上 ↺' : '点击拆开 →';
    });
  });

  /* ---------- 8. 灯火开关（默认熄灭，仅点击点亮） ---------- */
  var lightBtn = $('[data-light-toggle]');
  var lightWrap = $('[data-light-wrap]');
  if (lightBtn && lightWrap) {
    lightBtn.addEventListener('click', function () {
      var on = lightWrap.classList.toggle('is-lit');
      lightBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      var label = $('.light-label', lightBtn);
      if (label) label.textContent = on ? '灯火已亮 · 再点熄灭' : '点亮灯火 · 看两岸灯亮';
    });
  }

  /* ---------- 9. 年话灯墙（仅本次浏览，不保存、不上传） ---------- */
  var wishForm = $('[data-wish-form]');
  if (wishForm) {
    var wishInput = $('#wishInput');
    var wishList = $('#wishList');
    var wishMsg = $('#wishMsg');
    var wishCount = 0;

    if (wishInput) {
      wishInput.addEventListener('input', function () {
        wishInput.setCustomValidity('');
      });
    }

    wishForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!wishInput || !wishList) return;
      var value = (wishInput.value || '').replace(/\s+/g, ' ').trim().slice(0, 14);
      if (!value) {
        if (wishMsg) wishMsg.textContent = '先写一句年话，再贴上去。';
        wishInput.focus();
        return;
      }
      var exists = $$('.wish-text', wishList).filter(function (el) { return el.textContent === value; })[0];
      if (exists) {
        var existingLi = exists.closest('li');
        if (existingLi) {
          existingLi.classList.remove('pop');
          void existingLi.offsetWidth;
          existingLi.classList.add('pop');
        }
        if (wishMsg) wishMsg.textContent = '这句年话已经贴在灯上了。';
        wishInput.value = '';
        wishInput.focus();
        return;
      }
      var li = document.createElement('li');
      li.className = 'wish-lantern pop ' + (wishCount % 2 ? 'tone-gold' : 'tone-red');
      var text = document.createElement('span');
      text.className = 'wish-text';
      text.textContent = value;
      var small = document.createElement('small');
      small.textContent = '新贴';
      li.appendChild(text);
      li.appendChild(small);
      wishList.insertBefore(li, wishList.firstChild);
      wishCount += 1;
      while (wishList.children.length > 7) {
        wishList.removeChild(wishList.lastElementChild);
      }
      if (wishMsg) wishMsg.textContent = '贴好了，灯亮起来了。';
      wishInput.value = '';
      wishInput.focus();
    });
  }

  /* ---------- 11. 年味符号卡：悬停由 CSS 展开用法，点按/键盘可锁定 ---------- */
  var symTiles = $$('.sym-tile');
  if (symTiles.length) {
    function setSymOpen(tile, on) {
      tile.classList.toggle('is-open', on);
      var btn = $('.sym-more', tile);
      var detail = $('.sym-detail', tile);
      if (btn) {
        btn.setAttribute('aria-expanded', on ? 'true' : 'false');
        var sign = $('span', btn);
        if (sign) sign.textContent = on ? '－' : '＋';
      }
      if (detail) detail.setAttribute('aria-hidden', on ? 'false' : 'true');
    }
    symTiles.forEach(function (tile) {
      var btn = $('.sym-more', tile);
      if (!btn) return;
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var willOpen = !tile.classList.contains('is-open');
        symTiles.forEach(function (t) { if (t !== tile) setSymOpen(t, false); });
        setSymOpen(tile, willOpen);
      });
      tile.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && tile.classList.contains('is-open')) {
          setSymOpen(tile, false);
          btn.focus();
        }
      });
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('.sym-tile')) {
        symTiles.forEach(function (t) { setSymOpen(t, false); });
      }
    });
  }

  /* ---------- 12. 大图弹窗 ---------- */
  var lb = $('#lightbox');
  if (lb) {
    var lbImg = $('#lbImg');
    var lbTitle = $('#lbTitle');
    var lbCap = $('#lbCap');
    var lbClose = $('.lb-close', lb);
    var lastTrigger = null;

    function openLightbox(btn) {
      if (!lbImg) return;
      lastTrigger = document.activeElement;
      var src = btn.getAttribute('data-lightbox') || '';
      if (!src) return;
      var fig = btn.closest('figure');
      var capNode = fig ? fig.querySelector('figcaption') : null;
      var capText = capNode ? capNode.textContent.replace(/\s+/g, ' ').trim() : '';
      var im = fig ? fig.querySelector('img') : null;
      lbImg.removeAttribute('width');
      lbImg.removeAttribute('height');
      lbImg.src = src;
      lbImg.alt = (im && im.alt) || btn.getAttribute('data-lightbox-title') || '';
      if (lbTitle) lbTitle.textContent = btn.getAttribute('data-lightbox-title') || (capNode ? (capNode.querySelector('.fig-title') || {}).textContent || '' : '');
      if (lbCap) lbCap.textContent = capText || lbImg.alt;
      if (typeof lb.showModal === 'function') {
        if (!lb.open) lb.showModal();
      } else {
        lb.setAttribute('open', '');
      }
      document.documentElement.classList.add('modal-open');
      if (lbClose) lbClose.focus();
    }

    function closeLightbox() {
      if (typeof lb.close === 'function') {
        if (lb.open) lb.close();
      } else {
        lb.removeAttribute('open');
      }
      document.documentElement.classList.remove('modal-open');
    }

    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-lightbox]') : null;
      if (!btn) return;
      e.preventDefault();
      openLightbox(btn);
    });
    if (lbClose) lbClose.addEventListener('click', closeLightbox);
    lb.addEventListener('click', function (e) {
      if (e.target === lb) closeLightbox();
    });
    lb.addEventListener('close', function () {
      document.documentElement.classList.remove('modal-open');
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
    });
    lb.addEventListener('cancel', function () {
      document.documentElement.classList.remove('modal-open');
    });
  }

  /* ---------- 13. 行内小注：悬停/聚焦浮现，触屏点按固定，移开或点空白复位 ---------- */
  var glosses = $$('.gloss');
  if (glosses.length) {
    function setGloss(g, on) {
      g.classList.toggle('is-open', on);
      var k = $('.gloss-key', g);
      if (k) k.setAttribute('aria-expanded', on ? 'true' : 'false');
    }
    glosses.forEach(function (g) {
      var key = $('.gloss-key', g);
      if (!key) return;
      key.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var willOpen = !g.classList.contains('is-open');
        glosses.forEach(function (x) { if (x !== g) setGloss(x, false); });
        setGloss(g, willOpen);
      });
      key.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          key.click();
        } else if (e.key === 'Escape') {
          setGloss(g, false);
        }
      });
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('.gloss')) {
        glosses.forEach(function (g) { setGloss(g, false); });
      }
    });
  }

  /* ---------- 14. 水土—年味桑基图：悬停预览、点按固定、Esc/空白复位 ---------- */
  var skRoot = $('[data-sankey]');
  if (skRoot) {
    var skSvg = $('.sankey-svg', skRoot);
    var skDataEl = $('#sankey-data');
    var skInfo = $('[data-sankey-info]', skRoot);
    var skData = null;
    try { skData = JSON.parse((skDataEl && skDataEl.textContent) || ''); } catch (err) { skData = null; }

    if (skSvg && skInfo && skData && skData.nodes && skData.links && skData.cols) {
      var NS = 'http://www.w3.org/2000/svg';
      var skDefaultHTML = skInfo.innerHTML;
      var skNodeMap = {};
      var skCols = skData.cols;
      var skNodes = skData.nodes;
      var skLinks = skData.links;
      skNodes.forEach(function (n) {
        n.inSum = 0; n.outSum = 0; n.ins = []; n.outs = [];
        skNodeMap[n.id] = n;
      });
      skLinks.forEach(function (l, i) {
        l.idx = i; l.s = skNodeMap[l.s]; l.t = skNodeMap[l.t];
        if (!l.s || !l.t) return;
        l.s.outSum += l.v; l.t.inSum += l.v;
        l.s.outs.push(l); l.t.ins.push(l);
      });

      function skEsc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      }
      function skEl(name, attrs) {
        var el = document.createElementNS(NS, name);
        if (attrs) Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
        return el;
      }

      var SKW = 880, SKH = 520, SK_TOP = 64, SK_BOT = 20, SK_GAP = 14, SK_NODEW = 16;
      var SK_COLBTNS = '<div class="sk-cols" role="group" aria-label="跳到桑基图某一列">' +
        skCols.map(function (c, i) {
          return '<button type="button" data-sk-col="' + i + '" aria-label="跳到第 ' + (i + 1) + ' 列：' + skEsc(c.label) + '"><b>0' + (i + 1) + '</b>' + skEsc(c.label) + '</button>';
        }).join('') + '</div>' +
        '<p class="si-swipe" aria-hidden="true">← 左右滑动看图 · 点按节点读说明 →</p>';
      var SK_SWIPE = SK_COLBTNS;
      var skX = [52, 276, 500, 724];
      var skUnit = (SKH - SK_TOP - SK_BOT - SK_GAP * 2) / 100;
      var skColTotal = [0, 0, 0, 0];
      skNodes.forEach(function (n) {
        n.w = (n.inSum || n.outSum) * skUnit;
        skColTotal[n.col] += (n.inSum || n.outSum);
      });
      var skCursor = [SK_TOP, SK_TOP, SK_TOP, SK_TOP];
      skNodes.forEach(function (n) {
        n.x = skX[n.col];
        n.y = skCursor[n.col];
        n.h = n.w;
        skCursor[n.col] += n.h + SK_GAP;
      });

      var defs = skEl('defs');
      skSvg.appendChild(defs);
      skSvg.appendChild(skEl('rect', { x: 0, y: 0, width: SKW, height: SKH, 'class': 'sk-bg', fill: 'transparent' }));

      /* 列标题：01 水土格局 / 02 主粮结构 / 03 年食组合 / 04 年俗场景 */
      skCols.forEach(function (c, i) {
        var g = skEl('g', { 'class': 'sk-col', 'aria-hidden': 'true' });
        var t1 = skEl('text', { x: skX[i], y: 22, 'class': 'sk-col-title' });
        t1.textContent = '0' + (i + 1) + ' · ' + c.label;
        var t2 = skEl('text', { x: skX[i], y: 39, 'class': 'sk-col-sub' });
        t2.textContent = c.sub + ' · 合计 100';
        g.appendChild(t1); g.appendChild(t2);
        skSvg.appendChild(g);
      });

      var skLinkLayer = skEl('g', { 'class': 'sk-links' });
      var skNodeLayer = skEl('g', { 'class': 'sk-nodes' });
      skSvg.appendChild(skLinkLayer);
      skSvg.appendChild(skNodeLayer);

      var skOutOff = {}, skInOff = {};
      skNodes.forEach(function (n) { skOutOff[n.id] = 0; skInOff[n.id] = 0; });

      skLinks.forEach(function (l, i) {
        if (!l.s || !l.t) return;
        var x1 = l.s.x + SK_NODEW, x2 = l.t.x;
        var h = l.v * skUnit;
        var y1 = l.s.y + skOutOff[l.s.id];
        var y2 = l.t.y + skInOff[l.t.id];
        skOutOff[l.s.id] += h;
        skInOff[l.t.id] += h;
        var dx = x2 - x1, c1 = x1 + dx * 0.48, c2 = x2 - dx * 0.48;
        var d = 'M' + x1 + ' ' + y1 + ' C' + c1 + ' ' + y1 + ' ' + c2 + ' ' + y2 + ' ' + x2 + ' ' + y2 +
          ' L' + x2 + ' ' + (y2 + h) + ' C' + c2 + ' ' + (y2 + h) + ' ' + c1 + ' ' + (y1 + h) + ' ' + x1 + ' ' + (y1 + h) + ' Z';

        var grad = skEl('linearGradient', { id: 'skg' + i, x1: '0', y1: '0', x2: '1', y2: '0' });
        grad.appendChild(skEl('stop', { offset: '0', 'stop-color': skCols[l.s.col].color, 'stop-opacity': '.72' }));
        grad.appendChild(skEl('stop', { offset: '1', 'stop-color': skCols[l.t.col].color, 'stop-opacity': '.62' }));
        defs.appendChild(grad);

        var g = skEl('g', {
          'class': 'sk-link', 'data-kind': 'link', 'data-idx': String(i), tabindex: '-1', role: 'button', 'aria-pressed': 'false',
          'aria-label': l.s.label + ' 流向 ' + l.t.label + '，权重 ' + l.v + '。点按固定查看'
        });
        g.appendChild(skEl('path', { d: d, fill: 'url(#skg' + i + ')', 'class': 'sk-flow' }));
        g.appendChild(skEl('path', { d: d, fill: 'none', stroke: 'transparent', 'stroke-width': '14', 'class': 'sk-hit', 'pointer-events': 'stroke' }));
        skLinkLayer.appendChild(g);
      });

      skNodes.forEach(function (n) {
        var g = skEl('g', {
          'class': 'sk-node', 'data-kind': 'node', 'data-id': n.id, tabindex: '-1', role: 'button', 'aria-pressed': 'false',
          'aria-label': n.label + '，' + skCols[n.col].label + '节点，权重 ' + (n.inSum || n.outSum) + '。方向键切换节点，按回车固定查看'
        });
        g.appendChild(skEl('rect', { x: n.x, y: n.y, width: SK_NODEW, height: n.h, rx: '2', 'class': 'sk-bar', fill: skCols[n.col].color }));
        /* 触控热区：条与标签区域加宽，纵向至少 44 单位；不遮挡右侧流带的点击区 */
        var hitH = Math.max(n.h + 12, 44);
        g.appendChild(skEl('rect', { x: n.x - 12, y: n.y - (hitH - n.h) / 2, width: SK_NODEW + 46, height: hitH, rx: '4', fill: 'transparent', 'class': 'sk-hit' }));
        var halo = skEl('rect', { x: n.x - 5, y: n.y - 3, width: SK_NODEW + 10, height: n.h + 6, rx: '3', 'class': 'sk-ring' });
        g.appendChild(halo);
        var t = skEl('text', { x: n.x + SK_NODEW + 10, y: n.y + n.h / 2 + 1, 'class': 'sk-label' });
        t.textContent = n.label;
        g.appendChild(t);
        var v = skEl('text', { x: n.x + SK_NODEW + 10, y: n.y + n.h / 2 + 17, 'class': 'sk-val' });
        v.textContent = (n.inSum || n.outSum) + ' / 100';
        g.appendChild(v);
        skNodeLayer.appendChild(g);
      });

      var skItems = $$('.sk-node, .sk-link', skSvg);
      var skNodeEls = $$('.sk-node', skSvg);
      var skColMembers = skCols.map(function () { return []; });
      skNodes.forEach(function (n) { if (skColMembers[n.col]) skColMembers[n.col].push(n); });
      skColMembers.forEach(function (arr) { arr.sort(function (a, b) { return a.y - b.y; }); });
      var skNodeElsById = {};
      skNodeEls.forEach(function (g) { skNodeElsById[g.getAttribute('data-id')] = g; });
      var skTabNode = null;
      function skSetTabNode(el) {
        skTabNode = el || null;
        skNodeEls.forEach(function (g) { g.setAttribute('tabindex', g === skTabNode ? '0' : '-1'); });
      }
      function skFocusNodeEl(el) {
        if (!el) return;
        skSetTabNode(el);
        try { el.focus({ preventScroll: true }); } catch (errFocus) {
          try { el.focus(); } catch (errFocus2) {}
        }
      }
      skItems.forEach(function (g) { g.setAttribute('tabindex', '-1'); });
      if (skColMembers[0] && skColMembers[0].length) skSetTabNode(skNodeElsById[skColMembers[0][0].id]);
      else if (skNodeEls.length) skSetTabNode(skNodeEls[0]);
      var skPinned = null, skPreview = null, skHoverFine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

      function skKeyOf(sel) { return sel ? sel.kind + ':' + sel.id : ''; }
      function skPaint(sel) {
        skSvg.classList.toggle('has-sel', !!sel);
        var relN = {}, relL = {};
        if (sel) {
          if (sel.kind === 'node') {
            var n = skNodeMap[sel.id];
            relN[n.id] = 1;
            n.ins.concat(n.outs).forEach(function (l) { relL[l.idx] = 1; relN[l.s.id] = 1; relN[l.t.id] = 1; });
          } else {
            var l = skLinks[sel.idx];
            relL[l.idx] = 1; relN[l.s.id] = 1; relN[l.t.id] = 1;
          }
        }
        $$('.sk-node', skSvg).forEach(function (g) {
          var id = g.getAttribute('data-id');
          var on = sel && sel.kind === 'node' && sel.id === id;
          g.classList.toggle('is-rel', !sel || !!relN[id]);
          g.classList.toggle('is-sel', !!on);
          g.setAttribute('aria-pressed', (skPinned && skPinned.kind === 'node' && skPinned.id === id) ? 'true' : 'false');
        });
        $$('.sk-link', skSvg).forEach(function (g) {
          var idx = Number(g.getAttribute('data-idx'));
          var on = sel && sel.kind === 'link' && sel.idx === idx;
          g.classList.toggle('is-rel', !sel || !!relL[idx]);
          g.classList.toggle('is-sel', !!on);
          g.setAttribute('aria-pressed', (skPinned && skPinned.kind === 'link' && skPinned.idx === idx) ? 'true' : 'false');
        });
      }

      function skNodeList(list, pick) {
        return list.map(function (l) {
          return skEsc(pick === 'from' ? l.t.label : l.s.label) + ' <b>' + l.v + '</b>';
        }).join(' · ');
      }
      var skCol = 0;
      function skMarkCol() {
        $$('[data-sk-col]', skInfo).forEach(function (b) {
          var on = Number(b.getAttribute('data-sk-col')) === skCol;
          b.classList.toggle('is-on', on);
          if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        });
      }
      function skJumpCol(ci) {
        ci = Math.max(0, Math.min(skCols.length - 1, ci));
        skCol = ci;
        skMarkCol();
        var canvas = $('.sankey-canvas', skRoot);
        if (!canvas || !skSvg.getBoundingClientRect) return;
        var rect = skSvg.getBoundingClientRect();
        var max = canvas.scrollWidth - canvas.clientWidth;
        if (max <= 0) return;
        var target = skX[ci] / SKW * rect.width - canvas.clientWidth / 2 + 40;
        target = Math.max(0, Math.min(max, target));
        if (canvas.scrollTo) {
          try { canvas.scrollTo({ left: target, behavior: reduceMotion ? 'auto' : 'smooth' }); }
          catch (err) { canvas.scrollLeft = target; }
        } else { canvas.scrollLeft = target; }
      }
      function skPaintInfo(sel) {
        if (!skInfo) return;
        if (!sel) {
          skInfo.innerHTML = skDefaultHTML;
          skMarkCol();
          skInfo.scrollTop = 0;
          return;
        }
        var pinnedNow = skPinned && skKeyOf(skPinned) === skKeyOf(sel);
        var stateTip = pinnedNow ? '已固定 · 再点一次、点空白或按 Esc 复位' : '悬停预览 · 点按可固定';
        var html = SK_COLBTNS + '<div class="si-dyn">';
        if (sel.kind === 'node') {
          var n = skNodeMap[sel.id];
          html += '<p class="si-kicker">第 ' + (n.col + 1) + ' 列 · ' + skEsc(skCols[n.col].label) + '</p>';
          html += '<h3 class="si-title">' + skEsc(n.label) + '</h3>';
          html += '<p class="si-body">' + skEsc(n.desc) + '</p>';
          html += '<dl class="si-rows">';
          if (n.ins.length) html += '<div><dt>流入</dt><dd>' + skNodeList(n.ins, 'from') + '</dd></div>';
          if (n.outs.length) html += '<div><dt>流向</dt><dd>' + skNodeList(n.outs, 'to') + '</dd></div>';
          html += '<div><dt>合计</dt><dd>权重 <b>' + (n.inSum || n.outSum) + '</b> / 100</dd></div>';
          html += '</dl>';
        } else {
          var l = skLinks[sel.idx];
          var share = l.s.outSum ? Math.round(l.v / l.s.outSum * 100) : 0;
          html += '<p class="si-kicker">流向 · 权重 ' + l.v + ' / 100</p>';
          html += '<h3 class="si-title">' + skEsc(l.s.label) + ' <i>→</i> ' + skEsc(l.t.label) + '</h3>';
          html += '<p class="si-body">这条流带把「' + skEsc(l.s.label) + '」接到「' + skEsc(l.t.label) + '」：占「' + skEsc(l.s.label) + '」全部流出的 ' + share + '%，占全图总权重的 ' + l.v + '%。</p>';
          html += '<dl class="si-rows">';
          html += '<div><dt>起点</dt><dd>' + skEsc(skCols[l.s.col].label) + ' · ' + skEsc(l.s.label) + '</dd></div>';
          html += '<div><dt>落点</dt><dd>' + skEsc(skCols[l.t.col].label) + ' · ' + skEsc(l.t.label) + '</dd></div>';
          html += '</dl>';
          html += '<p class="si-body si-body--sm">' + skEsc(l.t.desc) + '</p>';
        }
        html += '<p class="si-tip">' + stateTip + '</p>';
        html += '<button class="sk-reset" type="button" data-sankey-reset><svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#sym-icon-reset"/></svg>复位读图</button>';
        html += '</div>';
        skInfo.innerHTML = html;
        skMarkCol();
        skInfo.scrollTop = 0;
      }

      function skRender() {
        var cur = skPreview || skPinned;
        skPaint(cur);
        skPaintInfo(cur);
      }
      function skSetPreview(sel) {
        skPreview = sel;
        skRender();
      }
      function skTogglePin(sel) {
        var same = skPinned && skKeyOf(skPinned) === skKeyOf(sel);
        skPinned = same ? null : sel;
        skPreview = null;
        skRender();
      }
      function skClear() {
        skPinned = null; skPreview = null;
        skRender();
      }

      function skMoveNodeFocus(e, node) {
        var key = e.key, target = null;
        if (key === 'ArrowLeft' || key === 'ArrowRight') {
          var ci = node.col + (key === 'ArrowRight' ? 1 : -1);
          if (ci < 0 || ci >= skColMembers.length) return false;
          var members = skColMembers[ci];
          if (!members.length) return false;
          var cy = node.y + node.h / 2, best = members[0], bestD = Infinity;
          members.forEach(function (m) {
            var d = Math.abs((m.y + m.h / 2) - cy);
            if (d < bestD) { bestD = d; best = m; }
          });
          target = skNodeElsById[best.id];
          if (target) skJumpCol(ci);
        } else if (key === 'ArrowUp' || key === 'ArrowDown') {
          var arr = skColMembers[node.col] || [];
          var idx = arr.indexOf(node);
          var ni = idx + (key === 'ArrowDown' ? 1 : -1);
          if (idx < 0 || ni < 0 || ni >= arr.length) return false;
          target = skNodeElsById[arr[ni].id];
        } else if (key === 'Home' || key === 'End') {
          var colArr = skColMembers[node.col] || [];
          if (!colArr.length) return false;
          target = skNodeElsById[(key === 'Home' ? colArr[0] : colArr[colArr.length - 1]).id];
        }
        if (!target) return false;
        e.preventDefault();
        e.stopPropagation();
        skFocusNodeEl(target);
        return true;
      }

      skItems.forEach(function (g) {
        var kind = g.getAttribute('data-kind');
        var sel = kind === 'node' ? { kind: 'node', id: g.getAttribute('data-id') } : { kind: 'link', idx: Number(g.getAttribute('data-idx')) };
        g.addEventListener('pointerenter', function (e) {
          if (e.pointerType && e.pointerType !== 'mouse') return;
          if (!skHoverFine) return;
          if (skPreview && skKeyOf(skPreview) === skKeyOf(sel)) return;
          skSetPreview(sel);
        });
        g.addEventListener('pointerleave', function (e) {
          if (e.pointerType && e.pointerType !== 'mouse') return;
          if (skPreview && skKeyOf(skPreview) === skKeyOf(sel)) {
            skPreview = null; skRender();
          }
        });
        g.addEventListener('focus', function () {
          if (kind === 'node') {
            var nodeEl = skNodeElsById[g.getAttribute('data-id')];
            if (nodeEl) skSetTabNode(nodeEl);
          }
          skSetPreview(sel);
        });
        g.addEventListener('blur', function () {
          if (skPreview && skKeyOf(skPreview) === skKeyOf(sel)) { skPreview = null; skRender(); }
        });
        g.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (kind === 'node') {
            var clickNodeEl = skNodeElsById[g.getAttribute('data-id')];
            if (clickNodeEl) skSetTabNode(clickNodeEl);
          }
          skTogglePin(sel);
        });
        g.addEventListener('keydown', function (e) {
          if (kind === 'node' && skMoveNodeFocus(e, skNodeMap[g.getAttribute('data-id')])) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            skTogglePin(sel);
          } else if (e.key === 'Escape') {
            skClear();
          }
        });
      });

      skSvg.addEventListener('click', function (e) {
        var item = e.target && e.target.closest ? e.target.closest('.sk-node, .sk-link') : null;
        if (!item) skClear();
      });
      skRoot.addEventListener('click', function (e) {
        var colBtn = e.target && e.target.closest ? e.target.closest('[data-sk-col]') : null;
        if (colBtn) { e.preventDefault(); skJumpCol(Number(colBtn.getAttribute('data-sk-col'))); return; }
        var btn = e.target && e.target.closest ? e.target.closest('[data-sankey-reset]') : null;
        if (btn) { e.preventDefault(); skClear(); }
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && (skPinned || skPreview)) skClear();
      });
      skRender();
    }
  }

  /* ---------- 15. 入场动效（IntersectionObserver，尊重减少动态偏好） ---------- */
  var revealEls = $$('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    revealEls.forEach(function (el) { io.observe(el); });
  }
})();