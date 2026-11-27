(() => {
  'use strict';

  const els = {
    statusPill: document.getElementById('ai-status-pill'),
    statusText: document.getElementById('ai-status-text'),
    setupBanner: document.getElementById('setup-banner'),
    setupBannerMsg: document.getElementById('setup-banner-message'),
    form: document.getElementById('prompt-form'),
    topicInput: document.getElementById('topic-input'),
    explainBtn: document.getElementById('explain-btn'),
    charCount: document.getElementById('char-count'),
    validationError: document.getElementById('validation-error'),
    starterChips: document.querySelectorAll('.chip[data-prompt]'),
    loadingState: document.getElementById('loading-state'),
    loadingMessage: document.getElementById('loading-message'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    retryBtn: document.getElementById('retry-btn'),
    clarificationCard: document.getElementById('clarification-card'),
    clarificationQuestion: document.getElementById('clarification-question'),
    clarificationSuggestions: document.getElementById('clarification-suggestions'),
    resultsSection: document.getElementById('results-section'),
    understoodTopic: document.getElementById('understood-topic'),
    spellingBanner: document.getElementById('spelling-banner'),
    spellingBannerText: document.getElementById('spelling-banner-text'),
    confirmTopicBtn: document.getElementById('confirm-topic-btn'),
    editTopicBtn: document.getElementById('edit-topic-btn'),
    topicStandardActions: document.getElementById('topic-standard-actions'),
    refineTopicBtn: document.getElementById('refine-topic-btn'),
    topicEditForm: document.getElementById('topic-edit-form'),
    topicEditInput: document.getElementById('topic-edit-input'),
    cancelEditBtn: document.getElementById('cancel-edit-btn'),
    activeModeBadge: document.getElementById('active-mode-badge'),
    modeButtons: document.querySelectorAll('.btn-control[data-mode]'),
    uncertaintyCard: document.getElementById('uncertainty-card'),
    uncertaintyText: document.getElementById('uncertainty-text'),
    definitionText: document.getElementById('definition-text'),
    whyMattersText: document.getElementById('why-matters-text'),
    stepByStepList: document.getElementById('step-by-step-list'),
    exampleScenario: document.getElementById('example-scenario'),
    exampleWalkthrough: document.getElementById('example-walkthrough'),
    memeFormat: document.getElementById('meme-format'),
    memeTop: document.getElementById('meme-top'),
    memeBottom: document.getElementById('meme-bottom'),
    memeWhyFits: document.getElementById('meme-why-fits'),
    recapText: document.getElementById('recap-text'),
    rememberLine: document.getElementById('remember-line'),
    quizContainer: document.getElementById('quiz-container'),
    recallScore: document.getElementById('recall-score'),
  };

  const LOADING_MESSAGES = [
    'Wiring up neural nodes & cooking a fresh meme...',
    'Translating jargon into plain English...',
    'Building your Meme-to-Memory Loop quiz...',
  ];

  const MODE_LABELS = {
    standard: 'Standard Mode',
    simpler: 'Simpler Mode',
    detailed: 'Detailed Mode',
    regenerate_meme: 'Fresh Meme Mode',
  };

  const state = {
    aiConfigured: true,
    isLoading: false,
    lastRequest: null,
    currentData: null,
    activeMode: 'standard',
    recallStatus: [],
    loadingTimer: null,
  };

  function setStatusPill(kind, label) {
    els.statusPill.className = `status-pill ${kind}`;
    els.statusText.textContent = label;
  }

  function showSetupBanner(message) {
    if (message) {
      els.setupBannerMsg.textContent = message;
    }
    els.setupBanner.hidden = false;
  }

  function hideSetupBanner() {
    els.setupBanner.hidden = true;
  }

  async function checkHealth() {
    try {
      const res = await fetch('/api/health');
      if (!res.ok) {
        throw new Error('Health endpoint unavailable');
      }
      const health = await res.json();
      state.aiConfigured = Boolean(health.aiConfigured);
      if (state.aiConfigured) {
        setStatusPill('status-ready', `AI Ready (${health.model || 'Gemini'})`);
        hideSetupBanner();
      } else {
        setStatusPill('status-missing', 'Setup Needed (Missing API Key)');
        showSetupBanner(
          'BrainyBot is running, but GEMINI_API_KEY is missing on the server. Follow these steps to enable live AI explanations:'
        );
      }
    } catch {
      setStatusPill('status-error', 'Server Offline');
    }
  }

  function validatePrompt(raw) {
    const trimmed = raw.trim();
    if (!trimmed) {
      return 'Please enter a topic, word, or question for BrainyBot to explain.';
    }
    if (trimmed.length < 2) {
      return 'Please enter at least 2 characters.';
    }
    if (trimmed.length > 500) {
      return 'Please keep your prompt under 500 characters.';
    }
    return '';
  }

  function setValidationError(msg) {
    if (!msg) {
      els.validationError.hidden = true;
      els.validationError.textContent = '';
      return;
    }
    els.validationError.textContent = msg;
    els.validationError.hidden = false;
  }

  function setLoading(loading) {
    state.isLoading = loading;
    els.explainBtn.disabled = loading;
    els.modeButtons.forEach((btn) => {
      btn.disabled = loading;
    });

    if (state.loadingTimer) {
      clearInterval(state.loadingTimer);
      state.loadingTimer = null;
    }

    if (loading) {
      let idx = 0;
      els.loadingMessage.textContent = LOADING_MESSAGES[0];
      state.loadingTimer = setInterval(() => {
        idx = (idx + 1) % LOADING_MESSAGES.length;
        els.loadingMessage.textContent = LOADING_MESSAGES[idx];
      }, 2200);
      els.loadingState.hidden = false;
      els.errorState.hidden = true;
      els.clarificationCard.hidden = true;
    } else {
      els.loadingState.hidden = true;
    }
  }

  function showError(message, canRetry = true) {
    els.errorMessage.textContent = message;
    els.retryBtn.hidden = !canRetry || !state.lastRequest;
    els.errorState.hidden = false;
    els.clarificationCard.hidden = true;
  }

  function updateRecallScore(totalQuestions) {
    const gotItCount = state.recallStatus.filter((item) => item === 'got_it').length;
    els.recallScore.textContent = `${gotItCount} / ${totalQuestions} recalled`;
  }

  function openTopicEditor() {
    const current = state.currentData?.understoodTopic || state.lastRequest?.prompt || '';
    els.topicEditInput.value = current;
    els.topicEditForm.hidden = false;
    els.topicEditInput.focus();
  }

  function closeTopicEditor() {
    els.topicEditForm.hidden = true;
  }

  function renderClarification(data) {
    els.resultsSection.hidden = true;
    els.errorState.hidden = true;
    els.clarificationQuestion.textContent =
      data.clarifyingQuestion || 'Could you share a little more context about what you mean?';

    els.clarificationSuggestions.replaceChildren();
    const suggestions = Array.isArray(data.suggestedInterpretations)
      ? data.suggestedInterpretations.filter((item) => typeof item === 'string' && item.trim())
      : [];

    suggestions.forEach((suggestion) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = suggestion;
      btn.addEventListener('click', () => {
        els.topicInput.value = suggestion;
        updateCharCount();
        requestExplanation({ prompt: suggestion, mode: 'standard' });
      });
      els.clarificationSuggestions.appendChild(btn);
    });

    els.clarificationCard.hidden = false;
    els.topicInput.focus();
  }

  function renderQuiz(quizItems) {
    els.quizContainer.replaceChildren();
    const items = Array.isArray(quizItems) ? quizItems : [];
    state.recallStatus = items.map(() => null);
    updateRecallScore(items.length);

    items.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'quiz-card';

      const num = document.createElement('span');
      num.className = 'quiz-num';
      num.textContent = `Question ${index + 1}`;

      const questionEl = document.createElement('p');
      questionEl.className = 'quiz-question';
      questionEl.textContent = item.question || '';

      card.append(num, questionEl);

      if (item.hint) {
        const hintEl = document.createElement('p');
        hintEl.className = 'quiz-hint';
        hintEl.textContent = `Hint: ${item.hint}`;
        card.appendChild(hintEl);
      }

      const revealBtn = document.createElement('button');
      revealBtn.type = 'button';
      revealBtn.className = 'quiz-reveal-btn';
      revealBtn.setAttribute('aria-expanded', 'false');
      revealBtn.textContent = 'Reveal Answer';

      const answerBox = document.createElement('div');
      answerBox.className = 'quiz-answer-box';
      answerBox.hidden = true;

      const answerText = document.createElement('p');
      answerText.className = 'quiz-answer-text';
      answerText.textContent = item.answer || '';

      const recallActions = document.createElement('div');
      recallActions.className = 'recall-actions';

      const gotItBtn = document.createElement('button');
      gotItBtn.type = 'button';
      gotItBtn.className = 'recall-btn';
      gotItBtn.textContent = 'Got it!';

      const reviewBtn = document.createElement('button');
      reviewBtn.type = 'button';
      reviewBtn.className = 'recall-btn';
      reviewBtn.textContent = 'Review again';

      gotItBtn.addEventListener('click', () => {
        state.recallStatus[index] = 'got_it';
        gotItBtn.classList.add('is-got-it');
        reviewBtn.classList.remove('is-review');
        updateRecallScore(items.length);
      });

      reviewBtn.addEventListener('click', () => {
        state.recallStatus[index] = 'review';
        reviewBtn.classList.add('is-review');
        gotItBtn.classList.remove('is-got-it');
        updateRecallScore(items.length);
      });

      recallActions.append(gotItBtn, reviewBtn);
      answerBox.append(answerText, recallActions);

      revealBtn.addEventListener('click', () => {
        const willShow = answerBox.hidden;
        answerBox.hidden = !willShow;
        revealBtn.setAttribute('aria-expanded', String(willShow));
        revealBtn.textContent = willShow ? 'Hide Answer' : 'Reveal Answer';
      });

      card.append(revealBtn, answerBox);
      els.quizContainer.appendChild(card);
    });
  }

  function renderExplanation(data, mode) {
    state.currentData = data;
    state.activeMode = mode;

    els.clarificationCard.hidden = true;
    els.errorState.hidden = true;
    closeTopicEditor();

    els.understoodTopic.textContent = data.understoodTopic || state.lastRequest?.prompt || '';

    const correctedFrom = (data.correctedFrom || '').trim();
    if (correctedFrom) {
      const note = data.correctionNote ? ` (${data.correctionNote})` : '';
      els.spellingBannerText.textContent = `Auto-corrected spelling from "${correctedFrom}" → "${data.understoodTopic}"${note}`;
      els.spellingBanner.hidden = false;
      els.topicStandardActions.hidden = true;
    } else {
      els.spellingBanner.hidden = true;
      els.topicStandardActions.hidden = false;
    }

    els.activeModeBadge.textContent = MODE_LABELS[mode] || 'Standard Mode';
    els.modeButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.mode === mode);
    });

    const uncertainty = (data.uncertaintyNote || '').trim();
    if (uncertainty) {
      els.uncertaintyText.textContent = uncertainty;
      els.uncertaintyCard.hidden = false;
    } else {
      els.uncertaintyCard.hidden = true;
    }

    els.definitionText.textContent = data.simpleDefinition || '';
    els.whyMattersText.textContent = data.whyItMatters || '';

    els.stepByStepList.replaceChildren();
    const steps = Array.isArray(data.stepByStep) ? data.stepByStep : [];
    steps.forEach((step, index) => {
      const li = document.createElement('li');
      li.className = 'step-item';

      const num = document.createElement('span');
      num.className = 'step-num';
      num.textContent = String(index + 1);

      const content = document.createElement('div');
      const title = document.createElement('strong');
      title.className = 'step-title';
      title.textContent = step.title || `Step ${index + 1}`;

      const detail = document.createElement('p');
      detail.className = 'step-detail';
      detail.textContent = step.detail || '';

      content.append(title, detail);
      li.append(num, content);
      els.stepByStepList.appendChild(li);
    });

    els.exampleScenario.textContent = data.clearExample?.scenario || '';
    els.exampleWalkthrough.textContent = data.clearExample?.walkthrough || '';

    els.memeFormat.textContent = data.memeAnalogy?.formatTitle || 'Meme Analogy';
    els.memeTop.textContent = data.memeAnalogy?.topText || '';
    els.memeBottom.textContent = data.memeAnalogy?.bottomText || '';
    els.memeWhyFits.textContent = data.memeAnalogy?.whyItFits || '';

    els.recapText.textContent = data.seriousRecap || '';
    els.rememberLine.textContent = data.rememberItLikeThis || '';

    renderQuiz(data.quiz);

    els.resultsSection.hidden = false;
  }

  async function requestExplanation({ prompt, mode = 'standard', previousTopic = '', previousMeme = '' }) {
    if (state.isLoading) {
      return;
    }

    const validationMsg = validatePrompt(prompt);
    if (validationMsg) {
      setValidationError(validationMsg);
      return;
    }
    setValidationError('');

    state.lastRequest = { prompt, mode, previousTopic, previousMeme };
    setLoading(true);

    try {
      const res = await fetch('/api/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, mode, previousTopic, previousMeme }),
      });

      const payload = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (payload.code === 'AI_NOT_CONFIGURED') {
          state.aiConfigured = false;
          setStatusPill('status-missing', 'Setup Needed (Missing API Key)');
          showSetupBanner(payload.error);
          showError(payload.error, false);
          return;
        }
        throw new Error(payload.error || 'Unable to generate explanation.');
      }

      if (!payload.data) {
        throw new Error('Received an incomplete response from the server.');
      }

      if (payload.data.needsClarification) {
        renderClarification(payload.data);
      } else {
        renderExplanation(payload.data, mode);
      }
    } catch (err) {
      showError(err?.message || 'Something went wrong while contacting BrainyBot.', true);
    } finally {
      setLoading(false);
    }
  }

  function updateCharCount() {
    els.charCount.textContent = `${els.topicInput.value.length} / 500`;
  }

  els.topicInput.addEventListener('input', () => {
    updateCharCount();
    if (!els.validationError.hidden) {
      setValidationError('');
    }
  });

  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    requestExplanation({
      prompt: els.topicInput.value,
      mode: 'standard',
    });
  });

  els.starterChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const prompt = chip.dataset.prompt || '';
      els.topicInput.value = prompt;
      updateCharCount();
      requestExplanation({ prompt, mode: 'standard' });
    });
  });

  els.retryBtn.addEventListener('click', () => {
    if (state.lastRequest) {
      requestExplanation(state.lastRequest);
    }
  });

  els.confirmTopicBtn.addEventListener('click', () => {
    els.spellingBanner.hidden = true;
    els.topicStandardActions.hidden = false;
  });

  els.editTopicBtn.addEventListener('click', openTopicEditor);
  els.refineTopicBtn.addEventListener('click', openTopicEditor);
  els.cancelEditBtn.addEventListener('click', closeTopicEditor);

  els.topicEditForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const edited = els.topicEditInput.value.trim();
    const validationMsg = validatePrompt(edited);
    if (validationMsg) {
      setValidationError(validationMsg);
      return;
    }
    els.topicInput.value = edited;
    updateCharCount();
    requestExplanation({
      prompt: edited,
      mode: 'standard',
    });
  });

  els.modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      if (!state.currentData || !state.lastRequest || !mode) {
        return;
      }
      const previousMeme =
        mode === 'regenerate_meme'
          ? `${state.currentData.memeAnalogy?.topText || ''} / ${state.currentData.memeAnalogy?.bottomText || ''}`
          : '';
      requestExplanation({
        prompt: state.lastRequest.prompt,
        mode,
        previousTopic: state.currentData.understoodTopic || '',
        previousMeme,
      });
    });
  });

  document.addEventListener('DOMContentLoaded', () => {
    updateCharCount();
    checkHealth();
  });
})();
