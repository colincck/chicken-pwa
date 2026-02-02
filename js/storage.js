// ========== Local Storage Manager ==========
const Storage = {
    // Keys
    KEYS: {
        FAVORITES: 'fund_favorites',
        SETTINGS: 'fund_settings',
        CACHE: 'fund_cache',
        CACHE_TIME: 'fund_cache_time'
    },

    // Get favorite funds
    getFavorites() {
        try {
            const data = localStorage.getItem(this.KEYS.FAVORITES);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('Error reading favorites:', e);
            return [];
        }
    },

    // Add fund to favorites
    addFavorite(fund) {
        const favorites = this.getFavorites();
        const exists = favorites.find(f => f.code === fund.code);
        if (!exists) {
            favorites.push({
                code: fund.code,
                name: fund.name,
                type: fund.type || '混合型',
                addedAt: Date.now()
            });
            localStorage.setItem(this.KEYS.FAVORITES, JSON.stringify(favorites));
            return true;
        }
        return false;
    },

    // Remove fund from favorites
    removeFavorite(code) {
        const favorites = this.getFavorites();
        const filtered = favorites.filter(f => f.code !== code);
        localStorage.setItem(this.KEYS.FAVORITES, JSON.stringify(filtered));
        return filtered.length < favorites.length;
    },

    // Check if fund is in favorites
    isFavorite(code) {
        const favorites = this.getFavorites();
        return favorites.some(f => f.code === code);
    },

    // Clear all favorites
    clearFavorites() {
        localStorage.removeItem(this.KEYS.FAVORITES);
    },

    // Get settings
    getSettings() {
        try {
            const data = localStorage.getItem(this.KEYS.SETTINGS);
            return data ? JSON.parse(data) : {
                darkMode: false,
                redUpGreenDown: true
            };
        } catch (e) {
            return { darkMode: false, redUpGreenDown: true };
        }
    },

    // Save settings
    saveSettings(settings) {
        localStorage.setItem(this.KEYS.SETTINGS, JSON.stringify(settings));
    },

    // Get cached fund data
    getCache(code) {
        try {
            const cache = localStorage.getItem(this.KEYS.CACHE);
            const cacheTime = localStorage.getItem(this.KEYS.CACHE_TIME);
            if (cache && cacheTime) {
                const data = JSON.parse(cache);
                const time = parseInt(cacheTime);
                // Cache expires after 5 minutes
                if (Date.now() - time < 5 * 60 * 1000) {
                    return data[code] || null;
                }
            }
            return null;
        } catch (e) {
            return null;
        }
    },

    // Set cache for fund data
    setCache(code, data) {
        try {
            let cache = {};
            const cacheStr = localStorage.getItem(this.KEYS.CACHE);
            if (cacheStr) {
                cache = JSON.parse(cacheStr);
            }
            cache[code] = data;
            localStorage.setItem(this.KEYS.CACHE, JSON.stringify(cache));
            localStorage.setItem(this.KEYS.CACHE_TIME, Date.now().toString());
        } catch (e) {
            console.error('Error caching data:', e);
        }
    },

    // Clear cache
    clearCache() {
        localStorage.removeItem(this.KEYS.CACHE);
        localStorage.removeItem(this.KEYS.CACHE_TIME);
    }
};
