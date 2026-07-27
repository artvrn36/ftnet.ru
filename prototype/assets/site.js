/* FTNET prototype — reveal on scroll, hero stagger, bar fills, mobile nav.
   All motion respects prefers-reduced-motion. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* --- mobile nav toggle (works regardless of motion pref) --- */
  document.addEventListener('click', function (e) {
    var toggle = e.target.closest('.nav-toggle');
    if (toggle) {
      var links = document.querySelector('.nav-links');
      if (links) links.classList.toggle('open');
    }
  });

  if (reduce) {
    // Show everything immediately; skip observers and staggering.
    document.querySelectorAll('.reveal, .blk, [data-stagger]').forEach(function (el) {
      el.classList.add('in');
    });
    return;
  }

  /* --- reveal + bar-fill on intersection --- */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });

  document.querySelectorAll('.reveal, .blk').forEach(function (el) { io.observe(el); });

  /* --- hero stagger on load --- */
  window.addEventListener('load', function () {
    document.querySelectorAll('[data-stagger]').forEach(function (group) {
      group.classList.add('in');
      Array.prototype.forEach.call(group.children, function (child, i) {
        child.style.transitionDelay = (120 + i * 130) + 'ms';
      });
    });
  });
})();
