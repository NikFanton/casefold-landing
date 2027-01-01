// Draws the paper world of Casefold: covers, folds and sheets.
// Colours, folds and page drawings are the app's own (FoldPrototype: Covers.swift, Samples.swift).
(() => {
  'use strict';

  const covers = {
    sun: ['#FFC93D', '#F0AE14', '#2B2000'],
    pink: ['#FFA3B5', '#F2869C', '#3A0C18'],
    sky: ['#8FCEF2', '#69B4E0', '#08283B'],
    mint: ['#A5DDB5', '#80C796', '#0B3019'],
    kraft: ['#D3B48A', '#BC9A6C', '#2B1D0A'],
    cobalt: ['#3350CC', '#263DA3', '#FFFFFF'],
    berry: ['#8C2C55', '#701F42', '#FFFFFF'],
    graphite: ['#3D3A48', '#2C2A35', '#FFFFFF']
  };

  const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, amount) => {
    const to = channels(b);
    return `rgb(${channels(a).map((v, i) => Math.round(v + (to[i] - v) * amount)).join(' ')})`;
  };

  function look(name) {
    const [base, shade, ink] = covers[name];
    const dark = ink === '#FFFFFF';
    return {
      base, shade, ink, dark,
      middle: mix(base, '#FFFFFF', .08),
      light: mix(base, '#FFFFFF', .28),
      back: mix(base, '#FFFFFF', .7),
      sheetMiddle: mix(base, '#FFFFFF', .05),
      sheetLight: mix(base, '#FFFFFF', dark ? .12 : .28),
      sheetShade: mix(base, shade, .85)
    };
  }

  const repeat = (count, width, path) => Array.from({ length: count }, (_, i) => path(i * width)).join('');
  const third = 350 / 3;

  // Every pocket is drawn in a 350 × 124 box.
  const folds = {
    envelope: [['M0 6L196 70L0 124Z', 'light'], ['M350 6L154 70L350 124Z', 'shade'], ['M0 124L175 46L350 124Z', 'middle']],
    pleats: [
      [repeat(5, 70, x => `M${x} 38L${x + 35} 20V124H${x}Z`), 'light'],
      [repeat(5, 70, x => `M${x + 35} 20L${x + 70} 38V124H${x + 35}Z`), 'shade']
    ],
    sash: [['M0 72L350 12V124H0Z', 'light'], ['M190 124L350 52V124Z', 'shade'], ['M0 72L350 12V36L0 96Z', 'back']],
    corner: [['M0 30H236L350 102V124H0Z', 'light'], ['M226 30H236L278 124H254Z', 'shade'], ['M236 30L350 102L278 124Z', 'back']],
    diamonds: [
      ['M0 30H350V124H0Z', 'middle'],
      [repeat(3, third, x => `M${x} 30H${x + third}L${x + third / 2} 77Z`), 'light'],
      [repeat(3, third, x => `M${x + third} 30V124L${x + third / 2} 77Z`), 'shade'],
      [repeat(3, third, x => `M${x} 30V124L${x + third / 2} 77Z`), 'back']
    ],
    roof: [['M0 52L175 12L350 52V88L175 48L0 88Z', 'light'], ['M0 88L175 48L350 88V124H0Z', 'shade'], ['M0 124L175 84L350 124Z', 'middle']]
  };
  const shadows = {
    envelope: 'M0 0L175 54L350 0V124H0Z',
    pleats: 'M0 30L35 12L70 30L105 12L140 30L175 12L210 30L245 12L280 30L315 12L350 30V124H0Z',
    sash: 'M0 64L350 4V124H0Z',
    corner: 'M0 22H238L350 94V124H0Z',
    diamonds: 'M0 22H350V124H0Z',
    roof: 'M0 44L175 4L350 44V124H0Z'
  };

  function svg(box, parts, className) {
    return `<svg class="${className}" viewBox="${box}" preserveAspectRatio="none" aria-hidden="true">` +
      parts.map(([d, fill, opacity]) => `<path d="${d}" fill="${fill}"${opacity ? ` fill-opacity="${opacity}"` : ''}/>`).join('') + '</svg>';
  }

  function pocket(cover, fold) {
    const c = look(cover);
    return svg('0 0 350 124', [[shadows[fold], '#1D1B24', .16], ...folds[fold].map(([d, tone]) => [d, c[tone]])], 'pocket');
  }

  // A wide, shallow envelope: `dip` is how deep the middle of its mouth goes, in parts of the height.
  function widePocket(cover, dip) {
    const c = look(cover), d = 124 * dip;
    return svg('0 0 350 124', [
      [`M0 0L175 ${d}L350 0V124H0Z`, '#1D1B24', .18],
      [`M0 5L190 ${d + 12}L0 124Z`, c.light],
      [`M350 5L160 ${d + 12}L350 124Z`, c.shade],
      [`M0 124L175 ${d - 4}L350 124Z`, c.middle]
    ], 'pocket');
  }

  // The same envelope over a whole section, as on an open case in the app.
  function ground(cover) {
    const c = look(cover);
    return svg('0 0 100 100', [
      ['M0 0H100V100H0Z', c.sheetMiddle],
      ['M0 0L53 41L0 100Z', c.sheetLight],
      ['M100 0L47 41L100 100Z', c.sheetShade],
      ['M0 100L50 36L100 100Z', c.sheetMiddle]
    ], 'ground-art');
  }

  const pages = {
    note: { lines: 'M10 12H84M10 24H90M10 36H72M10 48H88M10 60H56', strokes: 'M54 86c5-15 11-15 8-2 6-14 11-9 8 2 5-9 9-7 18-6', accent: '#5B78F0' },
    scan: { lines: '', strokes: 'M50 16V38M50 64V86M34 42c9 9 23 9 32 0M34 60c9-9 23-9 32 0', fill: 'M10 8H90V94H10Z', tint: '#2B3244', stroke: '#C9D6EA', accent: '#2B3244' },
    plan: { lines: 'M28 14H84M28 34H72M28 54H88M28 74H66', strokes: 'M11 14l3 4 6-8M11 34l3 4 6-8', fill: 'M10 49h10v10h-10ZM10 69h10v10h-10Z', tint: '#6DBB8A', accent: '#6DBB8A' },
    table: { lines: 'M10 12H90M10 28H90M10 44H90M10 60H90M10 76H90', strokes: 'M12 20H40M64 20H80M12 36H46M64 36H74M12 52H36M64 52H84M12 68H44M64 68H76', accent: '#FFB0C0' },
    form: { lines: 'M10 42H50M58 42H90M10 58H50M58 58H90M10 74H90', strokes: 'M10 88H38', fill: 'M10 10H90V28H10Z', tint: '#FFC42E', accent: '#FFC42E' },
    letter: { lines: 'M10 36H88M10 48H90M10 60H80M10 72H86M10 84H44', strokes: '', fill: 'M10 10H36V22H10Z', tint: '#8FA3F5', accent: '#8FA3F5' },
    receipt: { lines: 'M10 12H50M74 12H90M10 26H56M74 26H90M10 40H44M74 40H90M10 54H52M74 54H90', strokes: 'M10 74H42M66 74H90', accent: '#C39A63' }
  };

  function paper([kind, title, date]) {
    const art = pages[kind], node = document.createElement('div');
    node.className = 'paper';
    node.style.setProperty('--accent', art.accent);
    const name = document.createElement('b'), day = document.createElement('small');
    name.textContent = title;
    day.textContent = date;
    // A flat shadow instead of a blurred one: it is part of the drawn sheet and costs nothing while the sheet moves.
    node.append(document.createElement('i'), name, day);
    node.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${art.fill || ''}" fill="${art.tint || 'none'}"/>` +
      `<path class="lines" d="${art.lines}"/><path class="strokes" d="${art.strokes}" stroke="${art.stroke || '#1D1B24'}"/></svg>`);
    return node;
  }

  window.CASEFOLD_PAPER = Object.freeze({ look, pocket, widePocket, ground, paper });
})();
