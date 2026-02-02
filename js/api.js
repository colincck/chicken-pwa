// ========== Fund API Manager (Optimized) ==========
const FundAPI = {
    // Base URLs - 使用更快的移动端接口
    SEARCH_API: 'https://api.fund.eastmoney.com/f10/lsjz',
    QUOTE_API: 'https://fundgz.1234567.com.cn/js',
    EASTMONEY_API: 'https://push2.eastmoney.com/api/qt/cl/get',
    FUND_INFO_API: 'https://fund.eastmoney.com',

    // 请求超时时间（毫秒）
    TIMEOUT: 5000,

    // 带超时的fetch
    async fetchWithTimeout(url, options = {}) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.TIMEOUT);

        try {
            const response = await fetch(url, {
                ...options,
                signal: controller.signal
            });
            clearTimeout(timeoutId);
            return response;
        } catch (error) {
            clearTimeout(timeoutId);
            if (error.name === 'AbortError') {
                throw new Error('Request timeout');
            }
            throw error;
        }
    },

    // JSONP请求（绕过CORS）
    fetchJSONP(url, callbackName = 'callback') {
        return new Promise((resolve, reject) => {
            const timeoutId = setTimeout(() => {
                cleanup();
                reject(new Error('JSONP timeout'));
            }, this.TIMEOUT);

            // 创建全局回调函数
            const callback = (data) => {
                cleanup();
                resolve(data);
            };

            const cleanup = () => {
                clearTimeout(timeoutId);
                delete window[callbackName];
                if (script.parentNode) {
                    script.parentNode.removeChild(script);
                }
            };

            window[callbackName] = callback;

            const script = document.createElement('script');
            script.src = url.includes('callback=') ? url : `${url}${url.includes('?') ? '&' : '?'}callback=${callbackName}`;
            script.onerror = () => {
                cleanup();
                reject(new Error('JSONP error'));
            };
            document.head.appendChild(script);
        });
    },

    // 搜索基金 - 使用天天基金搜索接口（用script标签绕过CORS）
    async searchFunds(keyword) {
        if (!keyword || keyword.length < 2) {
            return [];
        }

        try {
            // 检查是否已经加载过基金数据
            if (window.__fundCodeData) {
                return this.filterFunds(window.__fundCodeData, keyword);
            }

            // 使用script标签加载基金数据（绕过CORS）
            const url = `https://fund.eastmoney.com/js/fundcode_search.js`;

            const data = await new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = url;

                script.onload = () => {
                    // 数据加载后会存到全局变量 r 中
                    if (window.r && window.r.length > 0) {
                        // 缓存数据
                        window.__fundCodeData = window.r;
                        document.head.removeChild(script);
                        resolve(window.r);
                    } else {
                        reject(new Error('No data found'));
                    }
                };

                script.onerror = () => {
                    if (script.parentNode) {
                        document.head.removeChild(script);
                    }
                    reject(new Error('Script load failed'));
                };

                document.head.appendChild(script);
            });

            return this.filterFunds(data, keyword);
        } catch (error) {
            console.error('Search error:', error);
            return this.getMockFunds(keyword);
        }
    },

    // 筛选基金数据
    filterFunds(data, keyword) {
        if (!data || data.length === 0) {
            return [];
        }

        const results = data.filter(item =>
            item[0].includes(keyword) ||
            item[2].toLowerCase().includes(keyword.toLowerCase())
        ).slice(0, 10);

        return results.map(item => ({
            code: item[0],
            name: item[2],
            type: item[3] || '混合型'
        }));
    },

    // 获取基金类型
    getFundType(typeCode) {
        const types = {
            '001': '股票型',
            '002': '混合型',
            '003': '债券型',
            '004': '指数型',
            '005': 'QDII',
            '006': 'LOF',
            '007': 'FOF',
            '008': 'ETF'
        };
        return types[typeCode] || '混合型';
    },

    // 获取基金实时估值 - 使用JSONP（最快）
    async getFundEstimate(code) {
        // 检查缓存
        const cached = Storage.getCache(code);
        if (cached) {
            return cached;
        }

        try {
            // 使用JSONP直接获取（绕过CORS，速度最快）
            const url = `${this.QUOTE_API}/${code}.js?rt=${Date.now()}`;
            const data = await this.fetchJSONP(url, 'jsonpgz');

            if (data && data.fundcode) {
                const result = this.parseEstimateData(data);
                Storage.setCache(code, result);
                return result;
            }
        } catch (error) {
            console.error('Estimate API error:', error);
        }

        // 失败时返回基础信息
        return {
            code: code,
            name: '基金',
            estimateValue: '--',
            lastNetValue: '--',
            change: '--',
            changeRate: '--',
            updateTime: '--',
            isEstimate: false,
            error: '暂无实时估值'
        };
    },

    // 解析估值数据
    parseEstimateData(data) {
        const gsz = parseFloat(data.gsz);
        const lastNet = parseFloat(data.dwjz);

        if (isNaN(gsz) || isNaN(lastNet)) {
            throw new Error('Invalid data');
        }

        const change = gsz - lastNet;
        const changeRate = (gsz - lastNet) / lastNet * 100;

        return {
            code: data.fundcode,
            name: data.name,
            estimateValue: gsz.toFixed(4),
            lastNetValue: lastNet.toFixed(4),
            change: change.toFixed(4),
            changeRate: changeRate.toFixed(2),
            updateTime: data.gztime,
            isEstimate: true
        };
    },

    // 批量获取基金估值 - 控制并发数量
    async getBatchEstimates(codes) {
        if (!codes || codes.length === 0) {
            return [];
        }

        // 分批处理，每批5个（避免过多并发）
        const batchSize = 5;
        const results = [];

        for (let i = 0; i < codes.length; i += batchSize) {
            const batch = codes.slice(i, i + batchSize);
            const batchResults = await Promise.all(
                batch.map(code => this.getFundEstimate(code).catch(e => ({
                    code,
                    error: e.message,
                    estimateValue: '--',
                    changeRate: '--'
                })))
            );
            results.push(...batchResults);
        }

        return results;
    },

    // 获取市场指数 - 分别请求上证和其他指数
    async getMarketIndices() {
        try {
            // 分别获取上证指数（用不同接口）
            const [shData, otherData] = await Promise.all([
                // 上证指数使用实时行情接口
                fetch('https://push2.eastmoney.com/api/qt/stock/get?secid=1.000001&fields=f43,f44,f45,f46,f60,f162').then(r => r.json()).catch(() => null),
                // 深证成指和创业板
                fetch('https://push2his.eastmoney.com/api/qt/ulist.np/get?fltt=2&fields=f2,f3,f4,f12,f14&secids=0.399001,0.399006').then(r => r.json()).catch(() => null)
            ]);

            const result = { sh: null, sz: null, cy: null };

            // 解析上证指数
            if (shData && shData.data) {
                const d = shData.data;
                const price = (d.f43 || 0) / 100; // 当前价
                const lastPrice = (d.f60 || 0) / 100; // 昨收价
                const change = price - lastPrice; // 涨跌额
                const changeRate = lastPrice > 0 ? (change / lastPrice * 100) : 0; // 涨跌幅
                result.sh = {
                    name: '上证指数',
                    price: price,
                    change: change,
                    changeRate: changeRate
                };
            }

            // 解析深证成指和创业板
            if (otherData && otherData.data && otherData.data.diff) {
                otherData.data.diff.forEach(item => {
                    const info = {
                        name: item.f14 || '',
                        price: item.f2 || 0,
                        change: item.f4 || 0,
                        changeRate: item.f3 || 0
                    };

                    if (item.f12 === '399001') {
                        result.sz = info;
                    } else if (item.f12 === '399006') {
                        result.cy = info;
                    }
                });
            }

            return result;
        } catch (error) {
            console.error('Market indices error:', error);
            return {
                sh: { name: '上证指数', price: 0, change: 0, changeRate: 0 },
                sz: { name: '深证成指', price: 0, change: 0, changeRate: 0 },
                cy: { name: '创业板指', price: 0, change: 0, changeRate: 0 }
            };
        }
    },

    // Mock数据（演示用）
    getMockFunds(keyword) {
        const mockFunds = [
            { code: '000001', name: '华夏成长混合', type: '混合型' },
            { code: '110022', name: '易方达消费行业股票', type: '股票型' },
            { code: '163402', name: '兴全趋势投资混合', type: '混合型' },
            { code: '000961', name: '天弘沪深300ETF联接', type: '指数型' },
            { code: '161725', name: '招商中证白酒指数', type: '指数型' },
            { code: '519732', name: '交银定期支付双息平衡', type: '混合型' },
            { code: '001618', name: '天弘中证电子ETF联接', type: '指数型' },
            { code: '002791', name: '东方红睿华沪港深', type: '混合型' },
            { code: '161005', name: '富国天惠成长混合', type: '混合型' },
            { code: '110011', name: '易方达中小盘混合', type: '混合型' }
        ];

        if (!keyword) return mockFunds;

        return mockFunds.filter(f =>
            f.code.includes(keyword) ||
            f.name.toLowerCase().includes(keyword.toLowerCase())
        );
    }
};
