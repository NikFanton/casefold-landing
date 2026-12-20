(() => {
  'use strict';

  const demo = document.querySelector('[data-case-demo]');
  if (!demo) return;

  const caregiver = document.body.dataset.page === 'caregiver';
  const cases = [
    {
      title: caregiver ? 'Dad’s appointments' : 'Knee care',
      cover: 'sun',
      papers: [['Visit note', '12 Dec'], ['Care plan', '10 Dec'], ['Lab results', '18 Dec']]
    },
    caregiver ? {
      title: 'Mom’s care',
      cover: 'cobalt',
      papers: [['Visit summary', '8 Dec'], ['Care notes', '3 Dec'], ['Referral', '15 Dec']]
    } : {
      title: 'Car',
      cover: 'cobalt',
      papers: [['Repair estimate', '11 Dec'], ['Inspection', '2 Nov'], ['Service receipt', '14 Dec']]
    },
    caregiver ? {
      title: 'Prescriptions',
      cover: 'mint',
      papers: [['Visit note', '4 Dec'], ['Refill note', '5 Dec'], ['Prescription', '9 Dec']]
    } : {
      title: 'Home',
      cover: 'pink',
      papers: [['Inventory', '9 Dec'], ['Warranty', '2 Dec'], ['Lease', '10 Dec']]
    }
  ];

  const control = demo.querySelector('.case-demo-control');
  const title = demo.querySelector('.case-back b');
  const receipt = demo.querySelector('.art-confirm b');
  const destination = demo.querySelector('.art-confirm small');
  const papers = [...demo.querySelectorAll('.hero-paper')].map(paper => ({
    title: paper.querySelector('b'),
    date: paper.querySelector('small')
  }));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0;
  let timer;
  let playing = false;

  function nextCase() {
    index = (index + 1) % cases.length;
    const example = cases[index];
    demo.dataset.cover = example.cover;
    title.textContent = example.title;
    papers.forEach((paper, i) => {
      [paper.title.textContent, paper.date.textContent] = example.papers[i];
    });
    receipt.textContent = example.papers[2][0];
    destination.textContent = `In ${example.title}`;
  }

  function closeCase() {
    demo.classList.add('is-closed');
    // Swap the cover and papers once the flap has finished closing.
    timer = setTimeout(() => {
      nextCase();
      timer = setTimeout(() => {
        demo.classList.remove('is-closed');
        timer = setTimeout(closeCase, 4700);
      }, 330);
    }, 760);
  }

  function setPlaying(value) {
    clearTimeout(timer);
    playing = value;
    demo.classList.toggle('is-playing', playing);
    demo.classList.remove('is-closed');
    control.textContent = reduceMotion.matches ? 'Next case' : playing ? 'Pause animation' : 'Play animation';
    if (playing) timer = setTimeout(closeCase, 4700);
  }

  control.addEventListener('click', () => {
    if (reduceMotion.matches) nextCase();
    else setPlaying(!playing);
  });
  reduceMotion.addEventListener('change', () => setPlaying(!reduceMotion.matches));
  setPlaying(!reduceMotion.matches);
  control.hidden = false;
})();
