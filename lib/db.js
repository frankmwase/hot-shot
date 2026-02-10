// Minimal IndexedDB wrapper
async function initDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('ScreenshotRecorderDB', 1);

        request.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains('screenshots')) {
                db.createObjectStore('screenshots', { keyPath: 'id', autoIncrement: true });
            }
        };

        request.onsuccess = () => {
            const db = request.result;
            resolve({
                add: (storeName, data) => {
                    return new Promise((res, rej) => {
                        const tx = db.transaction(storeName, 'readwrite');
                        const store = tx.objectStore(storeName);
                        const req = store.add(data);
                        req.onsuccess = () => res(req.result);
                        req.onerror = () => rej(req.error);
                    });
                },
                getAll: (storeName) => {
                    return new Promise((res, rej) => {
                        const tx = db.transaction(storeName, 'readonly');
                        const store = tx.objectStore(storeName);
                        const req = store.getAll();
                        req.onsuccess = () => res(req.result);
                        req.onerror = () => rej(req.error);
                    });
                },
                clear: (storeName) => {
                    return new Promise((res, rej) => {
                        const tx = db.transaction(storeName, 'readwrite');
                        const store = tx.objectStore(storeName);
                        const req = store.clear();
                        req.onsuccess = () => res();
                        req.onerror = () => rej(req.error);
                    });
                }
            });
        };

        request.onerror = () => reject(request.error);
    });
}
