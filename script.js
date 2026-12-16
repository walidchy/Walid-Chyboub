


const desktopEffects = matchMedia('(min-width: 769px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');

// Start the optional 3D illustration only when it can be seen.
(function() {
    const frame = document.querySelector('.spline-container iframe');
    if (!frame || navigator.connection?.saveData) return;
    const intro = document.getElementById('loadingScreen');
    const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || !desktopEffects.matches) return;
        frame.src = frame.dataset.src;
        observer.disconnect();
    });
    function updateIllustration() {
        if (intro?.open) return;
        if (desktopEffects.matches) observer.observe(frame);
        else {
            observer.disconnect();
            frame.removeAttribute('src');
        }
    }
    desktopEffects.addEventListener('change', updateIllustration);
    intro?.addEventListener('close', updateIllustration, { once: true });
    updateIllustration();
})();

if (desktopEffects.matches) {
    const entrances = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.animate(
                [{ opacity: 0.72, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }],
                { duration: 320, easing: 'ease-out' },
            );
            entrances.unobserve(entry.target);
        });
    }, { threshold: 0.1 });
    document.querySelectorAll('[data-reveal], .project-card, .stat-box').forEach(element => entrances.observe(element));
}

const header = document.getElementById('header');

const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('.nav-link');

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            navLinks.forEach(link => {
                link.classList.remove('active');
                link.removeAttribute('aria-current');
            });
            const active = document.querySelector(`.nav-link[href="#${entry.target.id}"]`);
            if (active) {
                active.classList.add('active');
                active.setAttribute('aria-current', 'location');
            }
        }
    });
}, { rootMargin: '-50% 0px -50% 0px' });

sections.forEach(s => observer.observe(s));


const hamburger = document.getElementById('hamburger');
const navMenu = document.querySelector('.nav-pill');
const mobileNav = matchMedia('(max-width: 768px)');

function setMobileMenu(open) {
    hamburger.classList.toggle('open', open);
    navMenu.classList.toggle('open', open);
    hamburger.setAttribute('aria-expanded', String(open));
    navMenu.inert = mobileNav.matches && !open;
}

hamburger.addEventListener('click', () => setMobileMenu(!navMenu.classList.contains('open')));
navLinks.forEach(link => link.addEventListener('click', () => setMobileMenu(false)));
mobileNav.addEventListener('change', () => setMobileMenu(false));
setMobileMenu(false);


// Keep the mobile menu state in sync when leaving the menu or resizing.
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && navMenu.classList.contains('open')) {
        setMobileMenu(false);
        hamburger.focus();
    }
});
document.addEventListener('pointerdown', event => {
    if (navMenu.classList.contains('open') && !header.contains(event.target)) setMobileMenu(false);
});


// ====================================================
// NAV PILL INDICATOR
// ====================================================
(function() {
    const indicator = document.getElementById('navIndicator');
    const navPill = document.querySelector('.nav-pill');
    if (!indicator || !navPill) return;

    function moveIndicator(link) {
        if (!link || window.innerWidth <= 768) return;
        const pillRect = navPill.getBoundingClientRect();
        const linkRect = link.getBoundingClientRect();
        indicator.style.left = (linkRect.left - pillRect.left) + 'px';
        indicator.style.width = linkRect.width + 'px';
    }

    // Initial position
    const activeLink = navPill.querySelector('.nav-link.active');
    if (activeLink) {
        setTimeout(() => moveIndicator(activeLink), 100);
    }

    // Update on active change
    const pillObserver = new MutationObserver(() => {
        const current = navPill.querySelector('.nav-link.active');
        if (current) moveIndicator(current);
    });

    navPill.querySelectorAll('.nav-link').forEach(link => {
        pillObserver.observe(link, { attributes: true, attributeFilter: ['class'] });
    });

    window.addEventListener('resize', () => {
        const current = navPill.querySelector('.nav-link.active');
        if (current) moveIndicator(current);
    });
})();


