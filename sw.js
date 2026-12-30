/* 小迅的时光信 · 离线缓存 */
"use strict";

var CACHE_NAME = "xiaoxun-timeline-v61";
var CORE_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./content.js",
  "./app.js",
  "./manifest.webmanifest",
  "./assets/favicon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/apple-touch-icon.png",
  "./images/1227-1.webp?v=20261230b"
];

function parseByteRange(rangeHeader, size) {
  if (!rangeHeader || rangeHeader.indexOf("bytes=") !== 0) return null;

  var spec = rangeHeader.slice(6).split(",")[0].trim();
  var match = /^(\d*)-(\d*)$/.exec(spec);
  if (!match || (match[1] === "" && match[2] === "")) return null;

  var start;
  var end;
  if (match[1] === "") {
    var suffix = parseInt(match[2], 10);
    if (!suffix) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = parseInt(match[1], 10);
    end = match[2] === "" ? size - 1 : Math.min(parseInt(match[2], 10), size - 1);
  }

  if (!isFinite(start) || !isFinite(end) || start < 0 || start > end || start >= size) {
    return null;
  }
  return { start: start, end: end };
}

async function byteRangeResponse(response, rangeHeader) {
  var blob = await response.blob();
  var size = blob.size;
  var range = parseByteRange(rangeHeader, size);

  if (!range) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": "bytes */" + size }
    });
  }

  var headers = new Headers(response.headers);
  headers.delete("Content-Encoding");
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Range", "bytes " + range.start + "-" + range.end + "/" + size);
  headers.set("Content-Length", String(range.end - range.start + 1));

  return new Response(blob.slice(range.start, range.end + 1), {
    status: 206,
    statusText: "Partial Content",
    headers: headers
  });
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(function (cache) {
        // 安装阶段只缓存页面必需的小文件；两首曲子不再预下载，
        // 否则手机首次打开会在后台多吃掉约 12 MB 流量。
        return cache.addAll(CORE_ASSETS);
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (key) {
              return key !== CACHE_NAME;
            })
            .map(function (key) {
              return caches.delete(key);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var requestUrl;
  try {
    requestUrl = new URL(request.url);
  } catch (error) {
    return;
  }
  if (requestUrl.origin !== self.location.origin) return;

  // 音频不预缓存；媒体元素带 Range 请求时直接透传，让浏览器边下边播。
  if (
    request.destination === "audio" ||
    requestUrl.pathname.indexOf("/audio/") !== -1
  ) {
    event.respondWith(
      (async function () {
        var cache = await caches.open(CACHE_NAME);
        var cached = await cache.match(request, { ignoreSearch: true });
        var range = request.headers.get("range");

        if (cached) {
          return range ? byteRangeResponse(cached, range) : cached;
        }

        // 媒体元素带 Range 请求时直接透传，让浏览器边下边播；
        // 不能先 fetch 整个文件再切 206，否则点灯后要等整首下载完才出声。
        if (range) {
          return fetch(request);
        }

        var response = await fetch(request);
        if (response && response.ok) {
          cache.put(new Request(request.url), response.clone()).catch(function () {});
        }
        return response;
      })()
    );
    return;
  }

  event.respondWith(
    (async function () {
      var cache = await caches.open(CACHE_NAME);

      try {
        // 优先取最新文件：改完文字、换完照片后，联网刷新就能看到。
        // HTML / CSS / JS / manifest 绕过 HTTP 缓存，避免更新后仍看到旧页面。
        var freshFirst =
          request.mode === "navigate" ||
          /\.(?:html|css|js|webmanifest)$/i.test(requestUrl.pathname) ||
          requestUrl.pathname.endsWith("/");
        var response = await fetch(request, {
          cache: freshFirst ? "no-store" : "default"
        });
        if (response && response.ok) {
          cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        var cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;

        if (request.mode === "navigate") {
          var fallback = await cache.match("./index.html");
          if (fallback) return fallback;
        }
        throw error;
      }
    })()
  );
});
