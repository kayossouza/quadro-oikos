// Draws the board from one public file. It works out only what depends on the reader's clock: the days left.
(function () {
  'use strict';
  const SOURCE = 'data.json';
  const FORMAT = 1;
  const AGAIN = 5 * 60 * 1000;
  // how the style draws each state
  const DRAWN = { 'No site': 's0', 'Feito': 's0', 'Pronto, depende de outro passo': 's1', 'Pronto, falta publicar': 's2', 'Em revisão técnica': 's3', 'Sendo feito': 's4', 'Não começou': 's5',
    'Sem notícia do início': 's6' };
  const MANY = { 'Feito': 'Feitos', 'Pronto, depende de outro passo': 'Prontos, dependem de outro passo', 'Pronto, falta publicar': 'Prontos, falta publicar',
    'Sendo feito': 'Sendo feitos', 'Não começou': 'Não começaram', 'Sem notícia do início': 'Sem notícia do início' };
  // shown under the numbers, only for the states that are on the page
  const MEANS = [['No site', 'publicado. Ainda não diz se foi testado.'], ['Feito', 'terminado, sem nada para publicar.'], ['Pronto, falta publicar', 'feito e conferido, entra numa próxima publicação.'],
    ['Pronto, depende de outro passo', 'feito e conferido, mas só serve quando outro item ficar pronto ou quando alguém aprovar ou ativar.'],
    ['Em revisão técnica', 'feito, e a nossa equipe técnica está revisando.'], ['Sem notícia do início', 'ainda não sabemos dizer se já começou.']];
  // each explanation comes only when its word is in the list
  const TERMS = [[/\bMapas?\b/, 'Mapa', 'o resumo técnico do caso, com cada ponto ligado ao documento de onde veio.'],
    [/\bGate\b/, 'Gate', 'a decisão do advogado de que o caso está pronto para a peça.'],
    [/\bHoje\b/, 'Hoje', 'a tela do dia de trabalho.'], [/\bCaixa\b/, 'Caixa', 'a tela das intimações que chegaram.'],
    [/\bcontroladoria\b/i, 'Controladoria', 'quem confere os prazos do escritório.']];
  const board = document.getElementById('board');
  let data = null;
  let drawn = '';

  function el(tag, attrs, ...inside) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
    e.append(...inside.filter((x) => x !== null && x !== undefined && x !== ''));
    return e;
  }

  const zone = (opts) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', ...opts });
  const short = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  const count = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const onSite = (g) => g.live + ' de ' + count(g.parts, 'item', 'itens') + (g.pieces.some((p) => p.state === 'Feito') ? ' no site ou feitos' : ' no site');

  // the rest of a group in a few words, so that a closed line does not read as if nothing was done
  function others(g) {
    const n = (...states) => g.pieces.filter((p) => states.includes(p.state)).length;
    const [ready, held, unsure, unread] = ['Pronto, falta publicar', 'Pronto, depende de outro passo', 'Sem notícia do início', 'Sem leitura'].map((s) => n(s));
    const said = [ready && count(ready, 'pronto', 'prontos') + ' para publicar', held && count(held, 'pronto que depende', 'prontos que dependem') + ' de outro passo', n('Em revisão técnica') && n('Em revisão técnica') + ' em revisão técnica',
      n('Sendo feito') && count(n('Sendo feito'), 'sendo feito', 'sendo feitos'), n('Não começou') && count(n('Não começou'), 'não começou', 'não começaram'),
      unsure && unsure + ' sem notícia do início', unread && unread + ' sem leitura'].filter(Boolean);
    return said.length ? (g.live ? 'Os outros: ' : '') + said.join(', ') : '';
  }

  const whole = (g) => g.parts > 0 && g.live === g.parts;

  // the date is the one the plan has now, and a plan can move: it is a forecast, and never a debt. Once its day is over it says nothing any more
  function until(g, says = 'previsto') {
    if (!g.target || whole(g)) return null;
    return el('span', {}, g.target < today() ? 'falta marcar a nova data' : says + ' para ' + short(g.target));
  }

  function today() {
    const p = Object.fromEntries(zone({ year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
    return p.year + '-' + p.month + '-' + p.day;
  }

  function daysTo(iso) {
    return Math.round((Date.parse(iso + 'T12:00:00Z') - Date.parse(today() + 'T12:00:00Z')) / 86400000);
  }

  function moment(iso) {
    const t = new Date(iso);
    return { day: zone({ day: '2-digit', month: '2-digit' }).format(t), time: zone({ hour: '2-digit', minute: '2-digit' }).format(t) };
  }

  function swatch(state) {
    return el('span', { class: 'swatch ' + (DRAWN[state] || 's7'), 'aria-hidden': 'true' });
  }

  function daysLeft() {
    const ready = daysTo(data.ready_by);
    const start = daysTo(data.start_on);
    // with the order on the page, the first day is said with what the plan has for it: some deliveries only come after
    const all = data.groups.filter((g) => g.number !== null);
    const by = all.filter((g) => whole(g) || (g.target && g.target <= data.ready_by)).length;
    const some = by < all.length;
    const title = some && ready > 0 ? (ready === 1 ? 'Falta ' : 'Faltam ') + count(ready, 'dia', 'dias') + ' para ' + short(data.ready_by) + ', com ' + by + ' das ' + all.length + ' entregas previstas até lá'
      : some && ready === 0 ? 'Hoje, ' + short(data.ready_by) + ', estão previstas ' + by + ' das ' + all.length + ' entregas'
      : some ? by + ' das ' + all.length + ' entregas estavam previstas até ' + short(data.ready_by)
      : ready > 0 ? (ready === 1 ? 'Falta ' : 'Faltam ') + count(ready, 'dia', 'dias') + ' para ficar tudo pronto (' + short(data.ready_by) + ')'
      : ready === 0 ? 'Hoje é o dia de ficar tudo pronto (' + short(data.ready_by) + ')'
        : 'O dia de ficar tudo pronto foi ' + short(data.ready_by);
    const under = start > 0 ? count(start, 'dia', 'dias') + ' para o primeiro escritório começar (' + short(data.start_on) + ')'
      : start === 0 ? 'Hoje o primeiro escritório começa (' + short(data.start_on) + ')'
        : 'O dia do primeiro escritório começar foi ' + short(data.start_on);
    const out = [el('h1', {}, title), el('p', { class: 'quiet' }, under)];
    if (start > 0) {
      const ticks = el('div', { class: 'ticks' });
      for (let i = 0; i <= start; i += 1) ticks.append(el('i', i === ready || i === start ? { class: 'mark' } : {}));
      const marks = el('div', { class: 'marks' });
      if (ready > 0) {
        const at = el('span', {}, short(data.ready_by));
        at.style.left = (ready / start) * 100 + '%';
        marks.append(at);
      }
      marks.append(el('span', {}, short(data.start_on)));
      out.push(el('div', { class: 'days', 'aria-hidden': 'true' }, ticks, marks));
    }
    return out;
  }

  function missing() {
    const c = data.counts;
    const bar = el('div', { class: 'bar', 'aria-hidden': 'true' });
    const legend = el('ul', { class: 'legend' });
    for (const s of c.by_state) {
      const i = swatch(s.state);
      const piece = el('i', { class: i.className.replace('swatch ', '') });
      piece.style.flex = s.parts + ' 1 0';
      bar.append(piece);
      legend.append(el('li', {}, i, el('b', {}, String(s.parts)), el('span', {}, s.parts === 1 ? s.state : MANY[s.state] || s.state)));
    }
    const title = c.missing === 0 ? 'Não falta nenhum dos ' + c.total + ' itens do sistema'
      : (c.missing === 1 ? 'Falta ' : 'Faltam ') + c.missing + ' de ' + count(c.total, 'item', 'itens') + ' do sistema';
    const means = MEANS.filter(([s]) => c.by_state.some((x) => x.state === s)).map(([s, m]) => el('li', {}, el('b', {}, s), ': ' + m));
    return [el('p', { class: 'missing' }, title), bar, legend, next(), data.next_update && data.next_update >= today() ? el('p', { class: 'update' }, 'Próxima atualização do site: ' + short(data.next_update)) : null, el('ul', { class: 'means quiet small' }, ...means)];
  }

  function next() {
    if (!data.order_set) return el('div', { class: 'next' }, el('p', {}, 'A ordem de prioridade ainda não foi definida. Enquanto isso, veja abaixo os itens, por assunto.'));
    if (data.next === null) return el('div', { class: 'next' }, el('p', {}, 'Todas as entregas da ordem estão completas.'));
    const g = data.groups[data.next];
    return el('section', { class: 'next' }, el('h2', {}, 'Próxima entrega', until(g) ? ', ' : null, until(g, 'prevista')), el('h3', {}, g.title), g.person_can ? el('p', {}, g.person_can) : null,
      el('p', { class: 'quiet' }, g.parts === 0 ? g.state : onSite(g)), others(g) ? el('p', { class: 'quiet small' }, others(g)) : null);
  }

  function plain(title, items, under) {
    return items.length ? el('section', {}, el('h2', {}, title), under || null, el('ul', { class: 'plain' }, ...items)) : null;
  }

  function group(g) {
    const title = (g.number === null ? '' : g.number + '. ') + g.title;
    const counted = onSite(g);
    const both = g.state === counted || g.parts === 0 ? g.state : g.state + '. ' + counted;
    const pieces = g.pieces.map((p) => el('li', {}, swatch(p.state), el('span', {}, p.name), el('span', { class: 'state quiet small' },
      p.waits.length ? 'Pronto, depende de: ' + p.waits.join('; ') : p.state)));
    return el('details', { 'data-title': g.title }, el('summary', {}, el('h3', {}, title), g.person_can ? el('span', {}, g.person_can) : null,
      el('span', { class: 'quiet small' }, both, until(g) ? ', ' : null, until(g)), others(g) ? el('span', { class: 'quiet small' }, others(g)) : null), el('ul', { class: 'pieces' }, ...pieces));
  }

  function terms() {
    const said = [...data.can_test, ...data.decisions.map((d) => d.text), ...data.groups.flatMap((g) => [g.title, g.person_can || '', ...g.pieces.map((p) => p.name)]), ...data.later].join('\n');
    const shown = TERMS.filter(([test]) => test.test(said)).map(([, word, says]) => el('li', {}, el('b', {}, word), ': ' + says));
    return shown.length ? el('ul', { class: 'means quiet small' }, ...shown) : null;
  }

  // the whole list first, so that what was put off does not read as if it had gone
  function sizeNow() {
    const { size: s, counts, later } = data;
    const parts = [[s.now, 'para antes de ' + short(data.start_on)], [later.length, 'para depois']].filter(([n]) => n);
    const more = s.now - counts.total;
    return 'A lista começou com ' + s.first + ' itens, na manhã de ' + short(s.first_on) + '. Hoje tem ' + (s.now + later.length)
      + (parts.length > 1 ? ': ' + parts.map(([n, when]) => n + ' ' + when).join(' e ') : '') + '.'
      + (more ? ' ' + (parts.length > 1 ? 'Desses ' + s.now + ', falta' : 'Falta') + ' definir ' + more + ', que não ' + (more === 1 ? 'entra' : 'entram') + ' na conta do alto da página.' : '');
  }

  function size() {
    const s = data.size;
    const out = [el('h2', {}, 'O tamanho da lista'), el('p', {}, sizeNow())];
    if (s.undefined.length) out.push(el('ul', { class: 'plain' }, ...s.undefined.map((n) => el('li', {}, el('span', {}, n.name), el('span', { class: 'quiet small' }, n.why || 'Falta definir')))));
    out.push(el('p', { class: 'rule' }, el('b', {}, s.rule_agreed ? 'Regra combinada: ' : 'Proposta para nós três combinarmos: '), s.rule));
    return el('section', {}, ...out);
  }

  function draw() {
    const open = new Set([...board.querySelectorAll('details[open]')].map((d) => d.dataset.title));
    const day = short(data.start_on);
    const sections = [
      ...daysLeft(), el('p', { class: 'hour', id: 'hour', role: 'status' }), ...missing(),
      plain('Já pode testar', data.can_test.map((t) => el('li', {}, t))),
      plain('Decisões que faltam', data.decisions.map((d) => el('li', {}, el('span', {}, d.text),
        el('span', { class: 'quiet small' }, 'Com ' + d.who + ' desde ' + short(d.since) + (d.about ? '. Sobre: ' + d.about : ''))))),
      el('section', {}, el('h2', {}, data.order_set ? 'Entregas por prioridade' : 'Os itens, por assunto'),
        terms(),
        el('div', { class: 'groups' }, ...data.groups.map(group))),
      size(),
      plain('Fica para depois de ' + day, data.after.map((x) => el('li', {}, el('span', {}, x.name), el('span', { class: 'quiet small' }, x.why)))),
      data.later.length ? el('details', { 'data-title': 'later', class: 'later' }, el('summary', {}, el('h3', {}, 'Mais ' + count(data.later.length, 'item da lista', 'itens da lista'))),
        el('ul', { class: 'pieces' }, ...data.later.map((x) => el('li', {}, el('span'), el('span', {}, x))))) : null,
    ];
    board.replaceChildren(...sections.filter(Boolean));
    for (const d of board.querySelectorAll('details')) d.open = open.has(d.dataset.title);
  }

  function hour() {
    const p = document.getElementById('hour');
    const at = moment(data.checked_at);
    // the file only goes out when something in it changed, so this hour can be old with everything right
    const says = 'Última mudança em ' + at.day + ', às ' + at.time;
    if (p.textContent !== says) p.textContent = says;
  }

  function show() {
    if (data.closed) {
      board.replaceChildren(el('p', { class: 'message' }, 'Este quadro foi encerrado.'));
      drawn = '';
      return;
    }
    const now = JSON.stringify({ ...data, checked_at: '' }) + today();
    if (now !== drawn) {
      draw();
      drawn = now;
    }
    hour();
  }

  async function load() {
    try {
      // the number changes every minute, so that a copy kept on the way does not answer for long
      const r = await fetch(SOURCE + '?' + Math.floor(Date.now() / 60000), { cache: 'no-cache', signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error('answer');
      const got = await r.json();
      if (got.format !== FORMAT) throw new Error('format');
      data = got;
    } catch (e) {
      if (!data) board.replaceChildren(el('p', { class: 'message' }, 'Não deu para carregar agora. Tente de novo em alguns minutos.'));
    }
    if (data) show();
  }

  load();
  setInterval(load, AGAIN);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
})();
