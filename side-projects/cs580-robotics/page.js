"use strict";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const replays = new Map();

function setPlayback(figure, playing) {
  const replay = replays.get(figure);
  if (!replay || playing === figure.hasAttribute("data-playing")) return;

  replay.image.src = playing ? replay.control.href : replay.poster;
  replay.image.alt = playing ? figure.dataset.clipAlt || replay.alt : replay.alt;
  figure.toggleAttribute("data-playing", playing);
  replay.label.textContent = playing ? "Stop" : "Play GIF";
  replay.control.setAttribute("aria-pressed", String(playing));
  replay.control.setAttribute("aria-label", playing ? replay.name.replace(/^Play /, "Stop ") : replay.name);
}

function handleSpace(event) {
  if (event.key === " ") {
    event.preventDefault();
    event.currentTarget.click();
  }
}

function isPlainClick(event) {
  return !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0;
}

for (const figure of document.querySelectorAll("[data-replay]")) {
  const control = figure.querySelector("[data-play]");
  const image = figure.querySelector(".replay-frame");
  const label = control.querySelector("[data-play-label]");
  replays.set(figure, {
    control,
    image,
    label,
    poster: image.getAttribute("src"),
    alt: image.alt,
    name: control.getAttribute("aria-label"),
  });
  control.setAttribute("role", "button");
  control.setAttribute("aria-pressed", "false");
  control.addEventListener("keydown", handleSpace);
  control.addEventListener("click", (event) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    figure.setAttribute("data-manual", "");
    setPlayback(figure, !figure.hasAttribute("data-playing"));
  });
}

const methodChoices = document.querySelectorAll(".method-choice");
for (const choice of methodChoices) {
  choice.setAttribute("role", "button");
  choice.setAttribute("aria-controls", "depth-map");
  choice.setAttribute("aria-pressed", String(choice.classList.contains("is-selected")));
  choice.addEventListener("keydown", handleSpace);
  choice.addEventListener("click", (event) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    const map = document.getElementById("depth-map");
    map.src = choice.href;
    map.alt = choice.dataset.alt;
    const usesSamples = choice.dataset.label === "RGB + sparse dToF";
    document.getElementById("sparse-overlay").hidden = !usesSamples;
    document.getElementById("sample-key").hidden = !usesSamples;
    document.getElementById("input-label").textContent = usesSamples ? "RGB + 13 samples" : "RGB image";
    document.getElementById("map-label").textContent = choice.dataset.label;
    document.getElementById("method-description").textContent = choice.dataset.description;
    for (const option of methodChoices) {
      option.classList.toggle("is-selected", option === choice);
      option.setAttribute("aria-pressed", String(option === choice));
    }
  });
}

const switcher = document.querySelector(".belt-switch");
const tabs = Array.from(switcher.querySelectorAll("a"));
switcher.setAttribute("role", "tablist");

function showBelt(id) {
  for (const tab of tabs) {
    const panel = document.getElementById(tab.hash.slice(1));
    const selected = panel.id === id;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (!selected) {
      for (const figure of panel.querySelectorAll("[data-playing]")) setPlayback(figure, false);
    }
    panel.hidden = !selected;
  }
}

for (const [index, tab] of tabs.entries()) {
  const panel = document.getElementById(tab.hash.slice(1));
  tab.setAttribute("role", "tab");
  tab.setAttribute("aria-controls", panel.id);
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", tab.id);
  tab.addEventListener("click", (event) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    showBelt(panel.id);
  });
  tab.addEventListener("keydown", (event) => {
    const last = tabs.length - 1;
    const destinations = {
      ArrowLeft: (index + last) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: last,
    };
    if (event.key === " ") {
      handleSpace(event);
    } else if (Object.hasOwn(destinations, event.key)) {
      event.preventDefault();
      const next = tabs[destinations[event.key]];
      showBelt(next.hash.slice(1));
      next.focus();
    }
  });
}
showBelt(location.hash === "#stationary" ? "stationary" : "moving");
window.addEventListener("hashchange", () => {
  if (tabs.some((tab) => tab.hash === location.hash)) showBelt(location.hash.slice(1));
});

// Start the featured replay only when its benchmark panel is in view.
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const figure = entry.target;
        if (!entry.isIntersecting) {
          setPlayback(figure, false);
        } else if (
          entry.intersectionRatio >= 0.45 &&
          figure.hasAttribute("data-auto") &&
          !figure.hasAttribute("data-manual") &&
          !reducedMotion.matches &&
          !navigator.connection?.saveData &&
          !document.hidden
        ) {
          setPlayback(figure, true);
        }
      }
    },
    { threshold: [0, 0.45] },
  );
  for (const figure of replays.keys()) observer.observe(figure);
}

function stopReplays() {
  for (const figure of replays.keys()) setPlayback(figure, false);
}
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) stopReplays();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopReplays();
});
