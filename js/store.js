/* 畫廊存在瀏覽器的 IndexedDB（只在這台裝置上，不會上傳） */
(function () {
  'use strict';
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (ok, bad) {
      var r = indexedDB.open('stepdraw', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('art', { keyPath: 'id', autoIncrement: true }); };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { bad(r.error); };
    });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (ok, bad) {
        var t = d.transaction('art', mode), st = t.objectStore('art'), res = fn(st);
        t.oncomplete = function () { ok(res && 'result' in res ? res.result : res); };
        t.onerror = function () { bad(t.error); };
      });
    });
  }
  SD.Store = {
    add: function (rec) { rec.created = Date.now(); return tx('readwrite', function (s) { return s.add(rec); }); },
    all: function () { return tx('readonly', function (s) { return s.getAll(); }).then(function (a) { return a.sort(function (x, y) { return y.created - x.created; }); }); },
    get: function (id) { return tx('readonly', function (s) { return s.get(id); }); },
    del: function (id) { return tx('readwrite', function (s) { return s.delete(id); }); }
  };
})();
