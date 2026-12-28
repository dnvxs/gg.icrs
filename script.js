"use strict";
const $ = (selector) => document.querySelector(selector);
const hero = $(".hero");
const garment = $(".garment");
const rose = $(".rose");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let turned = false;
let pinned = false;
let radius = 0;
let target = 0;
let frame = 0;

// Only animate the mask while its radius is changing.
function blend() {
  radius += (target - radius) * 0.16;
  if (motion.matches || Math.abs(target - radius) < 0.5) radius = target;
  rose.style.setProperty("--radius", radius + "px");
  frame = radius === target ? 0 : requestAnimationFrame(blend);
}
function reveal(size) {
  target = size;
  if (!frame) frame = requestAnimationFrame(blend);
}
function lens(event) {
  if (turned || pinned) return;
  const box = garment.getBoundingClientRect();
  rose.style.setProperty("--x", event.clientX - box.left + "px");
  rose.style.setProperty("--y", event.clientY - box.top + "px");
  reveal(box.width * 0.34);
}
garment.addEventListener("pointermove", lens);
garment.addEventListener("pointerdown", lens);
garment.addEventListener("pointerleave", () => {
  if (!pinned) reveal(0);
});
function selectPink(value) {
  pinned = value;
  if (value) {
    const card = document.querySelector('[data-view="print"]');
    if (card) {
      card.dataset.view = "rose";
      card.querySelector("img").src = "assets/rose.webp";
      card.querySelector("img").alt = "Blossom pink back";
      card.querySelector("span").textContent = "Blossom";
    }
  }
  garment.setAttribute("aria-pressed", String(value));
  garment.setAttribute(
    "aria-label",
    value ? "Return to washed gray" : "Reveal blossom pink",
  );
  reveal(value ? garment.offsetWidth * 2.6 : 0);
}
function flip() {
  turned = !turned;
  selectPink(false);
  hero.classList.toggle("turned", turned);
  $(".count").textContent = turned ? "02" : "01";
  if (turned) garment.setAttribute("aria-label", "Show back");
}
garment.onclick = () => (turned ? flip() : selectPink(!pinned));
document
  .querySelectorAll(".controls button")
  .forEach((button) => (button.onclick = flip));

const gallery = $(".gallery");
let pending = false;
function updateScroll() {
  pending = false;
  const offset = motion.matches ? 0 : Math.min(scrollY, hero.offsetHeight);
  hero.style.setProperty("--shift", offset * 0.14 + "px");
  hero.style.setProperty("--title", offset * 0.34 + "px");
  hero.style.setProperty("--spin", offset * 0.012 + "deg");
  const center = gallery.getBoundingClientRect().top + gallery.offsetHeight / 2;
  const lift = motion.matches
    ? 0
    : Math.max(-1, Math.min(1, center / innerHeight - 0.5));
  gallery.style.setProperty("--lift", lift * 9 + "%");
}
function schedule() {
  if (!pending) requestAnimationFrame(updateScroll);
  pending = true;
}
addEventListener("scroll", schedule, { passive: true });
addEventListener("resize", schedule);
motion.addEventListener("change", schedule);
updateScroll();

const modal = $("dialog");
const video = $("dialog video");
const detail = $(".detail");
const views = [...document.querySelectorAll("[data-view]")];
let current;
function showDetail(index) {
  activeEdition = null;
  modal.classList.remove("piece");
  resetZoom();
  current = index;
  const source = views[index].querySelector("img");
  const preview = detail.querySelector("img");
  preview.src = source.src;
  preview.alt = source.alt;
  detail.classList.toggle("print", views[index].dataset.view === "print");
}
function openViewer(film) {
  video.hidden = !film;
  detail.hidden = film;
  modal.showModal();
  if (film) video.play().catch(() => {});
}
views.forEach(
  (button, index) =>
    (button.onclick = () => {
      showDetail(index);
      openViewer(false);
    }),
);
$(".detail button").onclick = () =>
  activeEdition
    ? activeEdition.next()
    : showDetail((current + 1) % views.length);
document
  .querySelectorAll(".play, .expand")
  .forEach((button) => (button.onclick = () => openViewer(true)));
$(".close").onclick = () => modal.close();
modal.onclick = (event) => {
  if (event.target === modal) modal.close();
};
modal.onclose = () => {
  video.pause();
  if (video.currentTime) video.currentTime = 0;
};

// A single reusable grain mask keeps the wordmark selectable and sharp.
function initDissolve() {
  const word = $("h1 span");
  const texture = document.createElement("canvas");
  const size = (texture.width = texture.height = 480);
  const ctx = texture.getContext("2d");
  const pixels = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(x - 240, y - 240) / 240;
      const alpha = Math.max(0, Math.min(1, (1 - distance) * 1.55));
      pixels.data[(y * size + x) * 4 + 3] = Math.random() < alpha ? 255 : 0;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  word.style.setProperty("--dust", "url(" + texture.toDataURL() + ")");
  let timer;
  function clear() {
    word.classList.remove("dissolve");
  }
  function move(e) {
    const rect = word.getBoundingClientRect();
    word.style.setProperty("--mx", (e.clientX - rect.left) / 1.04 + "px");
    word.style.setProperty("--my", e.clientY - rect.top + "px");
    word.classList.add("dissolve");
    clearTimeout(timer);
    if (e.pointerType !== "mouse") timer = setTimeout(clear, 650);
  }
  word.addEventListener("pointermove", move);
  word.addEventListener("pointerdown", move);
  word.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") clear();
  });
}
initDissolve();

