


// Load the optional 3D illustration after the main page, only where it is visible.
(function() {
    const frame = document.querySelector('.spline-container iframe');
    const desktop = window.matchMedia('(min-width: 769px)');
    function loadIllustration() {
        if (frame && desktop.matches && frame.dataset.src && !frame.getAttribute('src')) {
            frame.src = frame.dataset.src;
        }
    }
    window.addEventListener('load', () => setTimeout(loadIllustration, 1000), { once: true });
    desktop.addEventListener('change', loadIllustration);
})();

if (window.AOS) AOS.init({
    duration: 700,
    once: true,
    offset: 60,
    easing: 'ease-out-cubic'
});


const header = document.getElementById('header');
window.addEventListener('scroll', () => {
    header.style.background = window.scrollY > 10
        ? 'rgba(10,10,10,0.97)'
        : 'rgba(10,10,10,0.85)';
});


const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('.nav-link');

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            navLinks.forEach(l => l.classList.remove('active'));
            const active = document.querySelector(`.nav-link[href="#${entry.target.id}"]`);
            if (active) active.classList.add('active');
        }
    });
}, { rootMargin: '-50% 0px -50% 0px' });

sections.forEach(s => observer.observe(s));


const hamburger = document.getElementById('hamburger');
const navMenu = document.querySelector('.nav-pill');

hamburger.addEventListener('click', () => {
    hamburger.classList.toggle('open');
    navMenu.classList.toggle('open');
    hamburger.setAttribute('aria-expanded', navMenu.classList.contains('open'));
});


navLinks.forEach(link => {
    link.addEventListener('click', () => {
        hamburger.classList.remove('open');
        navMenu.classList.remove('open');
        hamburger.setAttribute('aria-expanded', 'false');
    });
});


// Keep the mobile menu state in sync when leaving the menu or resizing.
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && navMenu.classList.contains('open')) {
        navMenu.classList.remove('open');
        hamburger.classList.remove('open');
        hamburger.setAttribute('aria-expanded', 'false');
        hamburger.focus();
    }
});
window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
        navMenu.classList.remove('open');
        hamburger.classList.remove('open');
        hamburger.setAttribute('aria-expanded', 'false');
    }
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


const phrases = [
    'always learning.',
    'building full stack apps.',
    'open to work.',
    'a team player.',
    'a problem solver.'
];

const el = document.getElementById('typewriter');
let phraseIdx = 0;
let charIdx = 0;
let deleting = false;

function type() {
    if (!el) return;
    const cur = phrases[phraseIdx];

    if (!deleting) {
        el.textContent = cur.slice(0, ++charIdx);
        if (charIdx === cur.length) {
            deleting = true;
            setTimeout(type, 2200);
            return;
        }
    } else {
        el.textContent = cur.slice(0, --charIdx);
        if (charIdx === 0) {
            deleting = false;
            phraseIdx = (phraseIdx + 1) % phrases.length;
        }
    }

    setTimeout(type, deleting ? 45 : 95);
}
setTimeout(type, 800);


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


document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
        const t = document.querySelector(a.getAttribute('href'));
        if (t) {
            e.preventDefault();
            t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
});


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
    if (!canvas || !window.matchMedia('(hover: hover) and (pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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
// SCROLL REVEAL — custom lightweight observer
// ====================================================
(function() {
    // Add reveal classes to elements that don't already have AOS
    document.querySelectorAll('.stat-box').forEach(el => el.classList.add('reveal-scale'));
    document.querySelectorAll('.contact-item').forEach(el => el.classList.add('reveal-left'));
    document.querySelectorAll('.marquee-banner').forEach(el => el.classList.add('reveal-up'));

    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('revealed');
            }
        });
    }, { threshold: 0.15 });

    document.querySelectorAll('.reveal-up, .reveal-left, .reveal-right, .reveal-scale').forEach(el => {
        revealObserver.observe(el);
    });
})();


