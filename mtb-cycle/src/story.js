// Picture story before the first ride and after a win. Pictures: public/story.
const INTRO = [['happy', 'आज पहाड़ पर साइकिल रेस है!'], ['surprised', 'अरे! इतना ऊँचा रास्ता?'], ['scared', 'और ढलान कितनी तेज़ है…'], ['thinking', 'सही गियर और सही टायर हों, तो हो जाएगा।'], ['angry', 'बस! अब पीछे नहीं हटना।']];
const WIN = [['win', 'जीत गए! पहाड़ की रेस हमारी!']];

export function makeStory(setState) {
  const box = document.createElement('section'); box.id = 'story'; box.className = 'sheet';
  box.innerHTML = '<div><img id="y-pic" alt=""><div id="y-side"><p id="y-text" role="status"></p><p id="y-dots" aria-hidden="true"></p><div class="row"><button id="y-skip" class="flat">छोड़ें</button><button id="y-next" class="go"></button></div></div></div>';
  document.body.append(box);
  const el = (id) => box.querySelector('#' + id); let list = INTRO, at = 0, done = null;
  for (const [p] of [...INTRO, ...WIN]) new Image().src = `story/${p}.jpg`; // ready before they are shown
  const show = () => { const [p, t] = list[at], end = at === list.length - 1; el('y-pic').src = `story/${p}.jpg`; el('y-text').textContent = t; el('y-dots').textContent = list.length > 1 ? list.map((_, i) => (i === at ? '●' : '○')).join(' ') : ''; el('y-next').textContent = end ? (list === WIN ? 'नतीजा देखें' : 'चलो!') : 'आगे'; el('y-skip').hidden = end; };
  const close = () => { const f = done; done = null; f?.(); };
  const open = (l) => (f) => { list = l; at = 0; done = f; show(); setState('story'); };
  el('y-next').onclick = () => { if (++at < list.length) { show(); el('y-next').focus({ preventScroll: true }); } else { at = list.length - 1; close(); } }; el('y-skip').onclick = close;
  return { intro: open(INTRO), win: open(WIN), close, button: (f) => { const b = document.createElement('button'); b.className = 'flat'; b.textContent = 'Story'; b.onclick = f; return b; } };
}
