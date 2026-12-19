(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const faqSection = document.querySelector('#faq');
  const faqItems = [...document.querySelectorAll('.vfaq-item')];
  const faqCopy = document.querySelector('.vfaq-copy');
  const testSection = document.querySelector('#testimonials');
  const testCarousel = document.querySelector('[data-vtest-carousel]');
  let userInteractedFaq = false;
  let autoOpenTimer = 0;
  let currentLang = 'en';
  let refreshTestimonialsLang = null;

  function translateText(enText) {
    if (!enText || currentLang === 'en') return enText;
    const dict = window.ALFA_I18N?.strings?.[currentLang];
    return (dict && dict[enText]) || enText;
  }

  function getMsgBundle() {
    const msgs = window.ALFA_I18N?.messages;
    return (msgs && (msgs[currentLang] || msgs.en)) || {
      required: 'Please complete Name, Email, and Message.',
      fileTooLarge: 'The file is over 25 MB. Zip it, or send a smaller export.',
      sentWithFile: (name, file) => `Thank you, ${name}. Your enquiry and CAD file (${file}) have been noted — call +91-8047767471 for immediate assistance.`,
      sent: name => `Thank you, ${name}. Your enquiry has been noted — call +91-8047767471 or connect on IndiaMART / TradeIndia for immediate assistance.`
    };
  }

  function buildClockwiseRoundedRectPath(w, h, r) {
    const rad = Math.max(4, Math.min(r, w / 2 - 1, h / 2 - 1));
    const inset = 0.5;
    const right = w - inset;
    const bottom = h - inset;
    const startX = Math.max(inset + rad, Math.min(right - rad, w * 0.72));
    return [
      `M ${startX.toFixed(1)} ${inset}`,
      `L ${(right - rad).toFixed(1)} ${inset}`,
      `A ${rad} ${rad} 0 0 1 ${right.toFixed(1)} ${(inset + rad).toFixed(1)}`,
      `L ${right.toFixed(1)} ${(bottom - rad).toFixed(1)}`,
      `A ${rad} ${rad} 0 0 1 ${(right - rad).toFixed(1)} ${bottom.toFixed(1)}`,
      `L ${(inset + rad).toFixed(1)} ${bottom.toFixed(1)}`,
      `A ${rad} ${rad} 0 0 1 ${inset} ${(bottom - rad).toFixed(1)}`,
      `L ${inset} ${(inset + rad).toFixed(1)}`,
      `A ${rad} ${rad} 0 0 1 ${(inset + rad).toFixed(1)} ${inset}`,
      `L ${startX.toFixed(1)} ${inset}`,
      'Z'
    ].join(' ');
  }

  function syncFaqCardBorder(item) {
    const svg = item.querySelector('.vfaq-card-stroke');
    const path = svg?.querySelector('path');
    if (!svg || !path) return;
    const w = item.offsetWidth;
    const h = item.offsetHeight;
    if (!w || !h) return;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    path.setAttribute('d', buildClockwiseRoundedRectPath(w, h, 16));
  }

  function settleAllFaqBorders() {
    faqItems.forEach(item => item.classList.add('is-border-settled'));
  }

  if (faqItems.length) {
    faqItems.forEach(syncFaqCardBorder);
    if ('ResizeObserver' in window) {
      const cardResizeObserver = new ResizeObserver(entries => {
        entries.forEach(entry => {
          if (!entry.target.classList.contains('is-border-settled')) {
            syncFaqCardBorder(entry.target);
          }
        });
      });
      faqItems.forEach(item => cardResizeObserver.observe(item));
    } else {
      window.addEventListener('resize', () => faqItems.forEach(syncFaqCardBorder));
    }
  }

  function setFaqItemState(item, open) {
    const trigger = item.querySelector('.vfaq-trigger');
    const panel = item.querySelector('.vfaq-panel');
    item.classList.toggle('is-open', open);
    if (trigger) trigger.setAttribute('aria-expanded', String(open));
    if (panel) panel.setAttribute('aria-hidden', String(!open));
  }

  function openFaqItem(item, { updateCopy = true } = {}) {
    const isOpen = item.classList.contains('is-open');
    faqItems.forEach(other => {
      if (other !== item && other.classList.contains('is-open')) {
        setFaqItemState(other, false);
      }
    });
    setFaqItemState(item, !isOpen);

    if (faqSection) {
      faqSection.classList.add('is-copy-visible');
    }

    if (updateCopy && !isOpen && faqCopy) {
      const answer = item.querySelector('.vfaq-panel-inner p')?.textContent?.trim();
      if (answer) {
        faqCopy.classList.add('is-updating');
        window.setTimeout(() => {
          faqCopy.textContent = answer;
          faqCopy.classList.remove('is-updating');
        }, reduceMotion.matches ? 0 : 120);
      }
    }
  }

  // 1. Scroll-triggered entrance animations matching reference video timings
  const animatedSections = document.querySelectorAll('[data-v-reveal-section]');
  const ctaSection = document.querySelector('.vcta-section');
  const footerSection = document.querySelector('.pf-footer');
  let ctaEnteredAt = 0;

  if (animatedSections.length || footerSection) {
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      animatedSections.forEach(sec => sec.classList.add('is-inview'));
      if (footerSection) footerSection.classList.add('is-inview');
      settleAllFaqBorders();
      if (faqSection) faqSection.classList.add('is-copy-visible');
      if (faqItems[1]) setFaqItemState(faqItems[1], true);
      if (testCarousel) testCarousel.classList.add('is-settled');
    } else {
      const revealObserver = new IntersectionObserver(
        entries => {
          entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            const target = entry.target;
            if (target === faqSection) {
              faqItems.forEach(syncFaqCardBorder);
            }
            if (target === ctaSection) {
              ctaEnteredAt = performance.now();
            }
            target.classList.add('is-inview');
            revealObserver.unobserve(target);

            if (target === faqSection) {
              // Hand off each card's clockwise SVG draw to crisp native border once finished
              faqItems.forEach((item, idx) => {
                window.setTimeout(() => {
                  item.classList.add('is-border-settled');
                }, idx * 450 + 840);
              });

              // After heading, rings, zig-zag underline, 4 cards & description settle (~2.85s),
              // Card #2 expands to white with "-" icon and "Ask a question ->" + curly squiggle appear.
              if (!userInteractedFaq && faqItems[1]) {
                autoOpenTimer = window.setTimeout(() => {
                  if (!userInteractedFaq) {
                    settleAllFaqBorders();
                    openFaqItem(faqItems[1], { updateCopy: false });
                  }
                }, 2850);
              }
            }

            if (target === testSection && testCarousel) {
              window.setTimeout(() => {
                testCarousel.classList.add('is-settled');
              }, 2200);
            }
          });
        },
        { threshold: 0.22, rootMargin: '0px 0px -30px 0px' }
      );
      animatedSections.forEach(sec => revealObserver.observe(sec));

      if (footerSection) {
        const footerObserver = new IntersectionObserver(
          entries => {
            entries.forEach(entry => {
              if (!entry.isIntersecting) return;
              footerObserver.unobserve(footerSection);
              const elapsedSinceCta = ctaEnteredAt ? performance.now() - ctaEnteredAt : 9999;
              const cascadeDelay = elapsedSinceCta < 420 ? Math.max(0, 420 - elapsedSinceCta) : 0;
              window.setTimeout(() => {
                footerSection.classList.add('is-inview');
              }, cascadeDelay);
            });
          },
          { threshold: 0.08 }
        );
        footerObserver.observe(footerSection);
      }
    }
  }

  // 2. FAQ Accordion click handlers
  faqItems.forEach(item => {
    const trigger = item.querySelector('.vfaq-trigger');
    if (!trigger) return;
    trigger.addEventListener('click', () => {
      userInteractedFaq = true;
      window.clearTimeout(autoOpenTimer);
      settleAllFaqBorders();
      openFaqItem(item, { updateCopy: true });
    });
  });

  // 3. Client Testimonials 3-Slot Highlight Carousel (Section 2)
  if (testCarousel) {
    const rawData = testCarousel.dataset.testimonials;
    let items = [];
    try {
      items = rawData ? JSON.parse(rawData) : [];
    } catch (_) {
      items = [];
    }

    const cards = [...testCarousel.querySelectorAll('.vtest-card')];
    const prevBtn = testCarousel.querySelector('[data-vtest-prev]');
    const nextBtn = testCarousel.querySelector('[data-vtest-next]');
    const track = testCarousel.querySelector('.vtest-grid');

    if (items.length >= 3 && cards.length === 3) {
      let activeIndex = 1; // Center card starts on item 1 (0, 1, 2 visible initially)
      let isAnimating = false;

      const renderSlot = (cardEl, data) => {
        const img = cardEl.querySelector('.vtest-avatar');
        const quote = cardEl.querySelector('.vtest-quote');
        const name = cardEl.querySelector('.vtest-name');
        const role = cardEl.querySelector('.vtest-role');

        if (img) {
          img.src = data.avatar;
          img.alt = data.name;
        }
        if (quote) quote.textContent = translateText(data.quote);
        if (name) name.textContent = translateText(data.name);
        if (role) role.textContent = translateText(data.role);
      };

      const renderAll = (direction = 0) => {
        const total = items.length;
        const leftIdx = (activeIndex - 1 + total) % total;
        const centerIdx = activeIndex % total;
        const rightIdx = (activeIndex + 1) % total;

        const applyContent = () => {
          renderSlot(cards[0], items[leftIdx]);
          renderSlot(cards[1], items[centerIdx]);
          renderSlot(cards[2], items[rightIdx]);
        };

        if (direction === 0 || reduceMotion.matches || !track) {
          applyContent();
          return;
        }

        if (isAnimating) return;
        isAnimating = true;
        testCarousel.classList.add('is-settled');

        const shiftClass = direction > 0 ? 'is-shifting-next' : 'is-shifting-prev';
        track.classList.add(shiftClass);

        window.setTimeout(() => {
          applyContent();
          track.classList.remove(shiftClass);
          track.classList.add(direction > 0 ? 'is-entering-next' : 'is-entering-prev');

          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              track.classList.remove('is-entering-next', 'is-entering-prev');
              window.setTimeout(() => {
                isAnimating = false;
              }, 300);
            });
          });
        }, 160);
      };

      const step = dir => {
        if (isAnimating) return;
        activeIndex = (activeIndex + dir + items.length) % items.length;
        renderAll(dir);
      };

      prevBtn?.addEventListener('click', () => step(-1));
      nextBtn?.addEventListener('click', () => step(1));

      cards[0].addEventListener('click', () => step(-1));
      cards[2].addEventListener('click', () => step(1));

      testCarousel.addEventListener('keydown', event => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          step(-1);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          step(1);
        }
      });

      let touchStartX = 0;
      track?.addEventListener(
        'touchstart',
        e => {
          touchStartX = e.changedTouches[0]?.clientX ?? 0;
        },
        { passive: true }
      );
      track?.addEventListener(
        'touchend',
        e => {
          const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX;
          if (Math.abs(dx) > 42) {
            step(dx < 0 ? 1 : -1);
          }
        },
        { passive: true }
      );

      renderAll(0);
      refreshTestimonialsLang = () => renderAll(0);
    }
  }

  // 4. CTA Card Enquiry Form, Orbit Focus & Back-to-top Tab (Section 3)
  const ctaForm = document.querySelector('#vcta-enquiry-form');
  const ctaStatus = document.querySelector('#vcta-status');
  const ctaOrbit = document.querySelector('.vcta-orbit-link');

  ctaOrbit?.addEventListener('click', event => {
    const nameInput = ctaForm?.querySelector('input[name="your-name"]');
    if (!nameInput) return;
    event.preventDefault();
    ctaForm.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'center' });
    window.setTimeout(() => {
      nameInput.focus({ preventScroll: true });
    }, 320);
  });

  if (ctaForm) {
    ctaForm.addEventListener('submit', event => {
      event.preventDefault();
      if (!ctaForm.reportValidity()) return;

      const data = new FormData(ctaForm);
      const nameVal = String(data.get('your-name') || '').trim();
      const emailVal = String(data.get('your-email') || '').trim();
      const messageVal = String(data.get('your-message') || '').trim();
      const file = data.get('cad-file');

      const msgs = getMsgBundle();
      if (!nameVal || !emailVal || !messageVal) {
        if (ctaStatus) {
          ctaStatus.textContent = msgs.required;
        }
        return;
      }

      if (file && file.size > 25 * 1024 * 1024) {
        if (ctaStatus) {
          ctaStatus.textContent = msgs.fileTooLarge;
        }
        return;
      }

      if (ctaStatus) {
        ctaStatus.textContent = file?.size ? msgs.sentWithFile(nameVal, file.name) : msgs.sent(nameVal);
      }
      ctaForm.reset();
    });
  }

  const topBtn = document.querySelector('[data-vcta-top]');
  topBtn?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  });

  // 5. Header Language Switcher Dropdown, Full-Site Translation & Contact Pill Redirect
  const langSwitcher = document.querySelector('[data-lang-switcher]');
  const langBtn = langSwitcher?.querySelector('.alfa-lang-btn');
  const langCode = langSwitcher?.querySelector('[data-lang-code]');
  const langOptions = [...(langSwitcher?.querySelectorAll('[data-lang-option]') ?? [])];

  const originalTitle = document.title;
  const textSnapshots = [];
  const placeholderSnapshots = [];
  const orbitSnapshots = [];
  let snapshotsReady = false;

  function initTranslationSnapshots() {
    if (snapshotsReady || !document.body) return;
    snapshotsReady = true;

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (parent.closest('script, style, noscript, svg, [data-lang-switcher], [data-count], .vtest-grid, .vfaq-heading, .vtest-heading, .vcta-heading')) {
          return NodeFilter.FILTER_REJECT;
        }
        if (!node.nodeValue || !node.nodeValue.trim()) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    let currentNode;
    while ((currentNode = walker.nextNode())) {
      const raw = currentNode.nodeValue;
      const lead = raw.match(/^\s*/)?.[0] || '';
      const trail = raw.match(/\s*$/)?.[0] || '';
      const core = raw.trim().replace(/\s+/g, ' ');
      if (core) {
        textSnapshots.push({ node: currentNode, lead, core, trail });
      }
    }

    document.querySelectorAll('input[placeholder], textarea[placeholder]').forEach(el => {
      placeholderSnapshots.push({ el, core: el.getAttribute('placeholder') || '' });
    });

    document.querySelectorAll('.vcta-orbit-ring textPath').forEach(tp => {
      orbitSnapshots.push({ el: tp, core: (tp.textContent || '').trim() });
    });
  }

  function applyHeadingWords(selector, words) {
    if (!words || !words.length) return;
    const spans = [...document.querySelectorAll(selector)];
    spans.forEach((span, idx) => {
      if (words[idx] !== undefined) {
        span.textContent = words[idx];
      }
    });
  }

  function syncProjectDialogText() {
    const dialog = document.querySelector('#project-dialog');
    if (!dialog) return;
    ['#project-dialog-title', '#project-dialog-category', '#project-dialog-description'].forEach(sel => {
      const el = dialog.querySelector(sel);
      if (!el) return;
      if (!el.dataset.enOriginal) {
        el.dataset.enOriginal = el.textContent.trim();
      }
      el.textContent = translateText(el.dataset.enOriginal);
    });
  }

  const projectDialogEl = document.querySelector('#project-dialog');
  if (projectDialogEl) {
    ['[data-project]', '#previous-project', '#next-project'].forEach(sel => {
      document.querySelectorAll(sel).forEach(btn => {
        btn.addEventListener('click', () => {
          if (currentLang === 'en') return;
          requestAnimationFrame(() => {
            ['#project-dialog-title', '#project-dialog-category', '#project-dialog-description'].forEach(tSel => {
              const el = projectDialogEl.querySelector(tSel);
              if (!el) return;
              const txt = el.textContent.trim();
              el.dataset.enOriginal = txt;
              el.textContent = translateText(txt);
            });
          });
        });
      });
    });
  }

  function applyLanguage(code) {
    initTranslationSnapshots();
    currentLang = window.ALFA_I18N?.strings?.[code] ? code : 'en';
    document.documentElement.lang = currentLang;

    document.title = translateText(originalTitle);

    textSnapshots.forEach(item => {
      // Keep user-selected FAQ answer synced when an FAQ item was clicked
      if (userInteractedFaq && item.node.parentElement === faqCopy) return;
      const translated = translateText(item.core);
      item.node.nodeValue = `${item.lead}${translated}${item.trail}`;
    });

    if (userInteractedFaq && faqCopy) {
      const openAnswer = document.querySelector('.vfaq-item.is-open .vfaq-panel-inner p')?.textContent?.trim();
      if (openAnswer) faqCopy.textContent = openAnswer;
    }

    placeholderSnapshots.forEach(item => {
      item.el.setAttribute('placeholder', translateText(item.core));
    });

    orbitSnapshots.forEach(item => {
      item.el.textContent = translateText(item.core);
    });

    const h = window.ALFA_I18N?.headings;
    if (h) {
      if (h.faq?.[currentLang]) {
        applyHeadingWords('.vfaq-heading .vfaq-word', h.faq[currentLang]);
      }
      if (h.test?.[currentLang]) {
        applyHeadingWords('.vtest-heading .vtest-word', h.test[currentLang]);
      }
      if (h.cta?.[currentLang]) {
        const w = h.cta[currentLang];
        const ctaWords = [...document.querySelectorAll('.vcta-heading .vcta-word')];
        if (ctaWords.length === 5) {
          ctaWords[0].textContent = w[0];
          ctaWords[1].textContent = w[1];
          ctaWords[2].textContent = w[2];
          ctaWords[3].textContent = w[3];
          ctaWords[4].textContent = w[5];
        }
        document.querySelectorAll('.vcta-pill-back strong, .vcta-pill-word strong').forEach(el => {
          el.textContent = w[4];
        });
      }
    }

    if (refreshTestimonialsLang) {
      refreshTestimonialsLang();
    }

    syncProjectDialogText();

    if (faqItems.length) {
      faqItems.forEach(item => {
        if (!item.classList.contains('is-border-settled')) {
          syncFaqCardBorder(item);
        }
      });
    }

    langOptions.forEach(btn => {
      const isMatch = btn.dataset.langOption === currentLang;
      btn.closest('li')?.setAttribute('aria-selected', String(isMatch));
      if (isMatch && langCode) {
        langCode.textContent = btn.dataset.langShort || currentLang.toUpperCase();
      }
    });
  }

  function setLangMenuOpen(open) {
    if (!langSwitcher || !langBtn) return;
    langSwitcher.classList.toggle('is-open', open);
    langBtn.setAttribute('aria-expanded', String(open));
  }

  if (langSwitcher && langBtn) {
    let savedLang = 'en';
    try {
      savedLang = window.localStorage.getItem('alfa_lang') || 'en';
    } catch (_) {
      savedLang = 'en';
    }
    if (savedLang && savedLang !== 'en' && window.ALFA_I18N?.strings?.[savedLang]) {
      applyLanguage(savedLang);
    }

    langBtn.addEventListener('click', event => {
      event.stopPropagation();
      const opening = !langSwitcher.classList.contains('is-open');
      setLangMenuOpen(opening);
    });

    langOptions.forEach((optBtn, idx) => {
      optBtn.addEventListener('click', () => {
        const nextLang = optBtn.dataset.langOption || 'en';
        applyLanguage(nextLang);
        try {
          window.localStorage.setItem('alfa_lang', nextLang);
        } catch (_) {}
        setLangMenuOpen(false);
        langBtn.focus({ preventScroll: true });
      });

      optBtn.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          langOptions[(idx + 1) % langOptions.length]?.focus();
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          langOptions[(idx - 1 + langOptions.length) % langOptions.length]?.focus();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          setLangMenuOpen(false);
          langBtn.focus({ preventScroll: true });
        }
      });
    });

    document.addEventListener('click', event => {
      if (langSwitcher.classList.contains('is-open') && !langSwitcher.contains(event.target)) {
        setLangMenuOpen(false);
      }
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && langSwitcher.classList.contains('is-open')) {
        setLangMenuOpen(false);
        langBtn.focus({ preventScroll: true });
      }
    });
  }

  document.querySelectorAll('.alfa-contact-pill, .mobile-nav a[href="#contact"]').forEach(link => {
    link.addEventListener('click', event => {
      const contactEl = document.querySelector('#contact');
      if (!contactEl) return;
      event.preventDefault();
      contactEl.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      const nameInput = ctaForm?.querySelector('input[name="your-name"]');
      if (nameInput) {
        window.setTimeout(() => {
          nameInput.focus({ preventScroll: true });
        }, reduceMotion.matches ? 0 : 420);
      }
    });
  });
})();
