(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ===== CORE REFS =====
  const introVeil = document.getElementById('intro-veil');
  const enterStoryBtn = document.getElementById('enter-story-btn');
  const silentEnterBtn = document.getElementById('silent-enter-btn');

  const audio = document.getElementById('music-player');
  const audioIsland = document.getElementById('audio-island');
  const audioToggleBtn = document.getElementById('audio-toggle-btn');
  const iconPlay = document.getElementById('icon-play');
  const iconPause = document.getElementById('icon-pause');
  const audioMuteBtn = document.getElementById('audio-mute-btn');
  const iconVolOn = document.getElementById('icon-vol-on');
  const iconVolOff = document.getElementById('icon-vol-off');
  const audioTime = document.getElementById('audio-time');
  const audioProgressTrack = document.getElementById('audio-progress-track');
  const audioProgressFill = document.getElementById('audio-progress-fill');

  const scrollProgress = document.getElementById('scroll-progress');
  const moodBackdrop = document.getElementById('mood-backdrop');
  const pointerGlow = document.getElementById('pointer-glow');

  // ===== VEIL & AUDIO WITH SMOOTH FADE-IN =====
  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function fadeAudioIn() {
    if (prefersReducedMotion) {
      audio.volume = 0.85;
      return;
    }
    audio.volume = 0;
    const start = performance.now();
    function step(now) {
      const p = Math.min(1, (now - start) / 1200);
      audio.volume = 0.85 * p;
      if (p < 1 && !audio.paused) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function syncAudioUI() {
    const isPlaying = !audio.paused && !audio.ended;
    audioIsland.classList.toggle('is-playing', isPlaying && !audio.muted);
    iconPlay.classList.toggle('hidden', isPlaying);
    iconPause.classList.toggle('hidden', !isPlaying);
    iconVolOn.classList.toggle('hidden', audio.muted);
    iconVolOff.classList.toggle('hidden', !audio.muted);

    const cur = audio.currentTime || 0;
    const dur = audio.duration || 0;
    audioTime.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
    const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
    audioProgressFill.style.width = `${pct}%`;
    audioProgressTrack.setAttribute('aria-valuenow', String(Math.round(pct)));
  }

  function dismissVeil(playMusic) {
    introVeil.classList.add('is-dismissed');
    audioIsland.classList.remove('is-hidden');
    if (playMusic) {
      audio.muted = false;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          fadeAudioIn();
          syncAudioUI();
        }).catch(() => syncAudioUI());
      }
    }
    syncAudioUI();
  }

  enterStoryBtn.addEventListener('click', () => dismissVeil(true));
  silentEnterBtn.addEventListener('click', () => dismissVeil(false));

  audioToggleBtn.addEventListener('click', () => {
    if (audio.paused) {
      audio.muted = false;
      audio.volume = 0.85;
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
    syncAudioUI();
  });

  audioMuteBtn.addEventListener('click', () => {
    audio.muted = !audio.muted;
    syncAudioUI();
  });

  function seekAudio(clientX) {
    const rect = audioProgressTrack.getBoundingClientRect();
    if (!rect.width || !Number.isFinite(audio.duration)) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
    syncAudioUI();
  }

  audioProgressTrack.addEventListener('click', (e) => seekAudio(e.clientX));
  audioProgressTrack.addEventListener('keydown', (e) => {
    if (!Number.isFinite(audio.duration)) return;
    if (e.key === 'ArrowRight') audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
    if (e.key === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 5);
    syncAudioUI();
  });

  ['play', 'pause', 'timeupdate', 'loadedmetadata', 'volumechange'].forEach((evt) => {
    audio.addEventListener(evt, syncAudioUI);
  });

  // ===== HERO TOGETHER TICKER & SCROLL =====
  const relationshipStart = new Date(2025, 5, 11, 0, 0, 0);
  const togetherTicker = document.getElementById('together-ticker');

  function updateTogetherTicker() {
    const diff = Math.max(0, Date.now() - relationshipStart.getTime());
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    togetherTicker.textContent = `${days} gün · ${String(hours).padStart(2, '0')} saat · ${String(mins).padStart(2, '0')} dk · ${String(secs).padStart(2, '0')} sn birlikte`;
  }
  updateTogetherTicker();
  setInterval(updateTogetherTicker, 1000);

  document.getElementById('scroll-explore-btn').addEventListener('click', () => {
    document.getElementById('story').scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  });

  document.getElementById('back-to-top-btn').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  });

  // ===== SCROLL PROGRESS, TIMELINE FILL & MOOD SHIFTS =====
  const timeline = document.getElementById('timeline');
  const timelineFill = document.getElementById('timeline-fill');
  const sections = Array.from(document.querySelectorAll('main > section'));
  const chapterDots = Array.from(document.querySelectorAll('.chapter-dot'));

  function updateScrollDrivenUI() {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? (window.scrollY / docHeight) * 100 : 0;
    scrollProgress.style.width = `${Math.min(100, Math.max(0, pct))}%`;

    if (timeline && timelineFill) {
      const rect = timeline.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const progress = Math.min(1, Math.max(0, (vh * 0.68 - rect.top) / Math.max(1, rect.height)));
      timelineFill.style.height = `${(progress * 100).toFixed(1)}%`;
    }
  }

  window.addEventListener('scroll', updateScrollDrivenUI, { passive: true });
  window.addEventListener('resize', updateScrollDrivenUI);
  updateScrollDrivenUI();

  chapterDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const target = document.getElementById(dot.dataset.target);
      if (target) target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  });

  const moodObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = entry.target.id;
        const mood = entry.target.dataset.mood || 'hero';
        moodBackdrop.className = `mood-backdrop mood-${mood}`;
        chapterDots.forEach((dot) => {
          dot.classList.toggle('active', dot.dataset.target === id);
        });
      });
    },
    { threshold: 0.42 }
  );
  sections.forEach((sec) => moodObserver.observe(sec));

  // ===== REVEAL ON SCROLL + SAFETY SWEEP =====
  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.05, rootMargin: '0px 0px -24px 0px' }
  );
  revealEls.forEach((el) => revealObserver.observe(el));

  function sweepVisibleReveals() {
    const vh = window.innerHeight || 900;
    revealEls.forEach((el) => {
      if (el.classList.contains('visible')) return;
      if (el.getBoundingClientRect().top < vh * 0.98) {
        el.classList.add('visible');
        revealObserver.unobserve(el);
      }
    });
  }
  window.addEventListener('scroll', sweepVisibleReveals, { passive: true });
  window.addEventListener('load', sweepVisibleReveals);
  sweepVisibleReveals();

  // ===== POINTER GLOW & CARD LIGHT =====
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const astrolabe = document.getElementById('konya-astrolabe');

  if (canHover && !prefersReducedMotion) {
    window.addEventListener(
      'pointermove',
      (e) => {
        pointerGlow.classList.add('is-active');
        pointerGlow.style.left = `${e.clientX}px`;
        pointerGlow.style.top = `${e.clientY}px`;
        if (astrolabe) {
          const rx = (e.clientY / window.innerHeight - 0.5) * -5;
          const ry = (e.clientX / window.innerWidth - 0.5) * 5;
          astrolabe.style.transform = `perspective(700px) rotateX(${rx}deg) rotateY(${ry}deg)`;
        }
      },
      { passive: true }
    );

    document.querySelectorAll('.memory-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        card.style.setProperty('--my', `${e.clientY - rect.top}px`);
      });
    });
  }

  // ===== KONYA INTERACTIVE STARLIGHT PULSE =====
  const konyaWhispers = [
    'Aynı aya bakıyoruz',
    'Mesafe sadece haritada',
    "Konya'nın gecesine selam olsun",
    'Sesin hâlâ kalbimde'
  ];
  let whisperIdx = 0;
  const konyaWhisperEl = document.getElementById('konya-whisper');
  const sendStarlightBtn = document.getElementById('send-starlight-btn');
  const travelSpark = document.getElementById('konya-travel-spark');
  const sparkMotion = document.getElementById('konya-spark-motion');
  const konyaStarHalo = document.getElementById('konya-star-halo');

  function sendStarlightPulse() {
    whisperIdx = (whisperIdx + 1) % konyaWhispers.length;
    konyaWhisperEl.textContent = konyaWhispers[whisperIdx];

    if (travelSpark && sparkMotion && !prefersReducedMotion) {
      travelSpark.setAttribute('opacity', '1');
      try {
        sparkMotion.beginElement();
      } catch {
        // Fallback if SMIL beginElement unavailable
      }
      setTimeout(() => {
        if (konyaStarHalo) {
          const rect = konyaStarHalo.getBoundingClientRect();
          spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 18, 'rose');
        }
        travelSpark.setAttribute('opacity', '0');
      }, 1150);
    }
  }

  sendStarlightBtn.addEventListener('click', sendStarlightPulse);
  astrolabe.addEventListener('click', sendStarlightPulse);

  // ===== MEMORIES FILTER & KEEPSAKE LIGHTBOX MODAL =====
  const memoryReflectionNotes = [
    'Binlerce mesajın arasında kalbimin ilk kez durup baktığı yer.',
    'Gece yarılarını sabaha bağlayan sesin, mesafeyi unutturan en güzel sığınak.',
    'O gün ekrandan çıkıp gerçeğe dönüştün; zaman o sarılmada durdu.',
    'İki elin bir ipteki sıcaklığı ve gökyüzüne emanet edilen sessiz bir dua.',
    'Skor tabelası hiç önemli değildi; önemli olan senin kahkahanın yankısıydı.',
    'En sıradan günde bile yan yana yürümek her şeyi özel kılmaya yetti.',
    'İçine emeğini ve sevgini kattığın o dilim, hayatımın en tatlı hatırası.',
    'Hikayemizin en güzel sayfaları hâlâ önümüzde yazılmayı bekliyor.'
  ];

  const filterPills = Array.from(document.querySelectorAll('.filter-pill'));
  const memoryBento = document.getElementById('memory-bento');
  const memoryCards = Array.from(document.querySelectorAll('.memory-card'));

  filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const f = pill.dataset.filter;
      filterPills.forEach((p) => {
        const active = p === pill;
        p.classList.toggle('active', active);
        p.setAttribute('aria-selected', String(active));
      });
      memoryBento.classList.toggle('is-filtered', f !== 'all');
      memoryCards.forEach((card) => {
        const show = f === 'all' || card.dataset.cat === f;
        card.classList.toggle('is-filtered-out', !show);
      });
    });
  });

  const memoryModal = document.getElementById('memory-modal');
  const modalBackdrop = document.getElementById('modal-backdrop');
  const modalCloseBtn = document.getElementById('modal-close-btn');
  const modalArt = document.getElementById('modal-art');
  const modalDate = document.getElementById('modal-date');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-desc');
  const modalNote = document.getElementById('modal-note');
  const modalPrevBtn = document.getElementById('modal-prev-btn');
  const modalNextBtn = document.getElementById('modal-next-btn');
  let activeModalIndex = 0;

  function openMemoryModal(idx) {
    activeModalIndex = (idx + memoryCards.length) % memoryCards.length;
    const card = memoryCards[activeModalIndex];
    modalArt.innerHTML = card.querySelector('.mc-art').innerHTML;
    modalDate.textContent = card.querySelector('.mc-date').textContent;
    modalTitle.textContent = card.querySelector('.mc-title').textContent;
    modalDesc.textContent = card.querySelector('.mc-desc').textContent;
    modalNote.textContent = memoryReflectionNotes[activeModalIndex];
    memoryModal.classList.remove('hidden');
    modalCloseBtn.focus();
  }

  function closeMemoryModal() {
    memoryModal.classList.add('hidden');
  }

  memoryCards.forEach((card) => {
    card.addEventListener('click', () => openMemoryModal(Number(card.dataset.index)));
  });
  modalCloseBtn.addEventListener('click', closeMemoryModal);
  modalBackdrop.addEventListener('click', closeMemoryModal);
  modalPrevBtn.addEventListener('click', () => openMemoryModal(activeModalIndex - 1));
  modalNextBtn.addEventListener('click', () => openMemoryModal(activeModalIndex + 1));

  document.addEventListener('keydown', (e) => {
    if (memoryModal.classList.contains('hidden')) return;
    if (e.key === 'Escape') closeMemoryModal();
    if (e.key === 'ArrowLeft') openMemoryModal(activeModalIndex - 1);
    if (e.key === 'ArrowRight') openMemoryModal(activeModalIndex + 1);
  });

  // ===== COUNTDOWN HOROLOGY DIAL =====
  const events = [
    { name: '11 Haziran — Yıldönümümüze', month: 6, day: 11, label: 'Yıldönümüne kaç gün' },
    { name: "12 Haziran — Yasemin'in Doğum Günü", month: 6, day: 12, label: 'Doğum gününe kaç gün' },
    { name: '24 Ekim — İlk Buluşma Yıldönümü', month: 10, day: 24, label: 'İlk buluşmaya kaç gün' }
  ];
  let currentEventIdx = 0;

  const cdTabs = Array.from(document.querySelectorAll('.ctab'));
  const cdLabel = document.getElementById('cd-label');
  const cdEventName = document.getElementById('cd-event-name');
  const cdDays = document.getElementById('cd-days');
  const cdHours = document.getElementById('cd-hours');
  const cdMins = document.getElementById('cd-mins');
  const cdSecs = document.getElementById('cd-secs');
  const cdOrbitArc = document.getElementById('cd-orbit-arc');
  const cdOrbitStar = document.getElementById('cd-orbit-star');
  const cdPct = document.getElementById('cd-pct');
  const cdYearCaption = document.getElementById('cd-year-caption');
  const ORBIT_CIRCUMFERENCE = 2 * Math.PI * 76;

  function updateCountdown() {
    const now = new Date();
    const ev = events[currentEventIdx];
    let target = new Date(now.getFullYear(), ev.month - 1, ev.day, 0, 0, 0);
    if (target <= now) {
      target = new Date(now.getFullYear() + 1, ev.month - 1, ev.day, 0, 0, 0);
    }
    const prevTarget = new Date(target.getFullYear() - 1, ev.month - 1, ev.day, 0, 0, 0);

    const diff = Math.max(0, target - now);
    cdDays.textContent = String(Math.floor(diff / 86400000)).padStart(2, '0');
    cdHours.textContent = String(Math.floor((diff % 86400000) / 3600000)).padStart(2, '0');
    cdMins.textContent = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
    cdSecs.textContent = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');

    const ratio = Math.min(1, Math.max(0, (now - prevTarget) / Math.max(1, target - prevTarget)));
    const pctInt = Math.round(ratio * 100);
    cdPct.textContent = `${pctInt}%`;
    cdYearCaption.textContent = `Yıllık döngüde %${pctInt} tamamlandı`;

    const offset = ORBIT_CIRCUMFERENCE * (1 - ratio);
    cdOrbitArc.setAttribute('stroke-dashoffset', offset.toFixed(2));
    const angle = ratio * Math.PI * 2 - Math.PI / 2;
    cdOrbitStar.setAttribute('cx', (90 + 76 * Math.cos(angle)).toFixed(2));
    cdOrbitStar.setAttribute('cy', (90 + 76 * Math.sin(angle)).toFixed(2));
  }

  cdTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      currentEventIdx = Number(tab.dataset.event);
      cdTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      cdEventName.textContent = events[currentEventIdx].name;
      cdLabel.textContent = events[currentEventIdx].label;
      updateCountdown();
    });
  });
  updateCountdown();
  setInterval(updateCountdown, 1000);

  // ===== 3D WAX-SEALED LETTER =====
  const envelopeWrapper = document.getElementById('envelope-wrapper');
  const openLetterBtn = document.getElementById('open-letter-btn');
  const closeLetterBtn = document.getElementById('close-letter-btn');
  const letterPaper = document.getElementById('letter-paper');

  openLetterBtn.addEventListener('click', () => {
    openLetterBtn.classList.add('is-opening');
    openLetterBtn.setAttribute('aria-expanded', 'true');
    const rect = openLetterBtn.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 26, 'gold');

    setTimeout(() => {
      envelopeWrapper.classList.add('hidden');
      letterPaper.hidden = false;
      openLetterBtn.classList.remove('is-opening');
    }, prefersReducedMotion ? 10 : 380);
  });

  closeLetterBtn.addEventListener('click', () => {
    letterPaper.hidden = true;
    envelopeWrapper.classList.remove('hidden');
    openLetterBtn.setAttribute('aria-expanded', 'false');
    openLetterBtn.focus();
  });

  // ===== STATS & KALBİMDEN BİR NEDEN =====
  const statsGrid = document.getElementById('stats-grid');
  const s3Hours = document.getElementById('s3-hours');

  function animateValue(el, target, duration) {
    if (prefersReducedMotion) {
      el.textContent = String(target);
      return;
    }
    const start = performance.now();
    function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(target * eased));
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  let statsAnimated = false;
  const statsObserver = new IntersectionObserver(
    (entries) => {
      if (statsAnimated) return;
      if (entries.some((e) => e.isIntersecting)) {
        statsAnimated = true;
        const diffMs = Math.max(0, Date.now() - relationshipStart.getTime());
        const daysTogether = Math.max(1, Math.floor(diffMs / 86400000));
        const hoursTogether = Math.max(1, Math.floor(diffMs / 3600000));
        animateValue(document.getElementById('s1'), 3, 700);
        animateValue(document.getElementById('s2'), 1, 500);
        animateValue(document.getElementById('s3'), daysTogether, 1100);
        s3Hours.textContent = `${hoursTogether.toLocaleString('tr-TR')} saat`;
        statsObserver.disconnect();
      }
    },
    { threshold: 0.25 }
  );
  statsObserver.observe(statsGrid);

  const reasons = [
    'Binlerce kişilik YKS grubunda bile mesajlarının arasından kalbime dokunan o sıcaklığın için.',
    'Geç saatlere kadar konuşurken sesinin her mesafeyi tek cümlede eritmesi için.',
    '24 Ekim’de ilk sarılışımızda bütün bekleyişleri tek bir ana sığdırdığın için.',
    '24 Aralık gecesi el ele tutup gökyüzüne bıraktığımız o dilek balonundaki umudun için.',
    'Bowling’de gülüşünle sıradan bir oyunu bile hayatımın en güzel anısına çevirdiğin için.',
    'Askılıklar arasında gezerken bile yanındayken dünyanın en huzurlu yerinde hissettirdiğin için.',
    'Emeğini ve sevgini katıp yaptığın o cheesecake’teki ince düşüncen için.',
    'Konya’da olsan da her gece aynı aya bakıp aynı kalpte buluşabilmemiz için.'
  ];
  let reasonIdx = 0;
  const reasonTextEl = document.getElementById('reason-text');
  const reasonIndexEl = document.getElementById('reason-index');
  const nextReasonBtn = document.getElementById('next-reason-btn');

  function showReason(idx) {
    reasonIdx = idx % reasons.length;
    reasonTextEl.style.opacity = '0';
    setTimeout(() => {
      reasonTextEl.textContent = `“${reasons[reasonIdx]}”`;
      reasonIndexEl.textContent = `${reasonIdx + 1} / ${reasons.length}`;
      reasonTextEl.style.opacity = '1';
    }, prefersReducedMotion ? 0 : 180);
  }
  reasonTextEl.textContent = `“${reasons[0]}”`;
  nextReasonBtn.addEventListener('click', () => showReason(reasonIdx + 1));

  // ===== SKY LANTERN & WISHES =====
  const WISH_STORAGE_KEY = 'yaso_wishes_v1';
  const lanternTrigger = document.getElementById('lantern-trigger');
  const wishForm = document.getElementById('wish-form');
  const wishInput = document.getElementById('wish-input');
  const savedWishesWrap = document.getElementById('saved-wishes-wrap');
  const savedWishesList = document.getElementById('saved-wishes-list');
  const distantLanterns = document.getElementById('distant-lanterns');

  function loadWishes() {
    try {
      const raw = localStorage.getItem(WISH_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(-6) : [];
    } catch {
      return [];
    }
  }

  function saveWish(text) {
    try {
      const current = loadWishes();
      current.push(text);
      localStorage.setItem(WISH_STORAGE_KEY, JSON.stringify(current.slice(-6)));
    } catch {
      // Storage disabled
    }
  }

  function renderSavedWishes() {
    const wishes = loadWishes();
    savedWishesList.innerHTML = '';
    distantLanterns.innerHTML = '';
    if (!wishes.length) {
      savedWishesWrap.classList.add('hidden');
      return;
    }
    savedWishesWrap.classList.remove('hidden');
    wishes.forEach((w, i) => {
      const chip = document.createElement('span');
      chip.className = 'wish-chip';
      chip.textContent = w;
      savedWishesList.appendChild(chip);

      const dot = document.createElement('span');
      dot.className = 'mini-sky-lantern';
      const slots = [14, 24, 34, 68, 78, 86];
      dot.style.left = `${slots[i % slots.length]}%`;
      dot.style.top = `${18 + ((i * 19) % 42)}%`;
      dot.style.animationDelay = `${i * 0.4}s`;
      distantLanterns.appendChild(dot);
    });
  }

  function launchFloatingLantern(text) {
    const el = document.createElement('div');
    el.className = 'floating-lantern';
    el.style.setProperty('--drift', `${(Math.random() - 0.5) * 90}px`);
    el.innerHTML = `
      <svg viewBox="0 0 80 106" fill="none" aria-hidden="true">
        <path d="M18 34 C18 14 29 7 40 7 C51 7 62 14 62 34 L54 78 H26 L18 34Z" fill="rgba(228,190,118,0.88)" stroke="#f8f2e8" stroke-width="1.2"/>
        <path d="M40 75 C43 68 43 63 40 59 C37 63 37 68 40 75Z" fill="#fff7d6"/>
      </svg>
    `;
    const ribbon = document.createElement('span');
    ribbon.className = 'floating-lantern-ribbon';
    ribbon.textContent = text;
    el.appendChild(ribbon);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 5500);
  }

  lanternTrigger.addEventListener('click', () => {
    const rect = lanternTrigger.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 26, 'gold');
  });

  wishForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = wishInput.value.trim() || 'Mutluluk diliyorum';
    saveWish(text);
    renderSavedWishes();
    launchFloatingLantern(text);
    const rect = lanternTrigger.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 34, 'gold');
    wishInput.value = '';
  });
  renderSavedWishes();

  // ===== 21 BIRTHDAY CANDLES (TAP, SWIPE, CASCADE) =====
  const candlesDeck = document.getElementById('candles-deck');
  const candlesBack = document.getElementById('candles-back');
  const candlesFront = document.getElementById('candles-front');
  const blowAllBtn = document.getElementById('blow-all-btn');
  const relightBtn = document.getElementById('relight-btn');
  const birthdayCounter = document.getElementById('birthday-counter');
  const birthdayMessage = document.getElementById('birthday-message');
  const cakeAura = document.getElementById('cake-aura');

  const candleButtons = [];
  let birthdayCelebrated = false;

  for (let i = 0; i < 21; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'candle-btn';
    btn.setAttribute('aria-label', `${i + 1}. mum — söndürmek için dokun`);
    btn.innerHTML = '<span class="candle-flame"></span><span class="candle-smoke"></span>';
    btn.addEventListener('click', () => extinguishCandle(btn));
    candleButtons.push(btn);
    if (i < 10) candlesBack.appendChild(btn);
    else candlesFront.appendChild(btn);
  }

  function updateCandleState() {
    const remaining = candleButtons.filter((c) => !c.classList.contains('is-blown')).length;
    cakeAura.style.opacity = String(0.15 + (remaining / 21) * 0.85);
    if (remaining > 0) {
      birthdayCounter.textContent = `${remaining} mum yanıyor — dokun veya üzerinden kaydır`;
    } else {
      birthdayCounter.textContent = 'Tüm mumlar üflendi — dileğin kabul olsun';
      if (!birthdayCelebrated) {
        birthdayCelebrated = true;
        birthdayMessage.classList.add('show');
        blowAllBtn.classList.add('hidden');
        relightBtn.classList.remove('hidden');
        launchCelebration();
      }
    }
  }

  function extinguishCandle(btn) {
    if (btn.classList.contains('is-blown')) return;
    btn.classList.add('is-blown');
    updateCandleState();
  }

  // Swipe / breeze support across candles
  let pointerSwiping = false;
  candlesDeck.addEventListener('pointerdown', () => { pointerSwiping = true; });
  window.addEventListener('pointerup', () => { pointerSwiping = false; });
  candlesDeck.addEventListener('pointermove', (e) => {
    if (!pointerSwiping) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY);
    const candle = hit && hit.closest('.candle-btn');
    if (candle) extinguishCandle(candle);
  });

  blowAllBtn.addEventListener('click', () => {
    const lit = candleButtons.filter((c) => !c.classList.contains('is-blown'));
    lit.forEach((btn, idx) => {
      setTimeout(() => extinguishCandle(btn), prefersReducedMotion ? 0 : idx * 45);
    });
  });

  relightBtn.addEventListener('click', () => {
    birthdayCelebrated = false;
    candleButtons.forEach((btn) => btn.classList.remove('is-blown'));
    birthdayMessage.classList.remove('show');
    relightBtn.classList.add('hidden');
    blowAllBtn.classList.remove('hidden');
    updateCandleState();
  });

  // ===== UNIFIED 60FPS CANVAS (3-DEPTH STARS, SHOOTING STARS, MOTES, PETALS) =====
  const canvas = document.getElementById('sky-canvas');
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let dpr = 1;

  const stars = [];
  const motes = [];
  const bursts = [];
  const petals = [];
  const shootingStars = [];
  const MAX_BURSTS = 180;

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initSky() {
    stars.length = 0;
    motes.length = 0;
    const starCount = width < 768 ? 60 : 105;
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.45 + 0.35,
        depth: Math.random() * 0.6 + 0.2,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.014 + 0.005,
        warm: Math.random() > 0.72
      });
    }
    const moteCount = width < 768 ? 14 : 26;
    for (let i = 0; i < moteCount; i++) {
      motes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.16,
        vy: -(Math.random() * 0.24 + 0.07),
        r: Math.random() * 1.8 + 0.8,
        alpha: Math.random() * 0.32 + 0.12
      });
    }
  }

  function spawnBurst(x, y, count, tone) {
    if (prefersReducedMotion) return;
    for (let i = 0; i < count; i++) {
      if (bursts.length >= MAX_BURSTS) bursts.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3.4 + 0.8;
      bursts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        r: Math.random() * 2.4 + 1,
        alpha: 1,
        decay: Math.random() * 0.015 + 0.012,
        color: tone === 'gold' ? '228, 190, 118' : '229, 156, 171'
      });
    }
  }

  function launchCelebration() {
    if (prefersReducedMotion) return;
    const rect = birthdayMessage.getBoundingClientRect();
    const cx = rect.left + rect.width / 2 || width / 2;
    const cy = rect.top || height * 0.55;
    spawnBurst(cx, cy, 48, 'gold');
    setTimeout(() => spawnBurst(cx - 80, cy - 30, 32, 'rose'), 180);
    setTimeout(() => spawnBurst(cx + 80, cy - 30, 32, 'gold'), 320);

    for (let i = 0; i < 42; i++) {
      petals.push({
        x: Math.random() * width,
        y: -20 - Math.random() * 180,
        vx: (Math.random() - 0.5) * 1.1,
        vy: Math.random() * 1.6 + 1.1,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.05,
        w: Math.random() * 7 + 6,
        h: Math.random() * 4 + 4,
        alpha: 0.9,
        gold: Math.random() > 0.65
      });
    }
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('button, input, a')) return;
    spawnBurst(e.clientX, e.clientY, 8, Math.random() > 0.5 ? 'gold' : 'rose');
  });

  let frameCounter = 0;
  function renderFrame() {
    if (document.hidden) {
      requestAnimationFrame(renderFrame);
      return;
    }

    frameCounter++;
    ctx.clearRect(0, 0, width, height);

    const scrollY = window.scrollY || 0;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.phase += s.speed;
      const py = ((s.y - scrollY * s.depth * 0.14) % height + height) % height;
      const a = 0.22 + (Math.sin(s.phase) + 1) * 0.34;
      ctx.fillStyle = s.warm ? `rgba(228, 190, 118, ${a})` : `rgba(248, 242, 232, ${a})`;
      ctx.beginPath();
      ctx.arc(s.x, py, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!prefersReducedMotion) {
      if (frameCounter % 360 === 120 && shootingStars.length < 1) {
        shootingStars.push({
          x: Math.random() * width * 0.7,
          y: Math.random() * height * 0.35,
          vx: 8,
          vy: 3.4,
          life: 1
        });
      }
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const sh = shootingStars[i];
        ctx.strokeStyle = `rgba(248, 242, 232, ${sh.life * 0.65})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(sh.x, sh.y);
        ctx.lineTo(sh.x - sh.vx * 5, sh.y - sh.vy * 5);
        ctx.stroke();
        sh.x += sh.vx;
        sh.y += sh.vy;
        sh.life -= 0.032;
        if (sh.life <= 0) shootingStars.splice(i, 1);
      }

      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -10) {
          m.y = height + 10;
          m.x = Math.random() * width;
        }
        if (m.x < -10) m.x = width + 10;
        if (m.x > width + 10) m.x = -10;
        ctx.fillStyle = `rgba(228, 190, 118, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.x += b.vx;
      b.y += b.vy;
      b.vy += 0.045;
      b.alpha -= b.decay;
      if (b.alpha <= 0) {
        bursts.splice(i, 1);
        continue;
      }
      ctx.fillStyle = `rgba(${b.color}, ${b.alpha})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.x += p.vx + Math.sin(p.y * 0.02) * 0.35;
      p.y += p.vy;
      p.rot += p.vrot;
      if (p.y > height + 30) {
        petals.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.gold ? `rgba(228, 190, 118, ${p.alpha})` : `rgba(229, 156, 171, ${p.alpha})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.w, p.h, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    requestAnimationFrame(renderFrame);
  }

  resizeCanvas();
  initSky();
  window.addEventListener('resize', () => {
    resizeCanvas();
    initSky();
  });
  requestAnimationFrame(renderFrame);
})();
