/**
 * SOFAZ: lively "turn on the sound" prompt, shown on arrival while the site is muted.
 * Plain DOM (no dependencies) so it can be dropped into the host page by entrypoint.js.
 */

const css = `
.sound-prompt {
  position: fixed;
  z-index: 1000;
  top: 96px;
  left: max(16px, 5%);
  width: min(340px, calc(100vw - 32px));
  padding: 20px 20px 16px;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, .3), 8px 8px 0 rgba(0, 0, 0, .1);
  font-family: 'Google Sans', Roboto, Arial, sans-serif;
  color: #26335a;
  text-align: center;
  animation: sp-in .7s cubic-bezier(.2, 1.6, .4, 1) both;
}
.sound-prompt[hidden] { display: none; }
.sound-prompt::before {  /* arrow pointing up at the sound button */
  content: '';
  position: absolute;
  top: -12px;
  left: 76px;
  border: 12px solid transparent;
  border-top: 0;
  border-bottom-color: #fff;
}
@keyframes sp-in { from { transform: translateY(-30px) scale(.6); opacity: 0; } }

.sound-prompt h2 {
  margin: 0 0 6px;
  font: 400 30px 'Lobster', cursive;
  color: #ff0160;
  transform: rotateZ(-3deg) skew(-4deg);
}
.sound-prompt p { margin: 0 0 18px; font-size: 15px; line-height: 1.4; color: #6a7893; }

.sound-prompt .sp-go {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  border: 0;
  border-radius: 999px;
  padding: 14px 28px 14px 20px;
  background: #ff0160;
  color: #fff;
  font: 400 24px 'Lobster', cursive;
  cursor: pointer;
  box-shadow: 3px 3px 0 1px #e70058, 5px 5px 0 #e70058, 12px 12px 0 rgba(0, 0, 0, .1);
  animation: sp-bounce 1.6s ease-in-out infinite;
}
.sound-prompt .sp-go:hover { filter: brightness(1.08); }
.sound-prompt .sp-go:active { transform: translate(3px, 3px); box-shadow: 0 0 0 #e70058; animation: none; }
@keyframes sp-bounce {
  0%, 100% { transform: translateY(0) scale(1); }
  15% { transform: translateY(-6px) scale(1.06) rotate(-2deg); }
  30% { transform: translateY(0) scale(1); }
  45% { transform: translateY(-3px) scale(1.03) rotate(2deg); }
  60% { transform: translateY(0) scale(1); }
}

/* glowing rings radiating from the button */
.sound-prompt .sp-ring {
  position: absolute;
  inset: 0;
  border-radius: 999px;
  border: 3px solid #ff0160;
  animation: sp-ring 1.8s ease-out infinite;
  pointer-events: none;
}
.sound-prompt .sp-ring:nth-child(2) { animation-delay: .6s; }
.sound-prompt .sp-ring:nth-child(3) { animation-delay: 1.2s; }
@keyframes sp-ring { from { transform: scale(1); opacity: .7; } to { transform: scale(1.5, 1.9); opacity: 0; } }

/* speaker with animated waves */
.sound-prompt .sp-speaker { width: 30px; height: 30px; flex: none; }
.sound-prompt .sp-wave { fill: none; stroke: #fff; stroke-width: 2.2; stroke-linecap: round; animation: sp-wave 1.2s ease-in-out infinite; }
.sound-prompt .sp-wave.w2 { animation-delay: .2s; }
.sound-prompt .sp-wave.w3 { animation-delay: .4s; }
@keyframes sp-wave { 0%, 100% { opacity: .2; } 50% { opacity: 1; } }

/* floating music notes */
.sound-prompt .sp-note {
  position: absolute;
  font-size: 22px;
  pointer-events: none;
  animation: sp-note 2.6s ease-in infinite;
  opacity: 0;
}
.sound-prompt .sp-note.n1 { left: 14%; bottom: 40px; }
.sound-prompt .sp-note.n2 { right: 12%; bottom: 46px; animation-delay: .9s; }
.sound-prompt .sp-note.n3 { left: 48%; bottom: 52px; animation-delay: 1.7s; }
@keyframes sp-note {
  0% { transform: translateY(0) rotate(0); opacity: 0; }
  15% { opacity: 1; }
  100% { transform: translateY(-70px) rotate(25deg); opacity: 0; }
}

.sound-prompt .sp-later {
  display: block;
  margin: 16px auto 0;
  border: 0;
  background: none;
  color: #6a7893;
  font: 500 13px 'Google Sans', Roboto, Arial, sans-serif;
  text-decoration: underline;
  cursor: pointer;
}

@media (max-width: 600px) {
  .sound-prompt { top: 80px; left: 16px; }
  .sound-prompt::before { left: 64px; }
}
@media (prefers-reduced-motion: reduce) {
  .sound-prompt, .sound-prompt * { animation: none !important; }
}
`;

/**
 * @param {function(): void} onEnable called when the visitor asks for sound
 * @return {{show: function(): void, hide: function(): void}}
 */
export default function buildSoundPrompt(onEnable) {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);

  const el = document.createElement('div');
  el.className = 'sound-prompt';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Turn on the sound');
  el.hidden = true;
  el.innerHTML = `
    <span class="sp-note n1">🎵</span><span class="sp-note n2">🎶</span><span class="sp-note n3">🔔</span>
    <h2>Turn on the sound!</h2>
    <p>Jingles, bells and festive music are waiting.<br>Sound on for the best Jingle Bazaar experience.</p>
    <button class="sp-go" type="button">
      <span class="sp-ring"></span><span class="sp-ring"></span><span class="sp-ring"></span>
      <svg class="sp-speaker" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9v6h4l5 5V4L7 9H3z" fill="#fff"/>
        <path class="sp-wave w1" d="M15 9.5a3.5 3.5 0 0 1 0 5"/>
        <path class="sp-wave w2" d="M17 7.5a6.3 6.3 0 0 1 0 9"/>
        <path class="sp-wave w3" d="M19 5.5a9 9 0 0 1 0 13"/>
      </svg>
      Turn on sound
    </button>
    <button class="sp-later" type="button">Maybe later</button>
  `;
  document.body.append(el);

  let dismissed = false;
  const hide = () => {
    el.hidden = true;
  };
  el.querySelector('.sp-go').addEventListener('click', () => {
    dismissed = true;
    hide();
    onEnable();
  });
  el.querySelector('.sp-later').addEventListener('click', () => {
    dismissed = true;
    hide();
  });

  return {
    show() {
      if (!dismissed) {
        el.hidden = false;
      }
    },
    hide() {
      dismissed = true;  // once sound has been on, don't nag again this visit
      hide();
    },
  };
}
