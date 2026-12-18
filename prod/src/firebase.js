/**
 * SOFAZ: settings for the site shell, read from remote-config-defaults.js only.
 *
 * The original Santa Tracker fetched these from Google's own Firebase project ("santa-api") at
 * startup. That server can switch the site off and slows down the first load, and it is not
 * ours, so it is no longer contacted. This file gives the rest of the code the same small
 * interface (window.firebase.remoteConfig()) backed by the local defaults.
 */

import defaults from './remote-config-defaults.js';

/** One setting, like a Firebase Remote Config value (all values are stored as strings). */
function value(raw) {
  const s = raw === undefined ? '' : String(raw);
  return {
    asString: () => s,
    asBoolean: () => /^(1|true|t|yes|y|on)$/i.test(s),
    asNumber: () => Number(s) || 0,
    getSource: () => (raw === undefined ? 'static' : 'default'),
  };
}

const remoteConfig = {
  settings: {fetchTimeoutMillis: 0, minimumFetchIntervalMillis: 0},
  defaultConfig: defaults,
  fetchAndActivate: () => Promise.resolve(false),  // nothing to fetch
  getValue: (key) => value(defaults[key]),
  getString: (key) => value(defaults[key]).asString(),
  getBoolean: (key) => value(defaults[key]).asBoolean(),
  getNumber: (key) => value(defaults[key]).asNumber(),
  getAll: () => Object.fromEntries(Object.keys(defaults).map((key) => [key, value(defaults[key])])),
};

/** @return {!Promise<!Object>} the settings, ready to read */
export function initialize() {
  window.firebase = {remoteConfig: () => remoteConfig};  // read by static/src/core/config.js
  return Promise.resolve(remoteConfig);
}
