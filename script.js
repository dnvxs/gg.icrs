"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const icon = (name) =>
  '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
const asset = (key) => "assets/items/" + key + ".webp";
const number = (value) => String(value).padStart(2, "0");
const byId = (id) => pieces.find((item) => item.id === id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const wrap = (n, total) => (n + total) % total;
const pressed = (el, state) => el.setAttribute("aria-pressed", String(state));
const face = (key) =>
  key === "ash" || key.endsWith("back")
    ? "Back"
    : key === "rose"
      ? "Blossom"
      : key.startsWith("black")
        ? "Black"
        : key.startsWith("white")
          ? "White"
          : "Front";
function motion(el, frames, duration = 490) {
  if (!reduced.matches && el.animate) {
    el.getAnimations()
      .filter((a) => a.id === "transition")
      .forEach((a) => a.cancel());
    el.animate(frames, {
      id: "transition",
      easing: "cubic-bezier(.2,.72,.22,1)",
      duration,
    });
  }
}
let toastTimer;
function message(text) {
  const note = $(".notice");
  note.textContent = text;
  note.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => note.classList.remove("on"), 1900);
}
// Switch only on deliberate horizontal swipes. Keep vertical page scrolling native.
function swipe(el, action, enabled = () => true) {
  let origin,
    block = false;
  el.addEventListener("pointerdown", (e) => {
    block = false;
    origin = e.isPrimary && enabled() ? [e.clientX, e.clientY] : null;
    if (origin) el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointercancel", () => (origin = null));
  el.addEventListener("pointerup", (e) => {
    if (!origin) return;
    const x = e.clientX - origin[0],
      y = e.clientY - origin[1];
    origin = null;
    if (Math.abs(x) > 45 && Math.abs(x) > 1.4 * Math.abs(y)) {
      block = true;
      action(x > 0 ? -1 : 1);
    }
  });
  el.addEventListener(
    "click",
    (e) => {
      if (block && e.detail) {
        e.preventDefault();
        e.stopImmediatePropagation();
        block = false;
      }
    },
    true,
  );
}
const viewer = $(".viewer"),
  drawer = $(".drawer"),
  cinema = $(".cinema");
$$("dialog").forEach((dialog) => {
  $(".close", dialog).onclick = () => dialog.close();
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  });
});

// Favorites and the compact navigation share one side panel.
const storageKey = "icarus:saved";
let saved = new Set();
try {
  saved = new Set(
    JSON.parse(localStorage.getItem(storageKey) || "[]").filter(byId),
  );
} catch {}
function renderSaved() {
  const list = $(".drawer-content");
  list.innerHTML = saved.size
    ? [...saved]
        .map((id) => {
          const item = byId(id);
          return (
            '<div class="saved-row"><button data-open="' +
            id +
            '"><img alt="" src="' +
            asset(item.images[0]) +
            '">' +
            item.name +
            '</button><button class="save" aria-label="Remove ' +
            item.name +
            '" aria-pressed="true" data-save="' +
            id +
            '">' +
            icon("heart") +
            "</button></div>"
          );
        })
        .join("")
    : '<p>Your saved pieces will appear here.</p><a href="#collection">Explore collection ↗</a>';
}
function openDrawer(mode) {
  drawer.dataset.mode = mode;
  $("#drawer-title").textContent =
    mode === "saved" ? "Saved (" + saved.size + ")" : "Menu";
  if (mode === "saved") renderSaved();
  else
    $(".drawer-content").innerHTML =
      '<a href="#collection">Collection</a><a href="#lookbook">Lookbook</a><a href="#tees">Axis Tee</a><a href="#campaign">Campaign film</a><a href="#about">About</a>';
  drawer.showModal();
}
$(".menu-link").onclick = () => openDrawer("nav");
$(".saved-link").onclick = () => openDrawer("saved");
drawer.addEventListener("click", (e) => {
  if (e.target.closest("a")) drawer.close();
});
function syncSaved() {
  const counter = $(".saved-link span");
  counter.hidden = !saved.size;
  counter.textContent = saved.size;
  $(".saved-link").setAttribute("aria-label", "Saved pieces, " + saved.size);
  $$("[data-save]").forEach((button) => {
    const id = button.dataset.save,
      active = saved.has(id);
    pressed(button, active);
    button.setAttribute(
      "aria-label",
      (active ? "Unsave " : "Save ") + byId(id).name,
    );
    if (button.classList.contains("save-full"))
      button.innerHTML = (active ? "Saved" : "Save piece") + icon("heart");
  });
}
function toggleSave(id) {
  const remove = saved.has(id);
  if (remove) saved.delete(id);
  else saved.add(id);
  try {
    localStorage.setItem(storageKey, JSON.stringify([...saved]));
  } catch {}
  if (drawer.open) {
    openDrawer("saved");
    $(".close", drawer).focus();
  }
  syncSaved();
  if (!viewer.open && !drawer.open)
    message(remove ? "Removed from saved" : "Piece saved");
}
document.addEventListener("click", (e) => {
  const button = e.target.closest("[data-save],[data-open]");
  if (!button) return;
  if (button.dataset.save) {
    toggleSave(button.dataset.save);
    return;
  }
  if (drawer.open) drawer.close();
  const card = button.closest(".card");
  openProduct(
    byId(button.dataset.open),
    card?.classList.contains("reversed") ? 1 : 0,
  );
});

