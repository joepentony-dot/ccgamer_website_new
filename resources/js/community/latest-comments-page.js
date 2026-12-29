import { listLatestComments } from './community-api.js';
import { catalogue, gameCard, make, retry } from './verdict-cards.js';

const msg = document.getElementById('latestCommentsMessage');
const list = document.getElementById('latestCommentsList');
const dateFormat = new Intl.DateTimeFormat('en-GB', {dateStyle: 'medium'});

async function init() {
  msg.textContent = 'Loading community reviews…';
  const [{data, error}, games] = await Promise.all([listLatestComments(30), catalogue()]);
  if (error) return retry(msg, 'Couldn’t load the reviews. ', init);
  list.replaceChildren();
  for (const review of data) {
    if (typeof review.game_key !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(review.game_key) || !review.body?.trim()) continue;
    const { card, copy } = gameCard(review.game_key, games);
    const date = new Date(review.created_at);
    if (review.created_at && Number.isFinite(date.getTime())) {
      const time = make('time', dateFormat.format(date));
      time.dateTime = date.toISOString();
      copy.append(time);
    }
    card.insertBefore(make('p', review.body, 'verdict-body'), card.lastElementChild);
    list.append(card);
  }
  msg.textContent = list.childElementCount ? '' : 'No reviews yet. Pick a game to write the first one.';
}

void init();
