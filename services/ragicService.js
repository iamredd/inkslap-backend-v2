const axios = require('axios');

/**
 * Ragic 整合服務類
 * 負責處理與 Ragic API 的所有通訊，支援動態欄位映射與異步同步邏輯。
 */
class RagicService {
    constructor() {
        this.baseUrl = 'https://ap5.ragic.com';
        this.apiKey = process.env.RAGIC_API_KEY;
    }

    /**
     * 同步單筆資料到 Ragic
     * @param {string} sheetPath 表單路徑 (e.g., /my-app/procurement/1)
     * @param {Object} data 本地資料物件
     * @param {Object} mapping 欄位映射表 (LocalKey -> RagicFieldID)
     */
    async syncRecord(sheetPath, data, mapping) {
        if (!this.apiKey) {
            console.error('[Ragic] 尚未設定 API Key');
            return;
        }

        const ragicData = {};
        Object.keys(mapping).forEach(key => {
            if (data[key] !== undefined) {
                ragicData[mapping[key]] = data[key];
            }
        });

        const url = `${this.baseUrl}${sheetPath}`;
        try {
            const response = await axios.post(url, ragicData, {
                headers: { 'Authorization': `Basic ${Buffer.from(this.apiKey + ':api').toString('base64')}` }
            });
            console.log(`[Ragic] 成功同步資料到 ${sheetPath}:`, response.data);
            return response.data;
        } catch (error) {
            console.error(`[Ragic] 同步失敗:`, error.response?.data || error.message);
            throw error;
        }
    }
}

module.exports = new RagicService();
