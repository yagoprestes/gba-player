// GBA PLAYER — camada de persistência (IndexedDB)
// Guarda biblioteca (ROMs importadas pelo usuário), save states e configurações
// no próprio navegador. Nada é enviado para servidor nenhum.
(function () {
  "use strict";
  const DB_NAME = "gba-player";
  const DB_VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("Este navegador não suporta IndexedDB, necessário para guardar os jogos."));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("games")) db.createObjectStore("games", { keyPath: "id" });
        if (!db.objectStoreNames.contains("states")) db.createObjectStore("states", { keyPath: "key" });
        if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("Falha ao abrir o banco de dados local."));
    });
    return dbPromise;
  }

  function tx(store, mode, fn) {
    return open().then(
      (db) =>
        new Promise((resolve, reject) => {
          const t = db.transaction(store, mode);
          const s = t.objectStore(store);
          let result;
          const req = fn(s);
          if (req) {
            req.onsuccess = () => { result = req.result; };
            req.onerror = () => reject(req.error);
          }
          t.oncomplete = () => resolve(result);
          t.onerror = () => reject(t.error);
          t.onabort = () => reject(t.error || new Error("Operação cancelada no banco local."));
        })
    );
  }

  const api = {
    // ---- Biblioteca ----
    putGame(game) { return tx("games", "readwrite", (s) => s.put(game)); },
    getGame(id) { return tx("games", "readonly", (s) => s.get(id)); },
    getAllGames() {
      return tx("games", "readonly", (s) => s.getAll()).then((rows) => rows || []);
    },
    deleteGame(id) { return tx("games", "readwrite", (s) => s.delete(id)); },

    // ---- Save states (slot 0 = autosave, 1..4 = manuais) ----
    stateKey(gameId, slot) { return gameId + ":" + slot; },
    putState(gameId, slot, data, thumb) {
      return tx("states", "readwrite", (s) =>
        s.put({ key: api.stateKey(gameId, slot), gameId, slot, data, thumb: thumb || null, updatedAt: Date.now() })
      );
    },
    getState(gameId, slot) { return tx("states", "readonly", (s) => s.get(api.stateKey(gameId, slot))); },
    listStates(gameId) {
      return tx("states", "readonly", (s) => s.getAll()).then((rows) =>
        (rows || []).filter((r) => r.gameId === gameId)
      );
    },
    deleteState(gameId, slot) {
      return tx("states", "readwrite", (s) => s.delete(api.stateKey(gameId, slot)));
    },
    async deleteStatesForGame(gameId) {
      const rows = await api.listStates(gameId);
      for (const r of rows) await api.deleteState(gameId, r.slot);
    },

    // ---- Configurações ----
    getMeta(key, fallback) {
      return tx("meta", "readonly", (s) => s.get(key)).then((row) =>
        row && "value" in row ? row.value : fallback
      );
    },
    setMeta(key, value) { return tx("meta", "readwrite", (s) => s.put({ key, value })); },
  };

  window.GBA_DB = api;
})();