// Featured carousel. The garment is always the interaction surface.
const featured = [
  "ascent",
  "sunbound",
  "oracle",
  "choice",
  "sol",
  "polo",
  "eyes",
  "axis",
].map(byId);
const hero = $(".hero"),
  garment = $(".hero-item"),
  layers = $(".hero-layers"),
  lead = $("#lead"),
  bloom = $(".bloom");
let selected = 0,
  side = 0,
  pinned = false,
  unlocked = false;
try {
  unlocked = localStorage.getItem("icarus:blossom") === "1";
} catch {}
let radius = 0,
  targetRadius = 0,
  maskFrame = 0;
function blend() {
  radius += (targetRadius - radius) * 0.18;
  if (reduced.matches || Math.abs(radius - targetRadius) < 0.6)
    radius = targetRadius;
  bloom.style.setProperty("--radius", radius + "px");
  maskFrame = radius === targetRadius ? 0 : requestAnimationFrame(blend);
}
function grow(size) {
  targetRadius = size;
  if (!maskFrame) maskFrame = requestAnimationFrame(blend);
}
function track(e) {
  if (selected || side || pinned) return;
  const box = garment.getBoundingClientRect();
  bloom.style.setProperty("--xpos", e.clientX - box.left + "px");
  bloom.style.setProperty("--ypos", e.clientY - box.top + "px");
  grow(box.width * 0.33);
}
garment.onpointermove = track;
garment.onpointerdown = track;
garment.onpointerleave = () => {
  if (!pinned) grow(0);
};
garment.onpointercancel = garment.onpointerleave;
function updateHeroLabel() {
  const item = featured[selected],
    label = face(item.images[side]);
  const canReveal = !selected && !side;
  $("#drop-caption").textContent = pinned
    ? "Blossom pink"
    : "Drop " + item.drop;
  $("#lead-name").textContent = item.name;
  $("#lead-name").setAttribute("aria-label", "View " + item.name);
  $("#announce").textContent =
    item.name + ", " + (pinned ? "Blossom pink" : label);
  garment.setAttribute(
    "aria-label",
    canReveal
      ? pinned
        ? "Return to washed ash"
        : "Reveal blossom pink"
      : "View " + item.name,
  );
  if (canReveal) pressed(garment, pinned);
  else garment.removeAttribute("aria-pressed");
  $(".spin span").textContent = item.id === "axis" ? "Color" : "Flip";
  $(".spin").setAttribute(
    "aria-label",
    "Show " + face(item.images[1 - side]) + " of " + item.name,
  );
  $(".stepper span").textContent = number(selected + 1);
  $(".stepper").style.setProperty("--step", (selected + 1) / featured.length);
}
function showHero(delta = 0, flip = false) {
  selected = wrap(selected + delta, featured.length);
  hero.classList.toggle("catalog-piece", selected !== 0);
  side = flip ? 1 - side : 0;
  const item = featured[selected];
  pinned = false;
  hero.classList.remove("pink");
  targetRadius = radius = 0;
  bloom.style.setProperty("--radius", "0px");
  bloom.hidden = !!(selected || side);
  layers.dataset.id = item.id;
  layers.dataset.face = face(item.images[side]).toLowerCase();
  lead.src = asset(item.images[side]);
  lead.alt = item.name + ", " + face(item.images[side]);
  updateHeroLabel();
  if (flip) {
    motion(
      layers,
      [
        {
          transform: "perspective(900px) rotateY(-92deg) scale(.94)",
          opacity: 0,
        },
        { transform: "perspective(900px) rotateY(0) scale(1)", opacity: 1 },
      ],
      590,
    );
  } else if (delta) {
    motion(
      layers,
      [
        {
          transform:
            "translateX(" +
            delta * 22 +
            "%) rotate(" +
            delta * 9 +
            "deg) scale(.83)",
          opacity: 0,
        },
        { transform: "none", opacity: 1 },
      ],
      660,
    );
    motion($(".hero-info h2"), [
      { opacity: 0, transform: "translateY(12px)" },
      { opacity: 1, transform: "none" },
    ]);
  }
}
garment.onclick = () => {
  if (selected || side) {
    openProduct(featured[selected], side);
    return;
  }
  pinned = !pinned;
  if (pinned && !unlocked) {
    unlocked = true;
    try {
      localStorage.setItem("icarus:blossom", "1");
    } catch {}
    message("Blossom pink unlocked");
  }
  hero.classList.toggle("pink", pinned);
  grow(pinned ? Math.max(garment.clientWidth, garment.clientHeight) * 2.5 : 0);
  updateHeroLabel();
};
$("#lead-name").onclick = () =>
  openProduct(featured[selected], pinned ? 2 : side);