const projectCards = document.querySelectorAll('.project-card');
const projectFilters = document.querySelector('.filter-tabs');

if (projectFilters) {
    const filterButtons = projectFilters.querySelectorAll('.filter-btn');
    const projectCount = projectFilters.querySelector('.project-count');
    projectCount.textContent = projectCards.length + ' projects';
    projectFilters.hidden = false;
    filterButtons.forEach(button => {
        button.addEventListener('click', () => {
            const filter = button.dataset.filter;
            filterButtons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
            projectCards.forEach(card => {
                const visible = filter === 'all' || (filter === 'live' ? Boolean(card.dataset.live) : card.dataset.category === filter);
                card.hidden = !visible;
            });
            const visibleCount = [...projectCards].filter(card => !card.hidden).length;
            projectCount.textContent = visibleCount + ' of ' + projectCards.length + ' projects';
        });
    });
}


const skillTabBtns = document.querySelectorAll('.skill-tab-btn');
const skillPanels  = document.querySelectorAll('.skill-panel');

function animateBarsInPanel(panel) {
    panel.querySelectorAll('.skill-bar-fill').forEach(bar => {
        bar.classList.remove('animated');
        
        void bar.offsetWidth;
        bar.classList.add('animated');
    });
}

skillTabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        skillTabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const target = btn.dataset.tab;
        skillPanels.forEach(p => {
            p.classList.remove('active');
            if (p.dataset.panel === target) {
                p.classList.add('active');
                
                setTimeout(() => animateBarsInPanel(p), 30);
            }
        });
    });
});


const defaultPanel = document.querySelector('.skill-panel.active');
if (defaultPanel) {
    
    setTimeout(() => animateBarsInPanel(defaultPanel), 600);
}


const skillsSection = document.getElementById('skills');
if (skillsSection) {
    const barObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const active = document.querySelector('.skill-panel.active');
                if (active) animateBarsInPanel(active);
                barObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.2 });
    barObserver.observe(skillsSection);
}


const modalOverlay  = document.getElementById('projectModal');
const modalClose    = document.getElementById('modalClose');
const modalImg      = document.getElementById('modalImg');
const modalTitle    = document.getElementById('modalTitle');
const modalYear     = document.getElementById('modalYear');
const modalDesc     = document.getElementById('modalDesc');
const modalFeatures = document.getElementById('modalFeatures');
const modalHighlightsSection = document.getElementById('modalHighlightsSection');
const modalHighlights = document.getElementById('modalHighlights');
const modalHighlightNote = document.getElementById('modalHighlightNote');
const modalTech     = document.getElementById('modalTech');
const modalLive     = document.getElementById('modalLive');
const modalGithub   = document.getElementById('modalGithub');
const modalCard     = modalOverlay?.querySelector('.modal-card');
const gallery       = document.getElementById('modalGallery');
const galleryImage  = document.getElementById('projectGalleryImage');
const galleryStage  = galleryImage?.parentElement;
const galleryCaption = document.getElementById('projectGalleryCaption');
const galleryCount  = document.getElementById('projectGalleryCount');
const galleryThumbs = document.getElementById('projectGalleryThumbs');
const galleryFull = document.getElementById('projectGalleryFull');

