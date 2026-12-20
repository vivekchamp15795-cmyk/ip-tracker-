import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAllowed, checkRobots } from '../scripts/lib/robots.mjs';

const BOT = 'IPUnpackedBot';

test('no rules means everything is allowed', () => {
  assert.equal(isAllowed('', BOT, '/feed'), true);
  assert.equal(isAllowed('User-agent: *\nDisallow:\n', BOT, '/feed'), true);
});

test('a Disallow for everyone blocks matching paths only', () => {
  const txt = 'User-agent: *\nDisallow: /private/\n';
  assert.equal(isAllowed(txt, BOT, '/private/page'), false);
  assert.equal(isAllowed(txt, BOT, '/feed'), true);
});

test('rules for our bot by name win over the * rules', () => {
  const txt = 'User-agent: *\nDisallow: /\n\nUser-agent: IPUnpackedBot\nAllow: /feed\nDisallow: /\n';
  assert.equal(isAllowed(txt, BOT, '/feed'), true);
  assert.equal(isAllowed(txt, BOT, '/other'), false);
});

test('a group for another bot whose name is part of ours does not apply to us', () => {
  const txt = 'User-agent: Bot\nDisallow: /\n';
  assert.equal(isAllowed(txt, BOT, '/feed'), true);
});

test('the longest matching rule wins, and Allow wins a tie', () => {
  const txt = 'User-agent: *\nDisallow: /news\nAllow: /news/feed\n';
  assert.equal(isAllowed(txt, BOT, '/news/feed'), true);
  assert.equal(isAllowed(txt, BOT, '/news/story'), false);
  const tie = 'User-agent: *\nDisallow: /a\nAllow: /a\n';
  assert.equal(isAllowed(tie, BOT, '/a'), true);
});

test('* and $ wildcards work', () => {
  const txt = 'User-agent: *\nDisallow: /*.pdf$\nDisallow: /search*\n';
  assert.equal(isAllowed(txt, BOT, '/files/order.pdf'), false);
  assert.equal(isAllowed(txt, BOT, '/files/order.pdf?x=1'), true);
  assert.equal(isAllowed(txt, BOT, '/search?q=patent'), false);
});

test('checkRobots: missing robots.txt (404) means allowed', async () => {
  const getText = async () => { const e = new Error('Server answered 404'); e.status = 404; throw e; };
  assert.deepEqual(await checkRobots('https://x.example/feed', BOT, getText), { allowed: true });
});

test('checkRobots: unreachable robots.txt (timeout or 5xx) means not allowed, to be safe', async () => {
  const getText = async () => { throw new Error('Timed out after 20 seconds'); };
  const result = await checkRobots('https://x.example/feed', BOT, getText);
  assert.equal(result.allowed, false);
  assert.match(result.reason, /robots\.txt/);
});

test('checkRobots asks the site root for robots.txt and checks path + query', async () => {
  let asked;
  const getText = async (url) => { asked = url; return 'User-agent: *\nDisallow: /feed?private\n'; };
  const result = await checkRobots('https://x.example/feed?private=1', BOT, getText);
  assert.equal(asked, 'https://x.example/robots.txt');
  assert.equal(result.allowed, false);
});
