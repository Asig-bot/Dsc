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
        .setName('history')
        .setDescription('View a user\'s complete moderation history')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user')
                .setRequired(true)
        ),

    async execute(interaction) {
        if (!hasCommandPermission(interaction.member, 'history')) {
            return interaction.reply({
                content: '❌ You do not have permission to use this command.',
                flags: MessageFlags.Ephemeral
            });
        }

        const user = interaction.options.getUser('user');
        const history = loadHistory();

        const records = history
            .filter(entry => entry.targetId === user.id)
            .slice(-20)
            .reverse();

        if (!records.length) {
            return interaction.reply({
                embeds: [
                    new EmbedBuilder()
                        .setColor(0x355E3B)
                        .setTitle('Moderation History')
                        .setDescription(`**${user.username} has no recorded moderation history.**`)
                        .setFooter({ text: 'Moderation System' })
                        .setTimestamp()
                ]
            });
        }

        const description = records.map((entry, index) => {
            const date = entry.timestamp
                ? `<t:${Math.floor(entry.timestamp / 1000)}:R>`
                : '`Unknown`';

            return [
                `**${index + 1}. ${entry.action || 'Unknown'}**`,
                `**Case:** \`${entry.caseId || 'N/A'}\``,
                `**Reason:** ${entry.reason || 'No reason provided'}`,
                `**Moderator:** <@${entry.moderatorId || '0'}>`,
                `**Date:** ${date}`
            ].join('\n');
        }).join('\n\n');

        return interaction.reply({
            embeds: [
                new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle('Moderation History')
                    .setDescription(
                        `**${user.username}'s Moderation History**\n\n${description.slice(0, 4000)}`
                    )
                    .addFields({
                        name: 'Total Records',
                        value: `**${records.length}**`,
                        inline: false
                    })
                    .setFooter({ text: 'Moderation System' })
                    .setTimestamp()
            ]
        });
    }
};