<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { TEXT, type Lang } from './text.ts';

  type Doc = { id: string; title: string; sections: { title: string; sentences: string[] }[] };
  type Quote = { doc: string; section: number; sentence: number };
  type Shown = Quote & { text: string; from: string };
  type Message =
    | { kind: 'user'; text: string }
    | { kind: 'note'; text: string }
    | { kind: 'error'; text: string }
    | { kind: 'answer'; state: 'found' | 'maybe' | 'none'; quotes: Shown[]; ms: number; own: boolean };

  const KEY = 'ninetasks.lang';
  const MAX = 40_000;
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* приватный режим */ }
  let lang = $state<Lang>(saved === 'de' || (!saved && navigator.language.startsWith('de')) ? 'de' : 'ru');
  const t = $derived(TEXT[lang]);

  let library = $state<Doc[]>([]);
  let own = $state<Doc | null>(null);
  let openId = $state('leave');
  let marks = $state<Quote[]>([]);
  let messages = $state<Message[]>([]);
  let question = $state('');
  let busy = $state(false);
  let slow = $state(false);
  let pane = $state<'chat' | 'doc'>('chat');
  let adding = $state(false);
  let addError = $state('');
  let draft = $state('');
  let previous = '';
  let log: HTMLElement;
  let paper: HTMLElement;
  let dialog: HTMLDialogElement;
  let input: HTMLInputElement;

  const docs = $derived(own ? [own] : library);
  const current = $derived(docs.find((d) => d.id === openId) ?? docs[0]);
  const isMarked = (s: number, n: number) => marks.some((m) => m.doc === current?.id && m.section === s && m.sentence === n);

  async function call<T>(name: string, data?: unknown): Promise<T> {
    let r: Response;
    try { r = await fetch(`/api/docs/${name}`, data === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }); } catch { throw new Error('FAIL'); }
    const v = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(typeof v.error === 'string' ? v.error : 'FAIL');
    return v;
  }
  const say = (e: unknown) => t.err[e instanceof Error ? e.message : 'FAIL'] ?? t.err.FAIL;

  async function loadLibrary() {
    const want = lang;
    try {
      const { docs: list } = await call<{ docs: Doc[] }>(`library?lang=${want}`);
      if (want === lang) library = list;
    } catch (e) { messages.push({ kind: 'error', text: say(e) }); }
  }
  async function down() { await tick(); log.scrollTo({ top: log.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }

  async function show(quotes: Quote[], move = true) {
    if (!quotes.length) return;
    openId = quotes[0].doc;
    marks = quotes;
    if (move) pane = 'doc';
    await tick();
    const first = paper?.querySelector<HTMLElement>('mark');
    if (first && paper.offsetParent) paper.scrollTo({ top: first.offsetTop - paper.clientHeight / 3 });
  }

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    messages.push({ kind: 'user', text: q });
    question = '';
    busy = true;
    const timer = setTimeout(() => { slow = true; }, 1800);
    down();
    try {
      const a = await call<{ state: 'found' | 'maybe' | 'none'; quotes: Quote[]; ms: number }>('ask', { lang, q, prev: previous, ...(own ? { doc: own.id } : {}) });
      previous = q;
      const quotes = a.quotes.flatMap((x) => { const d = docs.find((y) => y.id === x.doc); const s = d?.sections[x.section]; return d && s ? [{ ...x, text: s.sentences[x.sentence], from: [own ? '' : d.title.split(':')[0], s.title].filter(Boolean).join(', ') }] : []; });
      messages.push({ kind: 'answer', state: a.state, quotes, ms: a.ms, own: Boolean(own) });
      if (quotes.length) show(quotes, false); else marks = [];
    } catch (e) {
      messages.push({ kind: 'error', text: say(e) });
      if (e instanceof Error && e.message === 'GONE') { own = null; marks = []; }
    } finally {
      clearTimeout(timer);
      slow = false;
      busy = false;
      down();
    }
  }

  function setLang(l: Lang) {
    lang = l;
    try { localStorage.setItem(KEY, l); } catch { /* приватный режим */ }
    // Русский и немецкий документы разные, старые цитаты к новому тексту не подходят
    if (!own) { messages = []; marks = []; previous = ''; }
    loadLibrary();
  }

  async function add(title: string, text: string) {
    if (text.trim().length > MAX) throw new Error('LONG');
    const { doc } = await call<{ doc: Doc }>('add', { title: title.slice(0, 120), text });
    own = doc;
    openId = doc.id;
    marks = [];
    messages = [{ kind: 'note', text: t.added.replace('{t}', doc.title) }];
    previous = '';
    draft = '';
    dialog.close();
    pane = 'chat';
    await tick();
    input.focus();
  }
  async function guarded(job: () => Promise<void>) {
    addError = '';
    adding = true;
    try { await job(); } catch (e) { addError = say(e); } finally { adding = false; }
  }
  const pick = (e: Event & { currentTarget: HTMLInputElement }) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    guarded(async () => {
      if (file.size > 10_000_000) throw new Error('LONG');
      let text: string;
      try {
        text = /\.pdf$/i.test(file.name) || file.type === 'application/pdf' ? await (await import('./pdf.ts')).readPdf(await file.arrayBuffer(), MAX) : await file.text();
      } catch { throw new Error('FILE'); }
      if (text.includes('\u0000')) throw new Error('FILE');
      await add(file.name.replace(/\.[^.]+$/, ''), text);
    });
  };
  function forget() {
    if (own) call('forget', { id: own.id }).catch(() => {});
    own = null;
    marks = [];
    openId = 'leave';
    previous = '';
    messages = [{ kind: 'note', text: t.back }];
  }

  $effect(() => { document.documentElement.lang = lang; document.title = t.page; });
  onMount(loadLibrary);
