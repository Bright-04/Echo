/** Draws the dashboard from /api/summary. Test and branch names are only ever added as text. */

const REPO = 'https://github.com/Bright-04/Echo';
const LOAD_LIMIT_MS = 300;

/** @returns {HTMLElement} */
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.flat().filter((child) => child !== null));
  return node;
}

function svg(tag, attributes = {}, text = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.textContent = text;
  return node;
}

const card = (title, note, ...content) =>
  el(
    'section',
    { className: 'card' },
    el('h2', { textContent: title }),
    note === null ? null : el('p', { className: 'note', textContent: note }),
    ...content,
  );

const plural = (count, noun) => `${count.toLocaleString('en')} ${noun}${count === 1 ? '' : 's'}`;
const duration = (ms) =>
  ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
const day = (iso) =>
  new Date(iso).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' });
const total = (run) => run.passed + run.failed;

const runLink = (run, text) =>
  el('a', {
    href: `${REPO}/actions/runs/${run.githubRunId}/attempts/${run.attempt}`,
    textContent: text,
  });
const commitLink = (sha) =>
  el('a', { href: `${REPO}/commit/${sha}` }, el('code', { textContent: sha.slice(0, 7) }));

/** Never colour alone: the mark and the words say it too. */
const mark = (passed) =>
  el('span', {
    className: `icon ${passed ? 'good' : 'critical'}`,
    ariaHidden: 'true',
    textContent: passed ? '✓ ' : '✕ ',
  });

function table(headings, rows) {
  const isNumber = (i) => headings[i].startsWith('#');
  const cell = (tag, i, content) =>
    el(
      tag,
      { className: isNumber(i) ? 'number' : '' },
      ...(Array.isArray(content) ? content : [content]),
    );
  return el(
    'div',
    { className: 'scroll' },
    el(
      'table',
      {},
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          headings.map((h, i) => cell('th', i, h.replace('#', ''))),
        ),
      ),
      el(
        'tbody',
        {},
        rows.map((row) =>
          el(
            'tr',
            {},
            row.map((c, i) => cell('td', i, c)),
          ),
        ),
      ),
    ),
  );
}

function latest(runs) {
  const run = runs.find((r) => r.branch === 'main') ?? runs[0];
  const headline =
    run.failed === 0
      ? `All ${plural(run.passed, 'test')} passed`
      : `${run.failed.toLocaleString('en')} of ${plural(total(run), 'test')} failed`;
  return el(
    'section',
    { className: 'card latest' },
    el('p', { className: 'note', textContent: `Latest run on ${run.branch}` }),
    el('strong', {}, mark(run.failed === 0), headline),
    el('p', { className: 'note' }, commitLink(run.sha), ' · ', runLink(run, day(run.receivedAt))),
  );
}

function tiles({ runs, flaky }) {
  const load = runs.find((run) => run.loadP95Ms !== null);
  const failed = runs.filter((run) => run.failed > 0).length;
  const tile = (label, value, note) =>
    el(
      'section',
      { className: 'card' },
      el('p', { className: 'note', textContent: label }),
      el('strong', { textContent: value }),
      el('p', { className: 'note', textContent: note }),
    );
  return el(
    'div',
    { className: 'tiles' },
    tile('Runs with a failure', String(failed), `of the last ${runs.length}`),
    tile('Flaky tests', String(flaky.length), 'passed and failed on one commit'),
    tile(
      'Load test p95',
      load ? duration(load.loadP95Ms) : 'No data',
      `the gate fails over ${LOAD_LIMIT_MS} ms`,
    ),
  );
}

const tooltip = document.getElementById('tooltip');

function showTooltip(x, y, value, ...lines) {
  tooltip.replaceChildren(
    el('strong', { textContent: value }),
    ...lines.map((line) => el('div', { className: 'note', textContent: line })),
  );
  tooltip.hidden = false;
  const { width, height } = tooltip.getBoundingClientRect();
  tooltip.style.left = `${Math.max(8, Math.min(x + 12, innerWidth - width - 8))}px`;
  tooltip.style.top = `${Math.max(8, y - height - 12)}px`;
}

