/* Androva Estate: frontend preview. Nothing here is saved or sent anywhere. */
(() => {
  "use strict";

  /* ===== DATA (replace with a real data source later) ===== */
  const photo = n => `images/properties/property-${n}.jpg`;
  const sample = (id, title, category, status, location, price, n, extra = {}) => ({
    id, title, category, status, location, price,
    photos: [photo(n), photo((n % 8) + 1)],
    description: `Sample listing for ${title.toLowerCase()} in ${location}. Replace this with the owner's description.`,
    landlord: "Sample landlord", phone: "", verified: false, featured: false, live: true, mine: false,
    created: id, ...extra
  });
  let properties = [
    sample(1, "Garden villa", "Houses", "Sale", "Area 43, Lilongwe", 285000000, 1, { featured: true, verified: true }),
    sample(2, "Hillside family home", "Houses", "Sale", "Namiwawa, Blantyre", 195000000, 2, { featured: true }),
    sample(3, "Two-bedroom apartment", "Apartments", "Rent", "Area 10, Lilongwe", 650000, 3, { verified: true }),
    sample(4, "Residential plot", "Land", "Sale", "Chikanda, Zomba", 12500000, 4),
    sample(5, "Corner shop", "Shops", "Rent", "Limbe, Blantyre", 450000, 5),
    sample(6, "Three-bedroom house", "Houses", "Rent", "Katoto, Mzuzu", 500000, 6, { verified: true }),
    sample(7, "City studio", "Apartments", "Rent", "Mandala, Blantyre", 320000, 7),
    sample(8, "Lakeshore land", "Land", "Sale", "Senga Bay, Salima", 48000000, 8)
  ];
  const INFO = {
    verify: ["Verify account", "Verification isn't available yet. The checks and documents required will be listed here."],
    "contact-owner": ["Contact owner", "Open a property and choose Contact owner."],
    settings: ["Settings", "Settings will appear here once accounts are connected."],
    privacy: ["Privacy Policy", "Draft placeholder. Add the reviewed privacy policy before launch."],
    terms: ["Terms and Conditions", "Draft placeholder. Add the reviewed terms before launch."],
    about: ["About Androva Estate", "Androva Estate helps people in Malawi discover houses, apartments, land and shops."],
    contact: ["Contact Us", "Add the official Androva Estate contact details here before launch."]
  };

  /* ===== HELPERS ===== */
  const $ = selector => document.querySelector(selector);
  const $$ = selector => document.querySelectorAll(selector);
  const on = (selector, event, handler) => $(selector)?.addEventListener(event, handler);
  const money = p => `MK ${p.price.toLocaleString("en-US")}${p.status === "Rent" ? " / month" : ""}`;
  const make = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
  };
  function openPanel(id) {
    $$("dialog[open]").forEach(d => d.close());
    if (id === "dashboard-panel") renderDashboard();
    document.getElementById(id)?.showModal();
  }

  /* ===== LISTINGS, SEARCH AND SORTING ===== */
  const form = $("#search-form");

  function card(p) {
    const node = $("#card-template").content.firstElementChild.cloneNode(true);
    const set = (s, t) => { node.querySelector(s).textContent = t; };
    node.querySelector("img").src = p.photos[0];
    node.querySelector(".card-featured").hidden = !p.featured;
    node.querySelector(".card-verified").hidden = !p.verified;
    set(".card-type", `${p.category}, for ${p.status.toLowerCase()}`);
    set(".card-title", p.title);
    set(".card-price", money(p));
    set(".card-location", p.location);
    node.querySelector("button").addEventListener("click", () => showDetails(p));
    return node;
  }

  function render() {
    if (!form) return;
    const f = Object.fromEntries(new FormData(form));
    const words = (f.keyword || "").trim().toLowerCase();
    const list = properties.filter(p =>
      p.live &&
      (!words || `${p.title} ${p.location} ${p.category}`.toLowerCase().includes(words)) &&
      (!f.status || p.status === f.status) &&
      (!f.location || p.location === f.location) &&
      (!f.category || p.category === f.category) &&
      (!f.min || p.price >= Number(f.min)) &&
      (!f.max || p.price <= Number(f.max))
    ).sort((a, b) => f.sort === "price-low" ? a.price - b.price
      : f.sort === "price-high" ? b.price - a.price : b.created - a.created);

    const featured = list.filter(p => p.featured);
    $("#featured-grid").replaceChildren(...featured.map(card));
    $("#featured").hidden = !featured.length;
    $("#property-grid").replaceChildren(...list.filter(p => !p.featured).map(card));
    $("#empty-results").hidden = list.length > 0;
    $("#result-count").textContent = `${list.length} ${list.length === 1 ? "property" : "properties"} found`;
    $$("[data-category]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.category === f.category)));
  }

  function refreshLocations() {
    const select = $("#filter-location");
    if (!select) return;
    const current = select.value;
    const places = [...new Set(properties.filter(p => p.live).map(p => p.location))].sort();
    select.replaceChildren(new Option("All locations", ""), ...places.map(x => new Option(x, x)));
    select.value = places.includes(current) ? current : "";
  }

  form?.addEventListener("input", render);
  form?.addEventListener("reset", () => setTimeout(render));
  form?.addEventListener("submit", e => {
    e.preventDefault();
    render();
    $("#listings").scrollIntoView();
  });
  on("#filter-toggle", "click", e => {
    const panel = $("#filter-panel");
    panel.hidden = !panel.hidden;
    e.currentTarget.setAttribute("aria-expanded", String(!panel.hidden));
  });
  const sentinel = $("#search-sentinel");
  if (sentinel && "IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      $("#search").classList.toggle("is-expanded", !entry.isIntersecting && entry.boundingClientRect.top < 0);
    }).observe(sentinel);
  }

  /* ===== CATEGORIES ===== */
  function setCategory(name) {
    $("#filter-category").value = name;
    render();
  }
  $$("[data-category]").forEach(b => b.addEventListener("click", () =>
    setCategory($("#filter-category").value === b.dataset.category ? "" : b.dataset.category)));
  $$("[data-jump]").forEach(a => a.addEventListener("click", () => setCategory(a.dataset.jump)));

  /* ===== PROPERTY DETAILS ===== */
  let selected = null;
  function showDetails(p) {
    selected = p;
    const main = $("#details-photo");
    const thumbs = p.photos.map((src, i) => {
      const button = make("button");
      const img = make("img");
      button.type = "button";
      img.src = src;
      img.alt = `Show photo ${i + 1}`;
      button.append(img);
      button.addEventListener("click", () => {
        main.src = src;
        main.alt = `${p.title}, photo ${i + 1}`;
        thumbs.forEach(t => t.setAttribute("aria-current", String(t === button)));
      });
      return button;
    });
    $("#details-thumbs").replaceChildren(...thumbs);
    thumbs[0].click();
    $("#details-title").textContent = p.title;
    $("#details-price").textContent = money(p);
    $("#details-meta").textContent = `${p.category}, for ${p.status.toLowerCase()} in ${p.location}`;
    $("#details-description").textContent = p.description;
    $("#details-landlord").textContent = p.landlord;
    $("#details-verification").textContent = p.verified ? "Verified badge (sample only)" : "Not verified";
    $("#contact-result").textContent = "";
    openPanel("details-panel");
  }
  on("#contact-owner", "click", () => {
    const out = $("#contact-result");
    if (!selected?.phone) { out.textContent = "This sample listing has no phone number."; return; }
    const link = make("a", `Call ${selected.phone}`);
    link.href = `tel:${selected.phone.replace(/[^\d+]/g, "")}`;
    out.replaceChildren(link);
  });

  /* ===== PANELS AND NAVIGATION ===== */
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-open], [data-close], [data-info], [data-auth], [data-logout]");
    if (e.target.matches("dialog")) { e.target.close(); return; } // backdrop tap
    if (!t) return;
    if (t.dataset.open) openPanel(t.dataset.open);
    else if (t.dataset.info) {
      [$("#info-title").textContent, $("#info-text").textContent] = INFO[t.dataset.info];
      openPanel("info-panel");
    } else if (t.dataset.auth) showAuth(t.dataset.auth);
    else if (t.hasAttribute("data-logout")) setUser(null);
    else t.closest("dialog")?.close();
  });

  /* ===== AUTHENTICATION (simulated) AND PROFILE ===== */
  function showAuth(mode) {
    $("#signin-form").hidden = mode !== "signin";
    $("#signup-form").hidden = mode !== "signup";
    $("#auth-title").textContent = mode === "signin" ? "Welcome back" : "Create your account";
    if (!$("#auth-panel").open) openPanel("auth-panel");
  }
  function setUser(user) {
    $("#profile-name").textContent = user?.name || "Guest";
    $("#profile-info").textContent = user ? `${user.email} (preview session)` : "You are not signed in.";
    $$("[data-signed-in]").forEach(el => { el.hidden = !user; });
    $$("[data-signed-out]").forEach(el => { el.hidden = !!user; });
  }
  ["#signin-form", "#signup-form"].forEach(id => on(id, "submit", e => {
    e.preventDefault();
    const f = e.currentTarget;
    const message = f.querySelector(".form-message");
    const data = new FormData(f);
    const bad = [...f.querySelectorAll("input")].find(i => !i.value.trim() || !i.checkValidity() ||
      (i.type === "password" && i.value.length < 8));
    if (bad) {
      message.textContent = "Fill in every field with a valid email and a password of 8 characters or more.";
      bad.focus();
      return;
    }
    const email = data.get("email");
    setUser({ name: data.get("name") || email.split("@")[0], email });
    message.textContent = "";
    f.reset();
    openPanel("profile-panel");
  }));

  /* ===== COMMUNITY MESSAGES (temporary) ===== */
  function addMessage(name, text, mine) {
    const item = make("li", "", mine ? "is-mine" : "");
    const time = make("time", new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    item.append(make("strong", name), make("p", text), time);
    $("#message-list").append(item);
    $("#message-empty").hidden = true;
    item.scrollIntoView({ block: "nearest" });
  }
  on("#message-form", "submit", e => {
    e.preventDefault();
    const input = $("#message-input");
    const text = input.value.trim();
    $("#message-error").textContent = text ? "" : "Write a message before sending.";
    if (!text) return;
    addMessage("You", text, true);
    input.value = "";
  });

  /* ===== LANDLORD DASHBOARD ===== */
  const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // combined size of both photos
  const propertyForm = $("#property-form");
  let editing = null;

  function photoError(files, required) {
    if (!files.length && !required) return "";
    if (files.length !== 2) return `Choose exactly 2 photos. You selected ${files.length}.`;
    if (files.some(f => !["image/jpeg", "image/png", "image/webp"].includes(f.type))) return "Photos must be JPG, PNG or WebP.";
    const total = files[0].size + files[1].size;
    if (total > MAX_PHOTO_BYTES) return `The two photos total ${(total / 1048576).toFixed(2)} MB. The limit is 2 MB combined.`;
    return "";
  }

  function openPropertyForm(p) {
    editing = p;
    propertyForm.reset();
    if (p) ["title", "category", "status", "location", "price", "description", "landlord", "phone"]
      .forEach(key => { propertyForm.elements[key].value = p[key]; });
    $("#property-form-title").textContent = p ? "Edit property" : "Add property";
    $("#property-submit").textContent = p ? "Save changes" : "Publish listing";
    $("#photo-info").textContent = p ? "Leave empty to keep the current two photos." : "";
    $("#property-error").textContent = "";
    $("#property-success").textContent = "";
    propertyForm.hidden = false;
    propertyForm.elements.title.focus();
  }

  function renderDashboard() {
    const mine = properties.filter(p => p.mine);
    $("#stat-total").textContent = mine.length;
    $("#stat-live").textContent = mine.filter(p => p.live).length;
    $("#my-empty").hidden = mine.length > 0;
    $("#dashboard-landlord").textContent = `Landlord: ${$("#profile-name").textContent}`;
    $("#my-listings").replaceChildren(...mine.map(p => {
      const item = make("li");
      const action = (label, run) => {
        const b = make("button", label, "button button-quiet");
        b.type = "button";
        b.addEventListener("click", run);
        return b;
      };
      const update = () => { refreshLocations(); render(); renderDashboard(); };
      item.append(
        make("span", `${p.title}: ${p.live ? "Live in this preview" : "Hidden"}`),
        action("Edit", () => openPropertyForm(p)),
        action(p.live ? "Hide" : "Show", () => { p.live = !p.live; update(); }),
        action("Remove", () => {
          if (!confirm(`Remove "${p.title}"?`)) return;
          properties = properties.filter(x => x !== p);
          if (editing === p) propertyForm.hidden = true;
          update();
        })
      );
      return item;
    }));
  }

  on("#add-property", "click", () => openPropertyForm(null));
  on("#property-cancel", "click", () => { propertyForm.hidden = true; });
  propertyForm?.elements.photos.addEventListener("change", e => {
    const files = [...e.target.files];
    $("#property-error").textContent = photoError(files, !editing);
    const total = files.reduce((sum, f) => sum + f.size, 0);
    $("#photo-info").textContent = `${files.length} selected, ${(total / 1048576).toFixed(2)} MB combined`;
  });

  propertyForm?.addEventListener("submit", e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(propertyForm));
    delete data.photos;
    Object.keys(data).forEach(k => { data[k] = data[k].trim(); });
    const files = [...propertyForm.elements.photos.files];
    let error = "";
    if (Object.values(data).some(v => !v)) error = "Fill in every field.";
    else if (!(Number(data.price) > 0)) error = "Enter a price above zero.";
    else if (!/^\+?[\d\s-]{9,16}$/.test(data.phone)) error = "Enter a valid contact number.";
    else error = photoError(files, !editing);
    $("#property-error").textContent = error;
    if (error) return;

    data.price = Number(data.price);
    if (files.length) data.photos = files.map(f => URL.createObjectURL(f));
    const wasEditing = !!editing;
    if (editing) Object.assign(editing, data);
    else properties.push({ ...data, id: Date.now(), created: Date.now(), verified: false, featured: false, live: true, mine: true });
    editing = null;
    propertyForm.hidden = true;
    refreshLocations();
    render();
    renderDashboard();
    $("#property-success").textContent = wasEditing
      ? "Changes saved in this preview."
      : "Listing published in this preview. It will disappear when you reload.";
  });

  function drawGraph() {
    const svg = $("#performance-graph");
    if (!svg) return;
    const add = (tag, attrs, text) => {
      const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      if (text) el.textContent = text;
      svg.append(el);
    };
    [22, 35, 28, 46, 41, 52, 24].forEach((v, i) => {
      add("rect", { x: i * 40 + 8, y: 86 - v * 1.5, width: 24, height: v * 1.5, rx: 3 });
      add("text", { x: i * 40 + 20, y: 97, "text-anchor": "middle" }, ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]);
    });
  }

  /* ===== START ===== */
  on("#back-to-top", "click", () => window.scrollTo({ top: 0 }));
  $("#year").textContent = new Date().getFullYear();
  addMessage("Sample member", "Which areas of Lilongwe are good for families?", false);
  drawGraph();
  refreshLocations();
  render();
})();
