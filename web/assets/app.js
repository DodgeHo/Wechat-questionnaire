/* PDQ-4 人格倾向自测 — 应用逻辑
   纯前端、无依赖；作答与结果都存在 localStorage
*/
(function () {
  'use strict';

  var M = window.PDQ4_MODEL;
  var Q = window.PDQ4_QUESTIONS;
  var TOTAL = Q.length;
  var KEY = 'pdq4.session.v1';
  var RKEY = 'pdq4.result.v1';

  var el = function (id) { return document.getElementById(id); };

  /* ---------------- 主题 ---------------- */
  var THEME_KEY = 'pdq4.theme';
  var ICON_MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
  var ICON_SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/></svg>';

  function isDark() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function syncThemeButtons() {
    var dark = isDark();
    var nodes = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].innerHTML = dark ? ICON_SUN : ICON_MOON;
      nodes[i].setAttribute('aria-label', dark ? '切换到浅色' : '切换到深色');
      nodes[i].setAttribute('title', dark ? '切换到浅色' : '切换到深色');
    }
  }
  function applyTheme(t) {
    var root = document.documentElement;
    if (t) root.setAttribute('data-theme', t);
    else root.removeAttribute('data-theme');
    try { t ? localStorage.setItem(THEME_KEY, t) : localStorage.removeItem(THEME_KEY); } catch (e) {}
    syncThemeButtons();
  }
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
    if (saved === 'dark' || saved === 'light') document.documentElement.setAttribute('data-theme', saved);
    syncThemeButtons();
  }

  var state = {
    view: 'home',
    idx: 0,
    answers: new Array(TOTAL).fill(null),
    startedAt: null,
    savedAt: null,
    completedAt: null,
    scores: null
  };

  /* ---------------- 存储 ---------------- */
  function read(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; }
    catch (e) { return false; }
  }
  function remove(key) {
    try { localStorage.removeItem(key); } catch (e) {}
  }

  function persist() {
    if (!state.startedAt) return;
    state.savedAt = Date.now();
    var ok = write(KEY, {
      v: 1,
      answers: state.answers,
      idx: state.idx,
      startedAt: state.startedAt,
      updatedAt: state.savedAt
    });
    if (ok) flashSaved();
  }

  var savedTimer = null;
  function flashSaved() {
    var flag = el('saved-flag');
    if (!flag) return;
    flag.textContent = '已保存';
    flag.classList.add('is-on');
    clearTimeout(savedTimer);
    savedTimer = setTimeout(function () { flag.classList.remove('is-on'); }, 1500);
  }

  /* ---------------- 小工具 ---------------- */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fmtDate(ts) {
    var d = new Date(ts);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function fmtMinutes(ms) {
    var m = Math.round(ms / 60000);
    if (m < 1) return '不到 1 分钟';
    if (m < 60) return m + ' 分钟';
    return Math.floor(m / 60) + ' 小时 ' + (m % 60) + ' 分钟';
  }
  function answeredCount() {
    var n = 0;
    for (var i = 0; i < TOTAL; i++) if (M.isAnswered(state.answers[i])) n++;
    return n;
  }
  function firstUnanswered() {
    for (var i = 0; i < TOTAL; i++) if (!M.isAnswered(state.answers[i])) return i;
    return -1;
  }

  var toastTimer = null;
  function toast(msg) {
    var t = el('toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 1900);
  }

  /* ---------------- 视图切换 ---------------- */
  function setView(view) {
    state.view = view;
    ['home', 'quiz', 'result'].forEach(function (k) {
      var node = el('view-' + k);
      var on = k === view;
      node.hidden = !on;
      node.classList.toggle('is-active', on);
    });
    document.title = view === 'quiz' ? '作答中 · PDQ-4 人格倾向自测'
      : view === 'result' ? '结果 · PDQ-4 人格倾向自测'
      : 'PDQ-4 人格倾向自测';
    if (view !== 'quiz') window.scrollTo(0, 0);
  }

  /* ---------------- 首页 ---------------- */
  function renderHome() {
    var sess = read(KEY);
    var card = el('resume-card');
    if (sess && sess.answers && sess.answers.length === TOTAL) {
      var done = sess.answers.filter(function (v) { return M.isAnswered(v); }).length;
      if (done > 0 && done < TOTAL) {
        card.hidden = false;
        var pct = Math.round(done / TOTAL * 100);
        el('resume-ring').innerHTML =
          '<svg viewBox="0 0 46 46" aria-hidden="true">' +
          '<circle class="track" cx="23" cy="23" r="20"></circle>' +
          '<circle class="fill" cx="23" cy="23" r="20" stroke-dasharray="125.6" stroke-dashoffset="' +
          (125.6 * (1 - done / TOTAL)).toFixed(1) + '"></circle></svg><span>' + pct + '%</span>';
        el('resume-title').textContent = '答到第 ' + (sess.idx + 1) + ' 题，还没答完';
        el('resume-sub').textContent = '已答 ' + done + ' / ' + TOTAL + ' · 上次保存 ' + fmtDate(sess.updatedAt || sess.startedAt);
        card.dataset.pending = '1';
      } else {
        card.hidden = true;
      }
    } else {
      card.hidden = true;
    }
    el('btn-start').hidden = !card.hidden;
    var cta = document.querySelector('.cta-row');
    if (cta) cta.classList.toggle('is-note-only', card.hidden === false);

    var res = read(RKEY);
    var last = el('last-result');
    if (res && res.scores) {
      var hits = res.scores.filter(function (s) { return s.flagged; }).length;
      last.hidden = false;
      el('last-result-text').textContent = fmtDate(res.at) + ' · ' + hits + ' / 12 个维度过线';
    } else {
      last.hidden = true;
    }
  }

  /* ---------------- 开始 / 继续 ---------------- */
  function freshSession() {
    state.answers = new Array(TOTAL).fill(null);
    state.idx = 0;
    state.startedAt = Date.now();
    state.completedAt = null;
    state.scores = null;
    remove(RKEY);
    persist();
  }

  function enterQuiz(atIndex) {
    setView('quiz');
    state.idx = Math.max(0, Math.min(TOTAL - 1, atIndex || 0));
    renderQuestion(0);
    persist();
  }

  function startNew() {
    var sess = read(KEY);
    var done = sess && sess.answers ? sess.answers.filter(function (v) { return M.isAnswered(v); }).length : 0;
    if (done > 0 && done < TOTAL) {
      confirmBox({
        title: '清空记录，重新开始？',
        desc: '已经答过的 ' + done + ' 道题会被清掉，无法恢复。',
        okText: '清空并重来'
      }).then(function (yes) {
        if (!yes) return;
        freshSession();
        enterQuiz(0);
      });
    } else {
      freshSession();
      enterQuiz(0);
    }
  }

  function resume() {
    var sess = read(KEY);
    if (!sess || !sess.answers || sess.answers.length !== TOTAL) { startNew(); return; }
    state.answers = sess.answers.slice();
    state.startedAt = sess.startedAt || Date.now();
    state.idx = typeof sess.idx === 'number' ? sess.idx : Math.max(0, firstUnanswered());
    if (!M.isAnswered(state.answers[state.idx])) {
      var fu = firstUnanswered();
      if (fu >= 0) state.idx = fu;
    }
    enterQuiz(state.idx);
  }

  /* ---------------- 答题渲染 ---------------- */
  var animTimer = null;

  function renderQuestion(dir, opts) {
    opts = opts || {};
    var quizEl = el('quiz');
    var keepTop = opts.keepScroll ? quizEl.scrollTop : 0;
    var q = Q[state.idx];
    var stage = el('q-stage');

    el('q-index').textContent = '第 ' + q.id + ' 题';
    el('q-text').textContent = q.text;

    var note = el('q-note');
    if (state.idx === 0 && q.type === 'single') {
      note.hidden = false;
      note.textContent = '没有对错，按最近一年的情况选。选错随时能回来改。';
    } else if (q.type === 'multi' || q.note) {
      note.hidden = false;
      note.textContent = q.type === 'multi' ? '多选 · 若都没有，选最后一项' : q.note;
    } else {
      note.hidden = true;
    }

    var opts = el('options');
    var cur = state.answers[state.idx];
    opts.className = 'options' + (q.type === 'multi' ? ' options--multi' : ' options--single');
    opts.setAttribute('role', q.type === 'multi' ? 'group' : 'radiogroup');

    var html = q.options.map(function (o, i) {
      var checked = q.type === 'multi'
        ? (Array.isArray(cur) && cur.indexOf(o.value) !== -1)
        : cur === o.value;
      var sub = '';
      if (q.type !== 'multi' && q.options.length === 2) sub = o.value === 1 ? '比较符合' : '不太符合';
      return optHTML(o.label, o.value, checked, q.type === 'multi', i + 1, sub);
    }).join('');

    if (q.type === 'multi') {
      var noneChecked = Array.isArray(cur) && cur.length === 0;
      html += optHTML('以上都没有', '__none__', noneChecked, true, q.options.length + 1).replace('class="opt opt--multi"', 'class="opt opt--multi opt--none"');
    }
    opts.innerHTML = html;

    updateNav();
    updateProgress();
    quizEl.scrollTop = keepTop;

    if (dir) {
      stage.classList.remove('anim-next', 'anim-prev');
      void stage.offsetWidth;
      stage.classList.add(dir === 'prev' ? 'anim-prev' : 'anim-next');
      clearTimeout(animTimer);
      animTimer = setTimeout(function () {
        stage.classList.remove('anim-next', 'anim-prev');
      }, 380);
    }
  }

  function optHTML(label, value, checked, multi, no, sub) {
    var n = no < 10 ? '0' + no : '' + no;
    if (!multi) {
      return '<button type="button" class="opt opt--single" role="radio"' +
        ' aria-checked="' + (checked ? 'true' : 'false') + '" data-value="' + value + '">' +
        '<span class="opt__label">' + label + '</span>' +
        (sub ? '<span class="opt__sub">' + sub + '</span>' : '') +
        '</button>';
    }
    return '<button type="button" class="opt opt--multi" role="checkbox"' +
      ' aria-checked="' + (checked ? 'true' : 'false') + '" data-value="' + value + '">' +
      '<span class="opt__no" aria-hidden="true">' + n + '</span>' +
      '<span class="opt__ind" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>' +
      '<span class="opt__label">' + label + '</span>' +
      '</button>';
  }

  function updateNav() {
    var q = Q[state.idx];
    var prev = el('btn-prev');
    var next = el('btn-next');
    prev.disabled = state.idx === 0;
    var isLast = state.idx === TOTAL - 1;
    next.querySelector('span').textContent = isLast ? '查看结果' : (q.type === 'multi' ? '确认' : '下一题');
    el('quiz-count').textContent = '已答 ' + answeredCount() + ' / ' + TOTAL;
  }

  function updateProgress() {
    var done = answeredCount();
    var pct = done / TOTAL * 100;
    el('pbar-fill').style.width = pct.toFixed(2) + '%';
    var bar = el('pbar');
    bar.setAttribute('aria-valuenow', String(done));
    bar.setAttribute('aria-valuetext', '已答 ' + done + ' 题，共 ' + TOTAL + ' 题');
  }

  function go(idx, dir) {
    if (idx < 0 || idx > TOTAL - 1 || idx === state.idx) return;
    state.idx = idx;
    renderQuestion(dir);
    persist();
  }

  var selectToken = 0;
  function selectOption(value) {
    var q = Q[state.idx];
    var token = ++selectToken;

    if (q.type === 'multi') {
      var cur = Array.isArray(state.answers[state.idx]) ? state.answers[state.idx].slice() : [];
      if (value === '__none__') {
        cur = [];
      } else {
        var i = cur.indexOf(value);
        if (i === -1) cur.push(value); else cur.splice(i, 1);
      }
      state.answers[state.idx] = cur;
      persist();
      var active = document.activeElement && document.activeElement.getAttribute
        ? document.activeElement.getAttribute('data-value') : null;
      renderQuestion(0, { keepScroll: true });
      if (active !== null) {
        var again = el('options').querySelector('.opt[data-value="' + active + '"]');
        if (again) again.focus({ preventScroll: true });
      } else {
        var fresh = el('options').querySelector('.opt[data-value="' + value + '"]');
        if (fresh && document.body.contains(fresh)) fresh.blur();
      }
      return;
    }

    var v = value === 0 || value === 1 ? value : Number(value);
    state.answers[state.idx] = v;
    persist();
    renderQuestion(0);

    var idx = state.idx;
    setTimeout(function () {
      if (state.idx !== idx || token !== selectToken) return;
      if (idx === TOTAL - 1) {
        finishAttempt();
      } else {
        go(idx + 1, 'next');
      }
    }, 260);
  }

  /* ---------------- 答题卡 ---------------- */
  function renderSheet() {
    var done = answeredCount();
    el('sheet-sub').textContent = '已答 ' + done + ' / ' + TOTAL + (done < TOTAL ? ' · 未答 ' + (TOTAL - done) : ' · 已全部完成');
    var grid = el('sheet-grid');
    var html = '';
    for (var i = 0; i < TOTAL; i++) {
      var cls = 'cell';
      if (M.isAnswered(state.answers[i])) cls += ' is-done';
      if (i === state.idx) cls += ' is-now';
      html += '<button type="button" class="' + cls + '" data-idx="' + i + '" aria-label="第 ' + Q[i].id + ' 题' + (M.isAnswered(state.answers[i]) ? '，已答' : '，未答') + '">' + Q[i].id + '</button>';
    }
    grid.innerHTML = html;
  }

  var lastFocus = null;
  function openSheet() {
    lastFocus = document.activeElement;
    renderSheet();
    el('sheet').hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () {
      var now = el('sheet-grid').querySelector('.is-now');
      if (now) now.scrollIntoView({ block: 'center' });
      var panel = document.querySelector('.sheet__panel');
      if (panel) { panel.tabIndex = -1; panel.focus({ preventScroll: true }); }
    }, 60);
  }
  function closeSheet() {
    el('sheet').hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------------- 对话框 ---------------- */
  var dialogResolve = null;
  function confirmBox(opts) {
    return new Promise(function (resolve) {
      dialogResolve = resolve;
      el('dialog-title').textContent = opts.title || '确认';
      el('dialog-desc').textContent = opts.desc || '';
      el('dialog-ok').textContent = opts.okText || '确定';
      el('dialog').hidden = false;
      document.body.style.overflow = 'hidden';
      setTimeout(function () {
        var box = el('dialog').querySelector('.dialog__box');
        if (box) { box.tabIndex = -1; box.focus({ preventScroll: true }); }
      }, 40);
    });
  }
  function closeDialog(result) {
    el('dialog').hidden = true;
    document.body.style.overflow = '';
    var fn = dialogResolve;
    dialogResolve = null;
    if (fn) fn(!!result);
  }

  /* ---------------- 计分与结果 ---------------- */
  function finishAttempt() {
    var missing = firstUnanswered();
    if (missing !== -1) {
      openSheet();
      var n = TOTAL - answeredCount();
      el('sheet-sub').textContent = '还有 ' + n + ' 题没答，点号码跳过去补上';
      toast('还有 ' + n + ' 题没答');
      return;
    }
    state.scores = M.score(state.answers);
    state.completedAt = Date.now();
    write(RKEY, {
      v: 1,
      at: state.completedAt,
      startedAt: state.startedAt,
      answers: state.answers,
      scores: state.scores,
      validity: M.validity(state.answers)
    });
    persist();
    renderResult({
      at: state.completedAt,
      startedAt: state.startedAt,
      scores: state.scores,
      validity: M.validity(state.answers)
    });
    setView('result');
  }

  function renderResult(data) {
    var scores = data.scores;
    var hits = scores.filter(function (s) { return s.flagged; });
    var n = hits.length;

    var head =
      '<div class="result__head">' +
        '<p class="eyebrow">PDQ-4</p>' +
        '<h1 class="result__title">结果</h1>' +
        '<div class="result__meta">' +
          '<span>完成于 <b>' + fmtDate(data.at) + '</b></span>' +
          '<span>已答 <b>' + TOTAL + '</b> 题</span>' +
          (data.startedAt ? '<span>用时 <b>' + fmtMinutes(data.at - data.startedAt) + '</b></span>' : '') +
        '</div>' +
      '</div>';

    var summaryText;
    if (n === 0) {
      summaryText = '12 个维度都没过阈值。阈值定得低，一条都不过并不常见，你的勾选没有聚成任何一组人格模式的轮廓。';
    } else if (n <= 2) {
      summaryText = '12 个维度里有 ' + n + ' 个过线。多数人会过 1 到 2 项，这不稀奇。';
    } else {
      summaryText = '12 个维度里有 ' + n + ' 个过线。几个一起高很常见，这些维度的题目本来就互相重叠。';
    }

    var summary =
      '<div class="summary">' +
        '<span class="summary__num">' + n + '</span>' +
        '<p class="summary__text">' + summaryText + '</p>' +
      '</div>';

    var radar =
      '<section class="card card--radar" aria-label="维度剖面图">' +
        '<h2 class="card__title">剖面</h2>' +
        radarSVG(scores) +
        '<div class="radar__legend"><span><i></i>你的得分</span><span><i class="dash"></i>参考阈值</span></div>' +
      '</section>';

    var hitsHTML = '';
    if (n > 0) {
      hitsHTML = '<section class="card" aria-labelledby="hits-title">' +
        '<h2 class="card__title" id="hits-title">达到参考阈值的维度</h2>' +
        hits.map(function (s) {
          var meta = M.SCALES.filter(function (x) { return x.key === s.key; })[0];
          return '<article class="hit">' +
            '<div class="hit__head">' +
              '<h3 class="hit__name">' + s.name + '<span class="hit__en">' + s.en + '</span></h3>' +
              '<span class="hit__score">' + s.score + ' / ' + s.max + ' · 阈值 ' + s.threshold + '</span>' +
            '</div>' +
            '<p class="hit__text">' + meta.detail + '</p>' +
            '<p class="hit__text hit__text--muted">' + meta.high + '</p>' +
          '</article>';
        }).join('') +
      '</section>';
    } else {
      hitsHTML = '<section class="card">' +
        '<h2 class="card__title">没有维度达到参考阈值</h2>' +
        '<p class="hit__text">你勾选的描述比较分散，没有形成任何一种人格模式的轮廓。</p>' +
        '<p class="hit__text hit__text--muted">这不代表心理很健康。问卷只覆盖 12 种人格倾向，不测抑郁发作、焦虑障碍、创伤反应，也测不出你最近过得好不好。</p>' +
      '</section>';
    }

    var bars = '<section class="card" aria-labelledby="bars-title">' +
      '<h2 class="card__title" id="bars-title">全部维度</h2>' +
      '<div class="bars">' +
      scores.map(function (s) {
        var w = Math.max(2, s.score / s.max * 100);
        var mark = s.threshold / s.max * 100;
        return '<div class="bar' + (s.flagged ? ' is-hit' : '') + '" title="' + s.name + '：' + s.score + '/' + s.max + '，阈值 ' + s.threshold + '">' +
          '<span class="bar__name">' + s.name + '</span>' +
          '<span class="bar__track"><i class="bar__fill' + (s.flagged ? ' is-hit' : '') + '" style="width:' + w.toFixed(1) + '%"></i><i class="bar__mark" style="left:' + mark.toFixed(1) + '%"></i></span>' +
          '<span class="bar__num"><b>' + s.score + '</b>/' + s.max + '</span>' +
        '</div>';
      }).join('') +
      '</div>' +
      '<p class="validity-note">虚线是各维度的参考阈值。条形按满分归一，不同维度的长度可以直接比。</p>' +
      '</section>';

    var howto = '<section class="card card--flat" aria-labelledby="howto-title">' +
      '<h2 class="card__title" id="howto-title">怎么读这份结果</h2>' +
      '<ol class="howto">' +
      M.COPY.howToRead.map(function (p, i) {
        return '<li><span class="howto__n">0' + (i + 1) + '</span><div>' +
          '<p class="howto__t">' + p.t + '</p>' +
          '<p class="howto__d">' + p.d + '</p>' +
        '</div></li>';
      }).join('') +
      '</ol>' +
      (data.validity ? '<p class="validity-note">效度参考：' + data.validity.score + ' / 5。' + data.validity.note + '</p>' : '') +
      '</section>';

    var tail = '<p class="disclaimer">' + M.COPY.disclaimer + '</p>' +
      '<div class="result__actions">' +
        '<button class="btn btn--quiet" type="button" id="btn-copy">复制结果</button>' +
        '<button class="btn btn--quiet" type="button" id="btn-again">重新测一次</button>' +
        '<button class="btn btn--primary" type="button" id="btn-home">回到首页</button>' +
      '</div>';

    el('result-body').innerHTML = head + summary + radar + hitsHTML + bars + howto + tail;

    // 条形动画
    requestAnimationFrame(function () {
      el('result-body').querySelectorAll('.bar__fill').forEach(function (node) {
        var target = node.style.width;
        node.style.width = '0%';
        requestAnimationFrame(function () { node.style.width = target; });
      });
    });

    el('btn-copy').addEventListener('click', function () { copyResult(data); });
    el('btn-again').addEventListener('click', function () {
      confirmBox({
        title: '重新测一次？',
        desc: '这一轮的结果会被新的覆盖，但本机不会保留历史记录。',
        okText: '重新开始'
      }).then(function (yes) {
        if (!yes) return;
        freshSession();
        enterQuiz(0);
      });
    });
    el('btn-home').addEventListener('click', function () {
      renderHome();
      setView('home');
    });
  }

  function radarSVG(scores) {
    var W = 340, H = 320, cx = 170, cy = 160, R = 98;
    var N = scores.length;
    var MAXR = 1.6;
    var ang = function (i) { return -Math.PI / 2 + i * 2 * Math.PI / N; };
    var pt = function (i, r) {
      return [cx + Math.cos(ang(i)) * r, cy + Math.sin(ang(i)) * r];
    };

    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="12 个维度的得分剖面图" style="color:var(--ink)">';

    [0.5, 1, 1.5].forEach(function (ring) {
      var r = R * ring / MAXR;
      var pts = [];
      for (var i = 0; i < N; i++) pts.push(pt(i, r).join(','));
      var isThreshold = ring === 1;
      s += '<polygon points="' + pts.join(' ') + '" fill="' + (isThreshold ? 'var(--accent-soft)' : 'none') +
        '" stroke="currentColor" stroke-opacity="' + (isThreshold ? 0.42 : 0.15) + '"' +
        ' stroke-width="' + (isThreshold ? 1.1 : 0.9) + '"' +
        (isThreshold ? ' stroke-dasharray="4 4"' : '') + '/>';
    });

    for (var i = 0; i < N; i++) {
      var p = pt(i, R);
      s += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="currentColor" stroke-opacity="0.14" stroke-width="0.9"/>';
    }

    var dataPts = scores.map(function (sc, i) {
      var ratio = Math.min(MAXR, sc.score / sc.threshold);
      return pt(i, Math.max(R * 0.03, R * ratio / MAXR));
    });
    s += '<polygon points="' + dataPts.map(function (p) { return p.join(','); }).join(' ') +
      '" fill="var(--accent-soft-2)" stroke="var(--accent)" stroke-width="1.6" stroke-linejoin="round"/>';
    s += dataPts.map(function (p) {
      return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.6" fill="var(--accent)"/>';
    }).join('');

    scores.forEach(function (sc, i) {
      var a = ang(i);
      var lp = pt(i, R + 20);
      var anchor = Math.cos(a) > 0.25 ? 'start' : (Math.cos(a) < -0.25 ? 'end' : 'middle');
      var dy = Math.sin(a) > 0.6 ? 10 : (Math.sin(a) < -0.6 ? -2 : 4);
      s += '<text x="' + lp[0].toFixed(1) + '" y="' + (lp[1] + dy).toFixed(1) + '" text-anchor="' + anchor +
        '" font-size="10.5" fill="' + (sc.flagged ? 'var(--accent)' : 'var(--muted)') + '"' +
        (sc.flagged ? ' font-weight="600"' : '') + '>' + sc.short + '</text>';
    });

    s += '</svg>';
    return '<div class="radar">' + s + '</div>';
  }

  function copyResult(data) {
    var hits = data.scores.filter(function (s) { return s.flagged; });
    var lines = ['PDQ-4 人格倾向自测', fmtDate(data.at), ''];
    lines.push('达到参考阈值：' + hits.length + ' / 12');
    data.scores.forEach(function (s) {
      lines.push('· ' + s.name + ' ' + s.score + '/' + s.max + (s.flagged ? '（阈值 ' + s.threshold + '）' : ''));
    });
    lines.push('', '本结果来自自填问卷，不能用于诊断。');
    var text = lines.join('\n');
    var done = function () { toast('结果已复制'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { legacyCopy(text, done); });
    } else {
      legacyCopy(text, done);
    }
  }
  function legacyCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('复制失败，请手动选择'); }
    document.body.removeChild(ta);
  }

  /* ---------------- 事件绑定 ---------------- */
  function bind() {
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyTheme(isDark() ? 'light' : 'dark');
      });
    });

    el('btn-start').addEventListener('click', startNew);
    el('btn-resume').addEventListener('click', resume);
    el('btn-restart').addEventListener('click', startNew);

    el('last-result').addEventListener('click', function () {
      var res = read(RKEY);
      if (!res || !res.scores) return;
      renderResult(res);
      setView('result');
    });

    el('options').addEventListener('click', function (e) {
      var btn = e.target.closest('.opt');
      if (!btn) return;
      var raw = btn.dataset.value;
      selectOption(raw === '__none__' ? raw : Number(raw));
    });

    el('btn-prev').addEventListener('click', function () { go(state.idx - 1, 'prev'); });
    el('btn-next').addEventListener('click', function () {
      var q = Q[state.idx];
      if (q.type === 'multi' && !M.isAnswered(state.answers[state.idx])) {
        toast('先选一下，或选「以上都没有」');
        return;
      }
      if (state.idx === TOTAL - 1) finishAttempt();
      else go(state.idx + 1, 'next');
    });

    el('btn-sheet').addEventListener('click', openSheet);
    el('btn-finish').addEventListener('click', function () {
      closeSheet();
      finishAttempt();
    });
    el('btn-jump-unanswered').addEventListener('click', function () {
      var i = firstUnanswered();
      if (i === -1) { toast('已经全部答完了'); closeSheet(); return; }
      closeSheet();
      go(i, 'next');
    });

    document.querySelectorAll('[data-close-sheet]').forEach(function (n) {
      n.addEventListener('click', closeSheet);
    });
    document.querySelectorAll('[data-close-dialog]').forEach(function (n) {
      n.addEventListener('click', function () { closeDialog(false); });
    });
    el('dialog-cancel').addEventListener('click', function () { closeDialog(false); });
    el('dialog-ok').addEventListener('click', function () { closeDialog(true); });

    el('sheet-grid').addEventListener('click', function (e) {
      var cell = e.target.closest('.cell');
      if (!cell) return;
      var idx = Number(cell.dataset.idx);
      closeSheet();
      go(idx, idx < state.idx ? 'prev' : 'next');
    });

    el('btn-quit').addEventListener('click', function () {
      persist();
      renderHome();
      setView('home');
      toast('进度已保存');
    });

    el('btn-back-home').addEventListener('click', function () {
      renderHome();
      setView('home');
    });
    el('btn-print').addEventListener('click', function () { window.print(); });

    document.addEventListener('keydown', function (e) {
      if (!el('dialog').hidden) {
        if (e.key === 'Escape') { e.preventDefault(); closeDialog(false); }
        return;
      }
      if (!el('sheet').hidden) {
        if (e.key === 'Escape') { e.preventDefault(); closeSheet(); }
        return;
      }
      if (state.view !== 'quiz') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'ArrowLeft') { e.preventDefault(); go(state.idx - 1, 'prev'); return; }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        var q = Q[state.idx];
        if (q.type === 'multi' && !M.isAnswered(state.answers[state.idx])) { toast('先选一下，或选「以上都没有」'); return; }
        if (state.idx === TOTAL - 1) finishAttempt(); else go(state.idx + 1, 'next');
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        var qe = Q[state.idx];
        if (qe.type === 'multi' && !M.isAnswered(state.answers[state.idx])) { toast('先选一下，或选「以上都没有」'); return; }
        if (state.idx === TOTAL - 1) finishAttempt(); else go(state.idx + 1, 'next');
        return;
      }

      var q2 = Q[state.idx];
      if (q2.type === 'single' && q2.options.length === 2) {
        if (e.key === '1' || e.key.toLowerCase() === 'y') { e.preventDefault(); selectOption(q2.options[0].value); return; }
        if (e.key === '2' || e.key.toLowerCase() === 'n') { e.preventDefault(); selectOption(q2.options[1].value); return; }
      }
    });

    // 触摸滑动翻页
    var tStartX = 0, tStartY = 0, tTime = 0, swiping = false;
    var quiz = el('quiz');
    quiz.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { swiping = false; return; }
      swiping = true;
      tStartX = e.touches[0].clientX;
      tStartY = e.touches[0].clientY;
      tTime = Date.now();
    }, { passive: true });
    quiz.addEventListener('touchend', function (e) {
      if (!swiping) return;
      swiping = false;
      var t = e.changedTouches[0];
      var dx = t.clientX - tStartX;
      var dy = t.clientY - tStartY;
      if (Date.now() - tTime > 700) return;
      if (Math.abs(dx) < 56 || Math.abs(dy) > 44) return;
      if (dx < 0) {
        var q = Q[state.idx];
        if (q.type === 'multi' && !M.isAnswered(state.answers[state.idx])) { toast('先选一下，或选「以上都没有」'); return; }
        if (state.idx === TOTAL - 1) finishAttempt();
        else go(state.idx + 1, 'next');
      } else {
        go(state.idx - 1, 'prev');
      }
    }, { passive: true });

    // 关闭页面/切后台时再存一次
    window.addEventListener('pagehide', function () { if (state.startedAt) persist(); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden' && state.startedAt && state.view === 'quiz') persist();
    });

    // 恢复上次会话到内存（不自动进入答题）
    var sess = read(KEY);
    if (sess && sess.answers && sess.answers.length === TOTAL) {
      state.answers = sess.answers.slice();
      state.startedAt = sess.startedAt || null;
      state.idx = typeof sess.idx === 'number' ? sess.idx : 0;
    }
  }

  /* ---------------- 启动 ---------------- */
  function boot() {
    el('dim-chips').innerHTML = M.SCALES.map(function (s, i) {
      var n = (i + 1) < 10 ? '0' + (i + 1) : '' + (i + 1);
      return '<li><span class="dims__n">' + n + '</span>' + s.name + '</li>';
    }).join('');
    initTheme();
    bind();
    renderHome();
    setView('home');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
