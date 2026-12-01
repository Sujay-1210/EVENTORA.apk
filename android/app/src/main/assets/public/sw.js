/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "dac840918f4060cc4ed78eae268bb19b"
  }, {
    "url": "pwa-512x512.png",
    "revision": "d605aa26ffbe59f379b78b7483f36cea"
  }, {
    "url": "pwa-192x192.png",
    "revision": "882b7fe7f9105eeb7c884bec9f71069a"
  }, {
    "url": "index.html",
    "revision": "e90658498914a1d2ca87b3928f175895"
  }, {
    "url": "icon.svg",
    "revision": "1a30c75b42214175a62b6d3bd5e22091"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "4add560dd573ba7415cd8ab08895a2fb"
  }, {
    "url": "src/assets/images/suite_presidential_1796128321750.jpg",
    "revision": "9e93a94cf77f8ccad5eaf03bf9491385"
  }, {
    "url": "src/assets/images/property_urban_tower_1796128321539.jpg",
    "revision": "1e92d64eac61e7e5424ef3d80478e2c1"
  }, {
    "url": "src/assets/images/property_alpine_grand_1796128321409.jpg",
    "revision": "9b18951495f4a3e7231bccfe94768c0f"
  }, {
    "url": "src/assets/images/hero_luxury_resort_1796128321124.jpg",
    "revision": "cac1564616f7f5aa9ebda0adcec0b1cc"
  }, {
    "url": "src/assets/images/event_gala_ballroom_1796128322935.jpg",
    "revision": "7a2a2487d308d5f8319cfcc3925d7810"
  }, {
    "url": "src/assets/images/dining_atelier_1796128322002.jpg",
    "revision": "966bc8e7524687b7453a27faf01cafc1"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/purify.es-BQJV6A36.js",
    "revision": null
  }, {
    "url": "assets/index.es-BtwnRMv3.js",
    "revision": null
  }, {
    "url": "assets/index-Dy_A9BLc.css",
    "revision": null
  }, {
    "url": "assets/index-BFB7_kyS.js",
    "revision": null
  }, {
    "url": "assets/html2canvas-Tf5pgXPE.js",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "4add560dd573ba7415cd8ab08895a2fb"
  }, {
    "url": "icon.svg",
    "revision": "1a30c75b42214175a62b6d3bd5e22091"
  }, {
    "url": "pwa-192x192.png",
    "revision": "882b7fe7f9105eeb7c884bec9f71069a"
  }, {
    "url": "pwa-512x512.png",
    "revision": "d605aa26ffbe59f379b78b7483f36cea"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "dac840918f4060cc4ed78eae268bb19b"
  }, {
    "url": "manifest.webmanifest",
    "revision": "3db449c577d7dabcf456812c9bfa3fa9"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
