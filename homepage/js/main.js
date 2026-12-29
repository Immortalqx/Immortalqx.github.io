$(function () {
    // ---------------------------------------------------------------------
    // Responsive layout modes
    //   desktop: the top menu still fits without wrapping inside an item
    //   compact: the menu would overflow -> the same layout as the phone
    // ---------------------------------------------------------------------
    var layoutRoot = document.documentElement;
    var layoutSwitchTimer = null;

    function closeHeaderMenu() {
        $(".header_wrap").removeClass("menus-open menus-close");
        var menu = document.querySelector(".menus_items");
        if (menu) {
            menu.style.removeProperty("-webkit-backdrop-filter");
            menu.style.removeProperty("backdrop-filter");
        }
    }

    /* Chromium does not start an SVG backdrop-filter on an element that is
       first revealed from visibility:hidden by a class change. Walk through
       a plain blur and force a style recalculation at each step, then hand
       over to the stylesheet's liquid-glass filter. */
    function wakeMenuGlass() {
        var menu = document.querySelector(".menus_items");
        if (!menu || !layoutRoot.classList.contains("lg-svg-refract")) return;
        menu.style.setProperty("backdrop-filter", "none", "important");
        void menu.offsetWidth;
        menu.style.setProperty("backdrop-filter", "blur(20px) saturate(200%)", "important");
        void menu.offsetWidth;
        menu.style.setProperty(
            "backdrop-filter",
            "url(#lg-refract-pill) blur(2px) saturate(200%) contrast(1.06) brightness(1.04)",
            "important"
        );
        void menu.offsetWidth;
    }

    function headerMenuFits() {
        var wrap = document.querySelector("#page_header .header_wrap");
        var menus = wrap ? wrap.querySelector(".menus_items") : null;
        if (!wrap || !menus) return true;

        // Measure the menu at its natural one-row width without touching the
        // real layout (the menu is in its desktop state while this runs).
        var probe = menus.cloneNode(true);
        probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;display:inline-block;width:max-content;max-width:none;white-space:nowrap;margin:0;border:0;";
        wrap.appendChild(probe);
        var style = window.getComputedStyle(wrap);
        var available = wrap.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        var natural = probe.getBoundingClientRect().width;
        wrap.removeChild(probe);
        return natural <= available + 0.5;
    }

    function desktopLayoutFits() {
        if (!headerMenuFits()) return false;
        var side = document.querySelector(".side-card");
        var page = document.querySelector(".page");
        if (side && page) {
            // measure in normal flow: the sticky side-card would otherwise
            // change its top offset when the page is scrolled
            var sidePosition = side.style.position;
            side.style.position = "static";
            var pageTop = page.getBoundingClientRect().top;
            var sideTop = side.getBoundingClientRect().top;
            side.style.position = sidePosition;
            if (pageTop > sideTop + 5) {
                // the reading column has dropped below the profile card:
                // the two-column desktop layout no longer fits
                return false;
            }
        }
        return true;
    }

    function syncLayoutMode(silent) {
        if (!silent) layoutRoot.classList.add("layout-switching");
        layoutRoot.classList.remove("layout-compact");

        var compact = window.matchMedia("(max-width: 34em)").matches || !desktopLayoutFits();
        layoutRoot.classList.toggle("layout-compact", compact);

        if (!silent) {
            // Commit the fresh geometry before transitions are allowed again.
            void layoutRoot.offsetWidth;
            window.clearTimeout(layoutSwitchTimer);
            layoutSwitchTimer = window.setTimeout(function () {
                layoutRoot.classList.remove("layout-switching");
            }, 60);
        }
    }

    syncLayoutMode(true);

    // resize window: any mode switch closes an opened menu first
    $(window).resize(function () {
        closeHeaderMenu();
        syncLayoutMode();
    });

    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { syncLayoutMode(true); });
    }

    // menu
    $(".menus_icon").click(function () {
        if ($(".header_wrap").hasClass("menus-open")) {
            closeHeaderMenu()
        } else {
            $(".header_wrap").removeClass("menus-close").addClass("menus-open")
            wakeMenuGlass()
        }
    })

    $(".m-social-links").click(function () {
        if ($(".author-links").hasClass("is-open")) {
            $(".author-links").removeClass("is-open").addClass("is-close")
        } else {
            $(".author-links").removeClass("is-close").addClass("is-open")
        }
    })

    $(".site-nav").click(function () {
        if ($(".nav").hasClass("nav-open")) {
            $(".nav").removeClass("nav-open").addClass("nav-close")
        } else {
            $(".nav").removeClass("nav-close").addClass("nav-open")
        }
    })

    $(document).click(function(e){
        var target = $(e.target);
        if(target.closest(".nav").length != 0) return;
        $(".nav").removeClass("nav-open").addClass("nav-close")
        if(target.closest(".author-links").length != 0) return;
        $(".author-links").removeClass("is-open").addClass("is-close")
        if((target.closest(".menus_icon").length != 0) || (target.closest(".menus_items").length != 0)) return;
        closeHeaderMenu()
    })

    // 显示 cdtop
    $(document).ready(function ($) {
        var offset = 100,
            scroll_top_duration = 700,
            $back_to_top = $('.nav-wrap');

        $(window).scroll(function () {
            ($(this).scrollTop() > offset) ? $back_to_top.addClass('is-visible') : $back_to_top.removeClass('is-visible');
        });

        $(".cd-top").on('click', function (event) {
            event.preventDefault();
            $('body,html').animate({
                scrollTop: 0,
            }, scroll_top_duration);
        });
    });

    // pjax
    $(document).pjax('a[target!=_blank]','.page', {
        fragment: '.page',
        timeout: 5000
    });
    $(document).on({
        'pjax:click': function() {
            $('body,html').animate({
                scrollTop: 0,
            }, 700);
        },
        'pjax:end': function() {
            if ($(".header_wrap").hasClass("menus-open")) {
                closeHeaderMenu()
            }
            if ($(".author-links").hasClass("is-open")) {
                $(".author-links").removeClass("is-open").addClass("is-close")
            }
            if ($(".nav").hasClass("nav-open")) {
                $(".nav").removeClass("nav-open").addClass("nav-close")
            }
        }
    });

    // smooth scroll
    $(function () {
        $('a[href*=\\#]:not([href=\\#])').click(function () {
            if (location.pathname.replace(/^\//, '') == this.pathname.replace(/^\//, '') && location.hostname == this.hostname) {
                var target = $(this.hash);
                target = target.length ? target : $('[name=' + this.hash.slice(1) + ']');
                if (target.length) {
                    $('html,body').animate({
                        scrollTop: target.offset().top
                    }, 700);
                    return false;
                }
            }
        });
    });

})
