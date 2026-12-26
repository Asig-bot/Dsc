
const {
    SlashCommandBuilder,
    EmbedBuilder,
    MessageFlags
} = require('discord.js');

const { loadCases } = require('./actionlogs.js');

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
    let description = `**Moderation cases for ${user.username}**\n\n`;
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
        description += '**No cases found.**';
    }

    return new EmbedBuilder()
        .setColor(0x355E3B)
        .setTitle('Moderation Cases')
        .setDescription(description)
        .addFields({
            name: 'Total Cases',
            value: `**${records.length}**`,
            inline: true
        })
        .setFooter({
            text: `Showing ${shown} of ${records.length} case(s) • Moderation System`
        })
        .setTimestamp();
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('cases')
        .setDescription('View a user’s moderation cases')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The user whose cases you want to view')
                .setRequired(true)
        ),

    async execute(interaction) {
        const user = interaction.options.getUser('user');

        let records;

        try {
            records = loadCases().filter(entry =>
                getTargetId(entry) === user.id &&
                (!entry.guildId || entry.guildId === interaction.guildId)
            );
        } catch (error) {
            console.error('Cases command error:', error);

            return interaction.reply({
                content: '❌ Could not load moderation cases.',
                flags: MessageFlags.Ephemeral
            });
        }

        records.sort((a, b) => getTimestamp(b) - getTimestamp(a));

        const embed = buildEmbed(user, records);

        return interaction.reply({
            embeds: [embed]
        });
    }
};