$(".spin").onclick = () => showHero(0, true);
$(".hero-controls .prev").onclick = () => showHero(-1);
$(".hero-controls .next").onclick = () => showHero(1);
swipe(garment, showHero);
updateHeroLabel();

// Product grid. Hidden categories keep their side selection.
const catalog = $(".catalog");
const cards = pieces.map((item, index) => {
  const card = document.createElement("article");
  card.className = "card";
  const images = item.images
    .map(
      (key, n) =>
        '<img loading="lazy" decoding="async" class="' +
        (n ? "other" : "primary") +
        '" src="' +
        asset(key) +
        '" alt="' +
        item.name +
        ", " +
        face(key) +
        '">',
    )
    .join("");
  card.innerHTML =
    '<div class="card-pic"><button class="card-main" aria-haspopup="dialog" aria-label="View ' +
    item.name +
    '" data-open="' +
    item.id +
    '" data-id="' +
    item.id +
    '"><span class="card-shot">' +
    images +
    "</span></button>" +
    (item.drop === "02" ? '<span class="tag">NEW</span>' : "") +
    '<button class="save" data-save="' +
    item.id +
    '">' +
    icon("heart") +
    "</button>" +
    '<button class="rotate" aria-pressed="false" aria-label="Switch ' +
    (item.id === "axis" ? "color" : "view") +
    " of " +
    item.name +
    '">' +
    icon("rotate") +
    "</button></div>" +
    '<button class="card-caption" data-open="' +
    item.id +
    '"><span><strong>' +
    item.name +
    "</strong><small>" +
    item.tone +
    "</small></span>" +
    icon("diagonal") +
    "</button>";
  const turn = $(".rotate", card);
  const flip = () => pressed(turn, card.classList.toggle("reversed"));
  turn.onclick = flip;
  const tile = $(".card-main", card);
  swipe(tile, flip);
  tile.onpointermove = (e) => {
    if (e.pointerType !== "mouse" || reduced.matches) return;
    const r = tile.getBoundingClientRect();
    tile.style.setProperty(
      "--ry",
      ((e.clientX - r.left) / r.width - 0.5) * 15 + "deg",
    );
    tile.style.setProperty(
      "--rx",
      (0.5 - (e.clientY - r.top) / r.height) * 13 + "deg",
    );
  };
  tile.onpointerleave = () => {
    tile.style.removeProperty("--ry");
    tile.style.removeProperty("--rx");
  };
  catalog.append(card);
  return card;
});
syncSaved();
function rearrange(change) {
  const before = cards.map((card) => card.getBoundingClientRect());
  change();
  const after = cards.map((card) => card.getBoundingClientRect());
  cards.forEach((card, n) => {
    const a = before[n],
      b = after[n];
    if (!b.width) return;
    motion(
      card,
      [
        {
          opacity: a.width ? 0.76 : 0,
          transform: a.width
            ? "translate(" +
              (a.left - b.left) +
              "px," +
              (a.top - b.top) +
              "px) scale(" +
              a.width / b.width +
              ")"
            : "translateY(15px)",
        },
        { opacity: 1, transform: "none" },
      ],
      460,
    );
  });
}
$$(".filters button").forEach(
  (button) =>
    (button.onclick = () => {
      const group = button.dataset.group;
      $$(".filters button").forEach((btn) => pressed(btn, btn === button));
      rearrange(() =>
        cards.forEach(
          (card, n) =>
            (card.hidden = group !== "all" && pieces[n].group !== group),
        ),
      );
      $("#catalog-title sup").textContent = number(
        cards.filter((el) => !el.hidden).length,
      );
    }),
);
$$(".density button").forEach(
  (button, index) =>
    (button.onclick = () => {
      $$(".density button").forEach((btn) => pressed(btn, btn === button));
      rearrange(() => catalog.classList.toggle("wide", index === 1));
    }),
);

