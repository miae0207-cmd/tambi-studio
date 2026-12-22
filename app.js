/* 탐비 블로그 스튜디오 — app logic (드라마 · 자동차 · 지원금경제) */
(function () {
  'use strict';

  var HF = window.HF;
  var LS_KEY = 'tambi_studio_v2';
  var OLD_KEY = 'tambi_studio_v1';
  var $ = function (id) { return document.getElementById(id); };

  /* ---------------- state ---------------- */
  function todayKey(d) {
    var t = d || new Date();
    var m = t.getMonth() + 1, day = t.getDate();
    return t.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }

  var state = {
    goal: 3,
    log: {},
    saved: [],
    checks: {},
    mode: 'show',
    body: '',
    titleTopic: 'auto',
    work: '',
    keyword: '',
    hook: '',
    hooks: { rank: '', cast: '', making: '', rewatch: '' },
    outcome: '',
    channel: '',
    actor: '',
    tone: 'all',
    imgQuery: '',
    blog: 'drama',
    topicFilter: { drama: 'all', car: 'all', money: 'all' },
    topicQuery: { drama: '', car: '', money: '' },
    savedFilter: 'all'
  };

  function loadState() {
    var raw = null;
    try { raw = window.localStorage.getItem(LS_KEY); } catch (e) { raw = null; }
    if (!raw) {
      try { raw = window.localStorage.getItem(OLD_KEY); } catch (e2) { raw = null; }
    }
    if (!raw) return;
    try {
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      if (typeof o.goal === 'number' && o.goal > 0 && o.goal <= 20) state.goal = Math.round(o.goal);
      if (o.log && typeof o.log === 'object') state.log = o.log;
      if (typeof o.body === 'string') state.body = o.body;
      if (o.titleTopic === 'drama' || o.titleTopic === 'car' || o.titleTopic === 'money' || o.titleTopic === 'auto') state.titleTopic = o.titleTopic;
      if (Array.isArray(o.saved)) {
        state.saved = o.saved.filter(function (x) { return x && x.text; }).map(function (x) {
          return {
            text: x.text,
            blog: x.blog || 'drama',
            name: x.name || x.work || '',
            mode: x.mode === 'hide' ? 'hide' : 'show',
            at: x.at || ''
          };
        });
      }
      if (o.checks && typeof o.checks === 'object') state.checks = o.checks;
      if (o.mode === 'show' || o.mode === 'hide') state.mode = o.mode;
      ['work', 'keyword', 'hook', 'outcome', 'channel', 'actor', 'tone', 'imgQuery'].forEach(function (k) {
        if (typeof o[k] === 'string') state[k] = o[k];
      });
      if (o.hooks && typeof o.hooks === 'object') {
        ['rank', 'cast', 'making', 'rewatch'].forEach(function (k) {
          if (typeof o.hooks[k] === 'string') state.hooks[k] = o.hooks[k];
        });
      }
      if (o.blog === 'drama' || o.blog === 'car' || o.blog === 'money') state.blog = o.blog;
      if (o.topicFilter && typeof o.topicFilter === 'object') {
        ['drama', 'car', 'money'].forEach(function (b) {
          if (typeof o.topicFilter[b] === 'string') state.topicFilter[b] = o.topicFilter[b];
        });
      }
      if (o.topicQuery && typeof o.topicQuery === 'object') {
        ['drama', 'car', 'money'].forEach(function (b) {
          if (typeof o.topicQuery[b] === 'string') state.topicQuery[b] = o.topicQuery[b];
        });
      }
    } catch (e) { /* private mode: run without storage */ }
  }

  var saveTimer = null;
  function saveState() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { window.localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {}
    }, 120);
  }

  /* ---------------- utils ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove('show'); }, 2000);
  }
  function copyText(text, btn) {
    var done = function (ok) {
      toast(ok ? '복사했어요 · 붙여넣기 하세요' : '복사가 안 됐어요. 길게 눌러 복사해 주세요');
      if (ok && btn) {
        var old = btn.textContent;
        btn.textContent = '복사됨 ✓';
        setTimeout(function () { btn.textContent = old; }, 1400);
      }
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { legacyCopy(text, done); });
    } else {
      legacyCopy(text, done);
    }
  }
  function legacyCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      done(ok);
    } catch (e) { done(false); }
  }
  function copyLine(text) {
    var row = el('div', 'mini-title');
    row.appendChild(el('span', 'mt-text', text));
    var b = el('button', 'copy-btn', '복사');
    b.addEventListener('click', function () { copyText(text, b); });
    row.appendChild(b);
    return row;
  }
  function copyLineSaved(text, blog, name, kind, mode) {
    var row = el('div', 'mini-title' + ((kind === 'homefeed' || kind === 'hook') ? ' hf' : ''));
    var wrap = el('span', 'mt-wrap');
    wrap.appendChild(el('span', 'mt-text', text));
    row.appendChild(wrap);
    var acts = el('span', 'mt-acts');
    var b = el('button', 'copy-btn', '복사');
    b.addEventListener('click', function () { copyText(text, b); });
    acts.appendChild(b);
    row.appendChild(acts);
    return row;
  }

  /* ---------------- goal tracker ---------------- */
  var DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

  function renderGoal() {
    var key = todayKey();
    var done = Math.max(0, Number(state.log[key]) || 0);
    var goal = state.goal || 3;
    var pct = Math.min(100, Math.round((done / goal) * 100));

    $('goalCount').innerHTML = done + ' <em>/ ' + goal + '편</em>';
    var bar = $('goalBar');
    bar.style.width = pct + '%';
    $('goalBarWrap').classList.toggle('full', done >= goal);

    var badge = $('statusBadge');
    badge.classList.toggle('done', done >= goal);
    var label = done >= goal ? '☕ 목표 달성! 휴식 중' : (done > 0 ? '✍️ 열일 중' : '🌱 첫 글 기다리는 중');
    badge.innerHTML = '<span class="pulse"></span>' + esc(label);

    var hint = $('goalHint');
    if (done >= goal) hint.textContent = '오늘 몫 끝! 🎉';
    else hint.textContent = (goal - done) + '편 남았어요';

    var week = $('weekDots');
    week.innerHTML = '';
    var now = new Date();
    for (var i = 6; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      var k = todayKey(d);
      var n = Math.max(0, Number(state.log[k]) || 0);
      var cell = el('div', 'day' + (n > 0 ? ' on' : '') + (i === 0 ? ' today' : ''));
      cell.appendChild(el('b', null, n > 0 ? String(n) : '·'));
      cell.appendChild(el('span', null, DAY_NAMES[d.getDay()]));
      cell.title = k + ' · ' + n + '편';
      week.appendChild(cell);
    }
  }

  function bumpGoal(delta) {
    var key = todayKey();
    var cur = Math.max(0, Number(state.log[key]) || 0);
    var next = cur + delta;
    if (next < 0) next = 0;
    if (next > 30) next = 30;
    var wasBelow = cur < state.goal;
    state.log[key] = next;
    saveState();
    renderGoal();
    if (delta > 0 && wasBelow && next >= state.goal) {
      toast('오늘 목표 달성! 🎉 여기까지가 제일 잘한 일이에요');
    } else if (delta > 0) {
      toast(next + '편째 발행 기록! ✍️');
    }
  }

  /* ---------------- data ---------------- */
  var DATA = { drama: [], car: [], money: [] };
  var META = { updated: '', label: '' };

  var DEFAULT_BLOGS = [
    { id: 'drama', icon: '📺', label: '드라마', key: 'topics',
      filters: [{ k: 'all', t: '전체' }, { k: 'airing', t: '방영중' }, { k: 'past', t: '과거작' }] },
    { id: 'car', icon: '🚗', label: '자동차', key: 'car',
      filters: [{ k: 'all', t: '전체' }, { k: '중고차', t: '중고차' }, { k: '신차', t: '신차' },
        { k: '세금', t: '세금' }, { k: '정비', t: '정비' }, { k: '보조금', t: '보조금' }, { k: '초보운전', t: '초보운전' }] },
    { id: 'money', icon: '💰', label: '지원금·경제', key: 'money',
      filters: [{ k: 'all', t: '전체' }, { k: '지원금', t: '지원금' }, { k: '세금', t: '세금' },
        { k: '소상공인', t: '소상공인' }, { k: '생활경제', t: '생활경제' }] }
  ];
  var BLOGS = DEFAULT_BLOGS.slice(0);
  var BLOG_BY_ID = {};
  function indexBlogs() {
    BLOG_BY_ID = {};
    BLOGS.forEach(function (b) { BLOG_BY_ID[b.id] = b; });
  }
  indexBlogs();

  function blogOf(id) { return BLOG_BY_ID[id] || DEFAULT_BLOGS[0]; }
  function blogLabel(id) {
    var b = blogOf(id);
    return (b.icon ? b.icon + ' ' : '') + b.label;
  }
  function listOf(blog) {
    if (blog === 'car') return DATA.car;
    if (blog === 'money') return DATA.money;
    return DATA.drama;
  }

  function applyTopics(data) {
    if (!data || typeof data !== 'object') return false;
    var drama = Array.isArray(data.topics) ? data.topics : [];
    var car = Array.isArray(data.car) ? data.car : [];
    var money = Array.isArray(data.money) ? data.money : [];
    if (!drama.length && !car.length && !money.length) return false;
    DATA.drama = drama;
    DATA.car = car;
    DATA.money = money;
    if (Array.isArray(data.blogs) && data.blogs.length === 3) {
      BLOGS = data.blogs;
      indexBlogs();
    }
    META.updated = data.updated || '';
    META.label = data.label || '';
    renderBlogSwitch();
    renderTopicsMeta();
    renderTopicFilter();
    renderTopics();
    renderImageChips();
    return true;
  }

  function updatedLabel() {
    if (!META.updated) return '';
    var d = new Date(META.updated);
    if (isNaN(d.getTime())) return '';
    var hh = d.getHours(), mm = d.getMinutes();
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' +
      (hh < 10 ? '0' + hh : hh) + ':' + (mm < 10 ? '0' + mm : mm);
  }

  function renderTopicsMeta() {
    var meta = $('topicsMeta');
    var items = listOf(state.blog);
    var parts = [];
    if (state.blog === 'drama') {
      var airing = items.filter(function (t) { return t.status === 'airing'; }).length;
      parts.push('방영중 <b>' + airing + '</b> · 과거작 <b>' + (items.length - airing) + '</b>');
    } else {
      var counts = {};
      items.forEach(function (t) { var c = String(t.badge || '').split(' \u00b7 ')[0];
        counts[c] = (counts[c] || 0) + 1; });
      parts.push('<b>' + items.length + '</b>개 소재');
      var top = Object.keys(counts).slice(0, 3).map(function (k) { return k + ' ' + counts[k]; });
      if (top.length) parts.push(top.join(' · '));
    }
    var when = updatedLabel();
    if (when) parts.push(when + ' 업데이트');
    if (META.label && state.blog === 'drama') parts.push(esc(META.label));
    meta.innerHTML = parts.join(' · ');
  }

  function loadTopics(manual) {
    var meta = $('topicsMeta');
    if (manual) meta.textContent = '소재 새로 불러오는 중…';
    var url = 'topics.json?v=' + Date.now();
    var req;
    try {
      req = fetch(url, { cache: 'no-store' });
    } catch (e) {
      req = null;
    }
    if (!req) {
      applyTopics(window.TOPICS_FALLBACK || window.TOPICS_DATA);
      if (manual) toast('오프라인 소재로 보여드릴게요');
      return;
    }
    req.then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      if (!applyTopics(d)) throw new Error('empty');
      if (manual) toast('최신 소재로 새로고침했어요');
    }).catch(function () {
      var ok = applyTopics(window.TOPICS_FALLBACK || window.TOPICS_DATA);
      if (!ok) meta.textContent = '소재를 불러오지 못했어요. 새로고침을 눌러주세요.';
      else if (manual) toast('지금은 저장된 소재로 보여드려요');
      if (!listOf(state.blog).length) renderTopics();
    });
  }

  /* ---------------- blog switcher ---------------- */
  function renderBlogSwitch() {
    var box = $('blogSwitch');
    if (!box) return;
    box.innerHTML = '';
    BLOGS.forEach(function (b) {
      var n = listOf(b.id).length;
      var btn = el('button', 'blog-btn' + (state.blog === b.id ? ' on' : ''));
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', state.blog === b.id ? 'true' : 'false');
      btn.setAttribute('aria-label', b.label + ' 블로그 ' + n + '개');
      btn.appendChild(el('span', 'bi', b.icon || '•'));
      btn.appendChild(el('span', 'bl', b.short || b.label));
      btn.appendChild(el('span', 'bn', String(n)));
      btn.addEventListener('click', function () { setBlog(b.id); });
      box.appendChild(btn);
    });
  }

  function setBlog(id) {
    if (!BLOG_BY_ID[id] || state.blog === id) return;
    state.blog = id;
    saveState();
    renderBlogSwitch();
    renderTopicsMeta();
    renderTopicFilter();
    renderTopics();
    var sIn = $('topicSearch');
    if (sIn) {
      sIn.value = state.topicQuery[id] || '';
      sIn.placeholder = id === 'drama' ? '작품명 · 배우 · 채널로 찾기'
        : (id === 'car' ? '차종 · 리콜 · 보조금으로 찾기' : '지원금 · 대상 · 기간으로 찾기');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------------- filters ---------------- */
  function countFor(blog, k) {
    var items = listOf(blog);
    if (k === 'all') return items.length;
    if (blog === 'drama') return items.filter(function (t) { return t.status === k; }).length;
    return items.filter(function (t) {
      return String(t.badge || '').split(' \u00b7 ')[0] === k; }).length;
  }

  function renderTopicFilter() {
    var box = $('topicFilter');
    if (!box) return;
    box.innerHTML = '';
    var defs = blogOf(state.blog).filters || [];
    defs.forEach(function (d) {
      var n = countFor(state.blog, d.k);
      var on = state.topicFilter[state.blog] === d.k;
      var b = el('button', 'chip' + (on ? ' on' : ''), d.t + ' ' + n);
      b.type = 'button';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.addEventListener('click', function () {
        state.topicFilter[state.blog] = d.k;
        saveState();
        renderTopicFilter();
        renderTopics();
      });
      box.appendChild(b);
    });
  }

  /* ---------------- topics list ---------------- */
  function officialSearchUrl(q) {
    return 'https://search.naver.com/search.naver?query=' + encodeURIComponent(q + ' 공식 홈페이지');
  }
  function youtubeUrl(q) {
    return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
  }
  function outLink(href, label, title, cls) {
    var a = el('a', cls || null, label);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    if (title) a.title = title;
    return a;
  }
  function hayOf(obj) {
    var out = [];
    (function walk(v) {
      if (v == null) return;
      if (typeof v === 'string' || typeof v === 'number') { out.push(String(v)); return; }
      if (Array.isArray(v)) { v.forEach(walk); return; }
      if (typeof v === 'object') {
        Object.keys(v).forEach(function (k) { walk(v[k]); });
      }
    })(obj);
    return out.join(' ').toLowerCase();
  }

  function renderTopics() {
    var list = $('topicList');
    if (!list) return;
    list.innerHTML = '';
    var blog = state.blog;
    var q = (state.topicQuery[blog] || '').trim().toLowerCase();
    var f = state.topicFilter[blog] || 'all';
    var items = listOf(blog).filter(function (t) {
      if (f !== 'all') {
        if (blog === 'drama' ? t.status !== f : String(t.badge || '').split(' \u00b7 ')[0] !== f) return false;
      }
      if (!q) return true;
      return hayOf(t).indexOf(q) >= 0;
    });
    if (!items.length) {
      list.appendChild(el('div', 'empty', '조건에 맞는 소재가 없어요. 검색어를 지우거나 새로고침을 눌러보세요.'));
      return;
    }
    items.forEach(function (t, i) {
      list.appendChild(blog === 'drama' ? dramaCard(t, i) : genericCard(t, blog, i));
    });
  }

  /* ---- 드라마 카드 ---- */
  function dramaCard(t, idx) {
    var card = el('article', 'topic-card' + (t.heat === 'hot' ? ' hot' : '') + (t.isNew ? ' is-new' : ''));
    var top = el('div', 'topic-top');
    if (t.isNew) top.appendChild(el('span', 'badge new', '✨ NEW'));
    top.appendChild(el('span', 'badge ' + (t.status === 'airing' ? 'airing' : 'past'),
      t.status === 'airing' ? '방영중' : '과거작'));
    if (t.status === 'past') top.appendChild(el('span', 'badge hide', '제목엔 작품명 숨김'));
    if (t.heat === 'hot') top.appendChild(el('span', 'badge flame', '🔥 화제'));
    if (t.genre) top.appendChild(el('span', 'badge genre', t.genre));
    top.appendChild(el('span', 'topic-meta', [t.channel, t.year || t.slot].filter(Boolean).join(' · ')));
    card.appendChild(top);

    if (idx === 0 && state.topicFilter.drama === 'all') {
      var pick = el('p', 'sec-label', '오늘의 추천');
      pick.style.margin = '10px 0 0';
      card.appendChild(pick);
    }

    card.appendChild(el('h3', 'topic-work', t.work));
    if (t.cast) card.appendChild(el('p', 'topic-cast', t.cast));
    if (t.metric) card.appendChild(el('p', 'topic-metric', '📊 ' + t.metric));
    card.appendChild(el('p', 'topic-why', t.why));

    // 과거작 복붙용 본문 초안 — 카드 맨 위쪽에 펼친 채로 둔다
    if (typeof t.draft === 'string' && t.draft.length > 40) {
      card.appendChild(draftBlock(t));
    }

    if (Array.isArray(t.angles) && t.angles.length) {
      card.appendChild(el('p', 'sec-label', '이 각도로 쓰면'));
      var ul = el('ul', 'angle-list');
      t.angles.forEach(function (a) {
        var li = el('li');
        li.appendChild(el('span', 'ang-i', a.icon || '·'));
        li.appendChild(el('span', null, a.text || ''));
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }

    if (Array.isArray(t.titles) && t.titles.length) {
      card.appendChild(el('p', 'sec-label', t.status === 'airing' ? '바로 쓸 제목 · [작품명] [회차], [훅]' : '검색용 제목 · 작품명 포함'));
      var tl = el('div', 'mini-titles');
      t.titles.forEach(function (txt) {
        tl.appendChild(copyLineSaved(txt, 'drama', t.work, 'search', t.status === 'airing' ? 'show' : 'hide'));
      });
      card.appendChild(tl);
    }

    if (Array.isArray(t.homefeed) && t.homefeed.length) {
      var hlabel = el('p', 'sec-label', '홈판 제목 · 작품명 없이');
      card.appendChild(hlabel);
      var hl = el('div', 'mini-titles');
      t.homefeed.forEach(function (txt) {
        hl.appendChild(copyLineSaved(txt, 'drama', t.work, 'homefeed', 'hide'));
      });
      card.appendChild(hl);
    }

    var ib = el('div', 'img-row');
    if (t.officialPhotoUrl) {
      ib.appendChild(outLink(t.officialPhotoUrl, '🖼 공홈 스틸컷',
        (t.officialPhotoLabel || '공식 홈페이지') + ' — ' + (t.officialPhotoNote || '방송사 공식 포토 페이지')));
    } else {
      var note = el('span', 'img-note', '공홈 포토 없음 → 유튜브 캡처 추천');
      if (t.officialPhotoNote) note.title = t.officialPhotoNote;
      ib.appendChild(note);
    }
    if (t.officialYoutubeUrl) {
      ib.appendChild(outLink(t.officialYoutubeUrl, '▶ 공식 유튜브',
        (t.officialYoutubeName || '공식 채널') + '에서 이 작품 클립만 모아 보기'));
    }
    card.appendChild(ib);

    // 캡처 출처 — 방송사 공식 페이지·공식 유튜브 영상 바로가기
    if (Array.isArray(t.captureSources) && t.captureSources.length) {
      var cs = el('div', 'cap-src');
      cs.appendChild(el('span', 'cap-src-label', '캡처 출처 ' + t.captureSources.length + '곳'));
      t.captureSources.forEach(function (s) {
        if (!s || !s.url) return;
        cs.appendChild(outLink(s.url, (s.type === 'video' ? '▶ ' : '🖼 ') + (s.label || s.url),
          s.url, 'cap-link'));
      });
      card.appendChild(cs);
    }

    // 시청률 출처 — 오늘 기사에서 확인한 숫자의 근거 링크
    if (Array.isArray(t.ratingSources) && t.ratingSources.length) {
      var rs = el('div', 'cap-src');
      rs.appendChild(el('span', 'cap-src-label', '시청률 출처'));
      t.ratingSources.forEach(function (s) {
        if (!s || !s.url) return;
        rs.appendChild(outLink(s.url, '📰 ' + (s.label || s.url),
          (s.label || '') + (s.date ? ' · ' + s.date : ''), 'cap-link'));
      });
      card.appendChild(rs);
    }

    if (Array.isArray(t.timeline) && t.timeline.length) {
      var story = document.createElement('details');
      story.className = 'fold';
      story.appendChild(el('summary', null, '📖 줄거리 순서 · 하이라이트 보기'));
      var sb = el('div', 'fold-body');
      var tlList = el('ol', 'tl-list');
      t.timeline.forEach(function (r) {
        var li = el('li');
        li.appendChild(el('span', 'tl-range', r.range));
        li.appendChild(el('span', 'fold-text', r.text));
        tlList.appendChild(li);
      });
      sb.appendChild(tlList);
      if (Array.isArray(t.highlights) && t.highlights.length) {
        sb.appendChild(el('p', 'sec-label', '주요 하이라이트'));
        var hls = el('ul', 'hl-list');
        t.highlights.forEach(function (h) {
          var li = el('li');
          li.appendChild(el('span', 'hl-ep', h.ep));
          li.appendChild(el('span', 'fold-text', h.text));
          hls.appendChild(li);
        });
        sb.appendChild(hls);
      }
      story.appendChild(sb);
      card.appendChild(story);
    }

    if (Array.isArray(t.behind) && t.behind.length) {
      var bd = document.createElement('details');
      bd.className = 'fold behind';
      bd.appendChild(el('summary', null, '🎬 비하인드 · 특이점 ' + t.behind.length + '개'));
      var bbody = el('div', 'fold-body');
      var bl = el('ul', 'bh-list');
      t.behind.forEach(function (b) {
        var li = el('li');
        li.appendChild(el('span', 'bh-label', b.label));
        li.appendChild(el('span', 'fold-text', b.text));
        bl.appendChild(li);
      });
      bbody.appendChild(bl);
      bd.appendChild(bbody);
      card.appendChild(bd);
    }

    var acts = el('div', 'topic-acts');
    var go = el('button', 'btn soft sm', '이 작품으로 제목 뽑기 →');
    go.type = 'button';
    go.addEventListener('click', function () { useTopic(t); });
    var all = el('button', 'btn ghost sm', '제목 ' + ((t.titles || []).length + (t.homefeed || []).length) + '개 복사');
    all.type = 'button';
    all.addEventListener('click', function () {
      var text = (t.homefeed || []).concat(t.titles || []).join('\n');
      if (!text) return;
      copyText(text, all);
    });
    acts.appendChild(go);
    acts.appendChild(all);
    card.appendChild(acts);

    return card;
  }

  function useTopic(t) {
    var f = t.formula || {};
    state.work = t.work;
    state.keyword = (t.keywords && t.keywords[0]) || '';
    state.body = '';
    if (t.blog === 'drama' || t.blog === 'car' || t.blog === 'money') state.titleTopic = t.blog;
    state.mode = t.status === 'airing' ? 'show' : 'hide';
    state.hooks = {
      rank: (f.hooks && f.hooks.rank) || f.hook || '',
      cast: (f.hooks && f.hooks.cast) || '',
      making: (f.hooks && f.hooks.making) || '',
      rewatch: (f.hooks && f.hooks.rewatch) || ''
    };
    state.hook = state.hooks.rank;
    state.outcome = f.outcome || '';
    state.channel = f.channel || '';
    state.actor = f.actor || '';
    saveState();
    syncGenInputs();
    setTab('titles');
    fromTopicOnce = true;
    runTitles(true);
    toast('이 소재로 제목 15개를 뽑았어요');
  }

  /* ---- 본문 초안 (접지 않고 바로 보이게) ---- */
  function bodyOnlyText(t) {
    var s = String(t.draft || '');
    ['@함께보면 좋은글@', '● 함께보면 좋은글 ●'].forEach(function (m) {
      var i = s.indexOf(m);
      if (i >= 0) s = s.slice(0, i);
    });
    return s.replace(/\s+$/, '');
  }

  function draftBlock(t) {
    var heads = Array.isArray(t.draftHeads) ? t.draftHeads : [];
    var box = el('section', 'draft-open');
    var head = el('div', 'draft-head');
    var txt = el('div', 'draft-head-txt');
    txt.appendChild(el('span', 'draft-badge', '📝 복붙용 본문 초안'));
    txt.appendChild(el('span', 'draft-chars',
      (function () {
        var b = bodyOnlyText(t);
        var exc = b.replace(/[ \t\n]/g, '').length.toLocaleString();
        return '자(본문 ' + b.length.toLocaleString() + ' · 공백 제외 ' + exc + ')' + (heads.length ? ' · 소제목 ' + heads.length + '개' : '');
      })()));
    head.appendChild(txt);
    var cpy = el('button', 'btn soft sm draft-copy', '📋 본문 전체 복사');
    cpy.type = 'button';
    cpy.addEventListener('click', function () { copyText(t.draft, cpy); });
    head.appendChild(cpy);
    box.appendChild(head);

    var body = el('div', 'draft-body');
    t.draft.split('\n\n').forEach(function (para) {
      var p = para.trim();
      if (!p) return;
      if (heads.indexOf(p) !== -1) {
        body.appendChild(el('p', 'draft-h', p));
      } else {
        body.appendChild(el('p', 'draft-p', p.replace(/\n/g, ' ')));
      }
    });
    box.appendChild(body);
    return box;
  }

  /* ---- 자동차 · 지원금경제 카드 ---- */
  function genericCard(t, blog, idx) {
    var card = el('article', 'topic-card' + (t.heat === 'hot' ? ' hot' : '') + (t.isNew ? ' is-new' : ''));
    var top = el('div', 'topic-top');
    if (t.isNew) top.appendChild(el('span', 'badge new', '✨ NEW'));
    if (t.badge) top.appendChild(el('span', 'badge cat', t.badge));
    if (t.heat === 'hot') top.appendChild(el('span', 'badge flame', '🔥 화제'));
    var metaTxt = t.when || '';
    if (metaTxt) top.appendChild(el('span', 'topic-meta', metaTxt));
    card.appendChild(top);

    if (idx === 0 && state.topicFilter[blog] === 'all') {
      var pick = el('p', 'sec-label', '오늘의 추천');
      pick.style.margin = '10px 0 0';
      card.appendChild(pick);
    }

    card.appendChild(el('h3', 'topic-work', t.name || ''));
    if (t.what) card.appendChild(el('p', 'topic-lede', t.what));
    if (t.why) card.appendChild(el('p', 'topic-why', t.why));

    // 완성 세트 ① 바로 붙여넣는 본문 초안 — 카드 맨 위쪽에 펼친 채로 둔다
    if (typeof t.draft === 'string' && t.draft.length > 40) {
      card.appendChild(draftBlock(t));
    }

    // 완성 세트 ② 대표 썸네일(1:1) + 본문 이미지(16:9)
    if (Array.isArray(t.images) && t.images.length) {
      card.appendChild(el('p', 'sec-label', '이미지 · 직접 만든 카드'));
      var ig = el('div', 'img-grid');
      t.images.forEach(function (im) {
        if (!im || !im.src) return;
        var fig = el('figure', 'img-cell' + (im.role ? ' is-' + im.role : '') + (im.role === 'thumb' && blog === 'car' ? ' is-wide16' : ''));
        var a = el('a', 'img-link');
        a.href = im.src;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        var pic = document.createElement('img');
        pic.src = im.src;
        pic.alt = im.alt || im.label || '';
        pic.loading = 'lazy';
        a.appendChild(pic);
        fig.appendChild(a);
        if (im.label) fig.appendChild(el('figcaption', null, im.label));
        var sv = el('a', 'img-save', '이미지 저장');
        sv.href = im.src;
        sv.download = String(im.src).split('?')[0].split('/').pop();
        fig.appendChild(sv);
        ig.appendChild(fig);
      });
      card.appendChild(ig);
    }

    if (Array.isArray(t.facts) && t.facts.length) {
      card.appendChild(el('p', 'sec-label', blog === 'money' ? '대상 · 기간 · 혜택' : '핵심 숫자'));
      var dl = el('dl', 'fact-grid');
      t.facts.forEach(function (f) {
        if (!f || !f.k) return;
        var row = el('div', 'fact-row');
        row.appendChild(el('dt', null, f.k));
        row.appendChild(el('dd', null, f.v));
        dl.appendChild(row);
      });
      card.appendChild(dl);
    }

    // 완성 세트 ③ 한눈에 정리한 표
    if (t.table && Array.isArray(t.table.head) && t.table.head.length && Array.isArray(t.table.rows) && t.table.rows.length) {
      card.appendChild(el('p', 'sec-label', '한눈에 정리한 표'));
      if (t.table.placement) card.appendChild(el('p', 'tbl-place', '📌 추천 위치: ' + t.table.placement));
      if (t.table.caption) card.appendChild(el('p', 'tbl-cap', t.table.caption));
      var tw = el('div', 'tbl-wrap');
      var tb = document.createElement('table');
      tb.className = 'mini-table';
      var thead = document.createElement('thead');
      var htr = document.createElement('tr');
      t.table.head.forEach(function (h) { htr.appendChild(el('th', null, h)); });
      thead.appendChild(htr);
      tb.appendChild(thead);
      var tbody = document.createElement('tbody');
      t.table.rows.forEach(function (row) {
        var tr = document.createElement('tr');
        row.forEach(function (cell, ci) {
          tr.appendChild(el(ci === 0 ? 'th' : 'td', null, cell));
        });
        tbody.appendChild(tr);
      });
      tb.appendChild(tbody);
      tw.appendChild(tb);
      card.appendChild(tw);
      if (t.table.note) card.appendChild(el('p', 'tbl-note', t.table.note));
      var tbtn = el('button', 'btn ghost sm tbl-copy', '표 내용 복사');
      tbtn.type = 'button';
      tbtn.addEventListener('click', function () {
        var lines = [t.table.head.join('\t')];
        t.table.rows.forEach(function (row) { lines.push(row.join('\t')); });
        var plain = lines.join('\n');
        // 네이버 스마트에디터 ONE은 border·border-collapse 인라인 스타일이 없는 bare <table>을 평문으로 뭉갠다.
        // 최소 스타일만: 테두리·굵기(헤더·첫 열). font-family·font-size·color·background는 넣지 않는다(네이버 기본 글꼴·색 유지).
        var html = '<meta charset="utf-8"><table border="1" style="border-collapse:collapse;width:100%;"><thead><tr>'
          + t.table.head.map(function (h) {
              return '<th style="border:1px solid #d1d5db;padding:10px 8px;text-align:center;font-weight:700;">' + esc(h) + '</th>';
            }).join('')
          + '</tr></thead><tbody>'
          + t.table.rows.map(function (row) {
              return '<tr>' + row.map(function (cell, ci) {
                return '<td style="border:1px solid #d1d5db;padding:10px 8px;text-align:center;' + (ci === 0 ? 'font-weight:700;' : '') + '">' + esc(cell) + '</td>';
              }).join('') + '</tr>';
            }).join('')
          + '</tbody></table>';
        var done = function (ok) {
          toast(ok ? '복사했어요 · 붙여넣기 하세요' : '복사가 안 됐어요. 길게 눌러 복사해 주세요');
          if (ok) {
            var old = tbtn.textContent;
            tbtn.textContent = '복사됨 ✓';
            setTimeout(function () { tbtn.textContent = old; }, 1400);
          }
        };
        // 2차 fallback: ClipboardItem이 실패/미지원이면 숨은 div를 선택해 execCommand('copy')로 복사하되,
        // copy 이벤트에서 클립보드 데이터를 우리 html 그대로 직접 써서 페이지 CSS(배경·글꼴 크기)가 섞이지 않게 한다.
        var copyHtmlExec = function () {
          var holder = document.createElement('div');
          holder.innerHTML = html.replace(/^<meta charset="utf-8">/, '');
          holder.style.position = 'fixed';
          holder.style.left = '-9999px';
          holder.style.top = '0';
          holder.style.opacity = '0';
          holder.style.pointerEvents = 'none';
          document.body.appendChild(holder);
          var ok = false;
          var sel = window.getSelection ? window.getSelection() : null;
          var onCopy = function (e) {
            try {
              if (e.clipboardData) {
                e.clipboardData.setData('text/html', html);
                e.clipboardData.setData('text/plain', plain);
                e.preventDefault();
                ok = true;
              }
            } catch (err) {}
          };
          document.addEventListener('copy', onCopy, true);
          try {
            var range = document.createRange();
            range.selectNodeContents(holder);
            if (sel) { sel.removeAllRanges(); sel.addRange(range); }
            document.execCommand('copy');
          } catch (e) {}
          document.removeEventListener('copy', onCopy, true);
          try { if (sel) sel.removeAllRanges(); } catch (e) {}
          if (holder.parentNode) holder.parentNode.removeChild(holder);
          if (ok) done(true); else copyText(plain, tbtn);
        };
        if (navigator.clipboard && navigator.clipboard.write && window.ClipboardItem && window.isSecureContext) {
          try {
            var item = new ClipboardItem({
              'text/html': new Blob([html], { type: 'text/html' }),
              'text/plain': new Blob([plain], { type: 'text/plain' })
            });
            navigator.clipboard.write([item]).then(function () { done(true); }, copyHtmlExec);
            return;
          } catch (e) {}
        }
        copyHtmlExec();
      });
      card.appendChild(tbtn);
    }

    if (Array.isArray(t.points) && t.points.length) {
      card.appendChild(el('p', 'sec-label', '어려운 용어 없이 핵심만'));
      var ul = el('ul', 'angle-list point-list');
      t.points.forEach(function (p) {
        var li = el('li');
        li.appendChild(el('span', 'ang-i', '✔'));
        li.appendChild(el('span', null, p));
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }

    if (Array.isArray(t.jargon) && t.jargon.length) {
      var jd = document.createElement('details');
      jd.className = 'fold';
      jd.appendChild(el('summary', null, '📖 쉬운 말로: ' + t.jargon.map(function (j) { return j.t; }).join(' · ')));
      var jb = el('div', 'fold-body');
      var jl = el('dl', 'jargon-list');
      t.jargon.forEach(function (j) {
        var row = el('div', 'fact-row');
        row.appendChild(el('dt', null, j.t));
        row.appendChild(el('dd', null, j.e));
        jl.appendChild(row);
      });
      jb.appendChild(jl);
      jd.appendChild(jb);
      card.appendChild(jd);
    }

    if (Array.isArray(t.titles) && t.titles.length) {
      card.appendChild(el('p', 'sec-label', '바로 쓸 제목 ' + t.titles.length + '개'));
      var tl = el('div', 'mini-titles');
      t.titles.forEach(function (x) {
        var txt = typeof x === 'string' ? x : x.text;
        var kind = typeof x === 'string' ? 'search' : (x.kind || 'search');
        var row = copyLineSaved(txt, blog, t.name || '', kind);
        if (kind === 'homefeed' || kind === 'hook') {
          (row.querySelector('.mt-wrap') || row).appendChild(el('span', 'kind-tag', '홈판형'));
        } else {
          (row.querySelector('.mt-wrap') || row).appendChild(el('span', 'kind-tag search', '검색형'));
        }
        tl.appendChild(row);
      });
      card.appendChild(tl);
    }

    if (Array.isArray(t.links) && t.links.length) {
      card.appendChild(el('p', 'sec-label', '공식 출처만'));
      var lrow = el('div', 'link-row');
      t.links.forEach(function (l) {
        var a = el('a', 'link-pill');
        a.href = l.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.appendChild(el('span', 'lp-label', l.label));
        if (l.note) a.appendChild(el('small', null, l.note));
        lrow.appendChild(a);
      });
      card.appendChild(lrow);
    }

    if (t.note) card.appendChild(el('p', 'note-line', '⚠️ ' + t.note));

    var acts = el('div', 'topic-acts');
    if (typeof t.draft === 'string' && t.draft.length > 40) {
      var dcb = el('button', 'btn soft sm', '📋 본문 복사');
      dcb.type = 'button';
      dcb.addEventListener('click', function () { copyText(t.draft, dcb); });
      acts.appendChild(dcb);
    }
    var all = el('button', 'btn ghost sm', '제목 ' + (t.titles || []).length + '개 복사');
    all.type = 'button';
    all.addEventListener('click', function () {
      var text = (t.titles || []).map(function (x) { return typeof x === 'string' ? x : x.text; }).join('\n');
      if (!text) return;
      copyText(text, all);
    });
    var kw = el('button', 'btn soft sm', '키워드만 보기');
    kw.type = 'button';
    kw.addEventListener('click', function () {
      var q = $('topicSearch');
      q.value = (t.keywords && t.keywords[0]) || (t.name || '');
      state.topicQuery[blog] = q.value;
      saveState();
      renderTopics();
      q.focus();
      toast('이 소재 키워드로 걸렀어요');
    });
    acts.appendChild(all);
    acts.appendChild(kw);
    card.appendChild(acts);

    return card;
  }

  /* ---------------- generator ---------------- */
  function syncGenInputs() {
    var body = $('genBody');
    if (body) body.value = state.body || '';
    renderTitleTopic();
  }

  var TITLE_TOPICS = [
    { k: 'auto', t: '자동' },
    { k: 'drama', t: '📺 드라마' },
    { k: 'car', t: '🚗 자동차' },
    { k: 'money', t: '💰 지원금·경제' }
  ];

  function renderTitleTopic() {
    var box = $('titleTopic');
    if (!box) return;
    box.innerHTML = '';
    TITLE_TOPICS.forEach(function (d) {
      var b = el('button', 'chip' + (state.titleTopic === d.k ? ' on' : ''), d.t);
      b.type = 'button';
      b.setAttribute('aria-pressed', state.titleTopic === d.k ? 'true' : 'false');
      b.addEventListener('click', function () {
        state.titleTopic = d.k;
        saveState();
        renderTitleTopic();
      });
      box.appendChild(b);
    });
  }

  function primaryKeyword(raw) {
    var parts = String(raw || '').split(/[,、·\/|]+/);
    for (var i = 0; i < parts.length; i++) {
      var t = parts[i].trim();
      if (t) return t;
    }
    return '';
  }

  var TONES = [
    { k: 'all', t: '전체' },
    { k: 'curious', t: '궁금증' },
    { k: 'twist', t: '반전·해석' },
    { k: 'empathy', t: '공감·반응' },
    { k: 'clean', t: '정리' }
  ];

  function renderToneChips() {
    var box = $('toneChips');
    if (!box) return;
    box.innerHTML = '';
    TONES.forEach(function (t) {
      var b = el('button', 'chip' + (state.tone === t.k ? ' on' : ''), t.t);
      b.type = 'button';
      b.setAttribute('aria-pressed', state.tone === t.k ? 'true' : 'false');
      b.addEventListener('click', function () {
        state.tone = t.k;
        saveState();
        renderToneChips();
      });
      box.appendChild(b);
    });
  }

  /* 소재 탭 '이 작품으로 제목 뽑기'로 넘어온 한 번만 쓰는 표시 */
  var fromTopicOnce = false;

  function runTitles(skipToast) {
    var bodyEl = $('genBody');
    var body = (bodyEl ? bodyEl.value : (state.body || '')).trim();
    /* 소재 탭에서 '이 작품으로 제목 뽑기'로 넘어온 그 순간에만 작품명·키워드를 씁니다.
       본문을 붙여넣었으면 본문만 보고 뽑습니다(예전 작품명이 섞이지 않게). */
    var fromTopic = !body && fromTopicOnce && !!state.work;
    fromTopicOnce = false;
    if (!body && !fromTopic) {
      toast('본문이나 한 줄 키워드를 적어 주세요');
      if (bodyEl) bodyEl.focus();
      return;
    }
    state.body = body;
    saveState();

    if (!HF || !HF.buildSmartTitles) {
      toast('제목 엔진을 불러오지 못했어요');
      return;
    }
    var res = HF.buildSmartTitles({
      body: body,
      work: fromTopic ? state.work : '',
      keyword: fromTopic ? state.keyword : '',
      topic: state.titleTopic,
      hook: fromTopic ? state.hook : '',
      hooks: fromTopic ? state.hooks : {},
      outcome: fromTopic ? state.outcome : '',
      channel: fromTopic ? state.channel : '',
      actor: fromTopic ? state.actor : '',
      rand: Math.random
    });
    renderTitles(res);
    if (!skipToast) {
      toast(res.items.length ? '제목 ' + res.items.length + '개를 뽑았어요' : '본문을 조금 더 넣어 다시 시도해 주세요');
    }
  }

  function renderTitles(res) {
    var out = $('titleOut');
    out.innerHTML = '';
    var list = (res && res.items) || [];
    if (!list.length) {
      out.appendChild(el('div', 'empty', '제목을 못 만들었어요. 본문이나 한 줄 키워드를 넣고 다시 눌러 주세요.'));
      return;
    }

    /* 본문에서 뭐을 잡았는지 — 숫자·키워드 확인용 */
    var a = res.analysis || {};
    if ((a.keywords && a.keywords.length) || (a.numbers && a.numbers.length)) {
      var scan = el('div', 'card title-scan');
      var top = el('div', 'ts-top');
      top.appendChild(el('b', null, '📌 잡은 재료'));
      if (res.genre) top.appendChild(el('span', 'kind-tag', GENRE_LABEL[res.genre] || GENRE_LABEL.generic));
      scan.appendChild(top);
      if (a.keywords && a.keywords.length) scan.appendChild(el('p', 'ts-line', '키워드 · ' + a.keywords.slice(0, 4).join(', ')));
      if (a.numbers && a.numbers.length) {
        scan.appendChild(el('p', 'ts-line', '숫자 · ' + a.numbers.slice(0, 4).map(function (x) { return x.raw; }).join(', ')));
      }
      if (a.quotes && a.quotes.length) scan.appendChild(el('p', 'ts-line', '따옴표 훅 재료 · ' + a.quotes.length + '개'));
      out.appendChild(scan);
    }

    var groups = [
      { k: 'combo', icon: '🔥', title: '홈판+검색형', sub: '키워드 앞 + 클릭 훅' },
      { k: 'home', icon: '💜', title: '홈판형', sub: "'따옴표 훅' + 반전 마무리" }
    ];
    groups.forEach(function (g) {
      var items = list.filter(function (x) { return x.group === g.k; });
      if (!items.length) return;

      var head = el('div', 'block-title');
      head.appendChild(el('h3', null, g.icon + ' ' + g.title + ' · ' + items.length + '개'));
      head.appendChild(el('span', null, g.sub));
      out.appendChild(head);

      var basket = el('div', 't-basket');
      items.forEach(function (t) {
        var row = el('div', 't-row');
        row.appendChild(el('p', 't-text', t.text));
        var meta = el('div', 't-meta');
        meta.appendChild(el('span', 'fit ' + t.fit.cls, t.fit.label + ' · ' + t.len + '자'));
        var acts = el('div', 't-acts');
        var cp = el('button', null, '복사');
        cp.addEventListener('click', function () { copyText(t.text, cp); });
        acts.appendChild(cp);
        meta.appendChild(acts);
        row.appendChild(meta);
        basket.appendChild(row);
      });
      out.appendChild(basket);

      var all = el('button', 'btn ghost sm', g.title + ' ' + items.length + '개 복사');
      all.type = 'button';
      all.style.marginTop = '8px';
      all.addEventListener('click', function () {
        copyText(items.map(function (x) { return x.text; }).join('\n'), all);
      });
      out.appendChild(all);
    });

    var total = el('p', 'view-sub');
    total.style.margin = '14px 2px 0';
    total.textContent = '마음에 드는 것만 골라 쓰세요. 다시 누르면 다른 조합으로 15개가 나옵니다.';
    out.appendChild(total);
  }

  var GENRE_LABEL = { drama: '📺 드라마', car: '🚗 자동차', money: '💰 지원금·경제', generic: '📄 일반' };

  /* ---------------- images ---------------- */
  function currentImgQuery() {
    var typed = $('imgQuery').value.trim();
    return typed || state.imgQuery || '';
  }

  function updateImgLinks() {
    var q = currentImgQuery();
    state.imgQuery = $('imgQuery').value.trim();
    var defs = {
      home: q ? officialSearchUrl(q) : 'https://search.naver.com/search.naver?query=' + encodeURIComponent('드라마 공식 홈페이지'),
      yt: q ? youtubeUrl(q + ' 공식 클립') : 'https://www.youtube.com/results?search_query=' + encodeURIComponent('드라마 공식 클립')
    };
    Object.keys(defs).forEach(function (k) {
      var a = document.querySelector('[data-imglink="' + k + '"]');
      if (a) a.href = defs[k];
    });
    $('qPreview').textContent = q
      ? '“' + q + '” 공식 홈페이지와 공식 클립만 찾습니다 · 기사 사진은 쓰지 않아요'
      : '작품명을 적으면 아래 버튼이 그 작품의 공식 페이지만 찾아갑니다';
  }

  function renderImageChips() {
    var box = $('imgChips');
    if (!box) return;
    box.innerHTML = '';
    DATA.drama.slice(0, 8).forEach(function (t) {
      var b = el('button', 'chip', t.work);
      b.type = 'button';
      b.addEventListener('click', function () {
        $('imgQuery').value = t.work;
        updateImgLinks();
        toast(t.work + ' 검색으로 바꿨어요');
      });
      box.appendChild(b);
    });
  }

  /* ---------------- checklist ---------------- */
  function renderChecklist() {
    var box = $('checkList');
    if (!box || !HF || !HF.CHECKLIST) return;
    box.innerHTML = '';
    var total = 0, done = 0;

    HF.CHECKLIST.forEach(function (g) {
      var wrap = el('div', 'check-group');
      wrap.appendChild(el('h4', null, g.group));
      g.items.forEach(function (it) {
        total++;
        var on = !!state.checks[it.id];
        if (on) done++;
        var label = el('label', 'check-item');
        var input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = on;
        input.addEventListener('change', function () {
          state.checks[it.id] = input.checked;
          saveState();
          renderChecklist();
        });
        var boxEl = el('span', 'box', '✓');
        var cw = el('span', 'ci-wrap');
        cw.appendChild(el('span', 'ci-text', it.label));
        if (it.hint) cw.appendChild(el('span', 'ci-hint', it.hint));
        label.appendChild(input);
        label.appendChild(boxEl);
        label.appendChild(cw);
        wrap.appendChild(label);
      });
      box.appendChild(wrap);
    });

    var pct = total ? Math.round((done / total) * 100) : 0;
    $('checkCount').textContent = done + ' / ' + total + ' 완료';
    $('checkBar').style.width = pct + '%';
  }

  /* ---------------- tabs ---------------- */
  var TABS = ['topics', 'titles', 'images'];

  function setTab(name) {
    if (TABS.indexOf(name) < 0) name = 'topics';
    TABS.forEach(function (k) {
      var v = $('view-' + k);
      if (v) v.classList.toggle('active', k === name);
    });
    document.querySelectorAll('.tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === name;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', '#' + name);
    }
  }

  /* ---------------- init ---------------- */
  function init() {
    loadState();

    var now = new Date();
    $('todayLabel').textContent = now.getFullYear() + '년 ' + (now.getMonth() + 1) + '월 ' +
      now.getDate() + '일 ' + DAY_NAMES[now.getDay()] + '요일 · 3블로그 스튜디오';

    renderGoal();
    $('plusBtn').addEventListener('click', function () { bumpGoal(1); });
    $('minusBtn').addEventListener('click', function () { bumpGoal(-1); });

    document.querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () { setTab(b.getAttribute('data-tab')); });
    });

    renderBlogSwitch();
    renderTopicsMeta();
    renderTopicFilter();
    var sIn = $('topicSearch');
    if (sIn) {
      sIn.value = state.topicQuery[state.blog] || '';
      sIn.addEventListener('input', function () {
        state.topicQuery[state.blog] = this.value;
        saveState();
        renderTopics();
      });
    }
    $('refreshTopics').addEventListener('click', function () { loadTopics(true); });
    loadTopics(false);

    syncGenInputs();
    var bodyIn = $('genBody');
    if (bodyIn) {
      bodyIn.addEventListener('input', function () {
        state.body = this.value;
        fromTopicOnce = false;
        saveState();
      });
      /* PC에서 Ctrl(⌘)+Enter로도 바로 뽑기 */
      bodyIn.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runTitles(); }
      });
    }
    var runBtn = $('runTitles');
    if (runBtn) runBtn.addEventListener('click', function () { runTitles(); });

    if (state.imgQuery) $('imgQuery').value = state.imgQuery;
    $('imgQuery').addEventListener('input', updateImgLinks);
    $('imgQuery').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var q = currentImgQuery();
        if (q) window.open(officialSearchUrl(q), '_blank', 'noopener');
      }
    });
    updateImgLinks();

    renderChecklist();
    var resetBtn = $('checkReset');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      state.checks = {};
      saveState();
      renderChecklist();
      toast('체크리스트를 비웠어요');
    });

    var h = (window.location.hash || '').replace('#', '');    setTab(TABS.indexOf(h) >= 0 ? h : 'topics');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
