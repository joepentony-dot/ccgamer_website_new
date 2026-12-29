export function make(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

// A missing catalogue must never hide the votes or the reviews.
export async function catalogue() {
  try {
    const response = await fetch('/games/games-index.json');
    if (!response.ok) throw Error('Game index unavailable');
    const games = await response.json();
    return new Map(games.map(game => [game.slug, game]));
  } catch {
    return new Map();
  }
}

export function gameCard(slug, games, rank) {
  const game = games.get(slug);
  const title = game?.title || slug.replace(/-/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
  const url = '/games/' + encodeURIComponent(slug) + '/';
  const card = make('article', '', 'verdict-card');
  const artwork = make('div', '', 'verdict-art');
  if (/^resources\/images\/thumbnails\/all\/[^/]+\.(webp|png|jpe?g)$/i.test(game?.thumbnail)) {
    const img = make('img', '');
    img.alt = '';
    img.width = 160;
    img.height = 90;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => img.remove(), {once:true});
    img.src = '/' + game.thumbnail;
    artwork.append(img);
  }
  if (rank) artwork.append(make('span', '#' + rank, 'verdict-rank'));
  const copy = make('div', '', 'verdict-copy');
  const heading = make(document.getElementById('topRatedList') ? 'h3' : 'h2', '');
  const link = make('a', title);
  link.href = url;
  heading.append(link);
  copy.append(heading);
  const actions = make('div', '', 'verdict-actions');
  for (const [label, target] of [['Rate game', 'rating'], ['Reviews', 'comments']]) {
    const action = make('a', label);
    action.href = url + '#ccg-community-' + target + '-panel';
    action.setAttribute('aria-label', label + ' — ' + title);
    actions.append(action);
  }
  card.append(artwork, copy, actions);
  return { card, copy };
}

export function retry(message, text, init) {
  message.textContent = text;
  const button = make('button', 'Try again');
  button.type = 'button';
  button.addEventListener('click', init, {once:true});
  message.append(button);
}