// Product lightbox
let current,
  view = 0,
  ink = "";
const display = $(".display"),
  focusImage = $(".focus-image"),
  preview = $(".focus-image img");
let zoomed = false;
function zoom(next) {
  zoomed = next;
  display.classList.toggle("zoomed", next);
  pressed(focusImage, next);
  for (const el of [focusImage, $(".zoom")])
    el.setAttribute("aria-label", next ? "Zoom out" : "Zoom in");
  $(".zoom").innerHTML = icon(next ? "cross" : "magnify");
  if (!next) preview.style.transformOrigin = "";
}
function aim(event) {
  const box = display.getBoundingClientRect();
  preview.style.transformOrigin =
    (100 * (event.clientX - box.left)) / box.width +
    "% " +
    (100 * (event.clientY - box.top)) / box.height +
    "%";
}
let panStart,
  dragged = false;
focusImage.addEventListener("pointerdown", (e) => {
  dragged = false;
  if (zoomed) {
    panStart = [e.clientX, e.clientY];
    focusImage.setPointerCapture(e.pointerId);
  }
});
focusImage.addEventListener("pointerup", () => (panStart = null));
focusImage.addEventListener("pointercancel", () => (panStart = null));
focusImage.onclick = (e) => {
  if (dragged && e.detail) return;
  if (!zoomed && e.detail) aim(e);
  zoom(!zoomed);
};
focusImage.onpointermove = (e) => {
  if (zoomed) {
    if (
      panStart &&
      Math.hypot(e.clientX - panStart[0], e.clientY - panStart[1]) > 5
    )
      dragged = true;
    aim(e);
  }
};
$(".zoom").onclick = () => zoom(!zoomed);
function available() {
  return current.id === "ascent" && unlocked
    ? [...current.images, "rose"]
    : current.images;
}
function selectView(index) {
  clearLink();
  display.classList.remove("on-model");
  if (current.look) pressed($(".variants button"), false);
  zoom(false);
  const keys = available();
  view = wrap(index, keys.length);
  const key = keys[view];
  const isAxis = current.id === "axis";
  preview.src = asset(key + (isAxis ? ink : ""));
  preview.alt = current.name + " — " + face(key);
  $(".tone").textContent = isAxis
    ? face(key) + " / " + (ink ? "Script" : "Classic")
    : view === 2
      ? "Blossom pink"
      : current.tone;
  $$(".views button").forEach((el, n) => pressed(el, view === n));
  motion(
    preview,
    [
      { opacity: 0, scale: 0.93 },
      { opacity: 1, scale: 1 },
    ],
    380,
  );
}
function openProduct(item, index = 0) {
  clearLink();
  current = item;
  const order = pieces.indexOf(item);
  $(".viewer .eyebrow span").textContent = "Drop " + item.drop;
  $("#piece-title").textContent = item.name;
  $(".verse").textContent = item.verse;
  $(".save-full").dataset.save = item.id;
  $(".pager span").textContent =
    number(order + 1) + " / " + number(pieces.length);
  const variants = $(".variants");
  variants.replaceChildren();
  if (item.id === "axis") {
    for (const val of ["", "-script"]) {
      const b = document.createElement("button");
      b.textContent = val ? "Script" : "Classic";
      pressed(b, ink === val);
      b.onclick = () => {
        setInk(val);
        $$("button", variants).forEach((el) => pressed(el, el === b));
        selectView(view);
      };
      variants.append(b);
    }
    const compare = document.createElement("a");
    compare.href = "#tees";
    compare.textContent = "Compare ↗";
    compare.onclick = () => viewer.close();
    variants.append(compare);
  }
  if (item.look) {
    const onBody = document.createElement("button");
    onBody.textContent = "See on model";
    onBody.onclick = () => {
      if (onBody.getAttribute("aria-pressed") === "true") {
        onBody.setAttribute("aria-pressed", "false");
        selectView(view);
        return;
      }
      zoom(false);
      display.classList.add("on-model");
      pressed(onBody, true);
      preview.src = "assets/look/" + item.look + ".webp";
      preview.alt = item.name + " in the lookbook";
      $$(".views button").forEach((el) => pressed(el, false));
    };
    variants.append(onBody);
  }
  const views = $(".views");
  views.replaceChildren();
  available().forEach((key, i) => {
    const b = document.createElement("button");
    b.textContent = face(key);
    b.onclick = () => selectView(i);
    views.append(b);
  });
  selectView(index);
  syncSaved();
  if (!viewer.open) viewer.showModal();
  viewer.scrollTop = 0;
}
swipe(
  focusImage,
  (delta) => selectView(view + delta),
  () => !zoomed,
);
function page(delta) {
  openProduct(pieces[wrap(pieces.indexOf(current) + delta, pieces.length)]);
}
$(".pager .prev").onclick = () => page(-1);
$(".pager .next").onclick = () => page(1);
document.addEventListener("keydown", (e) => {
  if (
    !["ArrowLeft", "ArrowRight"].includes(e.key) ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    drawer.open ||
    cinema.open
  )
    return;
  const delta = e.key === "ArrowLeft" ? -1 : 1;
  if (viewer.open && !e.target.matches("input")) {
    e.preventDefault();
    page(delta);
  } else if (
    scrollY < innerHeight * 0.42 &&
    !e.target.closest("input,.looks")
  ) {
    e.preventDefault();
    showHero(delta);
  }
});