/** The next round number up, for the top of an axis. */
function roundUp(value) {
  const unit = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 4, 5, 10].map((step) => step * unit).find((top) => top >= value);
}

/** Load test p95 per run, oldest on the left, against the limit. */
function loadChart(runs) {
  const points = runs.filter((run) => run.loadP95Ms !== null).reverse();
  if (points.length < 2) {
    return el('p', { className: 'note', textContent: 'This needs at least two runs.' });
  }
  // Drawn at its real width, not scaled to it, so the text stays readable on a phone
  const frame = el('div', { className: 'chart' });
  new ResizeObserver(([entry]) => {
    const width = Math.round(entry.contentRect.width);
    if (width > 0 && frame.firstChild?.viewBox.baseVal.width !== width) {
      frame.replaceChildren(drawLoadChart(points, width));
    }
  }).observe(frame);
  return frame;
}

function drawLoadChart(points, width) {
  const [height, left, right, top, bottom] = [260, 64, 56, 16, 28];
  const max = roundUp(Math.max(LOAD_LIMIT_MS * 1.1, ...points.map((run) => run.loadP95Ms)));
  const x = (i) => left + (i / (points.length - 1)) * (width - left - right);
  const y = (ms) => height - bottom - (ms / max) * (height - top - bottom);

  const chart = svg('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    tabindex: 0,
    'aria-label': `Load test p95 over ${points.length} runs, now ${duration(points.at(-1).loadP95Ms)}, limit ${LOAD_LIMIT_MS} ms. The runs table has every value.`,
  });
  for (const ms of [0, max / 4, max / 2, (max * 3) / 4, max]) {
    chart.append(
      svg('line', {
        class: ms === 0 ? 'axis' : 'grid',
        x1: left,
        x2: width - right,
        y1: y(ms),
        y2: y(ms),
      }),
      svg(
        'text',
        { x: left - 8, y: y(ms) + 4, 'text-anchor': 'end' },
        `${ms.toLocaleString('en')} ms`,
      ),
    );
  }
  const limit = { x1: left, x2: width - right, y1: y(LOAD_LIMIT_MS), y2: y(LOAD_LIMIT_MS) };
  const date = (run) =>
    new Date(run.receivedAt).toLocaleDateString('en', { month: 'short', day: 'numeric' });
  const last = points.length - 1;
  const crosshair = svg('line', { class: 'crosshair', y1: top, y2: height - bottom });
  const dot = svg('circle', { class: 'dot', r: 5 });
  chart.append(
    svg('line', { class: 'limit', ...limit }),
    svg('text', { x: left + 8, y: y(LOAD_LIMIT_MS) - 6 }, `Limit ${LOAD_LIMIT_MS} ms`),
    svg('text', { x: left, y: height - 6 }, date(points[0])),
    svg('text', { x: width - right, y: height - 6, 'text-anchor': 'end' }, date(points[last])),
    crosshair,
    svg('polyline', {
      class: 'line',
      points: points.map((run, i) => `${x(i)},${y(run.loadP95Ms)}`).join(' '),
    }),
    dot,
    svg(
      'text',
      { class: 'value', x: x(last) + 10, y: y(points[last].loadP95Ms) + 4 },
      duration(points[last].loadP95Ms),
    ),
  );

  let selected = last;
  const select = (i, show) => {
    selected = Math.max(0, Math.min(last, i));
    const run = points[selected];
    dot.setAttribute('cx', x(selected));
    dot.setAttribute('cy', y(run.loadP95Ms));
    crosshair.setAttribute('x1', x(selected));
    crosshair.setAttribute('x2', x(selected));
    crosshair.style.visibility = show ? 'visible' : 'hidden';
    if (!show) {
      tooltip.hidden = true;
      return;
    }
    const box = dot.getBoundingClientRect();
    showTooltip(
      box.right,
      box.top,
      duration(run.loadP95Ms),
      `${run.branch}, ${run.sha.slice(0, 7)}`,
      day(run.receivedAt),
      `Limit ${LOAD_LIMIT_MS} ms`,
    );
  };
  chart.addEventListener('pointermove', (event) => {
    const box = chart.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * width;
    select(Math.round(((at - left) / (width - left - right)) * last), true);
  });
  chart.addEventListener('pointerleave', () => select(last, false));
  chart.addEventListener('focus', () => select(last, true));
  chart.addEventListener('blur', () => select(last, false));
  chart.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    select(selected + step, true);
  });
  select(last, false);
  return chart;
}

