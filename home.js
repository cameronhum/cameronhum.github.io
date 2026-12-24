// Homepage banner: moves on every few seconds, always in the same direction, until someone presses Pause.
(function () {
  var track = document.querySelector(".slides");
  var bar = document.querySelector(".picks");
  if (!track || !bar) return;
  var HOLD = 6000;
  var banner = document.querySelector(".banner");
  var slides = Array.prototype.slice.call(track.children), count = slides.length, last = count - 1;
  var clips = slides.map(function (s) { return s.querySelector("video"); });
  var picks = bar.querySelectorAll("[data-go]"), pause = bar.querySelector(".pause");
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var moving = !still, reading = false, back = false, now = 0, late = 0, timer;

  // An empty space after the last slide. The first slide moves into it whenever the last one is showing,
  // so the banner can run straight on, and its clip never has to stop or start again at the join.
  var space = document.createElement("div");
  space.className = "slide";
  space.style.cssText = slides[0].style.cssText;
  space.setAttribute("aria-hidden", "true");
  track.appendChild(space);
  function wrapFirst(on) { slides[0].style.transform = on ? "translateX(" + count * 100 + "%)" : ""; }

  function at() { return track.scrollLeft / track.clientWidth; }
  function jump(i) { track.scrollTo({ left: i * track.clientWidth, behavior: "instant" }); }
  function show(i) {
    play(i % count);
    track.scrollTo({ left: i * track.clientWidth, behavior: still ? "instant" : "smooth" });
  }
  function next() {
    if (now === last) wrapFirst(true);
    show(now + 1);
  }
  function prev() {
    if (now > 0) return show(now - 1);
    back = true;
    wrapFirst(true);
    jump(count);
    requestAnimationFrame(function () { show(last); });
  }

  // Safari only streams video from servers that send files in parts, and this host doesn't,
  // so fetch the whole clip and play it from memory.
  function load(i) {
    var v = clips[i];
    if (v.asked) return;
    v.asked = true;
    fetch(v.dataset.src).then(function (r) {
      if (!r.ok) throw r.status;
      return r.blob();
    }).then(function (b) {
      v.preload = "auto";
      v.src = URL.createObjectURL(new Blob([b], { type: "video/mp4" }));
      update();
    }).catch(function () { v.asked = false; });
  }
  function play(i) {
    if (!moving || document.hidden) return;
    load(i);
    if (clips[i].src && clips[i].paused) clips[i].play().catch(function () {});
  }
  // Every clip that is at least partly in view plays, so nothing stands still while sliding.
  function update() {
    var x = at(), a = Math.floor(x + 0.005) % count, b = Math.ceil(x - 0.005) % count;
    for (var j = 0; j < count; j++) {
      if ((j === a || j === b) && moving && !document.hidden) play(j);
      else clips[j].pause();
    }
  }
  function wait(ms) {
    clearTimeout(timer);
    if (moving && !reading && !document.hidden) timer = setTimeout(turn, ms || HOLD);
  }
  function turn() {
    // On a slow connection, give the next clip up to six more seconds to arrive.
    var v = clips[(now + 1) % count];
    if (v.readyState < 3 && late < 12) { late++; load((now + 1) % count); return wait(500); }
    late = 0;
    next();
    wait();
  }
  function mark(i) {
    now = i;
    for (var j = 0; j < picks.length; j++) picks[j].setAttribute("aria-current", j === i ? "true" : "false");
  }
  function label() {
    pause.textContent = moving ? "Pause" : "Play";
    pause.setAttribute("aria-label", moving ? "Pause the banner" : "Play the banner");
  }

  track.addEventListener("scroll", function () {
    var x = at();
    if (back && x < last + 0.5) back = false;
    if (x > count - 0.005 && !back) {
      wrapFirst(false); // first, or the browser snaps to the second slide
      jump(0);
      x = 0;
    } else wrapFirst(back || x > last - 0.5);
    var i = Math.round(x) % count;
    if (i !== now) mark(i);
    update();
    wait();
  }, { passive: true });

  function arrow(name, text, go) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "reel-btn " + name;
    b.setAttribute("aria-label", text);
    b.addEventListener("click", function () { go(); wait(); });
    banner.insertBefore(b, bar);
  }
  arrow("prev", "Previous", prev);
  arrow("next", "Next", next);
  for (var j = 0; j < picks.length; j++) picks[j].addEventListener("click", function () {
    var i = +this.dataset.go;
    if (i === 0 && now === last) next(); else show(i);
    wait();
  });
  pause.addEventListener("click", function () {
    moving = !moving;
    label(); update(); wait();
  });
  // Get the next clip ready once the current one is running.
  clips.forEach(function (v, i) {
    v.addEventListener("playing", function () { if (moving) load((i + 1) % count); });
  });
  // Hold still for someone moving through a slide's links with the keyboard.
  track.addEventListener("focusin", function (e) { if (e.target.matches("a:focus-visible")) { reading = true; wait(); } });
  track.addEventListener("focusout", function () { reading = false; wait(); });
  document.addEventListener("visibilitychange", function () { update(); wait(); });
  addEventListener("resize", function () { jump(now); });
  bar.hidden = false;
  label(); mark(0); update(); wait();
})();
