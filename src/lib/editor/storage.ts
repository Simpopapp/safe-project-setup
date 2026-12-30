import type { Project } from "./types";

/**
 * Autosave local (F0.8 / U10 parcial).
 *
 * O projeto (JSON) e os blobs originais ficam no IndexedDB do próprio
 * aparelho: nada sobe para servidor. Recarregar a página devolve o projeto com
 * a mídia religada por novas URLs de objeto.
 */

const DB_NAME = "corta-editor";
const DB_VERSION = 1;
const PROJECT_STORE = "projects";
const ASSET_STORE = "assets";
const CURRENT_KEY = "current";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROJECT_STORE)) db.createObjectStore(PROJECT_STORE);
      if (!db.objectStoreNames.contains(ASSET_STORE)) db.createObjectStore(ASSET_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Falha ao abrir o armazenamento local."));
  });
}

function txDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Falha ao salvar."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Falha ao salvar."));
  });
}

export function storageAvailable(): boolean {
  return typeof indexedDB !== "undefined";
}

function requestValue<T>(request: IDBRequest<T>): Promise<T | undefined> {
  return new Promise((resolve) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(undefined);
  });
}

export async function saveProject(project: Project, blobs: Map<string, Blob>): Promise<void> {
  if (!storageAvailable()) return;
  const db = await openDatabase();

  const write = db.transaction([PROJECT_STORE, ASSET_STORE], "readwrite");
  const written = txDone(write);
  write.objectStore(PROJECT_STORE).put(project, CURRENT_KEY);
  const assets = write.objectStore(ASSET_STORE);
  for (const [assetId, blob] of blobs) {
    assets.put(blob, assetId);
  }
  await written;

  // Blobs de ativos que saíram do projeto não ficam ocupando espaço.
  const cleanup = db.transaction(ASSET_STORE, "readwrite");
  const cleaned = txDone(cleanup);
  const store = cleanup.objectStore(ASSET_STORE);
  const keys = store.getAllKeys();
  keys.onsuccess = () => {
    for (const key of keys.result) {
      if (typeof key === "string" && !project.assets[key]) store.delete(key);
    }
  };
  await cleaned;

  db.close();
}

export interface RestoredProject {
  project: Project;
  urls: Record<string, string>;
  blobs: Map<string, Blob>;
}

export async function loadProject(): Promise<RestoredProject | null> {
  if (!storageAvailable()) return null;
  const db = await openDatabase();
  // Uma transação por leitura: uma transação só sobrevive enquanto tem pedidos pendentes.
  const project = await requestValue<Project>(
    db.transaction(PROJECT_STORE, "readonly").objectStore(PROJECT_STORE).get(CURRENT_KEY),
  );
  if (!project) {
    db.close();
    return null;
  }

  const urls: Record<string, string> = {};
  const blobs = new Map<string, Blob>();
  for (const assetId of Object.keys(project.assets)) {
    const blob = await requestValue<Blob>(
      db.transaction(ASSET_STORE, "readonly").objectStore(ASSET_STORE).get(assetId),
    );
    if (blob) {
      blobs.set(assetId, blob);
      urls[assetId] = URL.createObjectURL(blob);
    }
  }

  db.close();
  return { project, urls, blobs };
}

export async function clearProject(): Promise<void> {
  if (!storageAvailable()) return;
  const db = await openDatabase();
  const transaction = db.transaction([PROJECT_STORE, ASSET_STORE], "readwrite");
  transaction.objectStore(PROJECT_STORE).delete(CURRENT_KEY);
  transaction.objectStore(ASSET_STORE).clear();
  await txDone(transaction);
  db.close();
}