function flakyTable(flaky) {
  if (flaky.length === 0) {
    return el('p', { className: 'note', textContent: 'None in these runs.' });
  }
  return table(
    ['Test', 'Suite', '#Commits', 'Last commit'],
    flaky.map((test) => [
      el('span', { className: 'name', textContent: test.name }),
      test.suite,
      String(test.commits),
      commitLink(test.lastSha),
    ]),
  );
}

function slowestBars(slowest) {
  const max = Math.max(1, ...slowest.map((test) => test.ms));
  return el(
    'ol',
    { className: 'bars' },
    slowest.map((test) => {
      const bar = el('i');
      bar.style.width = `${(test.ms / max) * 80}%`;
      return el(
        'li',
        {},
        el('span', { className: 'name', textContent: test.name }),
        el('span', { className: 'note', textContent: ` ${test.suite}` }),
        el('div', {}, bar, el('b', { textContent: duration(test.ms) })),
      );
    }),
  );
}

function outcome(run) {
  if (run.failed === 0) return [mark(true), 'Passed'];
  const hidden = run.failed - run.failures.length;
  return el(
    'details',
    {},
    el('summary', { className: 'nowrap' }, mark(false), `${run.failed} failed`),
    el(
      'ul',
      {},
      run.failures.map((test) =>
        el('li', { className: 'name', textContent: `${test.suite}: ${test.name}` }),
      ),
      hidden > 0 ? el('li', { textContent: `and ${hidden} more` }) : null,
    ),
  );
}

function runsTable(runs) {
  return table(
    ['Result', 'When', 'Branch', 'Commit', 'Started by', '#Tests', '#Test time', '#Load p95'],
    runs.map((run) => [
      outcome(run),
      el(
        'span',
        { className: 'nowrap' },
        runLink(run, day(run.receivedAt)),
        run.attempt > 1 ? ` (attempt ${run.attempt})` : '',
      ),
      el('span', { className: 'nowrap', textContent: run.branch }),
      commitLink(run.sha),
      el('span', { className: 'nowrap', textContent: run.event.replaceAll('_', ' ') }),
      total(run).toLocaleString('en'),
      duration(run.ms),
      run.loadP95Ms === null ? 'None' : duration(run.loadP95Ms),
    ]),
  );
}

function dashboard(summary) {
  if (summary.runs.length === 0) {
    return [card('No runs yet', 'Results appear here after the next CI run.')];
  }
  return [
    latest(summary.runs),
    tiles(summary),
    card(
      'Load test response time',
      '95th percentile of each run, with 20 users on a channel of 20,000 messages.',
      loadChart(summary.runs),
    ),
    card(
      'Flaky tests',
      'Tests that both passed and failed on the same commit, so the code was not the cause.',
      flakyTable(summary.flaky),
    ),
    card(
      'Slowest tests',
      'Average over the last 10 runs, passing results only.',
      slowestBars(summary.slowest),
    ),
    card('Runs', null, runsTable(summary.runs)),
  ];
}

const main = document.getElementById('main');
try {
  const res = await fetch('/api/summary');
  if (!res.ok) throw new Error(`The server answered ${res.status}`);
  main.replaceChildren(...dashboard(await res.json()));
} catch (err) {
  console.error(err);
  main.replaceChildren(card('Could not load the results', 'Reload the page to try again.'));
}
main.removeAttribute('aria-busy');
