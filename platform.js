/* swag.On — collegamento a Supabase (login, dati, foto, IA, news, meteo).
   Questo file offre all'app le stesse funzioni che aveva dentro Claude
   (db, user, assets, sample) ma usando il tuo progetto Supabase. */
(() => {
  "use strict";
  const C = window.SWAG_CONFIG || {};
  const URL0 = (String(C.SUPABASE_URL || "").trim().match(/^https:\/\/[\w.-]+/) || [""])[0];
  const KEY = String(C.SUPABASE_KEY || "").trim();
  const configured = /^https:\/\/[\w.-]+$/.test(URL0) && KEY.length > 20 && !/INCOLLA/i.test(KEY + URL0);
  const sb = configured && window.supabase
    ? window.supabase.createClient(URL0, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })
    : null;
  const BUCKET = "foto";
  const clone = o => JSON.parse(JSON.stringify(o));
  const localDay = () => new Date().toLocaleDateString("sv");
  const lsGet = k => { try { return localStorage.getItem(k) } catch (_) { return null } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v) } catch (_) {} };

  /* ---------------- stile delle schermate di accesso ---------------- */
  const css = document.createElement("style");
  css.textContent = `
  .gate{position:fixed;inset:0;z-index:200;background:var(--bg,#efe8dc);color:var(--ink,#111);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;overflow:auto}
  .gate[hidden]{display:none}
  .gate h1{margin:0 0 54px}
  .gate form{width:min(340px,100%);display:flex;flex-direction:column;gap:12px}
  .gate label{display:flex;flex-direction:column;gap:6px;font-family:var(--ui,Montserrat,sans-serif);font-size:11px;letter-spacing:.14em;text-transform:uppercase;font-weight:600}
  .gate input{font:inherit;font-family:var(--txt,Georgia,serif);font-size:16px;letter-spacing:0;text-transform:none;font-weight:400;padding:11px 12px;border:1.5px solid var(--ink,#111);border-radius:0;background:transparent;color:inherit}
  .gate button{font-family:var(--ui,Montserrat,sans-serif);font-size:13px;letter-spacing:.14em;text-transform:uppercase;font-weight:600;padding:13px;border:1.5px solid var(--ink,#111);border-radius:0;background:var(--ink,#111);color:var(--bg,#efe8dc);cursor:pointer;margin-top:6px}
  .gate button.ghost{background:transparent;color:inherit}
  .gate button:disabled{opacity:.5}
  .gate .msg{min-height:1.4em;font-family:var(--txt,Georgia,serif);font-size:14px;line-height:1.4;margin:4px 0 0}
  .gate .small{font-family:var(--txt,Georgia,serif);font-size:13px;line-height:1.5;opacity:.75;text-align:center;margin-top:22px;max-width:340px}
  .gate .h2{font-family:var(--ui,Montserrat,sans-serif);font-size:13px;letter-spacing:.14em;text-transform:uppercase;font-weight:600;margin:0 0 18px;text-align:center}
  `;
  document.head.append(css);

  const gate = document.createElement("div");
  gate.className = "gate";
  gate.innerHTML = `<h1 aria-label="swag.On"><span class="s">swag</span><span>.On</span></h1><div id="gBody"></div>`;
  const showGate = html => { gate.querySelector("#gBody").innerHTML = html; gate.hidden = false; if (!gate.isConnected) document.body.append(gate) };
  const hideGate = () => { gate.hidden = true };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function loginForm(msg) {
    showGate(`<form id="gForm" novalidate>
      <label>Email<input id="gMail" type="email" autocomplete="username" inputmode="email" required></label>
      <label>Password<input id="gPw" type="password" autocomplete="current-password" required></label>
      <button id="gGo">Entra</button>
      <p class="msg" id="gMsg" role="status">${msg ? esc(msg) : ""}</p></form>
      <p class="small">swag.On è su invito: l'account te lo crea chi ti ha dato il link.</p>`);
    const f = gate.querySelector("#gForm");
    f.onsubmit = async e => {
      e.preventDefault();
      const email = f.querySelector("#gMail").value.trim(), password = f.querySelector("#gPw").value;
      const m = f.querySelector("#gMsg"), b = f.querySelector("#gGo");
      if (!email || !password) { m.textContent = "Scrivi email e password."; return }
      b.disabled = true; m.textContent = "Accesso…";
      const { error } = await sb.auth.signInWithPassword({ email, password });
      b.disabled = false;
      if (error) m.textContent = /invalid/i.test(error.message) ? "Email o password sbagliate." : /fetch|network/i.test(error.message) ? "Nessuna connessione: riprova." : "Accesso non riuscito: " + error.message;
    };
  }

  function passwordForm() {
    showGate(`<p class="h2">Nuova password</p><form id="gForm" novalidate>
      <label>Nuova password<input id="gPw" type="password" autocomplete="new-password" minlength="8" required></label>
      <label>Ripetila<input id="gPw2" type="password" autocomplete="new-password" minlength="8" required></label>
      <button id="gGo">Salva password</button><button type="button" class="ghost" id="gBack">Annulla</button>
      <p class="msg" id="gMsg" role="status"></p></form>`);
    const f = gate.querySelector("#gForm");
    f.querySelector("#gBack").onclick = hideGate;
    f.onsubmit = async e => {
      e.preventDefault();
      const a = f.querySelector("#gPw").value, b2 = f.querySelector("#gPw2").value, m = f.querySelector("#gMsg");
      if (a.length < 8) { m.textContent = "Almeno 8 caratteri."; return }
      if (a !== b2) { m.textContent = "Le due password non coincidono."; return }
      f.querySelector("#gGo").disabled = true; m.textContent = "Salvo…";
      const { error } = await sb.auth.updateUser({ password: a });
      f.querySelector("#gGo").disabled = false;
      if (error) { m.textContent = "Non riuscito: " + error.message; return }
      m.textContent = "Password cambiata ✓"; setTimeout(hideGate, 900);
    };
  }

  /* ---------------- sessione ---------------- */
  let resolveSession;
  const sessionP = new Promise(r => { resolveSession = r });
  let currentUser = null;

  function start() {
    if (!sb) {
      showGate(`<p class="msg" style="text-align:center">Manca la configurazione.<br>Apri il file <b>config.js</b> e incolla l'indirizzo e la chiave del tuo progetto Supabase (passo 3 della guida).</p>`);
      return;
    }
    sb.auth.getSession().then(({ data }) => {
      const s = data && data.session;
      if (s) { currentUser = s.user; hideGate(); resolveSession(s) } else loginForm();
    }).catch(() => loginForm("Nessuna connessione: riprova."));
    sb.auth.onAuthStateChange((ev, s) => {
      if (ev === "SIGNED_IN" && s && !currentUser) { currentUser = s.user; hideGate(); resolveSession(s) }
      if (ev === "SIGNED_OUT" && currentUser) location.reload();
    });
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);

  /* ---------------- database ---------------- */
  let dbObj = null;
  function makeDb(uid) {
    const USERCOL = "data/users/" + uid;
    const cache = new Map();
    let loaded = false, lastLoad = 0, loading = null;
    const colSubs = new Set(), meteoCfgSubs = new Set(), wxSubs = new Set(), newsSubs = new Set();

    const snapOf = (entries, fromCache) => ({ docs: entries.map(([id, d]) => ({ id, data: () => clone(d) })), metadata: { fromCache } });
    const emitCol = () => { const s = snapOf([...cache].filter(([id]) => !id.startsWith("_")), !loaded); colSubs.forEach(x => { try { x.cb(s) } catch (e) { console.error(e) } }) };
    const docSnap = d => ({ exists: !!d, data: () => d ? clone(d) : undefined });
    const emitMeteoCfg = () => { const s = docSnap(cache.get("_meteo")); meteoCfgSubs.forEach(x => { try { x.cb(s) } catch (_) {} }) };

    async function loadAll() {
      if (loading) return loading;
      loading = (async () => {
        const rows = [];
        for (let from = 0; ; from += 1000) {
          const { data, error } = await sb.from("docs").select("id,data").order("id").range(from, from + 999);
          if (error) throw error;
          rows.push(...data);
          if (data.length < 1000) break;
        }
        cache.clear(); rows.forEach(r => cache.set(r.id, r.data));
        loaded = true; lastLoad = Date.now();
        emitCol(); emitMeteoCfg(); updateWeather();
      })().finally(() => { loading = null });
      return loading;
    }

    const errCode = e => {
      const m = String(e && (e.message || e.code) || "");
      return /quota|exceed|too large|413/i.test(m) ? "quota_exceeded" : /permission|policy|42501|row-level/i.test(m) ? "invalid_argument" : "unavailable";
    };
    async function setDoc(id, o) {
      const d = clone(o);
      cache.set(id, d);
      if (id === "_meteo") { emitMeteoCfg(); updateWeather(true) } else emitCol();
      const { error } = await sb.from("docs").upsert({ user_id: uid, id, data: d, updated_at: new Date().toISOString() }, { onConflict: "user_id,id" });
      if (error) { const e = new Error(error.message); e.code = errCode(error); throw e }
    }
    async function delDoc(id) {
      cache.delete(id);
      if (id === "_meteo") emitMeteoCfg(); else emitCol();
      const { error } = await sb.from("docs").delete().eq("user_id", uid).eq("id", id);
      if (error) { const e = new Error(error.message); e.code = errCode(error); throw e }
    }

    /* --- news condivise --- */
    let newsTimer = 0;
    async function loadNews() {
      const since = Date.now() - 11 * 864e5;
      const { data, error } = await sb.from("news").select("id,title,source,url,date,cat,summary,added").gte("added", since).order("added", { ascending: false }).limit(600);
      if (error) { newsSubs.forEach(x => x.err && x.err(error)); return }
      const s = snapOf(data.map(r => [r.id, { title: r.title, source: r.source, url: r.url, date: r.date, cat: r.cat, summary: r.summary, added: Number(r.added) }]), false);
      newsSubs.forEach(x => { try { x.cb(s) } catch (e) { console.error(e) } });
    }

    /* --- meteo da Open-Meteo, con la città salvata dall'utente --- */
    const WMO = { 0: "sereno", 1: "quasi sereno", 2: "poco nuvoloso", 3: "nuvoloso", 45: "nebbia", 48: "nebbia con brina", 51: "pioggerella debole", 53: "pioggerella", 55: "pioggerella intensa", 56: "pioggerella gelata", 57: "pioggerella gelata", 61: "pioggia debole", 63: "pioggia", 65: "pioggia forte", 66: "pioggia gelata", 67: "pioggia gelata forte", 71: "neve debole", 73: "neve", 75: "neve forte", 77: "nevischio", 80: "rovesci deboli", 81: "rovesci", 82: "rovesci forti", 85: "rovesci di neve", 86: "forti rovesci di neve", 95: "temporale", 96: "temporale con grandine", 99: "temporale con grandine" };
    let wxBusy = null, wxLast = null;
    const emitWx = d => { wxLast = d; const s = docSnap(d); wxSubs.forEach(x => { try { x.cb(s) } catch (_) {} }) };
    async function updateWeather(force) {
      const cfg = cache.get("_meteo"), city = cfg && typeof cfg.city === "string" ? cfg.city.trim() : "";
      if (!city) { emitWx(null); return }
      let c = null; try { c = JSON.parse(lsGet("swagon-wx") || "null") } catch (_) {}
      if (!force && c && c.q === city && c.date === localDay() && Date.now() - (c.updated || 0) < 3 * 36e5) { emitWx(c); return }
      if (wxBusy) return wxBusy;
      wxBusy = (async () => {
        try {
          const g = await fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&language=it&format=json&name=" + encodeURIComponent(city)).then(r => r.json());
          const p = g && g.results && g.results[0];
          if (!p) { emitWx(null); return }
          const f = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1`).then(r => r.json());
          const d = f && f.daily;
          if (!d || !d.time) { emitWx(c && c.q === city ? c : null); return }
          const o = { q: city, city: p.name || city, date: localDay(), min: d.temperature_2m_min[0], max: d.temperature_2m_max[0], desc: WMO[d.weather_code[0]] || "", rain: d.precipitation_probability_max ? d.precipitation_probability_max[0] : null, updated: Date.now() };
          lsSet("swagon-wx", JSON.stringify(o)); emitWx(o);
        } catch (_) { emitWx(c && c.q === city ? c : null) }
      })().finally(() => { wxBusy = null });
      return wxBusy;
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastLoad > 30e3) loadAll().catch(() => {});
      if (newsSubs.size) loadNews();
      updateWeather();
    });

    const sub = (set, cb, err) => { const x = { cb, err }; set.add(x); return () => set.delete(x) };
    const api = {
      collection(path) {
        if (path === USERCOL) return {
          doc: id => ({ set: o => setDoc(String(id), o), delete: () => delDoc(String(id)) }),
          onSnapshot(cb, err) {
            const off = sub(colSubs, cb, err);
            if (loaded) setTimeout(() => cb(snapOf([...cache].filter(([id]) => !id.startsWith("_")), false)));
            else loadAll().catch(e => { colSubs.forEach(x => x.err && x.err(e)) });
            return off;
          }
        };
        if (path === "news") return {
          onSnapshot(cb, err) {
            const off = sub(newsSubs, cb, err); loadNews();
            clearInterval(newsTimer); newsTimer = setInterval(loadNews, 15 * 60e3);
            return off;
          }
        };
        throw new Error("collezione sconosciuta: " + path);
      },
      doc(path) {
        if (path === "config/meteo") return {
          set: o => setDoc("_meteo", o),
          onSnapshot(cb) { const off = sub(meteoCfgSubs, cb); if (loaded) setTimeout(() => cb(docSnap(cache.get("_meteo")))); return off }
        };
        if (path === "meteo/oggi") return {
          onSnapshot(cb) { const off = sub(wxSubs, cb); if (wxLast) setTimeout(() => cb(docSnap(wxLast))); else if (loaded) updateWeather(); return off }
        };
        throw new Error("documento sconosciuto: " + path);
      },
      reloadNews: loadNews
    };
    return api;
  }

  /* ---------------- foto ---------------- */
  const rnd = () => Math.random().toString(36).slice(2, 10);
  const assetsApi = uid => ({
    async upload(blob) {
      const ext = /png/.test(blob.type) ? "png" : /webp/.test(blob.type) ? "webp" : "jpg";
      const path = `${uid}/${Date.now().toString(36)}-${rnd()}.${ext}`;
      const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || "image/jpeg", cacheControl: "31536000", upsert: false });
      if (error) { const e = new Error(error.message); e.code = /exceed|size|quota/i.test(error.message) ? "quota_exceeded" : "unavailable"; throw e }
      return { id: path, url: sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
    }
  });

  /* ---------------- IA (tramite la funzione "ai" su Supabase) ---------------- */
  function shrinkToData(blob, max) {
    return new Promise((res, rej) => {
      const u = URL.createObjectURL(blob), im = new Image();
      im.onload = () => {
        const s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas");
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); res(c.toDataURL("image/jpeg", .82));
      };
      im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("img")) };
      im.src = u;
    });
  }
  const sampleApi = {
    async limits() { return { images: true, maxImages: 8 } },
    async json(prompt, opt) {
      opt = opt || {};
      const images = [];
      for (const b of (opt.images || []).slice(0, 8)) {
        if (typeof b === "string") { if (/^data:image\//.test(b)) images.push(b); continue }
        try { images.push(await shrinkToData(window.swagMemCopy ? await window.swagMemCopy(b) : b, 1024)) } catch (_) {}
      }
      const { data, error } = await sb.functions.invoke("ai", { body: { prompt: String(prompt), images, tier: opt.modelTier === "complex" ? "complex" : "default" } });
      if (error) {
        let status = 0, body = null;
        try { status = error.context && error.context.status; body = await error.context.json() } catch (_) {}
        const e = new Error((body && body.error) || error.message);
        e.code = status === 429 || (body && body.error === "rate_limited") ? "rate_limited" : status === 401 ? "unauthorized" : "unavailable";
        throw e;
      }
      if (!data || typeof data !== "object" || !("result" in data)) throw new Error("vuoto");
      return data.result;
    }
  };

  /* ---------------- interfaccia usata dall'app ---------------- */
  async function use(name) {
    if (!sb) return null;
    const s = await sessionP, uid = s.user.id;
    if (name === "db") return dbObj || (dbObj = makeDb(uid));
    if (name === "user") return { id: async () => uid };
    if (name === "assets") return assetsApi(uid);
    if (name === "sample") return sampleApi;
    return null;
  }
  window.claude = { use };

  window.SWAG = {
    async refreshNews() {
      const { data, error } = await sb.functions.invoke("news", { body: { from: "app" } });
      if (error) { let st = 0; try { st = error.context.status } catch (_) {} const e = new Error(error.message); e.code = st === 429 ? "rate_limited" : "unavailable"; throw e }
      if (dbObj) await dbObj.reloadNews();
      return data;
    },
    async readLink(url) {
      const { data, error } = await sb.functions.invoke("ai", { body: { action: "link", url } });
      if (error || !data || !data.result) throw new Error("link");
      return data.result;
    },
    changePassword: passwordForm,
    async logout() { await sb.auth.signOut(); location.reload() },
    email: () => currentUser && currentUser.email || ""
  };

  /* ---------------- app installabile ---------------- */
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
