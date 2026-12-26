
const {
    SlashCommandBuilder,
    EmbedBuilder,
    MessageFlags
} = require('discord.js');

const { loadCases } = require('./actionlogs.js');

const MODERATION_ACTIONS = [
    'Warn',
    'Unwarn',
    'Timeout',
    'Untimeout',
    'Kick',
    'Ban',
    'Unban',
    'Add Marks',
    'Remove Marks'
];

function getTargetId(entry) {
    return entry.target?.id || entry.targetId || null;
}

function getModeratorId(entry) {
    return entry.moderator?.id || entry.moderatorId || null;
}

function getTimestamp(entry) {
    const value = Number(entry.timestamp);
    return Number.isFinite(value) ? value : 0;
}

function formatCase(entry) {
    const targetId = getTargetId(entry);
    const moderatorId = getModeratorId(entry);

    const date = getTimestamp(entry)
        ? `<t:${Math.floor(getTimestamp(entry) / 1000)}:R>`
        : 'Unknown';

    return [
        `**${entry.id || entry.caseId || 'Case'} — ${entry.action || 'Unknown'}**`,
        `**User:** ${targetId ? `<@${targetId}>` : 'Unknown'}`,
        `**Moderator:** ${moderatorId ? `<@${moderatorId}>` : 'Unknown'}`,
        `**Reason:** ${String(entry.reason || 'No reason provided').slice(0, 500)}`,
        `**Date:** ${date}`
    ].join('\n');
}

function buildEmbed(user, records) {
    let description = `**Moderation logs for ${user.username}**\n\n`;
    let shown = 0;

    for (const entry of records) {
        const line = `${formatCase(entry)}\n\n`;

        if (description.length + line.length > 3900) {
            break;
        }

        description += line;
        shown++;
    }

    if (shown === 0) {
        description += '**No moderation logs found.**';
    }

    return new EmbedBuilder()
        .setColor(0x355E3B)
        .setTitle('Moderation Logs')
        .setDescription(description)
        .addFields(
            {
                name: 'User',
                value: `<@${user.id}>`,
                inline: true
            },
            {
                name: 'Total Logs',
                value: `**${records.length}**`,
                inline: true
            }
        )
        .setFooter({
            text: `Showing ${shown} of ${records.length} log(s) • Moderation System`
        })
        .setTimestamp();
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('modlogs')
        .setDescription('View a user’s moderation logs')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user whose moderation logs you want to view')
                .setRequired(true)
        ),

    async execute(interaction) {
        const user = interaction.options.getUser('user');

        let records;

        try {
            records = loadCases().filter(entry =>
                getTargetId(entry) === user.id &&
                MODERATION_ACTIONS.includes(entry.action) &&
                (!entry.guildId || entry.guildId === interaction.guildId)
            );
        } catch (error) {
            console.error('Modlogs command error:', error);

            return interaction.reply({
                content: '❌ Could not load moderation logs.',
                flags: MessageFlags.Ephemeral
            });
        }

        records.sort((a, b) => getTimestamp(b) - getTimestamp(a));

        return interaction.reply({
            embeds: [buildEmbed(user, records)]
        });
    }
};