// Editorial rail, also navigable with touch or a trackpad.
const looks = $(".looks");
["sunbound", "oracle", "choice", "sol"].forEach((id, n) => {
  const product = byId(id);
  const look = document.createElement("button");
  look.className = "look";
  look.dataset.open = id;
  look.innerHTML =
    '<img loading="lazy" src="assets/look/' +
    product.look +
    '.webp" alt=""><span class="look-label"><span><span class="look-index">Look ' +
    number(n + 1) +
    "</span>" +
    product.name +
    "</span>" +
    icon("diagonal") +
    "</span>";
  looks.append(look);
});
const lookPrev = $(".look-actions .prev"),
  lookNext = $(".look-actions .next");
function updateRail() {
  const extent = looks.scrollWidth;
  lookPrev.disabled = looks.scrollLeft <= 1;
  lookNext.disabled = looks.scrollLeft + looks.clientWidth >= extent - 2;
  const thumb = $(".rail i");
  thumb.style.width = (100 * looks.clientWidth) / extent + "%";
  thumb.style.translate = (100 * looks.scrollLeft) / looks.clientWidth + "% 0";
}
function moveRail(dir) {
  const step = looks.children[1].offsetLeft - looks.children[0].offsetLeft;
  looks.scrollBy({
    left: dir * step,
    behavior: reduced.matches ? "instant" : "smooth",
  });
}
lookPrev.onclick = () => moveRail(-1);
lookNext.onclick = () => moveRail(1);
looks.addEventListener("scroll", updateRail, { passive: true });
new ResizeObserver(updateRail).observe(looks);
updateRail();

// Axis comparison
const stage = $(".stage"),
  slider = $(".stage input");
