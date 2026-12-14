/*!
 * liquid-glass.js — procedural Apple-style "liquid glass" refraction.
 *
 * The glass surface is produced by an SVG filter chain that runs *inside*
 * `backdrop-filter`, so the page behind the panel is genuinely refracted
 * instead of merely blurred:
 *
 *   feImage (meniscus displacement map)
 *     -> 3 x feDisplacementMap with a growing scale  -> chromatic dispersion
 *     -> 3 x feColorMatrix (isolate R / G / B)
 *     -> 2 x feBlend screen                          -> recombine
 *     -> feImage (specular map) -> feBlend screen   -> rim catchlight
 *
 * Both maps are generated at runtime from a rounded-rectangle signed distance
 * field, so no binary assets are needed and the rim always matches the shape
 * of the element it is applied to.
 *
 * Browsers that cannot run SVG filters inside `backdrop-filter` (Safari,
 * Firefox) keep the plain frosted-glass look and simply never receive the
 * `lg-svg-refract` class.
 */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;

  /* -------------------------------------------------------------------- *
   *  1. Meniscus map generation
   *
   *  For every pixel inside the rim band the signed distance field of a
   *  rounded rectangle gives us the outward surface normal. That normal
   *  drives both maps:
   *    - displacement: how strongly the backdrop is bent at that point
   *    - specular   : where the rim catches the key light
   * -------------------------------------------------------------------- */
  function buildMaps(w, h, radius, bezel) {
    var dispCanvas = doc.createElement('canvas');
    var specCanvas = doc.createElement('canvas');
    dispCanvas.width = w;
    dispCanvas.height = h;
    specCanvas.width = w;
    specCanvas.height = h;

    var dCtx = dispCanvas.getContext('2d');
    var sCtx = specCanvas.getContext('2d');
    var dImg = dCtx.createImageData(w, h);
    var sImg = sCtx.createImageData(w, h);
    var dd = dImg.data;
    var sd = sImg.data;

    var halfW = w * 0.5;
    var halfH = h * 0.5;
    var r = Math.min(radius, halfW, halfH);
    var bx = halfW - r;
    var by = halfH - r;

    for (var y = 0; y < h; y++) {
      var py = y + 0.5 - halfH;
      var ay = Math.abs(py) - by;

      for (var x = 0; x < w; x++) {
        var px = x + 0.5 - halfW;
        var ax = Math.abs(px) - bx;

        /* rounded-rectangle SDF, negative inside the shape */
        var qx = Math.max(ax, 0);
        var qy = Math.max(ay, 0);
        var outside = Math.sqrt(qx * qx + qy * qy);
        var inside = Math.min(Math.max(ax, ay), 0);
        var sdf = outside + inside - r;

        var dx = 0;
        var dy = 0;
        var sp = 0;

        if (sdf <= 0 && sdf > -bezel) {
          /* outward surface normal at this pixel */
          var nx = 0;
          var ny = 0;
          if (outside > 0) {
            nx = (px >= 0 ? 1 : -1) * (qx / outside);
            ny = (py >= 0 ? 1 : -1) * (qy / outside);
          } else if (ax > ay) {
            nx = px >= 0 ? 1 : -1;
          } else {
            ny = py >= 0 ? 1 : -1;
          }

          /* 0 at the inner edge of the band, 1 at the rim */
          var t = 1 - Math.abs(sdf) / bezel;
          var slope = Math.pow(Math.sin(t * Math.PI * 0.5), 1.35);
          dx = nx * slope;
          dy = ny * slope;

          /* key light from the upper left, faint caustic from below */
          var lightDot = Math.max(0, -(nx * 0.55 + ny * 0.84));
          var bottomCaustic = Math.max(0, ny) * 0.35;
          sp = Math.min(1, (lightDot * 0.72 + bottomCaustic) * Math.pow(t, 1.8));
        }

        var i = (y * w + x) * 4;
        dd[i] = Math.round(128 + dx * 124);
        dd[i + 1] = Math.round(128 + dy * 124);
        dd[i + 2] = 128;
        dd[i + 3] = 255;

        var v = Math.round(sp * 255);
        sd[i] = v;
        sd[i + 1] = v;
        sd[i + 2] = v;
        sd[i + 3] = Math.round(sp * 170);
      }
    }

    dCtx.putImageData(dImg, 0, 0);
    sCtx.putImageData(sImg, 0, 0);

    return {
      disp: dispCanvas.toDataURL('image/png'),
      spec: specCanvas.toDataURL('image/png')
    };
  }

  /* -------------------------------------------------------------------- *
   *  2. SVG filter markup
   * -------------------------------------------------------------------- */
  function filterMarkup(id, maps, scales) {
    return '<filter id="' + id + '" x="-10%" y="-10%" width="120%" height="120%"' +
      ' color-interpolation-filters="sRGB">' +
      '<feImage x="0" y="0" width="100%" height="100%" preserveAspectRatio="none"' +
      ' result="dispMap" href="' + maps.disp + '"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="dispMap" scale="' + scales[0] + '"' +
      ' xChannelSelector="R" yChannelSelector="G" result="dispR"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="dispMap" scale="' + scales[1] + '"' +
      ' xChannelSelector="R" yChannelSelector="G" result="dispG"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="dispMap" scale="' + scales[2] + '"' +
      ' xChannelSelector="R" yChannelSelector="G" result="dispB"/>' +
      '<feColorMatrix in="dispR" type="matrix"' +
      ' values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="rCh"/>' +
      '<feColorMatrix in="dispG" type="matrix"' +
      ' values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="gCh"/>' +
      '<feColorMatrix in="dispB" type="matrix"' +
      ' values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="bCh"/>' +
      '<feBlend in="rCh" in2="gCh" mode="screen" result="rgCh"/>' +
      '<feBlend in="rgCh" in2="bCh" mode="screen" result="dispersed"/>' +
      '<feImage x="0" y="0" width="100%" height="100%" preserveAspectRatio="none"' +
      ' result="specMap" href="' + maps.spec + '"/>' +
      '<feBlend in="dispersed" in2="specMap" mode="screen"/>' +
      '</filter>';
  }

  /* -------------------------------------------------------------------- *
   *  3. Feature detection
   * -------------------------------------------------------------------- */
  function canRefract() {
    if (!window.CSS || !window.CSS.supports) return false;
    try {
      if (!window.CSS.supports('backdrop-filter', 'url(#lg-refract-pill)')) return false;
    } catch (e) {
      return false;
    }
    /* Chromium is the only engine that evaluates SVG filters inside
       backdrop-filter; everywhere else we keep the frosted-glass fallback. */
    return Boolean(window.chrome) && !/Firefox/i.test(navigator.userAgent);
  }

  /* -------------------------------------------------------------------- *
   *  4. Installation
   * -------------------------------------------------------------------- */
  function installFilters() {
    var pill = buildMaps(256, 64, 32, 15);
    var card = buildMaps(160, 160, 22, 18);
    var drop = buildMaps(128, 128, 64, 17);
    /* wide panels (article body, table of contents) need a much narrower
       meniscus band, otherwise the stretched map smears the whole edge */
    var wide = buildMaps(256, 160, 20, 7);

    var svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'lg-svg-defs');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML = '<defs>' +
      filterMarkup('lg-refract-pill', pill, [10, 12, 15]) +
      filterMarkup('lg-refract-card', card, [12, 15, 18]) +
      filterMarkup('lg-refract-drop', drop, [13, 16, 19]) +
      filterMarkup('lg-refract-wide', wide, [7, 9, 11]) +
      '</defs>';

    (doc.body || doc.documentElement).appendChild(svg);
    root.classList.add('lg-svg-refract');
  }

  /* -------------------------------------------------------------------- *
   *  5. Boot
   * -------------------------------------------------------------------- */
  function boot() {
    if (canRefract()) {
      try {
        installFilters();
      } catch (e) {
        /* keep the frosted-glass fallback */
      }
    }
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
