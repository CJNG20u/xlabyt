/* xlab-yt TV mode: D-pad / remote navigation.
 * Enable with /?tv=1 (remembered in this browser), disable with /?tv=0.
 * Arrows move focus spatially, Enter activates, Backspace/Escape goes back. */
(() => {
    'use strict';
    const KEY = 'xlabyt.tv';
    const q = new URLSearchParams(location.search).get('tv');
    try {
        if (q === '1') localStorage.setItem(KEY, '1');
        else if (q === '0') localStorage.removeItem(KEY);
    } catch {}
    let on = q === '1';
    if (q === null) { try { on = localStorage.getItem(KEY) === '1'; } catch {} }
    if (!on) return;

    document.documentElement.classList.add('tv-mode');
    const css = document.createElement('style');
    css.textContent = `
html.tv-mode{scroll-behavior:smooth}
html.tv-mode :focus{outline:none}
html.tv-mode :focus-visible,html.tv-mode .tv-focus{outline:4px solid #3ea6ff!important;outline-offset:3px;border-radius:10px;
  box-shadow:0 0 0 8px rgba(62,166,255,.25);position:relative;z-index:5}
html.tv-mode .card:focus-visible,html.tv-mode .tv-focus{transform:scale(1.04);transition:transform .12s}
html.tv-mode,html.tv-mode *{cursor:none!important}`;
    document.head.appendChild(css);

    const SEL = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),' +
        'textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),[data-play],summary';
    const isText = el => el && (el.tagName === 'TEXTAREA' ||
        (el.tagName === 'INPUT' && /^(text|search|url|email|password|number|)$/.test(el.type)));
    // A text box only opens the on-screen keyboard (and captures the arrows) after OK is pressed on it.
    const typing = el => isText(el) && el.dataset.tvTyping === '1';
    const textBoxes = () => document.querySelectorAll('input:not([data-tv-im]),textarea:not([data-tv-im])').forEach(i => {
        if (!isText(i)) return;
        i.dataset.tvIm = i.getAttribute('inputmode') || '-';
        i.setAttribute('inputmode', 'none');
    });
    let busy = false;
    document.addEventListener('focusout', e => {
        const i = e.target;
        if (!busy && i && i.dataset && i.dataset.tvIm && i.dataset.tvTyping) { delete i.dataset.tvTyping; i.setAttribute('inputmode', 'none'); }
    }, true);
    function startTyping(i) {
        const im = i.dataset.tvIm;
        if (im && im !== '-' && im !== 'none') i.setAttribute('inputmode', im); else i.setAttribute('inputmode', i.type === 'search' ? 'search' : 'text');
        i.dataset.tvTyping = '1';
        busy = true; i.blur(); i.focus(); busy = false;   // re-focus so the keyboard opens now
        i.dataset.tvTyping = '1';
    }
    const isSurface = el => !!el && (el.id === 'player-container' || el.id === 'videoPlayer' || el.tagName === 'VIDEO');
    const inPlayer = el => !!(el && el.closest && el.closest('#player-container,video-player,media-controller,#shorts'));

    // Cards that are <div data-play> are not focusable by default.
    const prep = root => (root.querySelectorAll ? root : document).querySelectorAll('.card[data-play]:not([tabindex])')
        .forEach(c => c.setAttribute('tabindex', '0'));
    new MutationObserver(() => { prep(document); textBoxes(); }).observe(document.documentElement, {childList: true, subtree: true});
    prep(document); textBoxes();

    const visible = el => {
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) return false;
        const s = getComputedStyle(el);
        return s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[hidden],[inert]');
    };
    function scope() {
        const sheet = [...document.querySelectorAll('.sheet-bg,dialog[open],[role=dialog]')].find(visible);
        if (sheet) return sheet;
        if (document.body.classList.contains('nav-open')) return document.querySelector('nav') || document;
        return document;
    }
    const candidates = () => [...scope().querySelectorAll(SEL)].filter(el => {
        if (!visible(el)) return false;
        // Prefer the outer card for thumb + title anchors: keep only the first link inside a data-play card.
        const card = el.closest('.card[data-play]');
        return !(card && card !== el);
    });

    function pick(from, dir) {
        const fr = from.getBoundingClientRect();
        const fx = fr.left + fr.width / 2, fy = fr.top + fr.height / 2;
        let best = null, bestScore = Infinity;
        for (const el of candidates()) {
            if (el === from || from.contains(el) || el.contains(from)) continue;
            const r = el.getBoundingClientRect();
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            let main, cross, overlap;
            if (dir === 'ArrowRight') { main = r.left - fr.right; cross = Math.abs(cy - fy); overlap = Math.min(fr.bottom, r.bottom) - Math.max(fr.top, r.top); if (cx <= fx) continue; }
            else if (dir === 'ArrowLeft') { main = fr.left - r.right; cross = Math.abs(cy - fy); overlap = Math.min(fr.bottom, r.bottom) - Math.max(fr.top, r.top); if (cx >= fx) continue; }
            else if (dir === 'ArrowDown') { main = r.top - fr.bottom; cross = Math.abs(cx - fx); overlap = Math.min(fr.right, r.right) - Math.max(fr.left, r.left); if (cy <= fy) continue; }
            else { main = fr.top - r.bottom; cross = Math.abs(cx - fx); overlap = Math.min(fr.right, r.right) - Math.max(fr.left, r.left); if (cy >= fy) continue; }
            main = Math.max(main, 0);
            const score = main + cross * 2 + (overlap > 0 ? 0 : 400);
            if (score < bestScore) { bestScore = score; best = el; }
        }
        return best;
    }

    function focusEl(el) {
        el.focus({preventScroll: true});
        el.scrollIntoView({block: 'center', inline: 'center', behavior: 'smooth'});
    }
    function firstFocus() {
        const root = scope();
        const pc = root === document && document.getElementById('player-container');
        if (pc && visible(pc)) { if (!pc.hasAttribute('tabindex')) pc.setAttribute('tabindex', '0'); focusEl(pc); return true; }
        const pref = root === document ? (document.querySelector('main') || document) : root;
        const list = [...pref.querySelectorAll(SEL)].filter(visible);
        const el = list.find(e => e.closest('.card,.yt-rel')) || list[0] || candidates()[0];
        if (el) focusEl(el);
        return !!el;
    }

    let lastExitBack = 0, toastEl = null;
    function tvToast(msg, ms = 2500) {
        if (!toastEl) {
            toastEl = document.createElement('div');
            toastEl.style.cssText = 'position:fixed;left:50%;bottom:48px;transform:translateX(-50%);z-index:99998;background:#000d;color:#fff;font:600 22px sans-serif;padding:14px 28px;border-radius:12px;display:none';
            document.body.appendChild(toastEl);
        }
        toastEl.textContent = msg; toastEl.style.display = 'block';
        clearTimeout(toastEl._t); toastEl._t = setTimeout(() => { toastEl.style.display = 'none'; }, ms);
    }
    function exitOnDoubleBack() {
        const now = Date.now();
        if (now - lastExitBack < 2500) {
            lastExitBack = 0;
            tvToast('Closing...', 1500);
            window.close();
            // Browsers only let a page close its own window in some cases (app/PWA windows, tabs opened by a script).
            setTimeout(() => tvToast("This browser won't let the page close itself. Use Alt+F4, or open xlab-yt as an installed app / --app window.", 6000), 500);
        } else {
            lastExitBack = now;
            tvToast('Press Back again to exit');
        }
    }
    function goBack() {
        // Full screen: Back only leaves full screen, it does not change the page.
        const fs = document.fullscreenElement || document.webkitFullscreenElement;
        if (fs) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
        // Close any open player menu / popup first.
        const a = document.activeElement;
        const pop = a && a.closest && a.closest('media-popover,media-menu-content,#expandable-content,#playlist-popup,[popover]');
        if (pop) {
            try { if (pop.hidePopover) pop.hidePopover(); } catch {}
            a.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', code: 'Escape', bubbles: true, composed: true}));
            const pc = document.getElementById('player-container');
            if (pc) focusEl(pc);
            return;
        }
        // Watch page: Back from the buttons / related list / comments returns to the player first.
        const pcx = document.getElementById('player-container');
        if (pcx && document.body.classList.contains('yt-watch') && a && a !== document.body && !isSurface(a) && !pcx.contains(a)) { focusEl(pcx); window.scrollTo({top: 0, behavior: 'smooth'}); return; }
        const sheet = document.querySelector('.sheet-bg');
        if (sheet) { (sheet.querySelector('[data-close]') || sheet).click(); if (document.body.contains(sheet)) sheet.remove(); return; }
        if (document.body.classList.contains('nav-open')) { document.body.classList.remove('nav-open'); return; }
        // Home page: Back twice closes the browser window.
        const h = location.hash;
        if (location.pathname === '/' && (!h || h === '#' || h === '#/' || h === '#/home')) return exitOnDoubleBack();
        if (typeof window.xlabBack === 'function') window.xlabBack();
        else if (history.length > 1) history.back();
    }

    const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    const dbg = new URLSearchParams(location.search).get('tvdebug') === '1' ? document.body.appendChild(Object.assign(document.createElement('div'), {style: 'position:fixed;left:8px;bottom:8px;z-index:99999;background:#000c;color:#0f0;font:16px monospace;padding:8px;max-width:90vw'})) : null;
    window.addEventListener('keydown', e => {
        if (dbg) { const d = () => document.activeElement ? document.activeElement.tagName + '#' + document.activeElement.id + '.' + document.activeElement.className : 'none'; dbg.textContent = 'key=' + e.key + ' before=' + d(); setTimeout(() => { dbg.textContent += ' after=' + d() + ' cands=' + candidates().length + ' scope=' + (scope() === document ? 'doc' : scope().tagName); }, 150); }
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        const t = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;

        // OK on a text box starts typing (opens the keyboard).
        if (e.key === 'Enter' && t && isText(t) && !typing(t)) { e.preventDefault(); e.stopPropagation(); startTyping(t); return; }
        if (e.key === 'Escape' || e.key === 'BrowserBack' || (e.key === 'Backspace' && !typing(t))) {
            // Back while typing only closes the keyboard; it never leaves the page.
            if (typing(t)) { delete t.dataset.tvTyping; t.setAttribute('inputmode', 'none'); t.blur(); t.focus(); e.preventDefault(); return; }
            e.preventDefault(); goBack(); return;
        }
        if ((e.key === 'Enter' || e.code === 'NumpadEnter' || e.key === 'Select' || e.key === 'OK') && isSurface(t)) {
            const v = document.querySelector('#videoPlayer') || document.querySelector('video');
            if (v && typeof v.play === 'function') { e.preventDefault(); e.stopPropagation(); if (v.paused) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } else v.pause(); return; }
        }
        if ((e.key === 'Enter' || e.code === 'NumpadEnter' || e.key === 'Select' || e.key === 'OK' || e.key === 'MediaPlay') && t && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(t.tagName) && t.matches('.card,[data-play]')) {
            e.preventDefault(); e.stopPropagation();
            // Cards navigate through their inner link (thumbnail first), not the card div itself.
            const link = t.querySelector('a.thumb[href],a[href]');
            (link || t).click(); return;
        }
        if (!ARROWS.includes(e.key) || e.shiftKey) return;

        // Shorts viewer keeps its own Up/Down (and Left/Right).
        if (t && t.closest('#shorts')) return;
        // Time/volume sliders keep Left/Right; the bare player surface seeks with Left/Right.
        if (t && /^(Left|Right)$/.test(e.key.slice(5)) && (t.closest('media-time-slider,media-volume-slider,[role=slider]') || isSurface(t))) return;
        if (typing(t)) {
            const horiz = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
            if (horiz) {
                const atStart = t.selectionStart === 0 && t.selectionEnd === 0, atEnd = t.selectionStart === t.value.length;
                if (!((e.key === 'ArrowLeft' && atStart) || (e.key === 'ArrowRight' && atEnd))) return;
            }
        }
        if (t && t.tagName === 'SELECT' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) return;
        if (t && t.type === 'range') { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') return; }

        e.preventDefault(); e.stopPropagation();
        document.querySelectorAll('.tv-focus').forEach(n => n.classList.remove('tv-focus'));
        if (!t || !visible(t)) { firstFocus(); return; }
        const next = pick(t, e.key);
        if (next) focusEl(next);
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') window.scrollBy({top: e.key === 'ArrowDown' ? 300 : -300, behavior: 'smooth'});
    }, true);

    // Focus something sensible once the page has content, so the first arrow press is visible.
    addEventListener('load', () => setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) firstFocus(); }, 600));
})();
