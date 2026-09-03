const {
    SlashCommandBuilder,
    EmbedBuilder,
    MessageFlags
} = require('discord.js');

const fs = require('fs');
const path = require('path');
const {
    hasCommandPermission
} = require('./permissions.js');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const HISTORY_FILE = path.join(DATA_DIR, 'moderation-history.json');

function loadHistory() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    if (!fs.existsSync(HISTORY_FILE)) {
        fs.writeFileSync(HISTORY_FILE, '[]', 'utf8');
        return [];
    }

    try {
        const data = fs.readFileSync(HISTORY_FILE, 'utf8');
        return data.trim() ? JSON.parse(data) : [];
    } catch {
        return [];
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('modlogs')
        .setDescription('View moderation logs for a user')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user')
                .setRequired(true)
        ),

    async execute(interaction) {
        if (!hasCommandPermission(interaction.member, 'modlogs')) {
            return interaction.reply({
                content: '❌ You do not have permission to use this command.',
                flags: MessageFlags.Ephemeral
            });
        }

        const user = interaction.options.getUser('user');
        const history = loadHistory();

        const records = history
            .filter(entry => entry.targetId === user.id)
            .slice(-25)
            .reverse();

        if (!records.length) {
            return interaction.reply({
                content: `❌ No moderation logs were found for **${user.username}**.`,
                flags: MessageFlags.Ephemeral
            });
        }

        const lines = records.map(entry => {
            const timestamp = entry.timestamp
                ? `<t:${Math.floor(entry.timestamp / 1000)}:f>`
                : 'Unknown';

            return [
                `**${entry.action || 'Unknown'}**`,
                `Case: \`${entry.caseId || 'N/A'}\``,
                `Moderator: <@${entry.moderatorId || '0'}>`,
                `Reason: ${entry.reason || 'No reason provided'}`,
                `Date: ${timestamp}`
            ].join('\n');
        });

        return interaction.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle('Moderation Logs')
                    .setDescription(
                        `**Logs for ${user.username}**\n\n${lines.join('\n\n').slice(0, 4000)}`
                    )
                    .setFooter({ text: 'Moderation System' })
                    .setTimestamp()
            ]
        });
    }
};