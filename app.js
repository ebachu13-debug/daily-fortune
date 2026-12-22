import { FORTUNE_DECK } from './fortunes.js';

const POSITION_LABELS = ['첫 번째', '두 번째', '세 번째'];
const STORAGE_PREFIX = 'daily-fortune-v1:';

const state = {
  phase: 'idle', // 'idle' | 'shuffling' | 'revealed'
  dealtCards: [],
  selectedIndex: null,
  selectedReading: null,
  peeked: false,
  drawCount: 0,
};

const els = {
  todayDate: document.getElementById('today-date'),
  stagePrompt: document.getElementById('stage-prompt'),
  cardStage: document.getElementById('card-stage'),
  stageControls: document.getElementById('stage-controls'),
  btnShuffle: document.getElementById('btn-shuffle'),
  resultPanel: document.getElementById('result-panel'),
  resultEyebrow: document.getElementById('result-eyebrow'),
  resultTitle: document.getElementById('result-title'),
  resultHeadline: document.getElementById('result-headline'),
  resultGrade: document.getElementById('result-grade'),
  resultSummary: document.getElementById('result-summary'),
  resultScore: document.getElementById('result-score'),
  resultOverall: document.getElementById('result-overall'),
  resultLove: document.getElementById('result-love'),
  resultWork: document.getElementById('result-work'),
  resultWealth: document.getElementById('result-wealth'),
  resultColorSwatch: document.getElementById('result-color-swatch'),
  resultColor: document.getElementById('result-color'),
  resultItem: document.getElementById('result-item'),
  resultTime: document.getElementById('result-time'),
  btnRedraw: document.getElementById('btn-redraw'),
  btnCopy: document.getElementById('btn-copy'),
  btnPeek: document.getElementById('btn-peek'),
  firstDrawBar: document.getElementById('first-draw-bar'),
  firstDrawText: document.getElementById('first-draw-text'),
  btnRestoreFirst: document.getElementById('btn-restore-first'),
  toast: document.getElementById('toast'),
};

const cardSlots = Array.from(document.querySelectorAll('.card-slot'));
const cardButtons = Array.from(document.querySelectorAll('.fortune-card'));
const cardFrontImgs = cardButtons.map((btn) => btn.querySelector('.card-front-img'));
const cardCaptions = [0, 1, 2].map((i) => document.getElementById(`card-caption-${i}`));

let toastTimer = null;

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDateSeed() {
  const key = getTodayKey();
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function formatKoreanDate() {
  const now = new Date();
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(now);
}

function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickVariant(card, offset = 0) {
  const idx = (getDateSeed() + offset) % card.variants.length;
  return { variantIndex: idx, variant: card.variants[idx] };
}

function preloadDeckImages() {
  FORTUNE_DECK.forEach((card) => {
    const img = new Image();
    img.src = card.image;
  });
}

function getSavedFirstDraw() {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + getTodayKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const card = FORTUNE_DECK.find((c) => c.id === parsed.cardId);
    if (!card) return null;
    const variantIndex = Number.isInteger(parsed.variantIndex)
      ? parsed.variantIndex % card.variants.length
      : 0;
    return { card, variantIndex };
  } catch {
    return null;
  }
}

function saveFirstDrawIfEmpty(cardId, variantIndex) {
  try {
    const key = STORAGE_PREFIX + getTodayKey();
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({ cardId, variantIndex }));
    }
  } catch {
    // Ignore storage errors in private browsing modes
  }
}

function renderFirstDrawFooter() {
  const saved = getSavedFirstDraw();
  if (!saved) {
    els.firstDrawBar.hidden = true;
    return;
  }

  const isCurrentlyShowingSaved =
    state.phase === 'revealed' &&
    state.selectedReading &&
    state.selectedReading.card.id === saved.card.id &&
    state.selectedReading.variantIndex === saved.variantIndex;

  els.firstDrawText.textContent = `오늘 처음 뽑은 그림: ${saved.card.name} (${saved.card.grade})`;
  els.btnRestoreFirst.hidden = Boolean(isCurrentlyShowingSaved);
  els.firstDrawBar.hidden = false;
}

function dealThreeCards() {
  state.dealtCards = shuffleArray(FORTUNE_DECK).slice(0, 3);
  state.selectedIndex = null;
  state.selectedReading = null;
  state.peeked = false;
  state.phase = 'idle';

  els.cardStage.classList.remove('is-revealed', 'is-shuffling');
  els.stageControls.classList.remove('is-hidden');
  els.resultPanel.hidden = true;
  els.btnPeek.hidden = false;
  els.stagePrompt.textContent = '뒤집어진 세 장의 그림 중 마음이 이끄는 한 장을 선택해 보세요.';

  cardSlots.forEach((slot, i) => {
    slot.classList.remove('is-selected', 'is-dimmed', 'is-peeked');
    const btn = cardButtons[i];
    btn.classList.remove('is-flipped');
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', `${POSITION_LABELS[i]} 뒤집어진 그림 선택`);
    btn.style.setProperty('--rx', '0deg');
    btn.style.setProperty('--ry', '0deg');

    const card = state.dealtCards[i];
    cardFrontImgs[i].src = card.image;
    cardFrontImgs[i].alt = card.alt;
    cardCaptions[i].textContent = POSITION_LABELS[i];
  });

  renderFirstDrawFooter();
}

