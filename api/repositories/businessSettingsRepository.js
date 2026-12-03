class BusinessSettingsRepository {
    constructor(database) {
        this.database = database;
    }

    async getRequired(settingKey) {
        const [records] = await this.database.execute(`
            SELECT CAST(setting_value AS CHAR CHARACTER SET utf8mb4)
                AS setting_value
            FROM business_settings
            WHERE setting_key = ?
        `, [settingKey]);

        if (records.length !== 1) {
            throw new Error('Required business setting unavailable');
        }

        const serializedValue = records[0].setting_value;

        if (typeof serializedValue !== 'string') {
            throw new Error('Invalid business setting representation');
        }

        return JSON.parse(serializedValue);
    }
}

module.exports = BusinessSettingsRepository;
