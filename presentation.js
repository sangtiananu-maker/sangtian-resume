// ==========================================================================
// THE MULTIVERSE OF SANGTIAN ANURAKWONGSRI — 16:9 KEYNOTE ENGINE
// Zero-dependency 120fps presentation controller, spatial depth transitions,
// warp-reactive cosmic canvas, kinetic counters, overview grid & lightbox.
// ==========================================================================

(() => {
  'use strict';

  const STAGE_W = 1920;
  const STAGE_H = 1080;

  const state = {
    slides: [],
    currentIndex: 0,
    isTransitionLocked: false,
    bootDismissed: false,
    warpVelocity: 0,
    idleTimer: null,
    lastWheelTime: 0,
    touchStartX: 0,
    touchStartY: 0,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches
  };

  document.addEventListener('DOMContentLoaded', () => {
    state.slides = Array.from(document.querySelectorAll('.slide'));
    if (!state.slides.length) return;

    initStageScaler();
    initCosmicCanvas();
    initCursorSpotlight();
    initOverviewGrid();
    initLightbox();
    initControls();
    initDockAutoHide();
    initBootSequence();
  });

  // ------------------------------------------------------------------------
  // 1. Responsive 16:9 Stage Scaler (GPU translate3d + scale)
  // ------------------------------------------------------------------------
  function initStageScaler() {
    const stage = document.getElementById('slide-stage');
    if (!stage) return;

    let rafPending = false;
    function applyScale() {
      rafPending = false;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scale = Math.min(vw / STAGE_W, vh / STAGE_H);
      stage.style.setProperty('--stage-scale', scale.toFixed(5));
    }

    function scheduleScale() {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(applyScale);
    }

    applyScale();
    window.addEventListener('resize', scheduleScale, { passive: true });
    document.addEventListener('fullscreenchange', scheduleScale);
  }

  // ------------------------------------------------------------------------
  // 2. Boot Splash Sequence (~1.6s, skippable) -> Reveal Initial Slide
  // ------------------------------------------------------------------------
  function initBootSequence() {
    const overlay = document.getElementById('boot-overlay');
    const skipBtn = document.getElementById('boot-skip-btn');
    const initialIndex = parseHashSlideIndex();

    function finishBoot() {
      if (state.bootDismissed) return;
      state.bootDismissed = true;
      if (overlay) {
        overlay.classList.add('boot-completed');
        setTimeout(() => {
          overlay.style.display = 'none';
        }, 680);
      }
      activateInitialSlide(initialIndex);
    }

    if (!overlay || state.reducedMotion) {
      finishBoot();
      return;
    }

    const autoTimer = setTimeout(finishBoot, 1600);

    if (skipBtn) {
      skipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        clearTimeout(autoTimer);
        finishBoot();
      });
    }

    overlay.addEventListener('click', () => {
      clearTimeout(autoTimer);
      finishBoot();
    });

    const onBootKey = (e) => {
      if (!state.bootDismissed && (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight')) {
        e.preventDefault();
        clearTimeout(autoTimer);
        document.removeEventListener('keydown', onBootKey);
        finishBoot();
      }
    };
    document.addEventListener('keydown', onBootKey);
  }

  function parseHashSlideIndex() {
    const match = window.location.hash.match(/^#slide-(\d+)$/i);
    if (!match) return 0;
    const num = parseInt(match[1], 10);
    if (Number.isNaN(num)) return 0;
    return Math.max(0, Math.min(state.slides.length - 1, num - 1));
  }

  function activateInitialSlide(index) {
    state.currentIndex = index;
    const slide = state.slides[index];
    slide.classList.add('enter-from-next');
    // Force layout flush so the initial stagger choreography runs smoothly
    void slide.offsetWidth;
    slide.classList.remove('enter-from-next');
    slide.classList.add('is-active');

    syncSlideUI(index);
    animateCounters(slide);
    preloadAdjacentSlides(index);
  }

  // ------------------------------------------------------------------------
  // 3. Spatial Slide Navigation Engine
  // ------------------------------------------------------------------------
  function goToSlide(targetIndex) {
    if (!state.bootDismissed) return;
    if (targetIndex < 0 || targetIndex >= state.slides.length) return;
    if (targetIndex === state.currentIndex || state.isTransitionLocked) return;

    const direction = targetIndex > state.currentIndex ? 'next' : 'prev';
    const outgoing = state.slides[state.currentIndex];
    const incoming = state.slides[targetIndex];

    state.isTransitionLocked = true;
    setTimeout(() => {
      state.isTransitionLocked = false;
    }, 320);

    // Clear stale transition classes across all slides
    state.slides.forEach((s) => {
      if (s !== outgoing && s !== incoming) {
        s.classList.remove('is-active', 'is-exiting-next', 'is-exiting-prev', 'enter-from-next', 'enter-from-prev');
      }
    });

    // Trigger cosmic warp impulse
    state.warpVelocity = direction === 'next' ? -15 : 15;

    // Position incoming slide off-axis without transition, then flush & animate in
    incoming.classList.remove('is-active', 'is-exiting-next', 'is-exiting-prev', 'enter-from-next', 'enter-from-prev');
    incoming.classList.add(direction === 'next' ? 'enter-from-next' : 'enter-from-prev');
    void incoming.offsetWidth;

    outgoing.classList.remove('is-active');
    outgoing.classList.add(direction === 'next' ? 'is-exiting-next' : 'is-exiting-prev');

    incoming.classList.remove('enter-from-next', 'enter-from-prev');
    incoming.classList.add('is-active');

    setTimeout(() => {
      outgoing.classList.remove('is-exiting-next', 'is-exiting-prev');
    }, 640);

    state.currentIndex = targetIndex;
    syncSlideUI(targetIndex);
    animateCounters(incoming);
    preloadAdjacentSlides(targetIndex);
  }

  function nextSlide() {
    if (state.currentIndex < state.slides.length - 1) {
      goToSlide(state.currentIndex + 1);
    }
  }

  function prevSlide() {
    if (state.currentIndex > 0) {
      goToSlide(state.currentIndex - 1);
    }
  }

  function syncSlideUI(index) {
    const slide = state.slides[index];
    const total = state.slides.length;
    const num = index + 1;
    const theme = slide.getAttribute('data-theme') || 'cyan-gold';
    const title = slide.getAttribute('data-title') || `Slide ${num}`;

    document.body.setAttribute('data-theme', theme);

    const counterEl = document.getElementById('dock-counter');
    const titleEl = document.getElementById('dock-title');
    const prevBtn = document.getElementById('dock-prev');
    const nextBtn = document.getElementById('dock-next');
    const progressEl = document.getElementById('progress-fill');

    if (counterEl) counterEl.textContent = `${String(num).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    if (titleEl) titleEl.textContent = title;
    if (prevBtn) prevBtn.disabled = index === 0;
    if (nextBtn) nextBtn.disabled = index === total - 1;
    if (progressEl) progressEl.style.transform = `scaleX(${num / total})`;

    document.querySelectorAll('.overview-card').forEach((card, idx) => {
      card.classList.toggle('is-current', idx === index);
    });

    try {
      history.replaceState(null, '', `#slide-${num}`);
    } catch (_) {}
  }

  function preloadAdjacentSlides(index) {
    [index - 1, index + 1].forEach((adj) => {
      if (adj >= 0 && adj < state.slides.length) {
        state.slides[adj].querySelectorAll('img').forEach((img) => {
          img.decoding = 'async';
          if (img.loading === 'lazy') img.loading = 'eager';
        });
      }
    });
  }

  // ------------------------------------------------------------------------
  // 4. Kinetic Telemetry Counters (rAF Ease-Out Cubic)
  // ------------------------------------------------------------------------
  function animateCounters(slideEl) {
    const counters = slideEl.querySelectorAll('[data-count]');
    if (!counters.length) return;

    counters.forEach((el) => {
      const target = parseFloat(el.getAttribute('data-count'));
      const prefix = el.getAttribute('data-prefix') || '';
      const suffix = el.getAttribute('data-suffix') || '';
      if (Number.isNaN(target)) return;

      if (state.reducedMotion) {
        el.textContent = `${prefix}${target}${suffix}`;
        return;
      }

      const duration = 900;
      const start = performance.now();
      el.textContent = `${prefix}0${suffix}`;

      function tick(now) {
        const elapsed = now - start;
        const progress = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(target * eased);
        el.textContent = `${prefix}${current}${suffix}`;
        if (progress < 1) {
          requestAnimationFrame(tick);
        } else {
          el.textContent = `${prefix}${target}${suffix}`;
        }
      }

      requestAnimationFrame(tick);
    });
  }

  // ------------------------------------------------------------------------
  // 5. Warp-Reactive Cosmic Starfield Canvas
  // ------------------------------------------------------------------------
  function initCosmicCanvas() {
    const canvas = document.getElementById('cosmic-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const particleCount = window.innerWidth <= 900 ? 28 : 56;
    const particles = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.65 + 0.45,
      vx: (Math.random() - 0.5) * 0.24,
      vy: (Math.random() - 0.5) * 0.24,
      alpha: Math.random() * 0.48 + 0.16
    }));

    window.addEventListener('resize', () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }, { passive: true });

    function draw() {
      ctx.clearRect(0, 0, width, height);

      const warp = state.warpVelocity;
      if (Math.abs(warp) > 0.05) {
        state.warpVelocity *= 0.91;
      } else {
        state.warpVelocity = 0;
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx + warp;
        p.y += p.vy;

        if (p.x < 0) p.x += width;
        if (p.x > width) p.x -= width;
        if (p.y < 0) p.y += height;
        if (p.y > height) p.y -= height;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 229, 184, ${p.alpha})`;
        ctx.fill();

        if (Math.abs(warp) < 2) {
          for (let j = i + 1; j < particles.length; j++) {
            const q = particles[j];
            const dx = p.x - q.x;
            const dy = p.y - q.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < 15625) {
              const dist = Math.sqrt(distSq);
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(q.x, q.y);
              ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - dist / 125) * 0.11})`;
              ctx.lineWidth = 0.5;
              ctx.stroke();
            }
          }
        }
      }

      if (!state.reducedMotion) {
        requestAnimationFrame(draw);
      }
    }

    draw();
  }

  // ------------------------------------------------------------------------
  // 6. Interactive Cursor Spotlight on Glass Cards
  // ------------------------------------------------------------------------
  function initCursorSpotlight() {
    if (window.matchMedia('(pointer: coarse)').matches) return;

    document.querySelectorAll('.glass-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * card.offsetWidth;
        const y = ((e.clientY - rect.top) / rect.height) * card.offsetHeight;
        card.style.setProperty('--mouse-x', `${x.toFixed(1)}px`);
        card.style.setProperty('--mouse-y', `${y.toFixed(1)}px`);
      }, { passive: true });
    });
  }

  // ------------------------------------------------------------------------
  // 7. Keynote 12-Slide Overview Grid
  // ------------------------------------------------------------------------
  function initOverviewGrid() {
    const grid = document.getElementById('overview-grid');
    const modal = document.getElementById('overview-modal');
    const closeBtn = document.getElementById('overview-close-btn');
    if (!grid || !modal) return;

    grid.innerHTML = '';
    state.slides.forEach((slide, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      const title = slide.getAttribute('data-title') || `Slide ${num}`;
      const badgeEl = slide.querySelector('.mono-badge, .mono-tag, .badge-emerald');
      const sub = badgeEl ? badgeEl.textContent.replace(/\s+/g, ' ').trim() : `SLIDE ${num}`;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'overview-card';
      if (idx === state.currentIndex) card.classList.add('is-current');
      card.innerHTML = `
        <span class="overview-num">SLIDE ${num}</span>
        <span class="overview-title">${escapeHtml(title)}</span>
        <span class="overview-sub">${escapeHtml(sub)}</span>
      `;
      card.addEventListener('click', () => {
        closeOverview();
        goToSlide(idx);
      });
      grid.appendChild(card);
    });

    if (closeBtn) closeBtn.addEventListener('click', closeOverview);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeOverview();
    });
  }

  function isOverviewOpen() {
    return document.getElementById('overview-modal')?.classList.contains('open') || false;
  }

  function openOverview() {
    const modal = document.getElementById('overview-modal');
    if (!modal) return;
    modal.classList.add('open');
    revealDock();
  }

  function closeOverview() {
    const modal = document.getElementById('overview-modal');
    if (!modal) return;
    modal.classList.remove('open');
  }

  function toggleOverview() {
    if (isOverviewOpen()) closeOverview();
    else openOverview();
  }

  // ------------------------------------------------------------------------
  // 8. Fullscreen Image Zoom Lightbox
  // ------------------------------------------------------------------------
  function initLightbox() {
    const modal = document.getElementById('lightbox-modal');
    const imgEl = document.getElementById('lightbox-img');
    const capEl = document.getElementById('lightbox-caption');
    const closeBtn = document.getElementById('lightbox-close-btn');
    if (!modal || !imgEl) return;

    document.querySelectorAll('.zoomable').forEach((item) => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const sourceImg = item.querySelector('img');
        if (!sourceImg) return;
        const caption = item.getAttribute('data-caption') || item.querySelector('figcaption')?.textContent || sourceImg.alt || '';
        imgEl.src = sourceImg.src;
        imgEl.alt = sourceImg.alt || '';
        if (capEl) capEl.textContent = caption;
        modal.classList.add('open');
      });
    });

    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeLightbox();
    });
  }

  function isLightboxOpen() {
    return document.getElementById('lightbox-modal')?.classList.contains('open') || false;
  }

  function closeLightbox() {
    document.getElementById('lightbox-modal')?.classList.remove('open');
  }

  // ------------------------------------------------------------------------
  // 9. Controls: Dock Buttons, Keyboard, Wheel, Swipe & Fullscreen
  // ------------------------------------------------------------------------
  function initControls() {
    const prevBtn = document.getElementById('dock-prev');
    const nextBtn = document.getElementById('dock-next');
    const gridBtn = document.getElementById('dock-grid-btn');
    const statusTrigger = document.getElementById('dock-overview-trigger');
    const fsBtn = document.getElementById('dock-fullscreen-btn');
    const restartBtn = document.getElementById('btn-restart');

    if (prevBtn) prevBtn.addEventListener('click', prevSlide);
    if (nextBtn) nextBtn.addEventListener('click', nextSlide);
    if (gridBtn) gridBtn.addEventListener('click', toggleOverview);
    if (statusTrigger) statusTrigger.addEventListener('click', toggleOverview);
    if (fsBtn) fsBtn.addEventListener('click', toggleFullscreen);
    if (restartBtn) restartBtn.addEventListener('click', () => goToSlide(0));

    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
      if (!state.bootDismissed) return;

      if (e.key === 'Escape') {
        if (isLightboxOpen()) { closeLightbox(); return; }
        if (isOverviewOpen()) { closeOverview(); return; }
        return;
      }

      if (isLightboxOpen()) return;

      if (e.key === 'g' || e.key === 'G' || e.key === 'o' || e.key === 'O') {
        e.preventDefault();
        toggleOverview();
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }

      if (isOverviewOpen()) return;

      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown' || e.key === 'ArrowDown') {
        e.preventDefault();
        nextSlide();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowUp') {
        e.preventDefault();
        prevSlide();
      } else if (e.key === 'Home') {
        e.preventDefault();
        goToSlide(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        goToSlide(state.slides.length - 1);
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (idx < state.slides.length) goToSlide(idx);
      } else if (e.key === '0' && state.slides.length >= 10) {
        goToSlide(9);
      }
    });

    // Debounced Mouse Wheel Navigation
    window.addEventListener('wheel', (e) => {
      if (!state.bootDismissed || isLightboxOpen() || isOverviewOpen()) return;
      const now = Date.now();
      if (now - state.lastWheelTime < 560) return;

      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) < 35) return;

      state.lastWheelTime = now;
      if (delta > 0) nextSlide();
      else prevSlide();
    }, { passive: true });

    // Horizontal Touch Swipe Navigation
    const stageViewport = document.getElementById('stage-viewport');
    if (stageViewport) {
      stageViewport.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        state.touchStartX = e.touches[0].clientX;
        state.touchStartY = e.touches[0].clientY;
      }, { passive: true });

      stageViewport.addEventListener('touchend', (e) => {
        if (!state.bootDismissed || isLightboxOpen() || isOverviewOpen()) return;
        if (!e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - state.touchStartX;
        const dy = e.changedTouches[0].clientY - state.touchStartY;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          if (dx < 0) nextSlide();
          else prevSlide();
        }
      }, { passive: true });
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  // ------------------------------------------------------------------------
  // 10. Auto-Hiding Presenter Dock
  // ------------------------------------------------------------------------
  function revealDock() {
    const dock = document.getElementById('presenter-dock');
    if (!dock) return;
    dock.classList.remove('is-idle');
    clearTimeout(state.idleTimer);
    state.idleTimer = setTimeout(() => {
      if (!isOverviewOpen() && !dock.matches(':hover')) {
        dock.classList.add('is-idle');
      }
    }, 2600);
  }

  function initDockAutoHide() {
    const dock = document.getElementById('presenter-dock');
    if (!dock) return;
    ['mousemove', 'mousedown', 'keydown', 'touchstart'].forEach((evt) => {
      window.addEventListener(evt, revealDock, { passive: true });
    });
    dock.addEventListener('mouseleave', revealDock);
    revealDock();
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
})();
