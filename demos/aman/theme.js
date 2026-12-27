// Match the saved appearance before the first paint.
try {
  if (localStorage.getItem('aman.theme') === 'night') {
    document.documentElement.dataset.theme = 'night'
    document.querySelector('meta[name="theme-color"]').content = '#081d62'
  }
} catch {}
