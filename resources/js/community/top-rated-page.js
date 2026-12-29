import { listTopRated } from './community-api.js';
import { catalogue, gameCard, make, retry } from './verdict-cards.js';

const msg = document.getElementById('topRatedMessage');
const list = document.getElementById('topRatedList');
const minimumVotes = 3;

function buildRow(item, games, rank) {
  const { card, copy } = gameCard(item.game_slug, games, rank);
  const count = item.rating_count;
  const score = item.avg_rating.toFixed(1);
  const label = score + '/10 · ' + count + (count === 1 ? ' vote' : ' votes');
  const details = make('div', '', 'verdict-score');
  details.setAttribute('aria-label', label);
  details.append(make('strong', score + '/10'), make('span', count + (count === 1 ? ' vote' : ' votes')));
  copy.append(details);
  if (!rank) {
    const needed = minimumVotes - count;
    copy.append(make('p', needed + (needed === 1 ? ' more vote' : ' more votes') + ' to rank', 'verdict-needed'));
  }
  return card;
}

async function init() {
  msg.textContent = 'Loading community ratings…';
  const [{data, early, error}, games] = await Promise.all([listTopRated(30, minimumVotes), catalogue()]);
  if (error) return retry(msg, 'Couldn’t load the chart. ', init);
  msg.textContent = data.length || early.length ? '' : 'No ratings yet. Pick a game to leave the first score.';
  list.replaceChildren();
  if (data.length) {
    list.append(make('h2', 'Community chart'));
    let rank;
    data.forEach((item, index) => {
      const previous = data[index - 1];
      if (previous?.avg_rating !== item.avg_rating || previous.rating_count !== item.rating_count) rank = index + 1;
      list.append(buildRow(item, games, rank));
    });
  }
  if (early.length) {
    list.append(make('h2', 'Waiting to rank'));
    let offset = 0;
    const more = make('button', 'Show more games');
    function showNext() {
      more.remove();
      const next = early.slice(offset, offset + 10).map(item => buildRow(item, games));
      list.append(...next);
      if (offset) next[0].querySelector('a').focus();
      offset += next.length;
      if (offset < early.length) list.append(more);
    }
    more.addEventListener('click', showNext);
    showNext();
  }
}

void init();
