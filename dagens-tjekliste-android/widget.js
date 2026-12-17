// Dagens tjekliste (Android): 6 glasknapper, ét tryk krydser af, nulstilles ved midnat (dagen læses af ctx.now, så gammel state ignoreres).
const M = Modifier, { Normal, SemiBold, Bold } = FontWeight, DAY = 86400000;
const INK = "#F6EFE8", SOFT = "#C9BDB5", ACC = "#FF7A3D", DARK = "#1A0D08", TRACK = "#4A3A33";
const GROUND = Brush.verticalGradient([Color("#2B170E"), Color("#120D0B")]);
const GLASS = Brush.verticalGradient([Color(0x42FFFFFF), Color(0x22FFFFFF)]), EMBER = Brush.verticalGradient([Color("#FF8A4D"), Color("#FF5A1F")]), RIM = Color(0x59FFFFFF);
const ITEMS = [
  { id: "vand", g: "drop", name: "Stort glas vand", mid: "Stort glas vand", short: "Vand" },
  { id: "tilskud", g: "pill", name: "Kosttilskud", mid: "Kosttilskud", short: "Tilskud" },
  { id: "top3", i: "goal", name: "Vælg dagens 3 vigtigste opgaver", mid: "Dagens 3 vigtigste", short: "Top 3" },
  { id: "kost", g: "meal", name: "Ramte kalorie- og proteinmål", mid: "Kalorie- og proteinmål", short: "Kost-mål" },
  { id: "pause", i: "timer", name: "10 min pause uden telefon", mid: "10 min uden telefon", short: "Pause" },
  { id: "ai", g: "sparkle", name: "30 min AI-byggetid", mid: "30 min AI (hverdage)", short: "AI-tid", weekdays: true },
];
const GLYPHS = {
  drop: "M10 2.6C10 2.6 4.6 8.2 4.6 12.2C4.6 15.2 7 17.4 10 17.4C13 17.4 15.4 15.2 15.4 12.2C15.4 8.2 10 2.6 10 2.6Z",
  pill: "M4 11L11 4C12.4 2.6 14.6 2.6 16 4C17.4 5.4 17.4 7.6 16 9L9 16C7.6 17.4 5.4 17.4 4 16C2.6 14.6 2.6 12.4 4 11ZM7.5 7.5L12.5 12.5",
  meal: "M4 3L4 7C4 8.4 5.1 9.4 6.5 9.4C7.9 9.4 9 8.4 9 7L9 3M6.5 3L6.5 17M15.6 17L15.6 3C13.2 4.4 12 7.4 12 12L15.6 12",
  sparkle: "M9 4C9.6 8.2 11.3 9.9 15.5 10.5C11.3 11.1 9.6 12.8 9 17C8.4 12.8 6.7 11.1 2.5 10.5C6.7 9.9 8.4 8.2 9 4ZM15.4 2.6L15.4 6.2M13.6 4.4L17.2 4.4",
};
const line = (width = 2, dash, cap = StrokeCap.Round) => ({ style: Stroke({ width, cap, ...(dash ? { pathEffect: PathEffect.dashPathEffect(dash) } : {}) }) });
const glyph = (name, s, color, filled = false, modifier = M) => Canvas(modifier.size(s), { viewport: [20, 20] }, d => { const path = Path(GLYPHS[name]); if (filled) d.drawPath({ path, color }); d.drawPath({ path, color, ...line(s / 13) }); });
// from start.js, as they are
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });

const isWeekday = day => { const w = partsOf(day).weekday; return w >= 1 && w <= 5; };
const today = ctx => dayOf(ctx.now, ctx.timeZone);
const items = ctx => { const d = today(ctx), fresh = ctx.state.day === d; return ITEMS.map(i => { const off = !!i.weekdays && !isWeekday(d); return { ...i, off, on: !off && fresh && ctx.state.done.includes(i.id) }; }); };
const stats = ctx => { const all = items(ctx).filter(i => !i.off); return { n: all.filter(i => i.on).length, total: all.length }; };