</script>

<header>
  <span class="brand">ZITAT</span>
  <a class="demo" href="/#projects">{t.demo}</a>
  <div class="lang" role="group" aria-label={t.lang}>
    {#each ['ru', 'de'] as const as l}<button type="button" aria-pressed={lang === l} onclick={() => setLang(l)}>{l.toUpperCase()}</button>{/each}
  </div>
</header>

<div class="switch" role="group" aria-label={t.view}>
  <button type="button" aria-pressed={pane === 'chat'} onclick={() => { pane = 'chat'; }}>{t.chat}</button>
  <button type="button" aria-pressed={pane === 'doc'} onclick={() => { pane = 'doc'; if (marks.length) show(marks); }}>{t.docs}</button>
</div>

<main data-pane={pane}>
  <section class="chat" aria-label={t.chat}>
    <div class="log" bind:this={log} role="log" aria-live="polite">
      {#if !messages.some((m) => m.kind === 'user')}
        <div class="hello">
          <h1>{t.title}</h1>
          <p>{t.intro}</p>
          {#if !own}
            <p class="small" id="try">{t.try}</p>
            <ul aria-labelledby="try">{#each t.ask as q (q)}<li><button type="button" onclick={() => send(q)}>{q}</button></li>{/each}</ul>
          {/if}
        </div>
      {/if}
      {#each messages as m, i (i)}
        {#if m.kind === 'user'}<p class="me">{m.text}</p>
        {:else if m.kind === 'answer'}
          <div class="answer">
            {#if m.state !== 'found'}<p>{m.state === 'maybe' ? t.maybe : m.own ? t.none : t.noneAll}</p>{/if}
            {#each m.quotes as q, n (n)}
              <blockquote><span class="marked">{q.text}</span></blockquote>
              {#if m.quotes[n + 1]?.section !== q.section || m.quotes[n + 1]?.doc !== q.doc}
                <button type="button" class="source" title={t.open} onclick={() => show([q, ...m.quotes.filter((x) => x !== q && x.doc === q.doc)])}>{q.from || t.open}</button>
              {/if}
            {/each}
            <small>{t.time.replace('{n}', (m.ms / 1000).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }))}</small>
          </div>
        {:else}<p class={m.kind}>{m.text}</p>{/if}
      {/each}
      {#if busy}<p class="wait">{t.thinking}{#if slow}<br>{t.first}{/if}</p>{/if}
    </div>
    <form onsubmit={(e) => { e.preventDefault(); send(question); }}>
      <input bind:this={input} bind:value={question} maxlength="300" aria-label={t.field} placeholder={t.field} autocomplete="off" enterkeyhint="send">
      <button type="submit" disabled={busy || !question.trim()}>{t.send}</button>
    </form>
  </section>

  <section class="desk" aria-label={t.files}>
    <div class="tabs">
      {#each docs as d (d.id)}<button type="button" aria-pressed={current?.id === d.id} onclick={() => { openId = d.id; paper.scrollTo({ top: 0 }); }}>{d.title.split(':')[0]}</button>{/each}
      {#if own}<button type="button" class="plain" onclick={forget}>{t.remove}</button>{:else}<button type="button" class="plain" onclick={() => { addError = ''; dialog.showModal(); }}>+ {t.own}</button>{/if}
    </div>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <article class="paper" bind:this={paper} tabindex="0" aria-label={current?.title}>
      {#if current}
        <h2>{current.title}</h2>
        {#each current.sections as s, i (i)}
          {#if s.title && s.title !== current.sections[i - 1]?.title}<h3>{s.title}</h3>{/if}
          <p>{#each s.sentences as x, n (n)}{#if isMarked(i, n)}<mark>{x}</mark>{:else}{x}{/if}{' '}{/each}</p>
        {/each}
        {#if !own}<p class="invented">{t.invented}</p>{/if}
      {/if}
      <details><summary>{t.how}</summary><p>{t.howText}</p></details>
    </article>
  </section>
</main>

<dialog bind:this={dialog} aria-labelledby="ownTitle">
  <div class="dialog__head"><h2 id="ownTitle">{t.own}</h2><button type="button" class="plain" onclick={() => dialog.close()}>{t.close}</button></div>
  <p>{t.ownText}</p>
  <label class={["file", { off: adding }]}><input type="file" accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown" disabled={adding} onchange={pick}>{t.pick}</label>
  <label class="area">{t.paste}<textarea bind:value={draft} rows="6" maxlength={MAX}></textarea></label>
  {#if addError}<p class="error" role="alert">{addError}</p>{/if}
  <button type="button" class="go" disabled={adding || !draft.trim()} onclick={() => guarded(() => add(t.pasteTitle, draft))}>{adding ? t.reading : t.add}</button>
</dialog>