// ====================================================
// ANIMATED STAT COUNTERS
// ====================================================
(function() {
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




// ====================================================
// SCROLL PROGRESS BAR
// ====================================================
(function() {
    const bar = document.getElementById('scrollProgress');
    if (!bar) return;

    window.addEventListener('scroll', () => {
        const scrollTop = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const pct = (scrollTop / docHeight) * 100;
        bar.style.width = pct + '%';
    });
})();


// ====================================================
// BACK TO TOP BUTTON WITH PROGRESS RING
// ====================================================
(function() {
    const btn = document.getElementById('backToTop');
    const ring = document.getElementById('bttRingFill');
    if (!btn) return;

    const circumference = 2 * Math.PI * 16; // r=16

    window.addEventListener('scroll', () => {
        const scrollTop = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const pct = scrollTop / docHeight;

        if (scrollTop > 400) {
            btn.classList.add('visible');
        } else {
            btn.classList.remove('visible');
        }

        if (ring) {
            ring.style.strokeDashoffset = circumference - (pct * circumference);
        }
    });

    btn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
})();




// ====================================================
// SPOTLIGHT EFFECT ON DARK SECTIONS
// ====================================================
(function() {
    const canvas = document.getElementById('spotlightCanvas');
    if (!canvas || !window.matchMedia('(hover: hover) and (pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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
// TEXT SCRAMBLE EFFECT ON SECTION TITLES
// ====================================================
(function() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&';

    function scramble(el) {
        const original = el.dataset.original || el.textContent;
        el.dataset.original = original;
        let iteration = 0;

        const interval = setInterval(() => {
            el.textContent = original.split('').map((char, i) => {
                if (i < iteration) return original[i];
                if (char === ' ') return ' ';
                return chars[Math.floor(Math.random() * chars.length)];
            }).join('');

            iteration += 1 / 2;
            if (iteration >= original.length) {
                el.textContent = original;
                clearInterval(interval);
            }
        }, 30);
    }

    const sectionTitles = document.querySelectorAll('.section-title');
    const scrambleObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                // Scramble the text nodes (not the .red span)
                const children = entry.target.childNodes;
                children.forEach(node => {
                    if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
                        const span = document.createElement('span');
                        span.textContent = node.textContent;
                        span.classList.add('scramble-text');
                        node.replaceWith(span);
                        setTimeout(() => scramble(span), 200);
                    }
                });
                scrambleObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.5 });

    sectionTitles.forEach(t => scrambleObserver.observe(t));
})();


// ====================================================
// TECH CARD RIPPLE ON CLICK
// ====================================================
(function() {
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
// PARALLAX ON HERO ELEMENTS
// ====================================================
(function() {
    const hero = document.querySelector('.hero');
    if (!hero) return;

    window.addEventListener('scroll', () => {
        const scrollY = window.scrollY;
        const heroHeight = hero.offsetHeight;
        if (scrollY > heroHeight) return;

        const heroLeft = hero.querySelector('.hero-left');
        const heroRight = hero.querySelector('.hero-right');

        if (heroLeft) heroLeft.style.transform = `translateY(${scrollY * 0.15}px)`;
        if (heroRight) heroRight.style.transform = `translateY(${scrollY * 0.08}px)`;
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
// SMOOTH SCROLL VELOCITY-BASED HEADER HIDE/SHOW
// ====================================================
(function() {
    let lastScroll = 0;
    let ticking = false;

    window.addEventListener('scroll', () => {
        if (!ticking) {
            requestAnimationFrame(() => {
                const currentScroll = window.scrollY;
                const header = document.getElementById('header');
                if (!header) return;

                if (currentScroll > lastScroll && currentScroll > 100) {
                    header.style.transform = 'translateY(-100%)';
                } else {
                    header.style.transform = 'translateY(0)';
                }
                lastScroll = currentScroll;
                ticking = false;
            });
            ticking = true;
        }
    });

    // Add transition to header
    const header = document.getElementById('header');
    if (header) header.style.transition = 'transform 0.35s cubic-bezier(0.23, 1, 0.32, 1), background 0.3s ease';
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
// PROJECT CARDS — REVEAL ON SCROLL
// ====================================================
(function() {
    const cards = document.querySelectorAll('.project-card');
    const cardObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('card-visible');
                cardObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1 });
    cards.forEach(c => cardObserver.observe(c));
})();


// ====================================================
// FLOATING CODE LINES — BACKGROUND DECORATION
// ====================================================
(function() {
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


// ====================================================
// ANTI-INSPECT PROTECTION
// ====================================================
(function() {
    // Disable right-click
    document.addEventListener('contextmenu', e => e.preventDefault());

    // Disable common dev tools shortcuts
    document.addEventListener('keydown', e => {
        // F12
        if (e.key === 'F12') { e.preventDefault(); return false; }
        // Ctrl+Shift+I / Cmd+Option+I
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'I') { e.preventDefault(); return false; }
        // Ctrl+Shift+J / Cmd+Option+J
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'J') { e.preventDefault(); return false; }
        // Ctrl+Shift+C / Cmd+Option+C
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'C') { e.preventDefault(); return false; }
        // Ctrl+U / Cmd+U (view source)
        if ((e.ctrlKey || e.metaKey) && e.key === 'u') { e.preventDefault(); return false; }
        // Ctrl+S / Cmd+S (save page)
        if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); return false; }
    });

    // Disable text selection
    document.addEventListener('selectstart', e => e.preventDefault());

    // Disable drag
    document.addEventListener('dragstart', e => e.preventDefault());
})();