const projectGalleries = {
    'sentinel-ai': [
        ['dashboard', 'Security dashboard with synthetic activity', 'images/sentinel-ai.png'],
        ['live-events', 'Live event explorer with synthetic telemetry'],
        ['alert-investigation', 'Alert investigation and detection evidence'],
        ['incident-timeline', 'Incident timeline and investigation history'],
        ['dataset-inspection', 'Dataset inspection and feature distributions'],
        ['model-comparison', 'ML Studio experiment comparison'],
        ['mobile-console', 'Security overview in light mode on mobile', null, true],
    ],
    lifeos: [
        ['dashboard', 'Workspace dashboard'],
        ['tasks', 'Task management'],
        ['calendar', 'Calendar and planning'],
        ['finance', 'Budget and finance'],
        ['study', 'Study objectives on mobile', null, true],
        ['notes', 'Knowledge notes'],
    ],
    autosphere: [
        ['homepage', 'AutoSphere marketplace homepage', 'images/autosphere.jpg'],
        ['catalog', 'Rental catalog and vehicle filters'],
        ['booking', 'Rental quote and reservation review'],
        ['customer', 'Customer account and reservations'],
        ['operations', 'Owner operations dashboard'],
        ['fleet', 'Fleet inventory with vehicle search'],
        ['editor', 'Vehicle editor with grouped listing details'],
        ['finance', 'Financial reporting'],
        ['mobile', 'Rental quote on mobile', null, true],
    ],
    'food-relay': [
        ['dashboard', 'Coordinator dashboard with pickups and urgent work', 'images/food-relay.jpg'],
        ['pickups', 'Pickup planner with a confirmed collection window'],
        ['dispatch', 'Dispatch queue with site instructions and receipt deadline settings'],
        ['receipt-followups', 'Late receipt and scheduled follow-up in the dispatch queue'],
        ['discrepancies', 'Partial reconciliation of a delivery shortage'],
        ['reports', 'Donation and receipt reports with CSV export'],
        ['team', 'Partner organizations and operational contacts'],
        ['mobile-receipt', 'Receiving site confirmation in French on mobile', null, true],
        ['mobile-dashboard', 'Donation dashboard on mobile', null, true],
        ['mobile-navigation', 'Workspace navigation and account controls on mobile', null, true],
    ],
};

let screenshots = [];
let screenshotIndex = 0;
let projectTrigger;
let bodyOverflow = '';

function showScreenshot(index) {
    if (!screenshots.length) return;
    screenshotIndex = (index + screenshots.length) % screenshots.length;
    const { source, label, portrait } = screenshots[screenshotIndex];
    galleryStage.classList.toggle('is-portrait', Boolean(portrait));
    galleryImage.src = source;
    galleryImage.alt = label;
    galleryFull.href = source;
    galleryCaption.textContent = label;
    galleryCount.textContent = `${screenshotIndex + 1} / ${screenshots.length}`;
    const thumbnails = [...galleryThumbs.children];
    thumbnails.forEach((button, position) => {
        button.setAttribute('aria-pressed', String(position === screenshotIndex));
    });
    const current = thumbnails[screenshotIndex];
    galleryThumbs.scrollLeft = current.offsetLeft - (galleryThumbs.clientWidth - current.offsetWidth) / 2;
}

function prepareGallery(project) {
    const images = Object.hasOwn(projectGalleries, project) ? projectGalleries[project] : [];
    const base = 'images/galleries/' + project + '/';
    screenshots = images.map(([file, label, source, portrait]) => ({
        source: source || base + file + '.webp',
        thumbnail: base + file + '-thumb.webp',
        label,
        portrait,
    }));
    gallery.hidden = !screenshots.length;
    modalCard.classList.toggle('has-gallery', Boolean(screenshots.length));
    galleryThumbs.replaceChildren(...screenshots.map(({ thumbnail, label }, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', label);
        const image = document.createElement('img');
        image.src = thumbnail;
        image.alt = '';
        image.decoding = 'async';
        button.append(image);
        button.addEventListener('click', () => showScreenshot(index));
        return button;
    }));
    showScreenshot(0);
}

function closeModal() {
    if (!modalOverlay?.classList.contains('open')) return;
    modalOverlay.classList.remove('open');
    modalOverlay.inert = true;
    document.body.style.overflow = bodyOverflow;
    projectTrigger?.focus({ preventScroll: true });
}

function fillProjectList(list, entries) {
    if (!list) return;
    list.replaceChildren(...(entries || '').split('|').map(entry => entry.trim()).filter(Boolean).map(entry => {
        const item = document.createElement('li');
        const icon = document.createElement('i');
        icon.className = 'fas fa-check-circle';
        icon.setAttribute('aria-hidden', 'true');
        item.append(icon, document.createTextNode(entry));
        return item;
    }));
}

