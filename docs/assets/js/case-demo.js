(() => {
  'use strict';

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function startInView(element, start) {
    if (typeof IntersectionObserver === 'undefined') {
      if (!reduceMotion.matches) start();
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .35) return;
      observer.disconnect();
      if (!reduceMotion.matches) start();
    }, { threshold: .35 });
    observer.observe(element);
  }

  const video = document.querySelector('video[data-autoplay]');
  if (video) {
    startInView(video, () => {
      if (video.paused && !video.ended) {
        video.play().catch(() => {
          // The native controls remain available if autoplay is blocked.
        });
      }
    });
  }

  const demo = document.querySelector('[data-case-demo]');
  if (!demo) return;

  const caregiver = document.body.dataset.page === 'caregiver';
  const nextCases = [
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

  const title = demo.querySelector('.case-back b');
  const receipt = demo.querySelector('.art-confirm b');
  const destination = demo.querySelector('.art-confirm small');
  const papers = [...demo.querySelectorAll('.hero-paper')].map(paper => ({
    title: paper.querySelector('b'),
    date: paper.querySelector('small')
  }));
  function showCase(example) {
    demo.dataset.cover = example.cover;
    title.textContent = example.title;
    papers.forEach((paper, i) => {
      [paper.title.textContent, paper.date.textContent] = example.papers[i];
    });
    receipt.textContent = example.papers[2][0];
    destination.textContent = `In ${example.title}`;
  }

  function switchCase(index) {
    demo.classList.add('is-closed');
    // Swap the cover and papers once the flap has finished closing.
    setTimeout(() => {
      showCase(nextCases[index]);
      setTimeout(() => {
        demo.classList.remove('is-closed');
        if (index + 1 < nextCases.length) {
          setTimeout(() => switchCase(index + 1), 1290);
        }
      }, 170);
    }, 760);
  }

  startInView(demo, () => {
    demo.classList.add('is-playing');
    setTimeout(() => switchCase(0), 1040);
  });
})();
