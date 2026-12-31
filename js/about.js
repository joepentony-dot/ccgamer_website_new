(function () {
    const interactive = document.querySelectorAll('[data-about-sfx]');
    if (!interactive.length) return;

    const clickSound = new Audio('resources/css/audio/amiga_floppy_click.mp3');
    clickSound.volume = 0.35;

    const playSound = () => {
        try {
            clickSound.currentTime = 0;
            clickSound.play();
        } catch (err) {
            // fail silently to avoid blocking interaction
        }
    };

    const flashGlow = (element) => {
        element.classList.add('about-cta--active');
        element.classList.add('about-glow');
        window.setTimeout(() => {
            element.classList.remove('about-cta--active');
            element.classList.remove('about-glow');
        }, 350);
    };

    interactive.forEach((el) => {
        el.addEventListener('click', () => {
            playSound();
            flashGlow(el);
        });
    });
})();

(function () {
    const viewer = document.querySelector('.about-viewer');
    if (!viewer || typeof viewer.showModal !== 'function') return;

    const photo = viewer.querySelector('img');
    const links = Array.from(document.querySelectorAll('#about-main .about-photo-link, #about-main .about-archive-link'));
    let opener = null;
    let returnY = 0;

    function show(link) {
        opener = link;
        returnY = window.scrollY;
        const thumbnail = link.querySelector('img');
        const subject = link.closest('figure')?.querySelector('strong')?.textContent;
        photo.alt = thumbnail?.alt || (subject ? 'Earlier photograph – ' + subject : 'Earlier photograph');
        photo.src = link.href;
        viewer.showModal();
    }

    function hide() {
        if (!opener) return;
        const link = opener;
        const y = returnY;
        opener = null;
        viewer.close();
        photo.removeAttribute('src');
        // Fragment navigation can refocus a section after popstate. Restore the
        // actual reading position once that browser work has completed.
        requestAnimationFrame(() => {
            if (viewer.open) return;
            window.scrollTo({ top: y, behavior: 'instant' });
            link.focus({ preventScroll: true });
        });
    }

    // A history entry identifies an existing link only. Never load a URL from history.
    function restore() {
        const index = history.state?.ccgAboutPhoto;
        const link = Number.isInteger(index) && links[index];
        if (!link) hide();
        else if (link !== opener) show(link);
    }

    function dismiss() {
        if (!viewer.open) return;
        // Close immediately even if the browser delays or ignores traversal.
        viewer.close();
        if (links[history.state?.ccgAboutPhoto] === opener && history.length > 1) history.back();
        else hide();
    }

    links.forEach((link, index) => {
        link.setAttribute('aria-haspopup', 'dialog');
        link.addEventListener('click', event => {
            if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
                event.altKey || event.shiftKey) return;
            try {
                show(link);
                history.pushState({ ccgAboutPhoto: index }, '');
                event.preventDefault();
            } catch {
                // Leave the same-tab link usable if dialog or history access is restricted.
                hide();
            }
        });
    });

    viewer.querySelector('button').addEventListener('click', dismiss);
    viewer.addEventListener('click', event => {
        if (event.target === viewer) dismiss();
    });
    viewer.addEventListener('cancel', event => {
        event.preventDefault();
        dismiss();
    });
    window.addEventListener('popstate', restore);
    restore();
})();
