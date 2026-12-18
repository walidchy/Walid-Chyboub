// Preserve direct links to individual entries, including the original project anchors.
function revealEntry() {
    const target = document.getElementById(location.hash.slice(1));
    if (target instanceof HTMLDetailsElement) target.open = true;
}

window.addEventListener('hashchange', revealEntry);
revealEntry();
