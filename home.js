// Homepage banner: moves on by itself, and stays put once someone uses it.
(function () {
  var track = document.querySelector(".slides");
  var bar = document.querySelector(".picks");
  if (!track || !bar) return;
  var slides = track.children, picks = bar.querySelectorAll("[data-go]"), pause = bar.querySelector(".pause");
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var clips = track.querySelectorAll("video"), count = slides.length;
  // A copy of the first slide sits after the last one, so the banner can keep going the same way.
  // Once the copy is fully in view we swap to the real first slide, which starts on the same frame.
  var copy = slides[0].cloneNode(true);
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  track.appendChild(copy);
  // rolling: the banner moves on by itself. moving: the clips play.
  var rolling = !still, moving = !still, held = false, now = 0, timer;

  function show(i) {
    track.scrollTo({ left: slides[i].offsetLeft, behavior: still ? "auto" : "smooth" });
  }
  // Safari only streams video from servers that send files in parts, and this host doesn't,
  // so fetch the whole clip and play it from memory.
  function load(v) {
    if (v.asked) return;
    v.asked = true;
    fetch(v.dataset.src).then(function (r) {
      if (!r.ok) throw r.status;
      return r.blob();
    }).then(function (b) {
      v.src = URL.createObjectURL(new Blob([b], { type: "video/mp4" }));
      if (v === clips[now]) clip();
    }).catch(function () { v.asked = false; });
  }
  function clip() {
    for (var j = 0; j < clips.length; j++) {
      if (j === now && moving && !document.hidden) {
        load(clips[j]);
        if (clips[j].src) clips[j].play().catch(function () {});
      } else clips[j].pause();
    }
  }
  function wait() {
    clearTimeout(timer);
    if (rolling && !held && !document.hidden) timer = setTimeout(function () { show(now + 1); }, 9000);
  }
  function mark(i, later) {
    now = i;
    for (var j = 0; j < picks.length; j++) picks[j].setAttribute("aria-current", j === i ? "true" : "false");
    if (!later) clip();
  }
  function label() {
    pause.textContent = moving ? "Pause" : "Play";
    pause.setAttribute("aria-label", moving ? "Pause the banner" : "Play the banner");
  }
  function settle() { rolling = false; wait(); }

  track.addEventListener("scroll", function () {
    var i = Math.round(track.scrollLeft / track.clientWidth);
    if (i === count) {
      if (now !== 0) { if (clips[0].src) clips[0].currentTime = 0; mark(0, true); }
      if (track.scrollLeft >= copy.offsetLeft - 1) {
        track.scrollTo({ left: 0, behavior: "instant" });
        clip();
      }
    } else if (i !== now) mark(i);
    wait();
  }, { passive: true });
  for (var j = 0; j < picks.length; j++) picks[j].addEventListener("click", function () {
    settle();
    show(+this.dataset.go);
  });
  pause.addEventListener("click", function () {
    moving = rolling = !moving;
    label(); clip(); wait();
  });
  // Fetch the next clip only once the current one is running.
  for (var k = 0; k < clips.length; k++) clips[k].addEventListener("playing", function () {
    var next = clips[(now + 1) % clips.length];
    if (rolling) { next.preload = "auto"; load(next); }
  });
  var banner = document.querySelector(".banner");
  banner.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { held = true; wait(); } });
  banner.addEventListener("pointerleave", function () { held = false; wait(); });
  banner.addEventListener("focusin", function (e) { if (e.target.matches(":focus-visible")) settle(); });
  track.addEventListener("touchstart", settle, { passive: true });
  document.addEventListener("visibilitychange", function () { clip(); wait(); });
  addEventListener("resize", function () { track.scrollTo({ left: slides[now].offsetLeft, behavior: "auto" }); });
  bar.hidden = false;
  label(); mark(0); wait();
})();
