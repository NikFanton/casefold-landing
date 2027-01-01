// Motion of the landing pages. Scrolling is never taken over: a scene only reads how far the page has gone,
// so every scene also plays backwards. Without motion each scene stands still in its final, readable state.
(() => {
  'use strict';

  const { look, pocket, widePocket, ground, paper } = window.CASEFOLD_PAPER;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const caregiver = document.body.dataset.page === 'caregiver';

  const clamp = (v, low = 0, high = 1) => Math.min(Math.max(v, low), high);
  const lerp = (from, to, t) => from + (to - from) * t;
  // The app's own ramp (CaseParts.swift): a pure function of progress, so it plays back exactly in reverse.
  const ramp = (v, start, end) => { const t = clamp((v - start) / (end - start)); return t * t * (3 - 2 * t); };
  const place = (node, x, y, rotate = 0, scale = 1) => { node.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rotate}deg) scale(${scale})`; };

  // The page is measured once per width. While it scrolls nothing is read back from the layout, and scenes only
  // move finished layers, so a phone never has to lay out or paint again in the middle of a swipe.
  // H is the height with Safari's bars open: it does not change when the bars fold away.
  const probe = document.body.appendChild(document.createElement('div'));
  probe.style.cssText = 'position:absolute;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
  let W = 0, H = 0, isQueued = false;
  const scenes = [];
  // A scene is { node, draw(y), measure() }. `top` and `height` are its place on the page.
  function scene(one) { scenes.push(one); }
  function drawScenes() {
    isQueued = false;
    const y = scrollY;
    tint(y);
    for (const one of scenes) {
      const isNear = one.top < y + H * 1.3 && one.top + one.height > y - H * .3;
      // A scene that was left behind by a jump is drawn once more, in its final state.
      if (isNear || one.wasNear !== false) one.draw(y);
      one.wasNear = isNear;
    }
  }
  // Safari paints the strips behind its bars with the colour of the page, so the page takes the colour of the section
  // that is on the screen.
  const sections = $$('main > section');
  let shade = '';
  function tint(y) {
    const at = sections.find(node => node.pageEnd > y + H / 2) || sections.at(-1), next = at.dataset.tint;
    if (next !== shade) document.body.style.backgroundColor = shade = next;
  }
  function queue() {
    if (isQueued) return;
    isQueued = true;
    requestAnimationFrame(drawScenes);
  }
  function measureAll() {
    const w = document.documentElement.clientWidth, h = probe.offsetHeight;
    if (w !== W || h !== H) {
      W = w; H = h;
      for (const one of scenes) one.measure?.();
    }
    for (const node of sections) node.pageEnd = node.getBoundingClientRect().bottom + scrollY;
    for (const one of scenes) {
      const box = one.node.getBoundingClientRect();
      one.top = box.top + scrollY;
      one.height = box.height;
      one.wasNear = undefined;
    }
    if (!still) queue();
  }
  // How far a tall section has been scrolled while its stage stands still.
  const pinned = (one, stageHeight, y) => clamp((y - one.top) / Math.max(one.height - stageHeight, 1));
  // 0 when a place on the page reaches `from` of the screen, 1 when it reaches `to`.
  const passing = (top, y, from, to) => clamp((from - (top - y) / H) / (from - to));

  $$('[data-ground]').forEach(node => { node.innerHTML = ground(node.dataset.ground); });

  hero($('[data-hero]'));
  scan($('[data-scan]'));
  drawer();
  find($('[data-find]'));
  phones($('[data-phones]'));
  envelope($('[data-private]'));
  closing($('[data-closing]'));
  floatingButton();

  measureAll();
  new ResizeObserver(measureAll).observe(document.body);
  addEventListener('resize', measureAll);
  addEventListener('scroll', queue, { passive: true });

  // 1. Papers lie around. A tap or a throw puts one into the case, and scrolling files the rest.
  function hero(section) {
    const stage = $('.hero-stage', section), front = $('.hero-pocket', section), art = $('[data-hero-pocket]', section), copy = $('.hero-copy', section);
    const inside = caregiver
      ? [['scan', 'Chest X-ray', '8 Dec'], ['letter', 'Insurance letter', '2 Dec'], ['table', 'Lab results', '18 Dec'], ['form', 'Consent form', '20 Nov']]
      : [['receipt', 'Winter tyres', '20 Oct'], ['letter', 'Tax office letter', '4 Nov'], ['table', 'Lab results', '18 Dec'], ['form', 'Lease', '22 Dec']];
    const around = caregiver
      ? [['note', 'Visit note', '12 Dec'], ['receipt', 'Pharmacy receipt', '27 Dec'], ['plan', 'Exercises', '12 Dec'], ['letter', 'Referral', '21 Dec'], ['table', 'Blood pressure log', '29 Dec']]
      : [['receipt', 'Repair estimate', '21 Dec'], ['scan', 'Knee MRI', '18 Dec'], ['plan', 'Move-out list', '9 Dec'], ['note', 'Visit note', '29 Dec'], ['form', 'Car insurance', '2 Nov']];
    // Where loose papers lie, as parts of the stage: wide screen, then phone.
    const wide = [[.745, .2, -12], [.885, .12, 8], [.945, .36, 15], [.6, .36, 7], [.81, .46, -9]];
    const tall = [[.13, .1, -14], [.37, .42, 8], [.6, .06, -6], [.86, .36, 13], [.17, .74, 9]];
    // Slots across the mouth of the pocket, in the order papers arrive.
    const slots = [.07, .29, .62, .84, .73, .5, .94, .18, .4];

    const holder = $('[data-hero-papers]', section);
    const items = [...inside, ...around].map((data, i) => {
      const node = paper(data);
      holder.append(node);
      const isLoose = i >= inside.length;
      return { node, i, isLoose, byHand: false, isIn: !isLoose, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, wait: still ? 0 : .12 + i * .09, held: null };
    });
    let size, width, height, bottom, depth, frame = 0, last = 0, progress = 0, recoil = 0, recoilSpeed = 0, pointer = [0, 0];

    function measure() {
      const narrow = stage.clientWidth <= 860, title = $('h1', copy);
      // A longer headline or a low window gets a smaller size: the words must stay clear of the papers in the pocket.
      title.style.fontSize = '';
      width = narrow ? clamp(stage.clientWidth * .235, 82, 130) : clamp(stage.clientWidth * .108, 110, 190);
      height = width * 150 / 110;
      const full = parseFloat(getComputedStyle(title).fontSize), floor = front.offsetTop - (narrow ? Math.min(84, stage.clientHeight * .1) : height * .52);
      for (let scale = .94; scale > .5 && copy.offsetTop + copy.offsetHeight > floor; scale -= .06) title.style.fontSize = `${full * scale}px`;
      size = [stage.clientWidth, stage.clientHeight, front.offsetTop, narrow];
      bottom = copy.offsetTop + copy.offsetHeight;
      depth = front.offsetHeight * (narrow ? .08 : .3);
      stage.style.setProperty('--w', `${width}px`);
      art.innerHTML = widePocket('cobalt', size[3] ? .08 : .3);
    }

    function target(item) {
      const [w, h, lip, narrow] = size;
      if (item.isIn) {
        const at = slots[item.i], dip = depth * (1 - Math.abs(at - .5) * 2);
        const y = lip + dip - height * (narrow ? .46 : .6) + (item.i % 3) * 9;
        return [at * w - width / 2, narrow ? Math.max(y, bottom + 14) : y, (at - .5) * 16 + (item.i % 2 ? 3 : -3)];
      }
      if (narrow) {
        // On a phone the loose papers fill what is left between the words and the pocket.
        const [x, y, r] = tall[item.i - inside.length], top = bottom + 6, room = Math.max(lip - height * .62 - top, 20);
        return [x * w - width / 2, top + y * room, r];
      }
      const [x, y, r] = wide[item.i - inside.length], lean = 8 + (item.i % 3) * 7;
      return [x * w - width / 2 + pointer[0] * lean, y * h + pointer[1] * lean, r];
    }

    function settle() {
      items.forEach(item => {
        if (!item.isLoose || item.held) return;
        // The first papers leave as soon as the page moves, the last ones just before the scene ends.
        const order = item.i - inside.length, wasIn = item.isIn;
        item.isIn = item.byHand || progress > .12 + order * .13;
        if (item.isIn && !wasIn) recoilSpeed += 190;
        item.node.classList.toggle('is-in', item.isIn);
      });
    }

    // Small fixed steps, so that papers fall equally fast on a slow screen and a fast one.
    function step(now) {
      let isMoving = false;
      const end = Math.min(now - last, 1000) / 1000, steps = Math.max(Math.ceil(end / .012), 1);
      last = now;
      for (let n = 0; n < steps; n++) isMoving = advance(end / steps);
      for (const item of items) place(item.node, item.x, item.y, item.r, item.held ? 1.06 : 1);
      art.style.transform = `translateY(${recoil}px)`;
      frame = isMoving ? requestAnimationFrame(step) : 0;
    }
    function advance(dt) {
      let isMoving = false;
      for (const item of items) {
        if (item.wait > 0) { item.wait -= dt; isMoving = true; continue; }
        const [tx, ty, tr] = item.held || target(item);
        const k = item.held ? 900 : 130, c = item.held ? 52 : 17;
        item.vx += ((tx - item.x) * k - item.vx * c) * dt;
        item.vy += ((ty - item.y) * k - item.vy * c) * dt;
        item.vr += ((tr - item.r) * 110 - item.vr * 13) * dt;
        item.x += item.vx * dt; item.y += item.vy * dt; item.r += item.vr * dt;
        if (Math.abs(item.vx) + Math.abs(item.vy) + Math.abs(item.vr) > .6 || Math.abs(tx - item.x) + Math.abs(ty - item.y) > .3) isMoving = true;
      }
      // The pocket gives a little under every paper that lands in it.
      recoilSpeed += (-recoil * 420 - recoilSpeed * 20) * dt;
      recoil += recoilSpeed * dt;
      return isMoving || Math.abs(recoil) + Math.abs(recoilSpeed) > .1;
    }
    function wake() {
      if (frame) return;
      if (still) {
        for (const item of items) { [item.x, item.y, item.r] = item.held || target(item); place(item.node, item.x, item.y, item.r); }
        return;
      }
      last = performance.now();
      frame = requestAnimationFrame(step);
    }

    measure();
    for (const item of items) {
      const [x, y, r] = target(item);
      // On a phone papers slide in from the sides, so that they never fly over the headline.
      if (still) [item.x, item.y, item.r] = [x, y, r];
      else if (size[3]) [item.x, item.y, item.r] = [x + width / 2 < size[0] / 2 ? -width * 1.6 : size[0] + width * .6, y + 30, r + (item.i % 2 ? 40 : -40)];
      else [item.x, item.y, item.r] = [x + (item.i % 2 ? 90 : -90), -height * 1.6, r + (item.i % 2 ? 50 : -50)];
      place(item.node, item.x, item.y, item.r);
      item.node.classList.toggle('is-in', item.isIn);
    }
    settle();
    wake();

    for (const item of items.filter(i => i.isLoose)) {
      const { node } = item;
      let from = null, moved = 0;
      node.addEventListener('pointerdown', event => {
        if (event.button) return;
        const box = stage.getBoundingClientRect();
        from = [event.clientX - box.left - item.x, event.clientY - box.top - item.y, event.clientX];
        item.held = [item.x, item.y, item.r];
        moved = 0;
        node.setPointerCapture(event.pointerId);
        node.classList.add('is-held');
        node.classList.remove('is-in');
        wake();
      });
      node.addEventListener('pointermove', event => {
        if (!from) {
          // A paper leans away from the cursor.
          if (!item.isIn && event.pointerType === 'mouse') { item.vr += event.movementX * .9; wake(); }
          return;
        }
        const box = stage.getBoundingClientRect();
        moved += Math.abs(event.movementX) + Math.abs(event.movementY);
        item.held = [event.clientX - box.left - from[0], event.clientY - box.top - from[1], clamp((event.clientX - from[2]) * .25, -24, 24)];
        from[2] = lerp(from[2], event.clientX, .15);
        wake();
      });
      const drop = event => {
        if (!from) return;
        from = null;
        // A tap is enough: on a phone a paper cannot be dragged down without scrolling the page.
        const isTap = event.type === 'pointerup' && moved < 8;
        // A throw counts: where the paper would be a moment later decides.
        const lands = isTap ? !item.byHand : item.y + height * .8 + item.vy * .18 > size[2];
        item.held = null;
        item.byHand = lands;
        if (!lands) item.isIn = false;
        node.classList.remove('is-held');
        settle();
        wake();
      };
      node.addEventListener('pointerup', drop);
      node.addEventListener('pointercancel', drop);
    }

    if (!still && matchMedia('(hover: hover)').matches) {
      stage.addEventListener('pointermove', event => {
        pointer = [event.clientX / innerWidth - .5, event.clientY / innerHeight - .5];
        wake();
      }, { passive: true });
    }
    const one = { node: section, measure() { measure(); wake(); }, draw(y) {
      const next = still ? 0 : pinned(one, size[1], y);
      if (next === progress) return;
      progress = next;
      settle();
      wake();
    } };
    scene(one);
  }

  // 2. The same paper is framed, read and put away.
  function scan(section) {
    const stage = $('.scan-stage', section), art = $('[data-scan-art]', section), sheet = $('[data-sheet]', section), frame = $('[data-frame]', section), corners = [...frame.children];
    const fill = $('[data-scan-fill]', section), beam = $('[data-beam]', section), holder = $('[data-scan-case]', section), ask = $('[data-ask]', section);
    const beats = $$('[data-beat]', section), marks = $$('[data-mark]', section), button = $('[data-ask-button]', section);

    const tags = marks.map(mark => {
      const tag = document.createElement('span');
      tag.textContent = mark.textContent;
      $('[data-tags]', section).append(tag);
      return tag;
    });
    const fan = (caregiver ? [['scan', 'ECG', '2 Nov'], ['note', 'Visit note', '8 Dec']] : [['receipt', 'Winter tyres', '20 Oct'], ['form', 'Car insurance', '2 Nov']]).map(paper);
    // Two layers that move as one: the sheet slides in between the back of the case and its pocket.
    holder.innerHTML = '<div class="back"></div>';
    holder.append(...fan);
    const lid = document.createElement('div');
    lid.className = 'scan-case is-lid';
    lid.innerHTML = `<div class="front">${pocket('cobalt', caregiver ? 'envelope' : 'sash')}</div><div class="name"></div>`;
    $('.name', lid).textContent = $('b', ask).textContent;
    sheet.after(lid);

    let m;
    const upright = matchMedia('(max-width: 860px) and (orientation: portrait)');
    function measure() {
      const w = art.clientWidth, h = art.clientHeight, narrow = upright.matches, flat = still;
      const copyEnd = flat ? 0 : narrow ? Math.max(...beats.map(b => b.offsetHeight)) + $('.scan-copy', section).offsetTop + 22 : 0;
      const sheetW = narrow ? Math.min(w * .8, (h - copyEnd - 26) / 1.36, 460) : Math.min(w * .32, h * .74 / 1.36, 520);
      const caseW = narrow ? Math.min(w * .88, 480, (h - copyEnd) * .46 / .62) : Math.min(w * .42, h * .85, 640);
      section.style.setProperty('--sw', `${sheetW}px`);
      section.style.setProperty('--cw', `${caseW}px`);
      holder.style.setProperty('--w', `${caseW * .31}px`);
      const sheetH = sheetW * 1.36, cx = flat || narrow ? w / 2 : w * .655;
      const cy = narrow ? copyEnd + sheetH / 2 : h / 2;
      m = { w, h, narrow, sheetW, sheetH, caseW, caseH: caseW * .62, cx, cy, caseY: narrow ? h - caseW * .62 - 92 : h * .4, stageH: stage.clientHeight };
      // Put away, the sheet hangs over the case. On a phone it has to fit under the words.
      m.hang = narrow ? copyEnd + sheetH * .19 : m.caseY - sheetH * .22;
      m.hangScale = narrow ? .36 : .5;
      m.tagsY = narrow ? cy + sheetH / 2 - 6 : 0;
      m.tags = tags.map(t => [t.offsetWidth, t.offsetHeight]);
      m.marks = marks.map(mark => {
        let x = 0, y = 0;
        for (let n = mark; n && n !== sheet; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
        return [x, y, (y + mark.offsetHeight) / sheetH];
      });
      m.tagsY -= m.tags.reduce((sum, tag) => sum + tag[1] + 6, 0);
      m.ask = [ask.offsetWidth, ask.offsetHeight];
    }

    function draw(p) {
      const { narrow, sheetW, sheetH, caseW, caseH, cx, cy, caseY } = m;
      const aim = ramp(p, .02, .2), read = clamp((p - .25) / .25), file = ramp(p, .6, .7), away = ramp(p, .77, .9);

      // Framing: the paper lies crooked on the table until the corners take hold of it.
      const small = caseW * .31 / sheetW, slotX = cx, slotY = caseY + caseH * .28;
      const scale = lerp(lerp(.86, 1, aim), lerp(m.hangScale, small, away), file);
      const y = lerp(lerp(cy + 24 * (1 - aim), m.hang, file), slotY, away);
      const tilt = lerp(-17, 0, aim) + 3 * file;
      sheet.style.transform = `translate3d(${lerp(cx, slotX, file) - sheetW / 2}px, ${y - sheetH / 2}px, 0) perspective(1100px) rotateX(${lerp(42, 0, aim)}deg) rotate(${tilt}deg) scale(${scale})`;

      // Four corners that never change their size: only their places move.
      const spread = lerp(1, 1.08, ramp(p, .52, .58)), fw = sheetW * lerp(1.3, 1.07, aim) * spread / 2, fh = sheetH * lerp(.95, 1.06, aim) * spread / 2;
      corners.forEach((corner, i) => place(corner, cx + (i === 1 || i === 2 ? fw - 46 : -fw), cy + (i > 1 ? fh - 46 : -fh)));
      frame.style.opacity = 1 - ramp(p, .52, .58);

      // Reading: words light up as the beam passes them, then step out of the page.
      beam.style.transform = `translate3d(0, ${read * sheetH}px, 0)`;
      beam.style.opacity = read > 0 && read < 1 ? 1 : 0;
      marks.forEach((mark, i) => {
        const [mx, my, at] = m.marks[i];
        mark.classList.toggle('is-read', read >= at);
        const out = ramp(p, .27 + at * .22, .36 + at * .22), gone = ramp(p, .59 + i * .008, .66 + i * .008);
        const fromX = cx - sheetW / 2 + mx, fromY = cy - sheetH / 2 + my;
        const toX = narrow ? cx - m.tags[i][0] / 2 + (i % 2 ? 14 : -14) : Math.min(cx + sheetW / 2 - 26 + (i % 2) * 20, m.w - m.tags[i][0] - 16);
        const toY = narrow ? m.tagsY + i * (m.tags[i][1] + 6) : cy - sheetH * .36 + i * sheetH * .21;
        place(tags[i], lerp(lerp(fromX, toX, out), cx - m.tags[i][0] / 2, gone), lerp(lerp(fromY, toY, out), y, gone), lerp(0, (i % 2 ? 2.5 : -2) * out, 1 - gone), lerp(lerp(.8, 1, out), .3, gone));
        tags[i].style.opacity = ramp(out, 0, .25) * (1 - ramp(gone, .5, 1));
      });

      // Filing: the colour of the case unfolds from below and the case comes up with it.
      fill.style.transform = `translate3d(0, ${lerp(m.stageH * 1.01, -m.stageH * .3, ramp(p, .58, .72))}px, 0)`;
      section.classList.toggle('is-filed', p > .74);
      const up = ramp(p, .63, .76), dip = Math.sin(clamp((p - .87) / .07) * Math.PI) * 10;
      for (const layer of [holder, lid]) place(layer, cx - caseW / 2, lerp(m.h * 1.1, caseY, up) + dip);
      fan.forEach((node, i) => place(node, caseW * (i ? .63 : .06), caseH * lerp(.5, .015 + i * .03, ramp(p, .68, .78)), i ? 7 : -6));
      const asked = ramp(p, .7, .75) * (1 - ramp(p, .84, .88)), isAdded = p > .785;
      place(ask, cx - m.ask[0] / 2, caseY + caseH + (narrow ? 18 : 34), 0, lerp(.7, 1, asked));
      ask.style.opacity = asked;
      ask.classList.toggle('is-added', isAdded);
      button.textContent = isAdded ? 'Added' : 'Add';

      if (still) return;
      const ends = [.235, .575, 2];
      beats.forEach((beat, i) => {
        const shown = (i ? ramp(p, ends[i - 1], ends[i - 1] + .045) : 1) * (1 - ramp(p, ends[i] - .03, ends[i]));
        beat.style.opacity = shown;
        beat.style.visibility = shown ? 'visible' : 'hidden';
        beat.style.transform = `translateY(calc(${narrow ? '0%' : '-50%'} + ${lerp(36, 0, i ? ramp(p, ends[i - 1], ends[i - 1] + .06) : 1)}px))`;
      });
    }

    let at = -1;
    const one = { node: section, measure() { measure(); at = -1; if (still) draw(.56); }, draw(y) {
      const p = pinned(one, m.stageH, y);
      if (p === at) return;
      at = p;
      draw(p);
    } };
    scene(one);
  }

  // 3. Cases slide over each other like folders in a drawer.
  function drawer() {
    const papers = caregiver ? [
      [['letter', 'Referral', '21 Dec'], ['table', 'Lab results', '18 Dec'], ['scan', 'ECG', '2 Nov']],
      [['scan', 'Knee MRI', '8 Oct'], ['plan', 'Exercises', '12 Oct'], ['note', 'Surgeon’s note', '20 Oct']],
      [['form', 'Prescription', '9 Dec'], ['receipt', 'Pharmacy', '9 Dec'], ['note', 'Refill note', '5 Dec']],
      [['form', 'Policy', '1 Mar'], ['letter', 'Claim reply', '14 Nov'], ['receipt', 'Invoice', '2 Nov']],
      [['letter', 'Lease', '10 Jan'], ['table', 'Water bill', '27 Dec'], ['form', 'Boiler warranty', '4 Sep']]
    ] : [
      [['letter', 'Referral', '1 Dec'], ['scan', 'Knee MRI', '18 Dec'], ['plan', 'Exercises', '12 Dec']],
      [['receipt', 'Brake pads', '28 Dec'], ['table', 'Repair estimate', '21 Dec'], ['form', 'Insurance', '2 Nov']],
      [['letter', 'Lease', '22 Dec'], ['receipt', 'Deposit receipt', '22 Dec'], ['plan', 'Inventory', '21 Dec']],
      [['table', 'Income statement', '8 Dec'], ['receipt', 'Donations', '30 Nov'], ['letter', 'Tax office', '4 Nov']],
      [['receipt', 'Flight tickets', '11 Dec'], ['form', 'Booking', '10 Dec'], ['letter', 'Travel insurance', '9 Dec']]
    ];
    const folders = $('.folders'), stage = $('.folder-stage'), all = $$('[data-folder]');
    all.forEach((folder, i) => {
      const [cover, fold] = folder.dataset.folder.split(' '), c = look(cover);
      folder.style.setProperty('--base', c.base);
      folder.style.setProperty('--on-cover', c.ink);
      const page = document.createElement('div'), fan = document.createElement('div'), front = document.createElement('div'), note = $('p', folder);
      page.className = 'folder-page';
      fan.className = 'folder-fan';
      front.className = 'folder-pocket';
      fan.setAttribute('aria-hidden', 'true');
      front.innerHTML = pocket(cover, fold);
      const nodes = papers[i].map(paper);
      fan.append(...nodes);
      page.append(fan, front);
      folder.append(page);
      const one = { node: folders };
      let w = 0, h = 0, tab = 0;
      const pose = p => nodes.forEach((node, n) => {
        const side = n - 1, t = ramp(p, n * .12, .7 + n * .12);
        place(node, side * w * lerp(.3, W > 860 ? 1.04 : .7, t), lerp(w * 1.25, side ? 8 : -10, t), lerp(side * -14, [-7, 2, 8][n], t));
      });
      one.measure = () => {
        h = page.offsetHeight;
        w = W > 860 ? Math.min(W * .2, h * .44) : Math.min(W * .36, h * .36);
        folder.style.setProperty('--w', `${w}px`);
        folder.style.setProperty('--ph', `${clamp(W * .2, 120, h * .36)}px`);
        tab = (stage.offsetHeight - 12 - h) / (all.length - 1);
        if (still) pose(1);
      };
      // A folder waits a page below the one before it, then comes up and leaves only its edge in sight.
      const rest = (n, gone) => Math.max(n * h - gone, n * tab) + 12;
      one.draw = y => {
        const gone = clamp(y - one.top, 0, (all.length - 1) * (h - tab)), at = rest(i, gone);
        place(folder, 0, at);
        pose(passing(one.top + i * h, y, 1, .36));
        if (all[i + 1]) note.style.opacity = ramp((rest(i + 1, gone) - at) / h, .22, .5);
      };
      scene(one);
    });
  }

  // 4. A real search over invented pages. It types by itself until the visitor takes over.
  function find(section) {
    const row = $('[data-find-row]', section), input = $('[data-find-input]', section), count = $('[data-find-count]', section), words = $('[data-find-words]', section);
    const docs = caregiver ? [
      ['Visit note', '8 December 2026', 'Blood pressure is stable. Keep taking the same dose in the morning. Next visit in three months.', '#5B78F0'],
      ['Cardiology referral', '21 December 2026', 'Please bring the last ECG and a list of current medication. Appointment on 15 January, room 12.', '#8FA3F5'],
      ['Claim reply', '14 November 2026', 'We have approved your claim. The refund will arrive within ten working days.', '#FFC42E'],
      ['Boiler warranty', '4 September 2026', 'Covers parts and labor for five years. Call the service team before opening the boiler.', '#6DBB8A'],
      ['Discharge summary', '20 October 2026', 'Walk every day, avoid stairs for two weeks. Call the clinic if the swelling returns.', '#FFB0C0'],
      ['Pharmacy receipt', '27 December 2026', 'Two boxes, 30 tablets each. Keep this receipt for the insurance refund.', '#C39A63'],
      ['Care plan', '3 December 2026', 'Exercises in the morning and in the evening. A nurse comes on Tuesdays.', '#6DBB8A']
    ] : [
      ['Repair estimate', '21 December 2026', 'Front brake pads and discs, two hours of labor. Please pay by 15 January.', '#C39A63'],
      ['Lease', '22 December 2026', 'The deposit equals one month of rent and is returned within 14 days after you move out.', '#8FA3F5'],
      ['Dishwasher warranty', '19 November 2026', 'Covers parts and labor for two years. Keep the receipt together with this page.', '#6DBB8A'],
      ['Visit note', '29 December 2026', 'No surgery needed. Careful on stairs, exercises every morning. Come back on 15 January.', '#5B78F0'],
      ['Travel insurance', '9 December 2026', 'Valid in May 2027. Call the number below before you pay a hospital abroad.', '#FFC42E'],
      ['Deposit receipt', '22 December 2026', 'Received one month of rent as a deposit for the flat on Mill Street.', '#C39A63'],
      ['Winter inspection', '2 November 2026', 'Brakes worn, replace before spring. Tyres and battery are fine.', '#FFB0C0']
    ];
    const queries = caregiver ? ['refund', '15 January', 'stairs'] : ['deposit', '15 January', 'brake'];

    const pages = docs.map(([title, date, text, accent]) => {
      const page = document.createElement('article');
      page.className = 'text-page';
      page.style.setProperty('--accent', accent);
      const parts = ['b', 'small', 'p'].map(tag => page.appendChild(document.createElement(tag)));
      // The text is there from the start, so that the first measure sees the real height of a page.
      parts.forEach((part, i) => { part.textContent = [title, date, text][i]; });
      const wrap = document.createElement('div');
      wrap.className = 'text-wrap';
      wrap.append(page);
      row.append(wrap);
      return { page, wrap, parts, texts: [title, date, text] };
    });

    function highlight(node, text, query) {
      const at = query ? text.toLowerCase().indexOf(query) : -1, now = at < 0 ? '' : query;
      // A page is written again only when its highlighted words change.
      if (node.shown === now) return at >= 0;
      node.shown = now;
      node.textContent = at < 0 ? text : '';
      if (at < 0) return false;
      const mark = document.createElement('mark');
      mark.textContent = text.slice(at, at + query.length);
      node.append(text.slice(0, at), mark, text.slice(at + query.length));
      return true;
    }

    const box = {};
    function measure() {
      box.isColumn = W <= 720;
      box.w = row.clientWidth;
      box.h = row.clientHeight;
      box.pageW = pages[0].page.offsetWidth;
      // In a column every paper shows its text down to the last line, so the longest one decides.
      box.pageH = box.isColumn ? Math.max(...pages.map(p => p.parts[2].offsetTop + p.parts[2].offsetHeight)) + 12 : pages[0].page.offsetHeight;
      layout();
    }
    function layout() {
      const typed = input.value.trim().toLowerCase(), query = typed.length > 1 ? typed : '', found = pages.map(p => p.parts.map((part, i) => highlight(part, p.texts[i], query)).some(Boolean));
      const total = found.filter(Boolean).length, { w, h, pageW, pageH, isColumn } = box, side = Math.max(w * .05, 20);
      let hit = 0, miss = 0;
      pages.forEach((p, i) => {
        const isHit = query && found[i];
        let x, y, r;
        if (isColumn) {
          // On a phone the papers lie under each other. Found ones come up and can be read whole, the others slip down.
          x = side;
          r = (i % 2 ? .8 : -.8);
          y = isHit ? hit * Math.min(pageH + 12, (h - pageH) / Math.max(total - 1, 1)) : query ? h - 46 + miss * 5 : i * (h - pageH * .8) / (pages.length - 1);
        } else {
          // Found pages come forward and stand side by side, the others stay in the stack behind them.
          x = side + i * (w - side * 2 - pageW) / (pages.length - 1);
          y = pageH * (query ? .62 : .34 + Math.abs(i - 3) * .02);
          r = (i - 3) * 2.2;
          if (isHit) {
            const at = hit - (total - 1) / 2;
            x = w / 2 - pageW / 2 + at * Math.min(pageW * 1.06, total > 1 ? (w - side * 2 - pageW) / (total - 1) : 0);
            y = pageH * -.09;
            r = at * 3;
          }
        }
        if (isHit) hit += 1; else miss += 1;
        p.wrap.style.zIndex = isHit ? 20 + hit : i;
        place(p.wrap, x, y, r);
      });
      count.textContent = query ? (total === 1 ? '1 page' : `${total} pages`) : '';
      $$('button', words).forEach(b => b.setAttribute('aria-pressed', b.textContent.toLowerCase() === query));
    }

    let isTaken = false, timer = 0;
    const take = () => { isTaken = true; clearTimeout(timer); count.setAttribute('aria-live', 'polite'); };
    for (const query of queries) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = query;
      button.addEventListener('click', () => { take(); input.value = query; layout(); });
      words.append(button);
    }
    input.addEventListener('input', () => { take(); layout(); });
    input.addEventListener('focus', () => { if (!isTaken) { take(); input.value = ''; layout(); } });
    scene({ node: section, measure, draw() {} });
    if (still) { input.value = queries[0]; return; }

    function type(index, length) {
      if (isTaken) return;
      const query = queries[index];
      input.value = query.slice(0, length);
      layout();
      if (length < query.length) timer = setTimeout(type, 95, index, length + 1);
      else if (index + 1 < queries.length) timer = setTimeout(type, 2600, index + 1, 1);
    }
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      timer = setTimeout(type, 350, 0, 1);
    }, { threshold: .2 });
    seen.observe(row);
  }

  // 5. Three screens come up at different speeds.
  function phones(section) {
    if (still) return;
    const row = $('.phones-row', section);
    const shots = $$('img', row), rise = [240, 90, 340];
    let offset = 0;
    // On a phone the screens lie in a row that is swiped by hand, so they stay where they are.
    const one = { node: section, measure() { offset = row.getBoundingClientRect().top - section.getBoundingClientRect().top; if (W <= 860) shots.forEach(shot => { shot.style.transform = ''; }); }, draw(y) {
      if (W <= 860) return;
      const p = ramp(passing(one.top + offset, y, 1.05, .25), 0, 1);
      shots.forEach((shot, i) => place(shot, 0, (1 - p) * rise[i]));
    } };
    scene(one);
  }

  // 6. The page goes in, the flap comes down, the lock snaps. The same scene as in the app's first launch.
  function envelope(section) {
    const node = $('[data-letter]', section), page = paper(['note', caregiver ? 'Dad’s visit note' : 'Visit note', '29 December 2026']);
    const c = look('pink');
    node.innerHTML = `<div class="flap-back"></div><div class="inside"></div><div class="front">${pocket('pink', 'envelope')}</div>` +
      '<div class="flap-shadow"></div><div class="flap"></div><div class="lock"><svg viewBox="0 0 24 24"><path class="bow" d="M7 11V7.5a5 5 0 0 1 10 0V11" fill="none" stroke-width="2.6"/><rect x="4" y="10.5" width="16" height="11.5" rx="3"/></svg></div>';
    $('.lock svg', node).style.cssText = `fill:${c.shade};stroke:${c.shade};`;
    $('.lock rect', node).style.stroke = 'none';
    $('.inside', node).after(page);
    const [up, down, shade] = ['.flap-back', '.flap', '.flap-shadow'].map(s => $(s, node));
    let height = 0, offset = 0;
    const draw = p => {
      const drop = ramp(p, 0, .5), lid = ramp(p, .46, .86), turn = -Math.cos(Math.PI * lid);
      place(page, 0, lerp(-height * .56, 0, drop), lerp(-4, 0, drop));
      up.style.transform = `scaleY(${Math.min(turn, 0)})`;
      down.style.transform = `scaleY(${Math.max(turn, 0)})`;
      shade.style.transform = `scaleY(${Math.max(turn, 0)})`;
      node.classList.toggle('is-shut', lid > .97);
    };
    const one = { node: section, measure() {
      height = node.offsetHeight;
      offset = node.getBoundingClientRect().top - section.getBoundingClientRect().top;
      if (still) draw(1);
    }, draw(y) { draw(passing(one.top + offset, y, .8, .3)); } };
    scene(one);
  }

  // 7. After a sign-up the visitor's own paper is stamped and goes into the case.
  function closing(section) {
    const card = $('[data-card]', section), success = $('[data-success]', section);
    $('[data-card-pocket]', section).innerHTML = widePocket('cobalt', .5);
    new MutationObserver(() => card.classList.toggle('is-sent', !success.hidden)).observe(success, { attributes: true, attributeFilter: ['hidden'] });
  }

  // The button stays away from both forms and from the scanning scene, which has a button of its own.
  function floatingButton() {
    const button = $('[data-float-cta]'), busy = new Map([[$('[data-hero]'), true], [$('[data-scan]'), false], [$('[data-closing]'), false]]);
    const watch = new IntersectionObserver(entries => {
      for (const entry of entries) busy.set(entry.target, entry.isIntersecting);
      button.classList.toggle('is-on', ![...busy.values()].some(Boolean));
    });
    for (const node of busy.keys()) watch.observe(node);
    // Straight to the form, ready to type: no ride past every scene on the way.
    button.addEventListener('click', event => {
      const form = $('[data-closing] form');
      if (form.hidden) return;
      event.preventDefault();
      $('[data-card]').scrollIntoView({ block: 'center' });
      form.elements.email.focus({ preventScroll: true });
    });
  }
})();