window.openModal = function(cardBtn) {
    const card = cardBtn.closest('.project-card') || cardBtn;

    prepareGallery(card.dataset.gallery);
    if (modalImg) {
        if (screenshots.length) modalImg.removeAttribute('src');
        else modalImg.src = card.dataset.img || '';
        modalImg.alt = card.dataset.title || '';
        modalImg.style.objectFit = card.dataset.imageFit || '';
    }
    if (modalTitle) modalTitle.textContent = card.dataset.title || '';
    if (modalYear) { modalYear.textContent = card.dataset.year || ''; modalYear.hidden = !card.dataset.year; }
    const modalStatus = document.querySelector('.modal-status-badge');
    if (modalStatus) modalStatus.hidden = !card.dataset.live;
    if (modalDesc)  modalDesc.textContent = card.dataset.desc || '';

    fillProjectList(modalFeatures, card.dataset.features);
    if (modalHighlightsSection) {
        modalHighlightsSection.hidden = !card.dataset.highlights;
        fillProjectList(modalHighlights, card.dataset.highlights);
        modalHighlightNote.textContent = card.dataset.highlightNote || '';
        modalHighlightNote.hidden = !card.dataset.highlightNote;
    }

    if (modalTech) {
        modalTech.innerHTML = '';
        (card.dataset.tech || '').split(',').forEach(t => {
            if (t.trim()) {
                const span = document.createElement('span');
                span.className = 'tech-badge';
                span.textContent = t.trim();
                modalTech.appendChild(span);
            }
        });
    }

    if (modalLive) { modalLive.hidden = !card.dataset.live; if (card.dataset.live) modalLive.href = card.dataset.live; else modalLive.removeAttribute('href'); }
    if (modalGithub) modalGithub.href = card.dataset.github || '#';

    if (modalOverlay) {
        projectTrigger = cardBtn.closest('button') || card.querySelector('.card-btn-details');
        bodyOverflow = document.body.style.overflow;
        modalOverlay.inert = false;
        modalOverlay.classList.add('open');
        document.body.style.overflow = 'hidden';
        modalCard.scrollTop = 0;
        modalClose?.focus({ preventScroll: true });
    }
};

if (modalClose)   modalClose.addEventListener('click', closeModal);
if (modalOverlay) modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });
gallery?.querySelector('.gallery-previous')?.addEventListener('click', () => showScreenshot(screenshotIndex - 1));
gallery?.querySelector('.gallery-next')?.addEventListener('click', () => showScreenshot(screenshotIndex + 1));

projectCards.forEach(card => {
    const details = document.createElement('button');
    details.type = 'button';
    details.className = 'card-btn card-btn-details';
    details.textContent = 'Details';
    details.setAttribute('aria-label', 'Details for ' + card.dataset.title);
    details.setAttribute('aria-haspopup', 'dialog');
    details.addEventListener('click', event => {
        event.stopPropagation();
        window.openModal(details);
    });
    card.querySelector('.card-actions').prepend(details);
});

document.addEventListener('keydown', event => {
    if (!modalOverlay?.classList.contains('open')) return;
    if (event.key === 'Escape') closeModal();
    if (screenshots.length && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault();
        showScreenshot(screenshotIndex + (event.key === 'ArrowLeft' ? -1 : 1));
    }
    if (event.key === 'Tab') {
        const focusable = [...modalCard.querySelectorAll('button, a[href]')].filter(item => !item.closest('[hidden]'));
        const current = document.activeElement;
        if (event.shiftKey && current === focusable[0]) {
            event.preventDefault();
            focusable.at(-1)?.focus();
        } else if (!event.shiftKey && current === focusable.at(-1)) {
            event.preventDefault();
            focusable[0]?.focus();
        }
    }
});