function renderReading(card, variantIndex, labelPrefix = '선택한 그림') {
  const variant = card.variants[variantIndex];
  state.selectedReading = { card, variantIndex, variant };

  els.resultEyebrow.textContent = labelPrefix;
  els.resultTitle.textContent = card.fullTitle;
  els.resultHeadline.textContent = variant.headline;
  els.resultGrade.textContent = card.grade;
  els.resultSummary.textContent = variant.summary;
  els.resultOverall.textContent = variant.overall;
  els.resultLove.textContent = variant.love;
  els.resultWork.textContent = variant.work;
  els.resultWealth.textContent = variant.wealth;

  els.resultScore.innerHTML = '';
  els.resultScore.setAttribute('aria-label', `오늘의 기운 ${card.score}점 / 5점`);
  for (let i = 1; i <= 5; i += 1) {
    const dot = document.createElement('span');
    dot.className = i <= card.score ? 'score-dot is-filled' : 'score-dot';
    els.resultScore.appendChild(dot);
  }

  els.resultColorSwatch.style.backgroundColor = variant.color.hex;
  els.resultColor.textContent = variant.color.name;
  els.resultItem.textContent = variant.item;
  els.resultTime.textContent = variant.time;

  els.resultPanel.hidden = false;
  els.resultPanel.style.animation = 'none';
  void els.resultPanel.offsetWidth;
  els.resultPanel.style.animation = '';
}

function selectCard(index) {
  if (state.phase === 'shuffling') return;

  // If already revealed and user clicks an unchosen card, peek at it softly
  if (state.phase === 'revealed') {
    if (index !== state.selectedIndex && !cardButtons[index].classList.contains('is-flipped')) {
      peekSingleCard(index);
    }
    return;
  }

  state.phase = 'revealed';
  state.selectedIndex = index;
  const chosenCard = state.dealtCards[index];
  const { variantIndex } = pickVariant(chosenCard, state.drawCount);
  state.drawCount += 1;

  saveFirstDrawIfEmpty(chosenCard.id, variantIndex);

  els.cardStage.classList.add('is-revealed');
  els.stageControls.classList.add('is-hidden');
  els.stagePrompt.textContent = `${chosenCard.name} 그림을 선택하셨습니다. 오늘의 운세를 확인해 보세요.`;

  cardSlots.forEach((slot, i) => {
    const btn = cardButtons[i];
    btn.style.setProperty('--rx', '0deg');
    btn.style.setProperty('--ry', '0deg');

    if (i === index) {
      slot.classList.add('is-selected');
      btn.classList.add('is-flipped');
      btn.setAttribute('aria-pressed', 'true');
      btn.setAttribute('aria-label', `선택한 그림: ${chosenCard.fullTitle}`);
      cardCaptions[i].textContent = `${chosenCard.name} · 선택함`;
    } else {
      slot.classList.add('is-dimmed');
      btn.setAttribute('aria-label', `${POSITION_LABELS[i]} 그림 확인하기`);
      cardCaptions[i].textContent = '살짝 보기';
    }
  });

  renderReading(chosenCard, variantIndex, `${POSITION_LABELS[index]}로 고른 그림`);
  renderFirstDrawFooter();

  setTimeout(() => {
    const rect = els.resultPanel.getBoundingClientRect();
    if (rect.top > window.innerHeight * 0.72) {
      els.resultPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, 320);
}

function peekSingleCard(index) {
  const card = state.dealtCards[index];
  cardButtons[index].classList.add('is-flipped');
  cardButtons[index].setAttribute('aria-label', `확인한 다른 그림: ${card.fullTitle}`);
  cardSlots[index].classList.remove('is-dimmed');
  cardSlots[index].classList.add('is-peeked');
  cardCaptions[index].textContent = card.name;

  const allFlipped = cardButtons.every((btn) => btn.classList.contains('is-flipped'));
  if (allFlipped) {
    state.peeked = true;
    els.btnPeek.hidden = true;
  }
}

function peekRemainingCards() {
  if (state.phase !== 'revealed' || state.peeked) return;
  cardButtons.forEach((btn, i) => {
    if (i !== state.selectedIndex && !btn.classList.contains('is-flipped')) {
      setTimeout(() => peekSingleCard(i), i * 90);
    }
  });
  state.peeked = true;
  els.btnPeek.hidden = true;
}

function shuffleWithAnimation() {
  if (state.phase === 'shuffling') return;
  const wasRevealed = state.phase === 'revealed';
  state.phase = 'shuffling';
  els.btnShuffle.disabled = true;

  if (wasRevealed) {
    els.resultPanel.hidden = true;
    els.cardStage.classList.remove('is-revealed');
    cardSlots.forEach((slot) => slot.classList.remove('is-selected', 'is-dimmed', 'is-peeked'));
    cardButtons.forEach((btn) => btn.classList.remove('is-flipped'));
  }

  const startDelay = wasRevealed ? 360 : 0;

  setTimeout(() => {
    els.cardStage.classList.add('is-shuffling');
    els.stagePrompt.textContent = '그림 세 장을 새롭게 섞고 있습니다…';

    setTimeout(() => {
      dealThreeCards();
      els.btnShuffle.disabled = false;
    }, 440);
  }, startDelay);
}

function restoreFirstDraw() {
  const saved = getSavedFirstDraw();
  if (!saved || state.phase === 'shuffling') return;

  const others = shuffleArray(FORTUNE_DECK.filter((c) => c.id !== saved.card.id)).slice(0, 2);
  state.dealtCards = [others[0], saved.card, others[1]];
  state.selectedIndex = 1;
  state.peeked = false;
  state.phase = 'revealed';

  els.cardStage.classList.add('is-revealed');
  els.stageControls.classList.add('is-hidden');
  els.btnPeek.hidden = false;
  els.stagePrompt.textContent = `오늘 처음 뽑으신 ${saved.card.name} 그림의 운세입니다.`;

  cardSlots.forEach((slot, i) => {
    const card = state.dealtCards[i];
    const btn = cardButtons[i];
    cardFrontImgs[i].src = card.image;
    cardFrontImgs[i].alt = card.alt;
    slot.classList.remove('is-selected', 'is-dimmed', 'is-peeked');
    btn.classList.remove('is-flipped');

    if (i === 1) {
      slot.classList.add('is-selected');
      btn.classList.add('is-flipped');
      btn.setAttribute('aria-pressed', 'true');
      cardCaptions[i].textContent = `${card.name} · 첫 뽑기`;
    } else {
      slot.classList.add('is-dimmed');
      btn.setAttribute('aria-pressed', 'false');
      cardCaptions[i].textContent = '살짝 보기';
    }
  });

  renderReading(saved.card, saved.variantIndex, '오늘의 첫 운세');
  renderFirstDrawFooter();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('is-visible');
  }, 2200);
}