// glass key: frosted pane, done = ember with dark ink; kids stand centered
const SHAPE = RoundedCornerShape(14);
const key = (it, m, ...kids) => it.off
  ? Box(m.clip(SHAPE).border(1.5, TRACK, SHAPE), { contentAlignment: Alignment.Center }, kids)
  : Box(m.clip(SHAPE).background(it.on ? EMBER : GLASS, SHAPE).border(1.5, RIM, SHAPE).toggleable(it.on, action("toggle", { id: it.id })).semantics({ contentDescription: (it.on ? "Klaret, " : "Ikke klaret, ") + it.name }), { contentAlignment: Alignment.Center }, kids);
const ink = it => (it.on ? DARK : it.off ? SOFT : INK);
const mark = (it, s = 20) => it.on ? Icon("check", M.size(s), { tint: DARK, bold: true }) : it.g ? glyph(it.g, s, ink(it)) : Icon(it.i, M.size(s), { tint: ink(it) });
const iconKey = (it, m) => key(it, m, mark(it));
const namedKey = (it, m) => key(it, m, Row({ verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) }, mark(it), say(it.short, 13, SemiBold, ink(it))));
const rowKey = (it, m, fs, narrow) => key(it, m, Row(M.fillMaxWidth().padding({ horizontal: 12 }), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(10) },
  it.on ? Icon("checkCircleFilled", M.size(22), { tint: DARK }) : Icon("circle", M.size(22), { tint: ink(it) }),
  Column(M.weight(1), say(narrow ? it.mid : it.name, fs, SemiBold, ink(it), M, { maxLines: narrow ? 2 : 1 }), it.weekdays && !narrow ? say("Kun hverdage", 13, Normal, ink(it)) : null)));
const grid = (list, w, h, tags, m = M.fillMaxWidth().weight(1)) => {
  const cols = w >= (tags ? 280 : 118) ? 3 : 2, rows = 6 / cols, kh = Math.floor((h - (rows - 1) * 8) / rows), kw = (w - (cols - 1) * 8) / cols;
  if (kh < 36 || kw < 32) return null;
  const mk = tags && kw >= 92 ? namedKey : iconKey;
  return Column(m, { verticalArrangement: Arrangement.spacedBy(8) }, Array.from({ length: rows }, (_, r) =>
    Row(M.fillMaxWidth().weight(1), { horizontalArrangement: Arrangement.spacedBy(8) }, list.slice(r * cols, (r + 1) * cols).map(it => mk(it, M.weight(1).fillMaxHeight())))));
};
// the one control that is always there: tick the next open item, or take the last one back
const next = (ctx, list, m) => {
  const act = list.filter(i => !i.off), open = act.find(i => !i.on), back = [...ctx.state.done].reverse().map(id => act.find(i => i.id === id)).find(Boolean) ?? act[0], it = open ?? back;
  return Box(m.clip(CircleShape).background(open ? EMBER : GLASS, CircleShape).border(1.5, RIM, CircleShape).clickable(action("toggle", { id: it.id })), { contentAlignment: Alignment.Center },
    Row({ verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) }, Icon(open ? "check" : "arrowBendUpLeft", M.size(20), { tint: open ? DARK : INK, bold: true }), say(open ? it.short : "Fortryd", 15, SemiBold, open ? DARK : INK)));
};
const tally = (list, s, m = M.fillMaxWidth()) => Row(m.semantics({ contentDescription: s.n + " af " + s.total + " klaret" }), { horizontalArrangement: Arrangement.spacedBy(4) }, list.filter(i => !i.off).map(i => Box(M.weight(1).height(6).background(i.on ? ACC : TRACK, CircleShape))));
const history = (ctx, s, h) => {
  const d = today(ctx), log = ctx.state.log || {}, vals = [6, 5, 4, 3, 2, 1, 0].map(k => (k === 0 ? s.n : log[d - k] || 0)), days = vals.filter(v => v > 0).length;
  return Column(M.fillMaxWidth(), { verticalArrangement: Arrangement.spacedBy(8) }, say("Seneste 7 dage", 13, Normal, SOFT),
    Row(M.fillMaxWidth().semantics({ contentDescription: days + " af 7 dage med klarede punkter" }), { horizontalArrangement: Arrangement.SpaceEvenly }, vals.map((v, j) =>
      Column({ horizontalAlignment: Alignment.CenterHorizontally, verticalArrangement: Arrangement.spacedBy(4) },
        Box(M.size(16, h), { contentAlignment: Alignment.BottomCenter }, Box(M.size(16, Math.max(16, v / 6 * h)).background(v > 0 ? ACC : TRACK, CircleShape))),
        say(sayDay(d - 6 + j, ctx.locale, { weekday: "narrow" }), 13, Normal, SOFT)))));
};

