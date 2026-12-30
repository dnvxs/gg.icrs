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
const face = (key) => (key.endsWith("-back") ? "Back" : "Front");
const imagePair = (item, color = 0) => {
  const file = item.colors[color].file;
  return [item.first, item.first === "back" ? "front" : "back"].map(
    (side) => file + "-" + side,
  );
};
const selectedColors = new Map();
const colorOf = (item) => selectedColors.get(item.id) ?? 0;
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
            asset(imagePair(item, colorOf(item))[0]) +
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
  if (!remove) {
    const heart = viewer.open
      ? $(".save-full svg")
      : $('.card[data-item="' + id + '"] .save svg');
    motion(
      heart,
      [
        { scale: 1 },
        { scale: 1.38, offset: 0.38 },
        { scale: 0.95, offset: 0.75 },
        { scale: 1 },
      ],
      420,
    );
  }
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
  const item = byId(button.dataset.open);
  openProduct(
    item,
    card?.classList.contains("reversed") ? 1 : 0,
    colorOf(item),
  );
});

// Featured pieces keep their original layout and controls.
const featured = [
  "ascent",
  "bloom",
  "descent",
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
  if (selected || pinned) return;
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
    label = face(imagePair(item)[side]);
  const canReveal = !selected;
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
  $(".spin span").textContent = "Flip";
  $(".spin").setAttribute(
    "aria-label",
    "Show " + face(imagePair(item)[1 - side]) + " of " + item.name,
  );
  $(".stepper span").textContent = number(selected + 1);
  $(".stepper").style.setProperty("--step", (selected + 1) / featured.length);
}
function showHero(delta = 0, flip = false) {
  selected = wrap(selected + delta, featured.length);
  hero.classList.toggle("catalog-piece", selected !== 0);
  side = flip ? 1 - side : 0;
  const item = featured[selected];
  if (delta) pinned = false;
  hero.classList.toggle("pink", pinned);
  targetRadius = radius = 0;
  bloom.style.setProperty("--radius", "0px");
  bloom.hidden = !!selected;
  if (!selected) {
    bloom.src = asset(imagePair(item, 1)[side]);
    if (pinned) {
      radius = targetRadius =
        2.5 * Math.max(garment.offsetWidth, garment.offsetHeight);
      bloom.style.setProperty("--radius", radius + "px");
    }
  }
  layers.dataset.id = item.id;
  layers.dataset.face = face(imagePair(item)[side]).toLowerCase();
  lead.src = asset(imagePair(item)[side]);
  lead.alt = item.name + ", " + face(imagePair(item)[side]);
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
function unlockBlossom() {
  if (unlocked) return;
  unlocked = true;
  try {
    localStorage.setItem("icarus:blossom", "1");
  } catch {}
  swatches(byId("ascent"));
}
garment.onclick = () => {
  if (selected) {
    openProduct(featured[selected], side);
    return;
  }
  pinned = !pinned;
  if (pinned && !unlocked) {
    unlockBlossom();
    message("Blossom pink unlocked");
  }
  chooseColor(featured[0], Number(pinned));
  hero.classList.toggle("pink", pinned);
  grow(pinned ? Math.max(garment.clientWidth, garment.clientHeight) * 2.5 : 0);
  if (pinned) petals(layers);
  updateHeroLabel();
};
$("#lead-name").onclick = () =>
  openProduct(featured[selected], side, Number(pinned));
$(".spin").onclick = () => showHero(0, true);
$(".hero-controls .prev").onclick = () => showHero(-1);
$(".hero-controls .next").onclick = () => showHero(1);
swipe(garment, showHero);
updateHeroLabel();

// Product grid. Hidden categories keep their side selection.
const catalog = $(".catalog");
const cards = pieces.map((item) => {
  const card = document.createElement("article");
  card.className = "card";
  const images = imagePair(item)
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
    (item.drop === "03" ? '<span class="tag">NEW</span>' : "") +
    '<button class="save" data-save="' +
    item.id +
    '">' +
    icon("heart") +
    "</button>" +
    '<button class="rotate" aria-pressed="false" aria-label="Switch view of ' +
    item.name +
    '">' +
    icon("rotate") +
    "</button></div>" +
    '<button class="card-caption" data-open="' +
    item.id +
    '"><span><strong>' +
    item.name +
    "</strong><small>" +
    item.colors[0].tone +
    "</small></span>" +
    icon("diagonal") +
    "</button>";
  card.dataset.item = item.id;
  if (item.colors.length > 1) {
    const palette = document.createElement("div");
    palette.className = "swatches";
    palette.setAttribute("role", "group");
    palette.setAttribute("aria-label", item.name + " colors");
    $(".card-pic", card).append(palette);
  }
  const turn = $(".rotate", card);
  const flip = () => {
    pressed(turn, card.classList.toggle("reversed"));
    motion(
      $(".card-shot", card),
      [{ scale: 1 }, { scale: 0.965, offset: 0.35 }, { scale: 1 }],
      480,
    );
  };
  turn.onclick = flip;
  const tile = $(".card-main", card);
  swipe(tile, flip);
  tile.onpointermove = (e) => {
    if (e.pointerType !== "mouse" || reduced.matches) return;
    const r = tile.getBoundingClientRect();
    tile.style.setProperty(
      "--shadow-x",
      (0.5 - (e.clientX - r.left) / r.width) * 10 + "%",
    );
    tile.style.setProperty("--light-x", e.clientX - r.left + "px");
    tile.style.setProperty("--light-y", e.clientY - r.top + "px");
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
    tile.style.removeProperty("--shadow-x");
    tile.style.removeProperty("--ry");
    tile.style.removeProperty("--rx");
  };
  catalog.append(card);
  return card;
});
// Keep color independent of front/back. Each card retains both while filtering.
function colorOptions(item) {
  return item.colors.filter((option) => !option.secret || unlocked);
}
function swatches(item) {
  const card = cards[pieces.indexOf(item)];
  const palette = $(".swatches", card);
  if (!palette) return;
  const colors = colorOptions(item);
  palette.replaceChildren();
  if (colors.length < 2) return;
  colors.forEach(({ tone, hex }, n) => {
    const button = document.createElement("button");
    button.title = tone;
    button.style.setProperty("--tone", hex);
    button.setAttribute("aria-label", item.name + ", " + tone);
    pressed(button, colorOf(item) === n);
    button.onclick = () => chooseColor(item, n);
    palette.append(button);
  });
}

// Reveal the selected fabric like a spreading pool of ink. Keep the previous
// image until the new file has decoded, including during rapid changes.
function changePhoto(img, url, alt, reveal) {
  const key = String((Number(img.dataset.sequence) || 0) + 1);
  img.dataset.sequence = key;
  const next = new Image();
  next.onload = () => {
    if (img.dataset.sequence !== key) return;
    const prior = img.cloneNode(false);
    img.src = url;
    img.alt = alt;
    if (!reveal || reduced.matches || !prior.animate || prior.src === img.src)
      return;
    prior.alt = "";
    prior.setAttribute("aria-hidden", "true");
    prior.removeAttribute("loading");
    prior.classList.add("afterimage");
    prior.style.transform = getComputedStyle(img).transform;
    img.parentElement.append(prior);
    const anim = prior.animate(
      [
        { clipPath: "circle(142% at 100% 0)" },
        { clipPath: "circle(0% at 100% 0)" },
      ],
      { duration: 490, easing: "cubic-bezier(.45,0,.2,1)" },
    );
    anim.finished.then(
      () => prior.remove(),
      () => prior.remove(),
    );
  };
  next.src = url;
}
function chooseColor(item, n) {
  if (colorOf(item) === n) return;
  selectedColors.set(item.id, n);
  const card = cards[pieces.indexOf(item)];
  const color = item.colors[n];
  $(".card-caption small", card).textContent = color.tone;
  $$(".swatches button", card).forEach((b, i) => pressed(b, n === i));
  const files = imagePair(item, n);
  const visible = Number(card.classList.contains("reversed"));
  $$(".afterimage", card).forEach((el) => el.remove());
  files.forEach((file, i) => {
    const img = $(i ? ".other" : ".primary", card);
    changePhoto(
      img,
      asset(file),
      item.name + ", " + color.tone + ", " + face(file),
      i === visible && !viewer.open,
    );
  });
}
pieces.forEach(swatches);

// A brief blossom trail is created only on an explicit reveal.
function petals(host) {
  if (reduced.matches || !host.animate) return;
  for (let i = 0; i < 14; i++) {
    const petal = document.createElement("i");
    petal.className = "petal";
    petal.style.left = 20 + Math.random() * 60 + "%";
    petal.style.top = 35 + Math.random() * 50 + "%";
    host.append(petal);
    const dx =
      (i % 2 ? 1 : -1) * (host.clientWidth * (0.08 + Math.random() * 0.34));
    const dy = host.clientHeight * (0.15 + Math.random() * 0.56);
    const move = petal.animate(
      [
        { opacity: 0, transform: "scale(.4)" },
        { opacity: 0.96, offset: 0.2 },
        {
          opacity: 0.65,
          transform:
            "translate(" + dx * 0.68 + "px," + -dy * 0.8 + "px) rotate(140deg)",
          offset: 0.66,
        },
        {
          opacity: 0,
          transform:
            "translate(" + dx + "px," + -dy + "px) rotate(320deg) scale(.55)",
        },
      ],
      {
        duration: 950 + Math.random() * 650,
        delay: Math.random() * 180,
        fill: "both",
        easing: "ease-out",
      },
    );
    move.finished.then(
      () => petal.remove(),
      () => petal.remove(),
    );
  }
}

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
  activeColor = 0;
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
function selectView(index, paint = false) {
  clearLink();
  display.classList.remove("on-model", "paired");
  const model = $(".show-look");
  if (model) pressed(model, false);
  zoom(false);
  const keys = imagePair(current, activeColor);
  view = wrap(index, keys.length);
  const key = keys[view];
  const color = current.colors[activeColor];
  const alt = [current.name, color.tone, face(key)].join(", ");
  $(".tone").textContent = color.tone;
  $$(".views button").forEach((el, n) => pressed(el, view === n));
  $$(".variants [data-color]").forEach((el, n) =>
    pressed(el, activeColor === n),
  );
  if (paint) {
    changePhoto(preview, asset(key), alt, false);
  } else {
    preview.dataset.sequence = String(
      (Number(preview.dataset.sequence) || 0) + 1,
    );
    preview.src = asset(key);
    preview.alt = alt;
  }
  motion(
    preview,
    paint
      ? [
          { clipPath: "circle(0% at 50% 50%)", scale: 0.97 },
          { clipPath: "circle(73% at 50% 50%)", scale: 1 },
        ]
      : [
          { opacity: 0.3, scale: 0.95 },
          { opacity: 1, scale: 1 },
        ],
    400,
  );
}
function openProduct(item, index = 0, color = colorOf(item)) {
  clearLink();
  current = item;
  activeColor = color;
  chooseColor(item, color);
  const order = pieces.indexOf(item);
  $(".viewer .eyebrow span").textContent = "Drop " + item.drop;
  $("#piece-title").textContent = item.name;
  $(".verse").textContent = item.verse;
  $(".save-full").dataset.save = item.id;
  $(".pager span").textContent =
    number(order + 1) + " / " + number(pieces.length);
  const variants = $(".variants");
  variants.replaceChildren();
  const palette = colorOptions(item);
  if (palette.length > 1)
    palette.forEach(({ tone, hex }, n) => {
      const button = document.createElement("button");
      button.dataset.color = n;
      button.style.setProperty("--tone", hex);
      button.textContent = tone;
      button.onclick = () => {
        if (n === activeColor && !display.classList.contains("on-model"))
          return;
        activeColor = n;
        chooseColor(item, n);
        selectView(view, true);
      };
      variants.append(button);
    });
  if (item.id === "axis") {
    const compare = document.createElement("a");
    compare.href = "#tees";
    compare.textContent = "Compare ↗";
    compare.onclick = () => {
      setAxisSide(view ? "back" : "front");
      setSplit(50);
      viewer.close();
    };
    variants.append(compare);
  }
  if (item.look && (item.id !== "ascent" || unlocked)) {
    const onBody = document.createElement("button");
    onBody.textContent = "See on model";
    onBody.className = "show-look";
    onBody.onclick = () => {
      if (display.classList.contains("on-model")) {
        selectView(view);
        return;
      }
      zoom(false);
      display.classList.add("on-model");
      display.classList.toggle("paired", item.id === "ascent");
      display.style.setProperty("--subject", activeColor ? "right" : "left");
      pressed(onBody, true);
      preview.dataset.sequence = String(
        (Number(preview.dataset.sequence) || 0) + 1,
      );
      preview.src = "assets/look/" + item.look + ".webp";
      preview.alt = item.name + " in the lookbook";
      $$(".views button").forEach((el) => pressed(el, false));
      motion(
        preview,
        [
          { opacity: 0.3, scale: 1.04 },
          { opacity: 1, scale: 1 },
        ],
        420,
      );
    };
    variants.append(onBody);
  }
  const views = $(".views");
  views.replaceChildren();
  imagePair(item, activeColor).forEach((key, i) => {
    const button = document.createElement("button");
    button.textContent = face(key);
    button.onclick = () => selectView(i);
    views.append(button);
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
function setAxisSide(side) {
  $$("[data-axis]").forEach((button) =>
    pressed(button, button.dataset.axis === side),
  );
  byId("axis").colors.forEach(({ file, tone }, i) => {
    const img = $$(".axis img")[i];
    img.src = asset(file + "-" + side);
    img.alt = tone + " Axis tee, " + side;
    motion(
      img,
      [
        { opacity: 0.25, scale: 0.95 },
        { opacity: 1, scale: 1 },
      ],
      380,
    );
  });
}
$$("[data-axis]").forEach(
  (button) => (button.onclick = () => setAxisSide(button.dataset.axis)),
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
    "piece/" +
    current.id +
    "/" +
    current.colors[activeColor].file +
    "/" +
    face(imagePair(current, activeColor)[view]).toLowerCase();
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
  const route = location.hash.match(
    /^#piece\/([a-z]+)\/([a-z]+)\/(front|back)$/,
  );
  const legacy = location.hash.match(/^#piece\/([a-z]+)\/([012])(-script)?$/);
  if (!route && !legacy) return;
  const item = byId((route || legacy)[1]);
  if (!item) return;
  let index = 0,
    color = 0;
  if (route) {
    color = item.colors.findIndex((option) => option.file === route[2]);
    if (color < 0) return;
    index = Number(route[3] !== item.first);
  } else {
    // V5 shared the two Axis colors as views, and Blossom Pink as Ascent view 2.
    const old = Number(legacy[2]);
    if (item.id === "axis") color = old === 1 ? 1 : 0;
    else if (item.id === "ascent" && old === 2) color = 1;
    else index = old % 2;
  }
  if (item.colors[color].secret) unlockBlossom();
  if (drawer.open) drawer.close();
  if (cinema.open) cinema.close();
  openProduct(item, index, color);
}
viewer.addEventListener("close", () => {
  if (location.hash.startsWith("#piece/"))
    history.replaceState(null, "", location.pathname + location.search);
});
window.addEventListener("hashchange", visitLink);
visitLink();
