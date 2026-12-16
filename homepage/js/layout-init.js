/* Runs right after the page markup, before the first paint: pick the right
   layout mode immediately so a narrow desktop never flashes the desktop menu. */
(function () {
    var root = document.documentElement;

    if (window.matchMedia('(max-width: 34em)').matches) {
        root.classList.add('layout-compact');
        return;
    }

    var wrap = document.querySelector('#page_header .header_wrap');
    var menus = wrap ? wrap.querySelector('.menus_items') : null;
    if (!wrap || !menus) return;

    var probe = menus.cloneNode(true);
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;display:inline-block;width:max-content;max-width:none;white-space:nowrap;margin:0;border:0;';
    wrap.appendChild(probe);
    var style = window.getComputedStyle(wrap);
    var available = wrap.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    var natural = probe.getBoundingClientRect().width;
    wrap.removeChild(probe);

    var side = document.querySelector('.side-card');
    var page = document.querySelector('.page');
    var columnsFit = true;
    if (side && page) {
        var sidePosition = side.style.position;
        side.style.position = 'static';
        columnsFit = page.getBoundingClientRect().top <= side.getBoundingClientRect().top + 5;
        side.style.position = sidePosition;
    }
    if (natural > available + 0.5 || !columnsFit) root.classList.add('layout-compact');
})();

