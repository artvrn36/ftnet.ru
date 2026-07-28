/* FTNET prototype — shared navigation, partner map and motion.
   All motion respects prefers-reduced-motion. */
'use strict';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

var partnerMapModel = {
  createState: function () {
    return { scale: 1, x: 0, y: 0, selectedRegionId: null, panelOpen: false };
  },
  zoom: function (state, factor) {
    return Object.assign({}, state, { scale: clamp(state.scale * factor, 1, 4) });
  },
  pan: function (state, dx, dy) {
    return Object.assign({}, state, { x: state.x + dx, y: state.y + dy });
  },
  screenDeltaToViewBox: function (
    dx,
    dy,
    screenWidth,
    screenHeight,
    viewWidth,
    viewHeight
  ) {
    if (
      screenWidth <= 0 ||
      screenHeight <= 0 ||
      viewWidth <= 0 ||
      viewHeight <= 0
    ) {
      return { x: 0, y: 0 };
    }

    var uniformScale = Math.min(
      screenWidth / viewWidth,
      screenHeight / viewHeight
    );
    if (uniformScale <= 0) return { x: 0, y: 0 };

    return { x: dx / uniformScale, y: dy / uniformScale };
  },
  fitRegion: function (state, focus) {
    return Object.assign({}, state, {
      scale: clamp(focus.scale, 1, 4),
      x: focus.x,
      y: focus.y
    });
  },
  resetViewport: function (state) {
    return Object.assign({}, state, { scale: 1, x: 0, y: 0 });
  },
  selectRegion: function (state, regionId) {
    return Object.assign({}, state, {
      selectedRegionId: regionId,
      panelOpen: true
    });
  },
  closePanel: function (state) {
    return Object.assign({}, state, {
      selectedRegionId: null,
      panelOpen: false
    });
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports.partnerMapModel = partnerMapModel;
}

(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  function initNavigation() {
    document.addEventListener('click', function (event) {
      var toggle = event.target.closest('.nav-toggle');
      if (!toggle) return;

      var links = document.querySelector('.nav-links');
      if (!links) return;

      var isOpen = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(isOpen));
    });
  }

  function initPartnerMap() {
    var root = document.querySelector('[data-partner-map]');
    if (!root) return;

    var viewport = root.querySelector('[data-map-viewport]');
    var layer = root.querySelector('[data-map-layer]');
    var regions = Array.prototype.slice.call(root.querySelectorAll('[data-region-id]'));
    var select = root.querySelector('[data-region-select]');
    var panel = root.querySelector('[data-map-panel]');
    var panelTitle = root.querySelector('[data-map-panel-title]');
    var panelLead = root.querySelector('[data-map-panel-lead]');
    var panelPoints = root.querySelector('[data-map-panel-points]');
    var panelAddress = root.querySelector('[data-map-panel-address]');
    var panelZone = root.querySelector('[data-map-panel-zone]');
    var panelFormats = root.querySelector('[data-map-panel-formats]');
    var closeButton = root.querySelector('[data-map-close]');
    var status = root.querySelector('[data-map-status]');
    var state = partnerMapModel.createState();
    var lastInitiator = null;
    var drag = null;
    var suppressClick = false;

    if (!viewport || !layer || !panel || !panelTitle) return;

    var viewBox = viewport.viewBox && viewport.viewBox.baseVal;
    var viewportWidth = viewBox && viewBox.width ? viewBox.width : viewport.clientWidth;
    var viewportHeight = viewBox && viewBox.height ? viewBox.height : viewport.clientHeight;

    function regionById(regionId) {
      return regions.find(function (region) {
        return region.getAttribute('data-region-id') === regionId;
      });
    }

    function bounded(nextState) {
      var maxX = viewportWidth / 2 * Math.max(0, nextState.scale - 1);
      var maxY = viewportHeight / 2 * Math.max(0, nextState.scale - 1);
      return Object.assign({}, nextState, {
        x: clamp(nextState.x, -maxX, maxX),
        y: clamp(nextState.y, -maxY, maxY)
      });
    }

    function textValue(region, name, fallback) {
      return region.getAttribute('data-' + name) || fallback;
    }

    function render() {
      layer.setAttribute(
        'transform',
        'translate(' + (viewportWidth / 2 + state.x) + ' ' +
          (viewportHeight / 2 + state.y) + ') scale(' + state.scale + ') ' +
          'translate(' + (-viewportWidth / 2) + ' ' + (-viewportHeight / 2) + ')'
      );

      regions.forEach(function (region) {
        var selected = region.getAttribute('data-region-id') === state.selectedRegionId;
        region.setAttribute('aria-pressed', String(selected));
        region.classList.toggle('is-selected', selected);
      });

      panel.hidden = !state.panelOpen;
      root.classList.toggle('has-selection', state.panelOpen);

      if (!state.panelOpen || !state.selectedRegionId) {
        if (select) select.value = '';
        if (status) status.textContent = 'Регион не выбран';
        return;
      }

      var region = regionById(state.selectedRegionId);
      if (!region) return;

      var name = textValue(region, 'region-name', 'Демонстрационный регион');
      var pointNames = textValue(region, 'points', '');
      panelTitle.textContent = name;
      panelLead.textContent = 'Условная схема · демонстрационные данные · не для навигации';

      if (pointNames) {
        panelPoints.textContent = '';
        pointNames.split('|').forEach(function (pointName) {
          var item = document.createElement('li');
          item.textContent = pointName;
          panelPoints.appendChild(item);
        });
      } else {
        panelPoints.innerHTML = '';
        var emptyItem = document.createElement('li');
        emptyItem.textContent = 'В прототипе точки не добавлены';
        panelPoints.appendChild(emptyItem);
      }

      panelAddress.textContent = textValue(
        region,
        'address',
        'Адрес: production-данные не подключены'
      );
      panelZone.textContent = textValue(
        region,
        'zone',
        'Индивидуальная зона обслуживания: production-данные не подключены'
      );
      panelFormats.textContent = textValue(
        region,
        'formats',
        'Доступные форматы франшизы: production-данные не подключены'
      );
      if (select) select.value = state.selectedRegionId;
      if (status) status.textContent = 'Выбран регион: ' + name;
    }

    function selectRegion(regionId, initiator) {
      var region = regionById(regionId);
      if (!region) return;

      lastInitiator = initiator || region;
      state = partnerMapModel.selectRegion(state, regionId);
      state = partnerMapModel.fitRegion(state, {
        x: Number(region.getAttribute('data-focus-x')) || 0,
        y: Number(region.getAttribute('data-focus-y')) || 0,
        scale: Number(region.getAttribute('data-focus-scale')) || 1
      });
      state = bounded(state);
      render();
      panelTitle.focus({ preventScroll: true });
    }

    function closePanel() {
      state = partnerMapModel.closePanel(state);
      render();
      if (lastInitiator && typeof lastInitiator.focus === 'function') {
        lastInitiator.focus({ preventScroll: true });
      }
    }

    function zoomBy(factor) {
      state = bounded(partnerMapModel.zoom(state, factor));
      render();
    }

    regions.forEach(function (region) {
      region.addEventListener('click', function () {
        if (suppressClick) {
          suppressClick = false;
          return;
        }
        selectRegion(region.getAttribute('data-region-id'), region);
      });

      region.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectRegion(region.getAttribute('data-region-id'), region);
        }
      });
    });

    root.querySelectorAll('[data-map-zoom]').forEach(function (button) {
      button.addEventListener('click', function () {
        zoomBy(Number(button.getAttribute('data-map-zoom')) || 1);
      });
    });

    var resetButton = root.querySelector('[data-map-reset]');
    if (resetButton) {
      resetButton.addEventListener('click', function () {
        state = partnerMapModel.resetViewport(state);
        render();
      });
    }

    if (closeButton) closeButton.addEventListener('click', closePanel);

    if (select) {
      select.addEventListener('change', function () {
        if (select.value) selectRegion(select.value, select);
      });
    }

    viewport.addEventListener('keydown', function (event) {
      var movement = 36 / state.scale;
      var dx = 0;
      var dy = 0;

      if (event.key === 'ArrowLeft') dx = movement;
      if (event.key === 'ArrowRight') dx = -movement;
      if (event.key === 'ArrowUp') dy = movement;
      if (event.key === 'ArrowDown') dy = -movement;

      if (dx || dy) {
        event.preventDefault();
        state = bounded(partnerMapModel.pan(state, dx, dy));
        render();
      }
    });

    root.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && state.panelOpen) {
        event.preventDefault();
        closePanel();
      }
    });

    viewport.addEventListener('wheel', function (event) {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomBy(event.deltaY < 0 ? 1.18 : 0.85);
    }, { passive: false });

    viewport.addEventListener('pointerdown', function (event) {
      if (event.button !== 0) return;
      drag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        x: state.x,
        y: state.y,
        moved: false,
        captured: false
      };
    });

    viewport.addEventListener('pointermove', function (event) {
      if (!drag || drag.pointerId !== event.pointerId) return;

      var rect = viewport.getBoundingClientRect();
      var screenDx = event.clientX - drag.startX;
      var screenDy = event.clientY - drag.startY;
      if (!drag.moved && Math.hypot(screenDx, screenDy) > 6) {
        drag.moved = true;
        viewport.setPointerCapture(event.pointerId);
        drag.captured = true;
        viewport.classList.add('is-dragging');
      }
      if (!drag.moved) return;

      var delta = partnerMapModel.screenDeltaToViewBox(
        screenDx,
        screenDy,
        rect.width,
        rect.height,
        viewportWidth,
        viewportHeight
      );
      state = bounded(Object.assign({}, state, {
        x: drag.x + delta.x,
        y: drag.y + delta.y
      }));
      render();
    });

    function endDrag(event) {
      if (!drag || drag.pointerId !== event.pointerId) return;
      suppressClick = drag.moved;
      var captured = drag.captured;
      if (suppressClick) {
        window.setTimeout(function () {
          suppressClick = false;
        }, 0);
      }
      drag = null;
      viewport.classList.remove('is-dragging');
      if (captured && viewport.hasPointerCapture(event.pointerId)) {
        viewport.releasePointerCapture(event.pointerId);
      }
    }

    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);
    render();
  }

  function initMotion() {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var animated = document.querySelectorAll('.reveal, .blk, [data-stagger]');

    if (reduce || typeof window.IntersectionObserver === 'undefined') {
      animated.forEach(function (element) {
        element.classList.add('in');
      });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });

    document.querySelectorAll('.reveal, .blk').forEach(function (element) {
      observer.observe(element);
    });

    window.addEventListener('load', function () {
      document.querySelectorAll('[data-stagger]').forEach(function (group) {
        group.classList.add('in');
        Array.prototype.forEach.call(group.children, function (child, index) {
          child.style.transitionDelay = (120 + index * 130) + 'ms';
        });
      });
    });
  }

  initNavigation();
  initPartnerMap();
  initMotion();
})();
