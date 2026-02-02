// ========== App Main Logic ==========
const App = {
    state: {
        currentPage: 'favorite',
        searchTimer: null,
        favoriteData: [],
        isRefreshing: false,
        settings: { darkMode: false, redUpGreenDown: true }
    },

    // Initialize app
    init() {
        this.loadSettings();
        this.applySettings();
        this.bindEvents();
        this.loadFavorites();
        this.loadMarketIndices();
        this.registerServiceWorker();
    },

    // Load settings from storage
    loadSettings() {
        this.state.settings = Storage.getSettings();
    },

    // Apply settings (theme, colors)
    applySettings() {
        const { darkMode, redUpGreenDown } = this.state.settings;

        // Dark mode
        if (darkMode) {
            document.body.classList.add('dark');
        } else {
            document.body.classList.remove('dark');
        }

        // Color mode (red up = default, green up = remove class)
        if (redUpGreenDown) {
            document.body.classList.remove('green-up');
        } else {
            document.body.classList.add('green-up');
        }

        // Update toggles
        document.getElementById('darkModeToggle').checked = darkMode;
        document.getElementById('colorModeToggle').checked = redUpGreenDown;
    },

    // Bind all event listeners
    bindEvents() {
        // Tab navigation
        document.querySelectorAll('.tab-item').forEach(tab => {
            tab.addEventListener('click', (e) => {
                const page = e.currentTarget.dataset.page;
                this.switchPage(page);
            });
        });

        // Search input
        const searchInput = document.getElementById('searchInput');
        searchInput.addEventListener('input', (e) => {
            clearTimeout(this.state.searchTimer);
            const keyword = e.target.value.trim();

            document.getElementById('clearSearch').style.display = keyword ? 'block' : 'none';

            if (keyword.length >= 2) {
                this.state.searchTimer = setTimeout(() => {
                    this.performSearch(keyword);
                }, 300);
            } else {
                document.getElementById('searchResults').style.display = 'none';
            }
        });

        // Clear search
        document.getElementById('clearSearch').addEventListener('click', () => {
            document.getElementById('searchInput').value = '';
            document.getElementById('clearSearch').style.display = 'none';
            document.getElementById('searchResults').style.display = 'none';
        });

        // Refresh button
        document.getElementById('refreshBtn').addEventListener('click', () => {
            this.refreshData();
        });

        // Theme toggle
        document.getElementById('themeBtn').addEventListener('click', () => {
            this.toggleDarkMode();
        });

        // Settings toggles
        document.getElementById('darkModeToggle').addEventListener('change', (e) => {
            this.state.settings.darkMode = e.target.checked;
            Storage.saveSettings(this.state.settings);
            this.applySettings();
        });

        document.getElementById('colorModeToggle').addEventListener('change', (e) => {
            this.state.settings.redUpGreenDown = e.target.checked;
            Storage.saveSettings(this.state.settings);
            this.applySettings();
            this.renderFavorites(); // Re-render to update colors
        });

        // Clear favorites
        document.getElementById('clearFavoriteBtn').addEventListener('click', () => {
            if (confirm('确定要清空所有自选基金吗？')) {
                Storage.clearFavorites();
                this.loadFavorites();
            }
        });

        // Calculator
        document.getElementById('calcBtn').addEventListener('click', () => {
            this.calculateProfit();
        });

        // Pull to refresh (simple implementation)
        let startY = 0;
        document.getElementById('favoritePage').addEventListener('touchstart', (e) => {
            if (window.scrollY === 0) {
                startY = e.touches[0].pageY;
            }
        });

        document.getElementById('favoritePage').addEventListener('touchend', (e) => {
            if (window.scrollY === 0 && startY > 0) {
                const endY = e.changedTouches[0].pageY;
                if (endY - startY > 100) {
                    this.refreshData();
                }
            }
            startY = 0;
        });
    },

    // Switch page
    switchPage(pageName) {
        this.state.currentPage = pageName;

        // Update tab bar
        document.querySelectorAll('.tab-item').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.page === pageName);
        });

        // Update pages
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        document.getElementById(pageName + 'Page').classList.add('active');

        // Load calculator options if needed
        if (pageName === 'calculator') {
            this.loadCalculatorOptions();
        }
    },

    // Toggle dark mode
    toggleDarkMode() {
        this.state.settings.darkMode = !this.state.settings.darkMode;
        Storage.saveSettings(this.state.settings);
        this.applySettings();
    },

    // Perform fund search
    async performSearch(keyword) {
        this.showLoading('搜索中...');

        try {
            const results = await FundAPI.searchFunds(keyword);
            this.renderSearchResults(results);
        } catch (error) {
            console.error('Search error:', error);
            this.showToast('搜索失败，请重试');
        }

        this.hideLoading();
    },

    // Render search results
    renderSearchResults(results) {
        const container = document.getElementById('searchResults');

        if (results.length === 0) {
            container.innerHTML = '<div class="empty-state"><p>未找到相关基金</p></div>';
        } else {
            container.innerHTML = results.map(fund => `
                <div class="search-result-item" data-code="${fund.code}">
                    <div>
                        <div class="result-fund-code">${fund.code}</div>
                        <div class="result-fund-name">${fund.name}</div>
                    </div>
                    <button class="add-fund-btn" data-code="${fund.code}" data-name="${fund.name}" data-type="${fund.type}">
                        ${Storage.isFavorite(fund.code) ? '已添加' : '添加'}
                    </button>
                </div>
            `).join('');

            // Bind add button events
            container.querySelectorAll('.add-fund-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const code = btn.dataset.code;
                    const name = btn.dataset.name;
                    const type = btn.dataset.type;

                    if (Storage.isFavorite(code)) {
                        // Already added, show message
                        this.showToast('已在自选中');
                    } else {
                        if (Storage.addFavorite({ code, name, type })) {
                            btn.textContent = '已添加';
                            this.loadFavorites();
                            this.showToast('已添加到自选');
                        }
                    }
                });
            });
        }

        container.style.display = 'block';
    },

    // Load favorite funds
    async loadFavorites() {
        const favorites = Storage.getFavorites();

        if (favorites.length === 0) {
            document.getElementById('favoriteList').innerHTML = `
                <div class="empty-state">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
                        <path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>
                    </svg>
                    <p>暂无自选基金</p>
                    <p class="hint">点击上方搜索添加</p>
                </div>
            `;
            document.getElementById('updateTime').textContent = '';
            return;
        }

        this.showLoading('加载中...');

        try {
            const codes = favorites.map(f => f.code);
            const estimates = await FundAPI.getBatchEstimates(codes);

            // Combine favorite info with estimate data
            this.state.favoriteData = favorites.map(fav => {
                const estimate = estimates.find(e => e.code === fav.code) || {};
                return {
                    ...fav,
                    ...estimate
                };
            });

            this.renderFavorites();

            // Update time
            const now = new Date();
            document.getElementById('updateTime').textContent =
                `更新于 ${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
        } catch (error) {
            console.error('Load favorites error:', error);
            this.showToast('加载失败，请重试');
        }

        this.hideLoading();
    },

    // Render favorite funds list
    renderFavorites() {
        const data = this.state.favoriteData;

        if (data.length === 0) {
            this.loadFavorites(); // Reload
            return;
        }

        const list = document.getElementById('favoriteList');
        list.innerHTML = data.map(fund => {
            const changeRate = parseFloat(fund.changeRate);
            const isUp = changeRate > 0;
            const isDown = changeRate < 0;
            const sign = changeRate > 0 ? '+' : '';

            return `
                <div class="fund-card ${isUp ? 'up' : isDown ? 'down' : ''}">
                    <div class="fund-header">
                        <div class="fund-info">
                            <h3>${fund.name}</h3>
                            <div class="fund-code">${fund.code} · ${fund.type}</div>
                        </div>
                        <button class="remove-fund-btn" data-code="${fund.code}">删除</button>
                    </div>
                    <div class="fund-values">
                        <div class="fund-value">
                            <div class="value">${fund.estimateValue}</div>
                            <div class="sub-value">估值: ${fund.updateTime}</div>
                        </div>
                        <div class="fund-change">
                            <div class="value">${sign}${fund.changeRate}%</div>
                            <div class="sub-value">${sign}${fund.change}</div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        // Bind remove button events
        list.querySelectorAll('.remove-fund-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const code = btn.dataset.code;
                if (confirm('确定要删除这个基金吗？')) {
                    Storage.removeFavorite(code);
                    Storage.clearCache(code);
                    this.loadFavorites();
                }
            });
        });
    },

    // Load market indices
    async loadMarketIndices() {
        try {
            const indices = await FundAPI.getMarketIndices();

            const renderIndex = (indexKey, data) => {
                const card = document.querySelector(`.overview-card[data-index="${indexKey}"]`);
                if (!card) return;

                const priceEl = card.querySelector('.price');
                const changeEl = card.querySelector('.change');
                const changeRateEl = card.querySelector('.change-rate');

                if (!data || data.price === 0) {
                    priceEl.textContent = '--';
                    changeEl.textContent = '--';
                    changeRateEl.textContent = '--';
                    card.classList.remove('up', 'down');
                    return;
                }

                const changeRate = parseFloat(data.changeRate);
                const isUp = changeRate > 0;
                const isDown = changeRate < 0;
                const sign = isUp ? '+' : '';

                priceEl.textContent = data.price.toFixed(2);
                changeEl.textContent = `${sign}${data.change.toFixed(2)}`;
                changeRateEl.textContent = `${sign}${changeRate.toFixed(2)}%`;

                card.classList.remove('up', 'down');
                if (isUp) card.classList.add('up');
                if (isDown) card.classList.add('down');
            };

            renderIndex('sh', indices.sh);
            renderIndex('sz', indices.sz);
            renderIndex('cy', indices.cy);
        } catch (error) {
            console.error('Market indices error:', error);
        }
    },

    // Refresh all data
    async refreshData() {
        if (this.state.isRefreshing) return;
        this.state.isRefreshing = true;

        Storage.clearCache();
        await this.loadFavorites();
        await this.loadMarketIndices();

        this.state.isRefreshing = false;
        this.showToast('刷新成功');
    },

    // Load calculator fund options
    loadCalculatorOptions() {
        const favorites = Storage.getFavorites();
        const select = document.getElementById('calcFundSelect');

        select.innerHTML = '<option value="">请选择基金</option>' +
            favorites.map(f => `<option value="${f.code}">${f.code} - ${f.name}</option>`).join('');
    },

    // Calculate profit
    async calculateProfit() {
        const code = document.getElementById('calcFundSelect').value;
        const shares = parseFloat(document.getElementById('calcShares').value);
        const cost = parseFloat(document.getElementById('calcCost').value);

        if (!code || !shares || !cost) {
            this.showToast('请填写完整信息');
            return;
        }

        this.showLoading('计算中...');

        try {
            const estimate = await FundAPI.getFundEstimate(code);
            const currentValue = parseFloat(estimate.estimateValue) || cost;
            const currentAmount = shares * currentValue;
            const costAmount = shares * cost;
            const profit = currentAmount - costAmount;
            const profitRate = ((currentValue - cost) / cost * 100);

            const sign = profit > 0 ? '+' : '';

            document.getElementById('resultValue').textContent = estimate.estimateValue;
            document.getElementById('resultValue').className = 'result-value ' +
                (profit > 0 ? 'text-up' : profit < 0 ? 'text-down' : '');

            document.getElementById('resultAmount').textContent = currentAmount.toFixed(2);
            document.getElementById('resultCost').textContent = costAmount.toFixed(2);
            document.getElementById('resultProfit').textContent = `${sign}${profit.toFixed(2)}`;
            document.getElementById('resultProfit').className = profit > 0 ? 'text-up' : profit < 0 ? 'text-down' : '';
            document.getElementById('resultRate').textContent = `${sign}${profitRate.toFixed(2)}%`;
            document.getElementById('resultRate').className = profit > 0 ? 'text-up' : profit < 0 ? 'text-down' : '';

            document.getElementById('calcResult').style.display = 'block';
        } catch (error) {
            console.error('Calculate error:', error);
            this.showToast('计算失败，请重试');
        }

        this.hideLoading();
    },

    // Show loading toast
    showLoading(text = '加载中...') {
        const toast = document.getElementById('loadingToast');
        document.getElementById('loadingText').textContent = text;
        toast.style.display = 'block';
    },

    // Hide loading toast
    hideLoading() {
        document.getElementById('loadingToast').style.display = 'none';
    },

    // Show toast message
    showToast(message) {
        const toast = document.getElementById('loadingToast');
        toast.innerHTML = `<span>${message}</span>`;
        toast.style.display = 'block';

        setTimeout(() => {
            toast.style.display = 'none';
            // Reset to default loading content
            toast.innerHTML = `
                <div class="toast-content">
                    <div class="spinner"></div>
                    <span id="loadingText">加载中...</span>
                </div>
            `;
        }, 2000);
    },

    // Register Service Worker for PWA
    registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('sw.js')
                .then(reg => {
                    console.log('SW registered:', reg);
                })
                .catch(err => {
                    console.log('SW registration failed:', err);
                });
        }
    }
};

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});

// Listen for online/offline events
window.addEventListener('online', () => {
    App.showToast('网络已连接');
});

window.addEventListener('offline', () => {
    App.showToast('网络已断开');
});