const slider = $(".stage input");
const options = [...document.querySelectorAll("[data-split]")];
function setSplit(value) {
  slider.value = value;
  $(".divider").hidden = Number(value) === 0 || Number(value) === 100;
  slider.setAttribute(
    "aria-valuetext",
    value + "% white, " + (100 - value) + "% black",
  );
  $(".stage").style.setProperty("--split", value + "%");
  options.forEach((button) =>
    button.setAttribute("aria-pressed", button.dataset.split === String(value)),
  );
}
slider.oninput = () => {
  slider.parentElement.classList.remove("switching");
  setSplit(slider.value);
};
options.forEach(
  (button) =>
    (button.onclick = () => {
      slider.parentElement.classList.add("switching");
      setSplit(button.dataset.split);
    }),
);
setSplit(50);

// Pause when the reel leaves the viewport or the viewer opens.
const reel = $("#reel");
const toggle = $("#pause");
let visible = false;
let pausedByUser = false;
function syncReel() {
  if (visible && !pausedByUser && !document.hidden && !modal.open) {
    reel.play().catch(() => (toggle.textContent = "Play"));
  } else reel.pause();
}
new IntersectionObserver(
  ([entry]) => {
    visible = entry.intersectionRatio >= 0.28;
    syncReel();
  },
  { threshold: [0, 0.28] },
).observe(reel);
new MutationObserver(syncReel).observe(modal, {
  attributes: true,
  attributeFilter: ["open"],
});
document.addEventListener("visibilitychange", syncReel);
reel.onplay = () => (toggle.textContent = "Pause");
reel.onpause = () => (toggle.textContent = "Play");
toggle.onclick = () => {
  pausedByUser = !reel.paused;
  syncReel();
};
const styles = [...document.querySelectorAll("[data-type]")];
styles.forEach(
  (button) =>
    (button.onclick = () => {
      styles.forEach((item) =>
        item.setAttribute("aria-pressed", item === button),
      );
      for (const color of ["black", "white"]) {
        const tee = $("." + color + " img");
        tee.src = "assets/" + color + button.dataset.type + ".webp";
        tee.alt = color + " Axis tee, " + button.textContent + " lettering";
        if (!motion.matches)
          tee.animate(
            [
              { opacity: 0.35, scale: ".97" },
              { opacity: 1, scale: "1" },
            ],
            { duration: 340 },
          );
      }
    }),
);

// Each viewer stays in sync with its product on the page.
let activeEdition = null;
const largeImage = detail.querySelector("img");
function resetZoom() {
  largeImage.classList.remove("zoomed");
  largeImage.style.transformOrigin = "";
}
function aim(e) {
  const rect = detail.getBoundingClientRect();
  largeImage.style.transformOrigin =
    (100 * (e.clientX - rect.left)) / rect.width +
    "% " +
    (100 * (e.clientY - rect.top)) / rect.height +
    "%";
}
largeImage.onclick = (e) => {
  if (!activeEdition) return;
  aim(e);
  largeImage.classList.toggle("zoomed");
};
largeImage.onpointermove = (e) => {
  if (activeEdition && largeImage.classList.contains("zoomed")) aim(e);
};
modal.addEventListener("close", () => {
  activeEdition = null;
  modal.classList.remove("piece");
  resetZoom();
});
document.querySelectorAll(".edition").forEach((card) => {
  const pictures = card.querySelectorAll(".turn img");
  const buttons = card.querySelectorAll("[data-face]");
  let index = 0;
  function select(next) {
    index = next;
    card.classList.toggle("reverse", index === 1);
    buttons.forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        pictures[index].src.endsWith(button.dataset.face + ".webp"),
      ),
    );
    pictures.forEach((pic, i) => pic.setAttribute("aria-hidden", i !== index));
  }
  function preview() {
    resetZoom();
    largeImage.src = pictures[index].src;
    largeImage.alt = pictures[index].alt;
  }
  function flip() {
    select(1 - index);
  }
  select(0);
  buttons.forEach(
    (button) =>
      (button.onclick = () =>
        select(
          pictures[0].src.endsWith(button.dataset.face + ".webp") ? 0 : 1,
        )),
  );
  card.querySelector(".turn").onclick = flip;
  card.querySelector(".enlarge").onclick = () => {
    activeEdition = {
      next() {
        flip();
        preview();
      },
    };
    detail.classList.remove("print");
    modal.classList.add("piece");
    preview();
    openViewer(false);
  };
});
