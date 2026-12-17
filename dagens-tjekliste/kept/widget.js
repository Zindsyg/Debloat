// Dagens tjekliste: 6 glasknapper, ét tryk krydser af, nulstilles ved midnat (dagen læses af ctx.now, så gammel state ignoreres).
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const ACCENT = "#FF5A1F", INK = "#F6EFE8", GRAY = "#F6EFE8B3", TRACK = "#F6EFE840", DARK = "#1A0D08";
const ITEMS = [
  { id: "vand", icon: "drop", name: "Stort glas vand", short: "Vand" },
  { id: "tilskud", icon: "pill", name: "Kosttilskud", short: "Tilskud" },
  { id: "top3", icon: "target", name: "Vælg dagens 3 vigtigste opgaver", short: "Top 3" },
  { id: "kost", icon: "fork-knife", name: "Ramte kalorie- og proteinmål", short: "Kost-mål" },
  { id: "pause", icon: "phone-slash", name: "10 min pause uden telefon", short: "Pause" },
  { id: "ai", icon: "sparkle", name: "30 min AI-byggetid", short: "AI-tid", weekdays: true },
];
// from start.js, as they are
const DAY = 86400000;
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

const isWeekday = day => { const w = partsOf(day).weekday; return w >= 1 && w <= 5; };
const today = ctx => dayOf(ctx.now, ctx.timeZone);
const items = ctx => { const d = today(ctx), fresh = ctx.state.day === d; return ITEMS.map(i => { const off = !!i.weekdays && !isWeekday(d); return { ...i, off, on: !off && fresh && ctx.state.done.includes(i.id) }; }); };
const stats = ctx => { const all = items(ctx).filter(i => !i.off); return { n: all.filter(i => i.on).length, total: all.length }; };
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const gray = (s, font = 13, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
// glass: a frosted pane; done: solid ember with dark ink
const face = (on, r) => on
  ? { background: { linear: ["#FF7A3D", ACCENT], from: "top", to: "bottom" }, cornerRadius: r, border: { color: "#FFFFFF59", width: 1 } }
  : { background: { linear: ["#FFFFFF30", "#FFFFFF17"], from: "top", to: "bottom" }, cornerRadius: r, border: { color: "#FFFFFF33", width: 1 } };
const spoken = i => (i.on ? "Klaret, " : "Ikke klaret, ") + i.name;
const tap = (i, ...kids) => Button({ action: "toggle", args: { id: i.id }, hidden: i.off }, kids);
const tally = ctx => { const s = stats(ctx); return ZStack({ label: s.n + " af " + s.total + " klaret" }, HStack({ spacing: 4 }, items(ctx).filter(i => !i.off).map(i => Capsule({ fill: i.on ? ACCENT : TRACK, width: 14, height: 6 })))); };
const count = (ctx, font) => { const s = stats(ctx); return t(s.n + "/" + s.total, font, "bold", { contentTransition: "numericText", accentable: true }); };

const iconTile = (i, h) => tap(i, Icon(i.icon, { font: 17, weight: "semibold", style: i.on ? "fill" : "regular", color: i.on ? DARK : INK, label: spoken(i), maxWidth: "infinity", height: h, ...face(i.on, 12) }));
const labelTile = (i, h) => tap(i, VStack({ spacing: 0, maxWidth: "infinity", height: h, ...face(i.on, 12) },
  Icon(i.on ? "check" : i.icon, { font: 17, weight: "semibold", color: i.on ? DARK : INK, label: i.on ? "Klaret" : "Ikke klaret" }),
  t(i.short, 13, "semibold", { color: i.on ? DARK : INK })));
const row = (i, h) => tap(i, HStack({ spacing: 12, height: h, maxWidth: "infinity", padding: { horizontal: 12 }, ...face(i.on, 14) },
  Icon(i.on ? "check-circle" : "circle", { font: 20, style: i.on ? "fill" : "regular", color: i.on ? DARK : GRAY, label: i.on ? "Klaret" : "Ikke klaret" }),
  i.weekdays
    ? VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, t(i.name, 15, "semibold", { color: i.on ? DARK : INK }), gray("Kun hverdage", 13, { color: i.on ? DARK : GRAY }))
    : t(i.name, 15, "semibold", { color: i.on ? DARK : INK, minScale: 0.87, maxWidth: "infinity", frameAlign: "leading" })));