// ====================================================
// CURSOR PARTICLE TRAIL
// ====================================================
(function() {
    const canvas = document.getElementById('cursorCanvas');
    if (!canvas || !desktopEffects.matches) return;
    const ctx = canvas.getContext('2d');
    let framePending = false;
    let particles = [];
    let mouse = { x: -100, y: -100 };

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    document.addEventListener('mousemove', e => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        for (let i = 0; i < 3; i++) {
            particles.push({
                x: mouse.x,
                y: mouse.y,
                vx: (Math.random() - 0.5) * 2,
                vy: (Math.random() - 0.5) * 2,
                life: 1,
                size: Math.random() * 3 + 1,
                color: Math.random() > 0.5 ? '244, 63, 94' : '192, 132, 252'
            });
        }
        if (!framePending) { framePending = true; requestAnimationFrame(animate); }
    });

    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach((p, i) => {
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.02;
            p.size *= 0.98;
            if (p.life <= 0) {
                particles.splice(i, 1);
                return;
            }
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${p.color}, ${p.life})`;
            ctx.fill();
        });
        if (particles.length > 150) particles.splice(0, particles.length - 150);
        if (particles.length) requestAnimationFrame(animate);
        else framePending = false;
    }
})();


// ====================================================
// ANIMATED STAT COUNTERS
// ====================================================
(function() {
    if (!desktopEffects.matches) return;
    const statNums = document.querySelectorAll('.stat-num');
    const counterObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const el = entry.target;
                const text = el.textContent;
                const match = text.match(/(\d+)/);
                if (!match) return;
                const target = parseInt(match[1]);
                const suffix = text.replace(/\d+/, '');
                let current = 0;
                const step = Math.max(1, Math.floor(target / 40));
                const interval = setInterval(() => {
                    current += step;
                    if (current >= target) {
                        current = target;
                        clearInterval(interval);
                    }
                    el.textContent = current + suffix;
                }, 30);
                counterObserver.unobserve(el);
            }
        });
    }, { threshold: 0.5 });

    statNums.forEach(el => counterObserver.observe(el));
})();


// ====================================================
// MAGNETIC BUTTON EFFECT
// ====================================================
(function() {
    if (!desktopEffects.matches) return;
    document.querySelectorAll('.btn-red, .btn-ghost').forEach(btn => {
        btn.addEventListener('mousemove', e => {
            const rect = btn.getBoundingClientRect();
            const x = e.clientX - rect.left - rect.width / 2;
            const y = e.clientY - rect.top - rect.height / 2;
            btn.style.transform = `translate(${x * 0.15}px, ${y * 0.15}px)`;
        });
        btn.addEventListener('mouseleave', () => {
            btn.style.transform = '';
        });
    });
})();


// ====================================================
// TILT EFFECT + GLOW FOLLOW ON PROJECT CARDS
// ====================================================
(function() {
    if (!desktopEffects.matches) return;
    document.querySelectorAll('.project-card:not(.sentinel-card)').forEach(card => {
        const glow = card.querySelector('.card-glow');

        card.addEventListener('mousemove', e => {
            const rect = card.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width - 0.5;
            const y = (e.clientY - rect.top) / rect.height - 0.5;
            card.style.transform = `translateY(-12px) perspective(800px) rotateX(${y * -6}deg) rotateY(${x * 6}deg)`;

            if (glow) {
                glow.style.left = (e.clientX - rect.left) + 'px';
                glow.style.top = (e.clientY - rect.top) + 'px';
                glow.style.transform = 'translate(-50%, -50%)';
            }
        });
        card.addEventListener('mouseleave', () => {
            card.style.transform = '';
            if (glow) {
                glow.style.left = '50%';
                glow.style.top = '50%';
            }
        });
    });
})();




// Keep the fixed navigation, progress bar and return button in sync.
(function() {
    const bar = document.getElementById('scrollProgress');
    const button = document.getElementById('backToTop');
    const ring = document.getElementById('bttRingFill');
    const circumference = 2 * Math.PI * 16;
    let frame = 0;

    function update() {
        const scrollTop = window.scrollY;
        const range = document.documentElement.scrollHeight - window.innerHeight;
        const progress = range > 0 ? Math.min(1, Math.max(0, scrollTop / range)) : 0;
        const returnVisible = scrollTop > 400;
        header.classList.toggle('is-scrolled', scrollTop > 10);
        bar.style.transform = 'scaleX(' + progress + ')';
        button.classList.toggle('visible', returnVisible);
        button.tabIndex = returnVisible ? 0 : -1;
        ring.style.strokeDashoffset = circumference * (1 - progress);
        frame = 0;
    }

    function scheduleUpdate() {
        if (!frame) frame = requestAnimationFrame(update);
    }

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    button.addEventListener('click', () => window.scrollTo({ top: 0 }));
    update();
})();


// ====================================================
// SPOTLIGHT EFFECT ON DARK SECTIONS
// ====================================================
(function() {
    const canvas = document.getElementById('spotlightCanvas');
    if (!canvas || !desktopEffects.matches) return;
    const ctx = canvas.getContext('2d');
    let mouseX = -1000, mouseY = -1000;
    let framePending = false;

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    document.addEventListener('mousemove', e => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        if (!framePending) { framePending = true; requestAnimationFrame(draw); }
    });

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const gradient = ctx.createRadialGradient(mouseX, mouseY, 0, mouseX, mouseY, 350);
        gradient.addColorStop(0, 'rgba(244, 63, 94, 0.03)');
        gradient.addColorStop(0.5, 'rgba(244, 63, 94, 0.01)');
        gradient.addColorStop(1, 'transparent');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        framePending = false;
    }
})();


// ====================================================
// TECH CARD RIPPLE ON CLICK
// ====================================================
(function() {
    if (!desktopEffects.matches) return;
    document.querySelectorAll('.tech-logo-card').forEach(card => {
        card.addEventListener('click', function(e) {
            const ripple = document.createElement('span');
            ripple.classList.add('ripple');
            const rect = this.getBoundingClientRect();
            const size = Math.max(rect.width, rect.height);
            ripple.style.width = ripple.style.height = size + 'px';
            ripple.style.left = (e.clientX - rect.left - size / 2) + 'px';
            ripple.style.top = (e.clientY - rect.top - size / 2) + 'px';
            this.appendChild(ripple);
            ripple.addEventListener('animationend', () => ripple.remove());
        });
    });
})();




// ====================================================
// FOOTER YEAR + EASTER EGG CONSOLE
// ====================================================
(function() {
    // Set footer year
    const yearEl = document.getElementById('footerYear');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    // Easter egg
    console.log(
        '%c\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\n' +
        '%c  Hey there, curious developer! \uD83D\uDC40\n' +
        '%c  Built by Walid Chyboub \uD83D\uDE80\n' +
        '%c  Like what you see? Let\'s connect!\n' +
        '%c\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588\u2588',
        'color: #f43f5e; font-size: 10px;',
        'color: #fff; font-size: 14px; font-weight: bold;',
        'color: #f43f5e; font-size: 12px;',
        'color: #94a3b8; font-size: 11px;',
        'color: #f43f5e; font-size: 10px;'
    );
})();


// ====================================================
// KONAMI CODE EASTER EGG
// ====================================================
(function() {
    const konamiCode = [38, 38, 40, 40, 37, 39, 37, 39, 66, 65]; // Up Up Down Down Left Right Left Right B A
    let konamiIndex = 0;

    document.addEventListener('keydown', e => {
        if (e.keyCode === konamiCode[konamiIndex]) {
            konamiIndex++;
            if (konamiIndex === konamiCode.length) {
                konamiIndex = 0;
                activateKonami();
            }
        } else {
            konamiIndex = 0;
        }
    });

    function activateKonami() {
        document.body.style.transition = 'filter 1s';
        document.body.style.filter = 'hue-rotate(180deg)';
        setTimeout(() => {
            document.body.style.filter = 'hue-rotate(360deg)';
            setTimeout(() => {
                document.body.style.filter = '';
            }, 1000);
        }, 2000);

        // Show a fun message
        const msg = document.createElement('div');
        msg.innerHTML = '\uD83C\uDF89 You found the secret! You\'re a true dev!';
        msg.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:linear-gradient(135deg,#f43f5e,#7c3aed);color:#fff;padding:24px 48px;border-radius:16px;font-size:1.2rem;font-weight:700;z-index:99999;animation:fadeSlideIn 0.5s ease;box-shadow:0 20px 60px rgba(0,0,0,0.5);font-family:Outfit,sans-serif;';
        document.body.appendChild(msg);
        setTimeout(() => {
            msg.style.transition = 'opacity 0.5s';
            msg.style.opacity = '0';
            setTimeout(() => msg.remove(), 500);
        }, 3000);
    }
})();


// ====================================================
// MARQUEE SPEED UP ON HOVER
// ====================================================
(function() {
    if (!desktopEffects.matches) return;
    document.querySelectorAll('.marquee-banner').forEach(banner => {
        const track = banner.querySelector('.marquee-track');
        if (!track) return;
        const defaultDuration = track.classList.contains('marquee-track-fast') ? '18s' : '25s';
        const fastDuration = track.classList.contains('marquee-track-fast') ? '8s' : '10s';
        banner.addEventListener('mouseenter', () => {
            track.style.animationDuration = fastDuration;
        });
        banner.addEventListener('mouseleave', () => {
            track.style.animationDuration = defaultDuration;
        });
    });
})();


// ====================================================
// SERVICE CARDS — TILT ON HOVER
// ====================================================
(function() {
    if (!desktopEffects.matches) return;
    document.querySelectorAll('.service-card').forEach(card => {
        card.addEventListener('mousemove', e => {
            const rect = card.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width - 0.5;
            const y = (e.clientY - rect.top) / rect.height - 0.5;
            card.style.transform = `translateY(-8px) perspective(600px) rotateX(${y * -5}deg) rotateY(${x * 5}deg)`;
        });
        card.addEventListener('mouseleave', () => {
            card.style.transform = '';
        });
    });
})();


// ====================================================
// FLOATING CODE LINES — BACKGROUND DECORATION
// ====================================================
(function() {
    if (!desktopEffects.matches) return;
    const projectSection = document.getElementById('projects');
    if (!projectSection) return;

    const codeSnippets = [
        'const app = express();',
        'import React from "react";',
        'npm run build',
        'git push origin main',
        'docker compose up',
        'SELECT * FROM users;',
        'async function deploy() {',
        'return res.json(data);',
        '} catch (err) {',
        'export default App;'
    ];

    for (let i = 0; i < 6; i++) {
        const line = document.createElement('div');
        line.className = 'floating-code-line';
        line.textContent = codeSnippets[Math.floor(Math.random() * codeSnippets.length)];
        line.style.top = (15 + Math.random() * 70) + '%';
        line.style.left = (Math.random() > 0.5 ? -5 : 85 + Math.random() * 10) + '%';
        line.style.animationDelay = (Math.random() * 8) + 's';
        line.style.animationDuration = (12 + Math.random() * 8) + 's';
        projectSection.appendChild(line);
    }
})();


function animateHeroTyping() {
    const target = document.getElementById('typewriter');
    if (!target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const phrases = ['a problem solver.', 'always learning.', 'building full-stack apps.', 'open to work.', 'a team player.'];
    let index = 0;
    let length = phrases[index].length;
    let deleting = true;

    function tick() {
        const phrase = phrases[index];
        length += deleting ? -1 : 1;
        target.textContent = phrase.slice(0, length);
        if (!deleting && length === phrase.length) {
            deleting = true;
            window.setTimeout(tick, 2200);
            return;
        }
        if (deleting && length === 0) {
            index = (index + 1) % phrases.length;
            deleting = false;
        }
        window.setTimeout(tick, deleting ? 40 : 85);
    }

    window.setTimeout(tick, 2200);
}

animateHeroTyping();
