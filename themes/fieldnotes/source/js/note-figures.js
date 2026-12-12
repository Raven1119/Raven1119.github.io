(() => {
  function choices(figure, attribute, update) {
    const buttons = [...figure.querySelectorAll('button[' + attribute + ']')];
    function select(value) {
      for (const button of buttons) {
        button.setAttribute('aria-pressed', String(button.getAttribute(attribute) === value));
      }
      update(value);
    }
    for (const button of buttons) {
      button.addEventListener('click', () => select(button.getAttribute(attribute)));
    }
    select(buttons[0].getAttribute(attribute));
    return select;
  }

  function show(figure, attribute, value) {
    const items = [...figure.querySelectorAll('[' + attribute + ']')];
    for (const item of items) item.toggleAttribute('hidden', item.getAttribute(attribute) !== value);
    return items.find((item) => item.getAttribute(attribute) === value);
  }

  function highlight(figure, record) {
    const active = record.dataset.nodes.split(' ');
    for (const node of figure.querySelectorAll('[data-node]')) {
      node.classList.toggle('is-active', active.includes(node.dataset.node));
    }
  }

  function lumina(figure) {
    const next = figure.querySelector('[data-next]');
    const reset = figure.querySelector('[data-reset]');
    const status = figure.querySelector('[data-status]');
    let steps, index;

    function display(step) {
      index = step;
      steps.forEach((item, i) => { item.hidden = i !== step; });
      next.disabled = step === steps.length - 1;
      reset.disabled = step === 0;
      status.textContent = (step + 1) + ' / ' + steps.length + (document.documentElement.lang === 'en' ? ' steps' : ' 步');
      highlight(figure, steps[step]);
    }

    choices(figure, 'data-scenario', (scenario) => {
      const story = show(figure, 'data-story', scenario);
      steps = [...story.querySelectorAll('[data-step]')];
      display(0);
    });
    next.addEventListener('click', () => display(index + 1));
    reset.addEventListener('click', () => display(0));
  }

  function acrospire(figure) {
    choices(figure, 'data-candidate', (number) => {
      const record = show(figure, 'data-record', number);
      highlight(figure, record);
      figure.querySelector('[data-status]').textContent = record.querySelector('strong').textContent;
    });
  }

  function relic(figure) {
    const status = figure.querySelector('[data-status]');
    choices(figure, 'data-issue', (issue) => {
      show(figure, 'data-effect', issue);
      const impact = show(figure, 'data-impact', issue);
      status.textContent = impact.textContent;
    });
    const selectPair = choices(figure, 'data-pair', (number) => {
      const connection = show(figure, 'data-connection', number);
      for (const pair of figure.querySelectorAll('[data-diagram-pair]')) {
        pair.classList.toggle('is-active', pair.dataset.diagramPair === number);
      }
      status.textContent = connection.textContent;
    });
    for (const pair of figure.querySelectorAll('[data-diagram-pair]')) {
      pair.addEventListener('click', () => selectPair(pair.dataset.diagramPair));
    }
    choices(figure, 'data-view', (view) => {
      const panel = show(figure, 'data-view-panel', view);
      status.textContent = panel.getAttribute('aria-label');
    });
  }

  for (const figure of document.querySelectorAll('[data-note-figure]')) {
    const initialize = { lumina, acrospire, relic }[figure.dataset.noteFigure];
    if (!initialize) continue;
    initialize(figure);
    figure.classList.add('is-enhanced');
    for (const controls of figure.querySelectorAll('[data-controls]')) controls.hidden = false;
  }
})();