const rows = (ctx, h, gap) => VStack({ spacing: gap, margin: { horizontal: -4 } }, items(ctx).map(i => row(i, h)));
const history = (ctx, w, h) => {
  const d = today(ctx), s = stats(ctx), log = ctx.state.log || {};
  const vals = [6, 5, 4, 3, 2, 1, 0].map(k => (k === 0 ? s.n : log[d - k] || 0)), days = vals.filter(v => v > 0).length;
  return ZStack({ maxWidth: "infinity", label: days + " af 7 dage med klarede punkter" }, HStack({ spacing: 8, maxWidth: "infinity" }, vals.map((v, j) =>
    VStack({ spacing: 6, maxWidth: "infinity" },
      ZStack({ align: "bottom", width: w, height: h }, Capsule({ fill: v > 0 ? ACCENT : TRACK, width: w, height: Math.max(w, v / 6 * h) })),
      gray(sayDay(d - 6 + j, ctx.locale, { weekday: "narrow" }), 13))))); };

widget = {
  layout: 2,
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
    const f = ctx.family, list = items(ctx);
    const root = { containerBackground: { linear: ["#201109", "#0A0807"], from: "topTrailing", to: "bottomLeading" }, tint: ACCENT, color: INK, lineGap: 3, padding: 4, align: "leading", ...FULL };
    const head = (font, w) => HStack({ align: "baseline", spacing: 8 }, count(ctx, font), gray("klaret i dag", 15), Spacer({ minLength: 0 }), w ? tally(ctx) : null);
    if (f === "small") return VStack({ ...root, spacing: 6 }, HStack({ align: "baseline", spacing: 6 }, count(ctx, 28), gray("i dag", 13)),
      VStack({ spacing: 8, margin: { horizontal: -4 } }, HStack({ spacing: 6 }, list.slice(0, 3).map(i => iconTile(i, 36))), HStack({ spacing: 6 }, list.slice(3).map(i => iconTile(i, 36)))));
    if (f === "medium") return VStack({ ...root, spacing: 10 }, HStack({ align: "center", spacing: 8, height: 24 }, count(ctx, 17), gray("klaret i dag", 17), Spacer({ minLength: 0 }), tally(ctx)),
      VStack({ spacing: 8, margin: { horizontal: -4 } }, HStack({ spacing: 6 }, list.slice(0, 3).map(i => labelTile(i, 38))), HStack({ spacing: 6 }, list.slice(3).map(i => labelTile(i, 38)))));
    if (f === "large") return VStack({ ...root, spacing: 10 }, VStack({ height: 40 }, head(34, true)), rows(ctx, 38, 5));
    if (f === "extraLarge") return VStack({ ...root, spacing: 16 }, VStack({ align: "leading", spacing: 2 }, gray("I dag", 15), HStack({ align: "center", spacing: 0 }, count(ctx, 48), Spacer({ minLength: 0 }), tally(ctx))),
      rows(ctx, 42, 6), VStack({ align: "leading", spacing: 8 }, gray("Seneste 7 dage", 13), history(ctx, 16, 44)));
    return HStack({ ...root, spacing: 32, align: "top" },
      VStack({ align: "leading", spacing: 16, maxWidth: "infinity", maxHeight: "infinity" }, VStack({ align: "leading", spacing: 2 }, gray("I dag", 15), HStack({ align: "center", spacing: 0 }, count(ctx, 48), Spacer({ minLength: 0 }), tally(ctx))),
        Spacer({ minLength: 0 }), VStack({ align: "leading", spacing: 8 }, gray("Seneste 7 dage", 13), history(ctx, 16, 56))),
      VStack({ maxWidth: "infinity", maxHeight: "infinity" }, rows(ctx, 40, 6)));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const s = stats(ctx); return Gauge({ value: s.n, max: s.total, valueLabel: String(s.n), label: "Klaret", style: "circularCapacity" }); },
    rectangular: ctx => { const s = stats(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      t("Dagens tjekliste", 15, "semibold"), t(s.n + " af " + s.total + " klaret", 15), Progress({ value: s.n, total: s.total })); },
    inline: ctx => { const s = stats(ctx); return Text("Tjekliste " + s.n + "/" + s.total + " klaret"); },
  },
};
