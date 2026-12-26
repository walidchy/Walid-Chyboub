// Runs before the first paint, so a saved daytime coast never opens on the night one.
try {
  if (localStorage.getItem('aman.theme') === 'light') {
    document.documentElement.dataset.theme = 'light'
    document.querySelector('meta[name="theme-color"]').content = '#ffffff'
  }
} catch {}
