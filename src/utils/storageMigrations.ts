type StorageMigration = {
  version: number;
  up: (storage: Storage) => void;
};

function normalizeHost(value: string): string {
  return value
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "")
    .toLowerCase();
}

// Rewrite a stored host setting only when it still equals a retired default;
// custom values are left alone. jotai storage values are JSON strings.
function migrateStoredHostDefault(
  storage: Storage,
  key: string,
  fromHosts: string[],
  toHost: string,
) {
  const raw = storage.getItem(key);
  if (!raw) return;

  let stored = raw;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "string") stored = parsed;
  } catch {
    // not JSON; use the raw stored string
  }

  if (fromHosts.includes(normalizeHost(stored))) {
    storage.setItem(key, JSON.stringify(toHost));
  }
}

// Never edit a shipped step; append new numbered steps when defaults change.
const MIGRATIONS: StorageMigration[] = [
  {
    version: 1,
    up: (storage) =>
      migrateStoredHostDefault(
        storage,
        "constellationURL",
        ["constellation.microcosm.blue"],
        "horizon.reddwarf.app",
      ),
  },
];

const STORAGE_VERSION_KEY = "red-dwarf-storage-version";

// Apply every migration newer than the stored version, in ascending order,
// stamping the version after each step so an interrupted run resumes where
// it left off. Manual choices made after a step has run are never revisited
// until a later step explicitly matches them.
export function runStorageMigrations(storage?: Storage) {
  try {
    const store = storage ?? localStorage;
    const current = Number(store.getItem(STORAGE_VERSION_KEY)) || 0;
    const pending = MIGRATIONS.filter(
      (migration) => migration.version > current,
    ).sort((a, b) => a.version - b.version);

    for (const migration of pending) {
      migration.up(store);
      store.setItem(STORAGE_VERSION_KEY, String(migration.version));
    }
  } catch {
    // storage unavailable; atom defaults apply
  }
}
