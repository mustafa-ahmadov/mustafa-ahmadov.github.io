/**
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import {html, LitElement} from 'lit-element';
import {ifDefined} from 'lit-html/directives/if-defined';
import {unsafeHTML} from 'lit-html/directives/unsafe-html';
import * as config from '../core/config.js';
import styles from './santa-cardnav.css';
import {_msg, _static} from '../magic.js';
import './santa-card.js';
import './santa-install.js';
import isAndroid from '../core/android.js';


export class SantaCardNavElement extends LitElement {
  static get properties() {
    return {
      cards: {type: Array},
      _cols: {type: Number},
      _configNonce: {type: Object},
    };
  }

  static get styles() {
    return [styles];
  }

  constructor() {
    super();

    const update = () => {
      this.cards = config.nav().filter((x) => {
        if (x[0] === '@' && !isAndroid()) {
          return false;
        }
        return true;
      });
    };
    config.listen(update);
    update();

    this._onWindowResize = this._onWindowResize.bind(this);
    this._onConfigUpdate = this._onConfigUpdate.bind(this);
  }

  _onWindowResize() {
    const width = this.offsetWidth || window.innerWidth;
    const itemSize = ((width < 768) ? 130 : 200) + 20;  // css width + padding
    this._cols = Math.max(2, Math.min(6, Math.floor(width / itemSize)));  // put between 2-6 inclusive
  }

  _onConfigUpdate(nonce) {
    this._configNonce = nonce;
  }

  connectedCallback() {
    super.connectedCallback();

    config.listen(this._onConfigUpdate);
    window.addEventListener('resize', this._onWindowResize);
    this._onWindowResize();
  }

  disconnectedCallback() {
    super.disconnectedCallback();

    config.remove(this._onConfigUpdate);
    window.removeEventListener('resize', this._onWindowResize);
  }

  render() {
    let currentOrder = 0;
    const available = [];
    const videos = config.videos();

    // Calculate order for all cards
    const cardsWithOrder = this.cards.map((sceneName) => {
      const isVideo = videos.indexOf(sceneName) !== -1;

      let order = currentOrder;
      if (isVideo) {
        currentOrder += 2;

        // Make sure that (order + 1) isn't in the next row.
        const col = (order % this._cols);
        if (col + 1 === this._cols) {
          available.push(order);
          ++order;
          ++currentOrder;
        }

      } else {
        // Otherwise, use a previous space we skipped, or the next.
        if (available.length) {
          order = available.shift();
        } else {
          ++currentOrder;
        }
      }

      return {sceneName, order, isVideo};
    });

    // Sort by visual order (for tab focus order)
    cardsWithOrder.sort((a, b) => a.order - b.order);

    // Render
    const cardHtml = cardsWithOrder.map(({sceneName, order, isVideo}) => {
      const locked = config.lockedTo(sceneName);
      const style = `transition-delay: ${0.2 + order * 0.05}s; order: ${order}`;
      return html`<santa-card style=${style} locked=${ifDefined(locked)} scene=${sceneName} .video=${isVideo} ?wide=${isVideo}></santa-card>`;
    });

    const placeholders = [];
    for (let i = 0; i < 10; ++i) {
      placeholders.push(html`<div class="placeholder"></div>`);
    }

    return html`
<div id="wrap">
<div id="scroll">
<header>
  <santa-install></santa-install>
</header>
<main>${cardHtml}${placeholders}</main>
</div>
</div>
    `;
  }

}

customElements.define('santa-cardnav', SantaCardNavElement);