function setSplit(input, transition = false) {
  const value = Number(input);
  slider.value = value;
  slider.setAttribute(
    "aria-valuetext",
    value + "% white, " + (100 - value) + "% black",
  );
  stage.classList.toggle("switching", transition);
  stage.style.setProperty("--split", value + "%");
  $(".seam").hidden = value === 0 || value === 100;
  $$(".split button").forEach((btn) =>
    pressed(btn, Number(btn.dataset.pct) === value),
  );
}
slider.oninput = () => setSplit(slider.value);
$$("[data-pct]").forEach(
  (btn) => (btn.onclick = () => setSplit(btn.dataset.pct, true)),
);
setSplit(50);
function setInk(value) {
  ink = value;
  $$("[data-ink]").forEach((button) =>
    pressed(button, ink === button.dataset.ink),
  );
  ["black", "white"].forEach((shade, i) => {
    const img = $$(".axis img")[i];
    img.src = asset(shade + value);
    img.alt =
      shade + " Axis Tee, " + (ink ? "script" : "classic") + " lettering";
    motion(img, [
      { opacity: 0.2, scale: 0.97 },
      { opacity: 1, scale: 1 },
    ]);
  });
}
$$("[data-ink]").forEach(
  (btn) => (btn.onclick = () => setInk(btn.dataset.ink)),
);

// Film plays only in view. Respect explicit pause and reduced motion.
const reel = $("#reel"),
  player = $("video", cinema),
  toggle = $("#pause");
let visible = false,
  userPause;
function syncFilm() {
  if (
    visible &&
    !(userPause ?? reduced.matches) &&
    !document.hidden &&
    !$("dialog[open]")
  ) {
    reel.muted = true;
    reel.play().catch(() => {
      if (reel.paused) toggle.textContent = "Play";
    });
  } else reel.pause();
}
const observer = new IntersectionObserver(
  ([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= 0.18;
    syncFilm();
  },
  { threshold: [0, 0.18] },
);
observer.observe(reel);
const dialogs = new MutationObserver(syncFilm);
$$("dialog").forEach((el) =>
  dialogs.observe(el, { attributes: true, attributeFilter: ["open"] }),
);
document.addEventListener("visibilitychange", syncFilm);
reduced.addEventListener("change", syncFilm);
reel.onplay = () => (toggle.textContent = "Pause");
reel.onpause = () => (toggle.textContent = "Play");
toggle.onclick = () => {
  userPause = !reel.paused;
  syncFilm();
};
$$("[data-film]").forEach(
  (button) =>
    (button.onclick = () => {
      cinema.showModal();
      player.play().catch(() => {});
    }),
);
cinema.onclose = () => {
  player.pause();
  player.currentTime = 0;
};

// A fragment URL works on GitHub project paths without a server-side router.
const share = $(".copy-link"),
  feedback = $(".viewer-actions span"),
  linkField = $(".link-field");
let shareTimer;
share.hidden = !/^https?:$/.test(location.protocol);
function clearLink() {
  clearTimeout(shareTimer);
  feedback.textContent = "";
  linkField.hidden = true;
}
share.onclick = async () => {
  const link = new URL(location.href);
  link.hash =
    "piece/" + current.id + "/" + view + (current.id === "axis" ? ink : "");
  try {
    await navigator.clipboard.writeText(link.href);
    feedback.textContent = "Copied";
    shareTimer = setTimeout(clearLink, 1700);
  } catch {
    linkField.hidden = false;
    linkField.value = link.href;
    linkField.select();
  }
};
function visitLink() {
  const route = location.hash.match(/^#piece\/([a-z]+)\/([012])(-script)?$/);
  const item = route && byId(route[1]);
  if (!item) return;
  const index = Number(route[2]);
  if (item.id === "ascent" && index === 2) unlocked = true;
  if (item.id === "axis") setInk(route[3] || "");
  if (drawer.open) drawer.close();
  if (cinema.open) cinema.close();
  openProduct(item, index);
}
viewer.addEventListener("close", () => {
  if (location.hash.startsWith("#piece/"))
    history.replaceState(null, "", location.pathname + location.search);
});
window.addEventListener("hashchange", visitLink);
visitLink();