widget = {
  initialState: { day: 0, done: [], log: {} },
  refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    toggle(ctx, a) {
      const s = ctx.state, d = today(ctx), it = ITEMS.find(i => i.id === a.id);
      if (s.day !== d) { s.day = d; s.done = []; }
      if (!it || (it.weekdays && !isWeekday(d))) return;
      s.done = s.done.includes(a.id) ? s.done.filter(x => x !== a.id) : [...s.done, a.id];
      const log = {}; for (const k of Object.keys(s.log || {})) if (+k > d - 14) log[k] = s.log[k];
      s.log = { ...log, [d]: s.done.length };
    },
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, E = edge(ctx), iw = W - 2 * E, ih = H - 2 * E, sz = ctx.size, list = items(ctx), s = stats(ctx);
    const hero = z => say(s.n + "/" + s.total, z, Bold, INK, M, { fontFeatureSettings: "tnum" });
    const root = body => Surface({ color: GROUND, contentColor: INK }, body);
    const fill = (w, h, tags) => grid(list, w, h, tags) ?? next(ctx, list, M.fillMaxWidth().height(44));
    if (sz === "small") return root(Column(M.fillMaxSize().padding(E), { verticalArrangement: Arrangement.spacedBy(8) },
      Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) }, hero(28), say("klaret", 13, Normal, SOFT, M.weight(1))), fill(iw, ih - 41, false)));
    if (sz === "wide" && H < 160) return root(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(16) },
      Column(M.weight(0.4), say("klaret i dag", 13, Normal, SOFT), hero(34)), next(ctx, list, M.weight(0.6).height(44))));
    if (sz === "wide") return root(Row(M.fillMaxSize().padding(E), { horizontalArrangement: Arrangement.spacedBy(16) },
      Column(M.weight(0.36).fillMaxHeight(), say("klaret", 15, Normal, SOFT), hero(34), Spacer(M.weight(1)), tally(list, s)),
      Box(M.weight(0.64).fillMaxHeight(), { contentAlignment: Alignment.Center }, grid(list, (iw - 16) * 0.64, ih, true, M.fillMaxSize()) ?? next(ctx, list, M.fillMaxWidth().height(44)))));
    const hist = sz === "large" && H >= 480, headH = sz === "tall" ? 80 : 44, avail = ih - headH - 12 - (hist ? 110 : 0), rowH = (avail - 40) / 6, narrow = iw < 300;
    const head = sz === "tall" ? Column(M.fillMaxWidth(), { verticalArrangement: Arrangement.spacedBy(4) }, say("klaret i dag", 15, Normal, SOFT), hero(34), tally(list, s))
      : Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) }, hero(34), say("klaret i dag", 15, Normal, SOFT, M.weight(1)), iw >= 250 ? tally(list, s, M.width(104)) : null);
    const body = rowH >= 34 ? Column(M.fillMaxWidth().weight(1), { verticalArrangement: Arrangement.spacedBy(8) }, list.map(it => iw < 200 ? namedKey(it, M.fillMaxWidth().weight(1)) : rowKey(it, M.fillMaxWidth().weight(1), narrow ? 13 : 15, narrow)))
      : fill(iw, avail, true);
    return root(Column(M.fillMaxSize().padding(E), { verticalArrangement: Arrangement.spacedBy(12) }, head, body, hist ? history(ctx, s, 40) : null));
  },
};