async function copyCurrentFortune() {
  if (!state.selectedReading) return;
  const { card, variant } = state.selectedReading;
  const text = [
    `[${formatKoreanDate()} · 오늘의 그림 운세]`,
    `선택한 그림: ${card.fullTitle} (${card.grade})`,
    `"${variant.headline}"`,
    '',
    variant.summary,
    '',
    `• 총운: ${variant.overall}`,
    `• 인연: ${variant.love}`,
    `• 일·학업: ${variant.work}`,
    `• 재물: ${variant.wealth}`,
    `• 행운의 색: ${variant.color.name} / 물건: ${variant.item} / 시간: ${variant.time}`,
  ].join('\n');

  try {
    await navigator.clipboard.writeText(text);
    showToast('오늘의 운세를 클립보드에 복사했어요.');
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    showToast('오늘의 운세를 클립보드에 복사했어요.');
  }
}

function bindPointerTilt() {
  const supportsHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!supportsHover) return;

  cardButtons.forEach((btn) => {
    btn.addEventListener('pointermove', (e) => {
      if (state.phase !== 'idle') return;
      const rect = btn.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * 8;
      const ry = (px - 0.5) * 10;
      btn.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      btn.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      btn.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      btn.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    });

    btn.addEventListener('pointerleave', () => {
      btn.style.setProperty('--rx', '0deg');
      btn.style.setProperty('--ry', '0deg');
    });
  });
}

function bindEvents() {
  cardButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => selectCard(idx));
  });

  els.btnShuffle.addEventListener('click', shuffleWithAnimation);
  els.btnRedraw.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    shuffleWithAnimation();
  });
  els.btnPeek.addEventListener('click', peekRemainingCards);
  els.btnCopy.addEventListener('click', copyCurrentFortune);
  els.btnRestoreFirst.addEventListener('click', restoreFirstDraw);

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (state.phase === 'idle' && ['1', '2', '3'].includes(e.key)) {
      e.preventDefault();
      selectCard(Number(e.key) - 1);
    }
  });

  bindPointerTilt();
}

function init() {
  els.todayDate.textContent = formatKoreanDate();
  preloadDeckImages();
  dealThreeCards();
  bindEvents();
}

init();
