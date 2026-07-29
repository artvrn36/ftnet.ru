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
  shouldAlignStage: function (viewportWidth) {
    return Number.isFinite(viewportWidth) &&
      viewportWidth > 0 &&
      viewportWidth <= 980;
  },
  shouldClosePanelForKey: function (state, key) {
    return Boolean(state && state.panelOpen && key === 'Escape');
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

var partnerMapDemoData = Object.freeze({
  'RU-SPE': {
    points: ['Демонстрационная точка 01'],
    anchor: { x: 268.82, y: 114.32 }
  },
  'RU-MOW': {
    points: ['Демонстрационная точка 01', 'Демонстрационная точка 02'],
    anchor: { x: 250.03, y: 186.38 }
  },
  'RU-KDA': {
    points: ['Демонстрационная точка 01'],
    anchor: { x: 162.23, y: 254.27 }
  },
  'RU-TA': {
    points: ['Демонстрационная точка 01'],
    anchor: { x: 300, y: 243.07 }
  },
  'RU-SVE': {
    points: ['Демонстрационная точка 01', 'Демонстрационная точка 02'],
    anchor: { x: 379.66, y: 271.34 }
  },
  'RU-NVS': {
    points: ['Демонстрационная точка 01'],
    anchor: { x: 456.19, y: 353.54 }
  },
  'RU-PRI': {
    points: ['Демонстрационная точка 01'],
    anchor: { x: 871.92, y: 443.7 }
  }
});

var partnerMapCatalog = {
  demoRegionIds: Object.keys(partnerMapDemoData),
  isValidPayload: function (meta, regions) {
    return (
      meta !== null &&
      typeof meta === 'object' &&
      !Array.isArray(meta) &&
      meta.count === 85 &&
      Array.isArray(regions) &&
      regions.length > 0 &&
      regions.length === meta.count
    );
  },
  sortRegions: function (regions) {
    return regions.slice().sort(function (left, right) {
      return left.name.localeCompare(right.name, 'ru') ||
        left.id.localeCompare(right.id);
    });
  },
  demoFor: function (regionId) {
    return partnerMapDemoData[regionId] || { points: [] };
  },
  markerAnchor: function (region) {
    var demo = region && partnerMapDemoData[region.id];
    if (!demo || !demo.anchor) return null;
    return { x: demo.anchor.x, y: demo.anchor.y };
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports.partnerMapModel = partnerMapModel;
  module.exports.partnerMapCatalog = partnerMapCatalog;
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

    var stage = root.querySelector('.partner-map-stage');
    var viewport = root.querySelector('[data-map-viewport]');
    var layer = root.querySelector('[data-map-layer]');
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
    var regionMeta = window.FTPartnerMapRegionMeta;
    var regionDefinitions = Array.isArray(window.FTPartnerMapRegions)
      ? window.FTPartnerMapRegions
      : [];
    var regionLayer = root.querySelector('[data-map-region-layer]');
    var markerLayer = root.querySelector('[data-map-marker-layer]');
    var errorMessage = root.querySelector('[data-map-error]');
    var state = partnerMapModel.createState();
    var lastInitiator = null;
    var drag = null;
    var suppressClick = false;

    if (!viewport || !layer || !panel || !panelTitle) return;

    if (
      !regionLayer ||
      !partnerMapCatalog.isValidPayload(regionMeta, regionDefinitions)
    ) {
      viewport.hidden = true;
      if (errorMessage) errorMessage.hidden = false;
      if (select) select.disabled = true;
      if (status) status.textContent = 'Контуры субъектов не загрузились';
      return;
    }

    regionDefinitions = partnerMapCatalog.sortRegions(regionDefinitions);

    var svgNamespace = 'http://www.w3.org/2000/svg';
    var regionElementsById = {};
    var definitionsById = {};

    regionDefinitions.forEach(function (definition) {
      var region = document.createElementNS(svgNamespace, 'path');
      region.setAttribute('class', 'partner-map-region');
      region.setAttribute('d', definition.path);
      region.setAttribute('role', 'button');
      region.setAttribute('tabindex', '0');
      region.setAttribute('aria-label', definition.name + ', выбрать субъект');
      region.setAttribute('aria-pressed', 'false');
      region.setAttribute('data-region-id', definition.id);
      regionLayer.appendChild(region);
      regionElementsById[definition.id] = region;
      definitionsById[definition.id] = definition;

      if (select) {
        var option = document.createElement('option');
        option.value = definition.id;
        option.textContent = definition.name;
        select.appendChild(option);
      }
    });

    if (markerLayer) {
      partnerMapCatalog.demoRegionIds.forEach(function (regionId) {
        var definition = definitionsById[regionId];
        if (!definition) return;

        var demo = partnerMapCatalog.demoFor(regionId);
        var anchor = partnerMapCatalog.markerAnchor(definition);
        var marker = document.createElementNS(svgNamespace, 'g');
        var circle = document.createElementNS(svgNamespace, 'circle');
        marker.setAttribute(
          'transform',
          'translate(' + anchor.x + ' ' + anchor.y + ')'
        );
        circle.setAttribute('r', '12');
        marker.appendChild(circle);

        if (demo.points.length > 1) {
          var count = document.createElementNS(svgNamespace, 'text');
          count.setAttribute('x', '0');
          count.setAttribute('y', '4');
          count.setAttribute('text-anchor', 'middle');
          count.setAttribute('fill', '#f0f0f0');
          count.setAttribute('font-family', 'monospace');
          count.setAttribute('font-size', '10');
          count.textContent = String(demo.points.length);
          marker.appendChild(count);
        } else {
          var mark = document.createElementNS(svgNamespace, 'path');
          mark.setAttribute('d', 'M-4 0H4M0-4V4');
          marker.appendChild(mark);
        }

        markerLayer.appendChild(marker);
      });
    }

    var regions = regionDefinitions.map(function (definition) {
      return regionElementsById[definition.id];
    });

    var viewBox = viewport.viewBox && viewport.viewBox.baseVal;
    var viewportWidth = viewBox && viewBox.width ? viewBox.width : viewport.clientWidth;
    var viewportHeight = viewBox && viewBox.height ? viewBox.height : viewport.clientHeight;

    function definitionById(regionId) {
      return definitionsById[regionId] || null;
    }

    function bounded(nextState) {
      var maxX = viewportWidth / 2 * Math.max(0, nextState.scale - 1);
      var maxY = viewportHeight / 2 * Math.max(0, nextState.scale - 1);
      return Object.assign({}, nextState, {
        x: clamp(nextState.x, -maxX, maxX),
        y: clamp(nextState.y, -maxY, maxY)
      });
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

      var definition = definitionById(state.selectedRegionId);
      if (!definition) return;

      var pointNames = partnerMapCatalog.demoFor(definition.id).points;
      panelTitle.textContent = definition.name;
      panelLead.textContent = 'Условная схема · демонстрационные данные · не для навигации';

      if (pointNames.length) {
        panelPoints.textContent = '';
        pointNames.forEach(function (pointName) {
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

      panelAddress.textContent = 'Адрес: production-данные не подключены';
      panelZone.textContent =
        'Индивидуальная зона обслуживания: production-данные не подключены';
      panelFormats.textContent =
        'Доступные форматы франшизы: production-данные не подключены';
      if (select) select.value = state.selectedRegionId;
      if (status) status.textContent = 'Выбран регион: ' + definition.name;
    }

    function selectRegion(regionId, initiator) {
      var definition = definitionById(regionId);
      if (!definition) return;

      lastInitiator = initiator || regionElementsById[regionId];
      state = partnerMapModel.selectRegion(state, regionId);
      state = bounded(partnerMapModel.fitRegion(state, definition.focus));
      render();
      panelTitle.focus({ preventScroll: true });

      if (stage && partnerMapModel.shouldAlignStage(window.innerWidth)) {
        window.requestAnimationFrame(function () {
          if (!state.panelOpen) return;

          var navigation = document.querySelector('nav');
          var navigationHeight = navigation
            ? navigation.getBoundingClientRect().height
            : 0;
          var targetTop = (window.scrollY || window.pageYOffset || 0) +
            stage.getBoundingClientRect().top -
            navigationHeight -
            8;

          window.scrollTo({ top: Math.max(0, targetTop), behavior: 'auto' });
        });
      }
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

    document.addEventListener('keydown', function (event) {
      if (partnerMapModel.shouldClosePanelForKey(state, event.key)) {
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
