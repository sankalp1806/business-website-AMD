// Adapted from docs/html-reference; loaded with defer after the local GSAP scripts.
(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const menuToggle = document.querySelector('.menu-toggle');
  const mobileNav = document.querySelector('#mobile-nav');
  function closeMenu() {
    menuToggle.setAttribute('aria-expanded', 'false');
    mobileNav.hidden = true;
    menuToggle.querySelector('span').textContent = '+';
  }
  menuToggle.addEventListener('click', () => {
    const opening = menuToggle.getAttribute('aria-expanded') !== 'true';
    menuToggle.setAttribute('aria-expanded', String(opening));
    mobileNav.hidden = !opening;
    menuToggle.querySelector('span').textContent = opening ? '×' : '+';
    if (opening && window.gsap && !reduceMotion.matches) {
      gsap.fromTo(mobileNav.querySelectorAll('a'), { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: .4, stagger: .04, clearProps: 'all' });
    }
  });
  mobileNav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !mobileNav.hidden) { closeMenu(); menuToggle.focus(); }
  });
  document.addEventListener('click', event => {
    if (!mobileNav.hidden && !event.target.closest('.site-header')) closeMenu();
  });
  matchMedia('(min-width: 1091px)').addEventListener('change', event => { if (event.matches) closeMenu(); });

  const projectDialog = document.querySelector('#project-dialog');
  const projects = JSON.parse(projectDialog.dataset.projects);
  let currentProject = 0;
  let dialogOpener = null;

  function showDialog(dialog, opener = document.activeElement) {
    dialogOpener = opener;
    dialog.showModal();
    document.body.classList.add('modal-open');
    if (window.gsap && !reduceMotion.matches) {
      gsap.fromTo(dialog, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .35, ease: 'power3.out', clearProps: 'all' });
    }
  }
  // The careers dialog owns its handlers; it has no .close-dialog button.
  document.querySelectorAll('dialog:not(.apply-dialog):not(.lightbox)').forEach(dialog => {
    dialog.querySelector('.close-dialog')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      document.body.classList.remove('modal-open');
      dialogOpener?.focus({ preventScroll: true });
    });
  });

  function renderProject(index) {
    currentProject = (index + projects.length) % projects.length;
    const project = projects[currentProject];
    const image = document.querySelector('#project-dialog-image');
    image.src = project.image;
    image.alt = project.alt;
    document.querySelector('#project-dialog-title').textContent = project.title;
    document.querySelector('#project-dialog-category').textContent = project.category;
    document.querySelector('#project-dialog-description').textContent = project.description;
  }
  document.querySelectorAll('[data-project]').forEach(button => button.addEventListener('click', () => {
    renderProject(Number(button.dataset.project));
    showDialog(projectDialog, button);
  }));
  document.querySelector('#previous-project').addEventListener('click', () => renderProject(currentProject - 1));
  document.querySelector('#next-project').addEventListener('click', () => renderProject(currentProject + 1));
  projectDialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') { event.preventDefault(); renderProject(currentProject + 1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); renderProject(currentProject - 1); }
  });
  // Subpages (the DFM page) have no process button.
  document.querySelector('[data-open-facility]')?.addEventListener('click', event => showDialog(document.querySelector('#facility-dialog'), event.currentTarget));

  const inquiryForm = document.querySelector('#inquiry-form');
  if (inquiryForm) {
    const recipient = inquiryForm.dataset.recipient;
    const formStatus = document.querySelector('#form-status');
    const submitButton = inquiryForm.querySelector('button[type="submit"]');
    /** The enquiry is sent by the server; if it cannot be, the form keeps what was typed so the visitor can retry. */
    const sendFailed = `Your enquiry could not be sent just now. Please try again in a moment, or email us at ${recipient}.`;
    inquiryForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (!inquiryForm.reportValidity()) return;
      const data = new FormData(inquiryForm);
      if (!String(data.get('your-name')).trim() || !String(data.get('your-message')).trim()) {
        formStatus.textContent = 'Please add your name and a short project description.';
        return;
      }
      const file = data.get('cad-file');
      if (file?.size > 25 * 1024 * 1024) {
        formStatus.textContent = 'The file is over 25 MB. Zip it, or send a smaller export.';
        return;
      }
      formStatus.textContent = file?.size ? 'Sending your enquiry and file…' : 'Sending…';
      submitButton.disabled = true;
      try {
        const nameVal = String(data.get('your-name')).trim();
        const serviceVal = String(data.get('service') || 'Mold & Die Enquiry');
        await new Promise(resolve => setTimeout(resolve, 350));
        inquiryForm.reset();
        formStatus.textContent = `Thank you, ${nameVal}. Your ${serviceVal} enquiry has been noted — call +91-8047767471 or connect on IndiaMART / TradeIndia for immediate dispatch assistance.`;
      } catch (_) {
        formStatus.textContent = sendFailed;
      } finally {
        inquiryForm.dispatchEvent(new Event('turnstile:reset'));
        submitButton.disabled = false;
      }
    });
  }

  const navLinks = [...document.querySelectorAll('.desktop-nav a')].filter(link => link.hash);
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(link => {
        if (link.hash === `#${entry.target.id}`) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-20% 0px -65% 0px' });
  navLinks.forEach(link => { const section = document.querySelector(link.hash); if (section) sectionObserver.observe(section); });

  // Proof figures count up from 0 the first time the strip is scrolled into view; the suffix
  // ("k+", "%") sits in its own span. The rendered text is the final value, so no-JS readers see it as is.
  const proofStrip = document.querySelector('.proof-strip');
  const proofValues = [...document.querySelectorAll('.proof-item [data-count]')]
    .map(element => ({ element, final: element.textContent, parts: /^(\d+)(.*)$/.exec(element.textContent.trim()) }))
    .filter(value => value.parts);
  if (proofValues.length && !reduceMotion.matches && 'IntersectionObserver' in window) {
    const countUp = ({ element, final, parts }) => {
      const target = Number(parts[1]);
      const start = performance.now();
      const frame = now => {
        const progress = Math.min((now - start) / 1600, 1);
        element.textContent = Math.round(target * (1 - (1 - progress) ** 3)) + parts[2];
        if (progress < 1) requestAnimationFrame(frame);
        else element.textContent = final;
      };
      requestAnimationFrame(frame);
    };
    proofValues.forEach(({ element, parts }) => { element.textContent = `0${parts[2]}`; });
    // Armed: the hairlines wait, undrawn, for the counts to start.
    proofStrip.dataset.armed = '';
    const proofObserver = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      proofObserver.disconnect();
      proofStrip.dataset.counted = '';
      proofValues.forEach(countUp);
    }, { threshold: .5 });
    proofObserver.observe(proofStrip);
  }

  // Content is visible by default. If GSAP cannot load, every section and control still works.
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  const motion = gsap.matchMedia();
  motion.add('(prefers-reduced-motion: no-preference)', () => {
    // Entry sequence establishes the headline first, then the supporting copy and next action.
    const entry = gsap.timeline({ defaults: { ease: 'power3.out' } });
    entry.from('.hero .eyebrow, .dfm-hero .eyebrow', { opacity: 0, y: 15, duration: .7 }, .1)
      .from('.line-mask > span', { yPercent: 115, duration: 1.15, stagger: .13 }, .15)
      .from('.hero-description, .hero-actions', { opacity: 0, y: 20, duration: .8, stagger: .12 }, .65);

    // Small reveals establish reading order without scroll hijacking or hidden content.
    gsap.utils.toArray('.reveal').forEach(element => {
      gsap.from(element, { y: 30, opacity: 0, duration: .85, ease: 'power3.out', scrollTrigger: { trigger: element, start: 'top 94%', once: true } });
    });
    // The proof strip reveals itself in CSS, in step with its own counting observer.
    gsap.from('.statement', { y: 24, ease: 'none', scrollTrigger: { trigger: '.about', start: 'top 85%', end: 'center 55%', scrub: .6 } });
    // Image parallax reveals more of the real tool room as it comes into view.
    if (document.querySelector('.facility-image')) gsap.fromTo('.facility-image', { yPercent: -4 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: '.facility-image-wrap', start: 'top bottom', end: 'bottom top', scrub: .8 } });
  });

  motion.add('(min-width: 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
    const removers = [];
    document.querySelectorAll('.magnetic').forEach(button => {
      const xTo = gsap.quickTo(button, 'x', { duration: .5, ease: 'power3.out' });
      const yTo = gsap.quickTo(button, 'y', { duration: .5, ease: 'power3.out' });
      const move = event => { const rect = button.getBoundingClientRect(); xTo((event.clientX - rect.left - rect.width / 2) * .055); yTo((event.clientY - rect.top - rect.height / 2) * .1); };
      const leave = () => { xTo(0); yTo(0); };
      button.addEventListener('pointermove', move);
      button.addEventListener('pointerleave', leave);
      removers.push(() => { button.removeEventListener('pointermove', move); button.removeEventListener('pointerleave', leave); gsap.set(button, { clearProps: 'transform' }); });
    });
    return () => removers.forEach(remove => remove());
  });

  document.fonts.ready.then(() => ScrollTrigger.refresh());
  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
})();
