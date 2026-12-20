(function () {
  'use strict';
  document.querySelectorAll('.ccg-retro-shop__photo img').forEach(function (img) {
    function hideUnavailablePhoto() {
      const photo = img.closest('.ccg-retro-shop__photo');
      if (photo) photo.hidden = true;
    }
    img.addEventListener('error', hideUnavailablePhoto);
    if (img.complete && img.naturalWidth === 0) hideUnavailablePhoto();
  });
  const form = document.getElementById('retro-shop-filters');
  if (!form) return;
  const search = document.getElementById('retro-shop-search');
  const category = document.getElementById('retro-shop-category');
  const count = document.getElementById('retro-shop-count');
  const cards = Array.from(document.querySelectorAll('.ccg-retro-shop__pick[data-ccg-game-pick]'));
  function update() {
    const query = search.value.trim().toLowerCase();
    let visible = 0;
    cards.forEach(function (card) {
      const label = card.querySelector('.ccg-retro-shop__pick-meta span').textContent.toLowerCase();
      const group = label.includes('book') ? 'books' : label.includes('controller') ? 'controller' : 'hardware';
      const matches = (category.value === 'all' || category.value === group) && [label, card.querySelector('h3').textContent, card.querySelector('p').textContent].join(' ').toLowerCase().includes(query);
      card.hidden = !matches;
      if (matches) visible++;
    });
    count.textContent = visible ? visible + ' of ' + cards.length + ' products' : 'No matching products. Try another search or clear filters.';
  }
  form.addEventListener('submit', function (event) { event.preventDefault(); update(); });
  search.addEventListener('input', update);
  category.addEventListener('change', update);
  form.addEventListener('reset', function () { setTimeout(update, 0); });
  document.querySelectorAll('.ccg-retro-shop__jump a').forEach(function (link) {
    link.addEventListener('click', function () { search.value = ''; category.value = 'all'; update(); });
  });
  form.hidden = false;
  update();
})();
