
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

    const date = getTimestamp(entry)
        ? `<t:${Math.floor(getTimestamp(entry) / 1000)}:F>`
        : 'Unknown';

    return [
        `**${entry.id || entry.caseId || 'Case'} — ${entry.action || 'Unknown'}**`,
        `**User:** ${targetId ? `<@${targetId}>` : 'Unknown'}`,
        `**Reason:** ${String(entry.reason || 'No reason provided').slice(0, 500)}`,
        `**Date:** ${date}`
    ].join('\n');
}

function buildEmbed(staffMember, records) {
    let description =
        `**Moderation actions performed by ${staffMember.username}**\n\n`;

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
        description += '**No staff actions found.**';
    }

    return new EmbedBuilder()
        .setColor(0x355E3B)
        .setTitle('Staff History')
        .setDescription(description)
        .addFields(
            {
                name: 'Staff Member',
                value: `<@${staffMember.id}>`,
                inline: true
            },
            {
                name: 'Total Actions',
                value: `**${records.length}**`,
                inline: true
            }
        )
        .setFooter({
            text: `Showing ${shown} of ${records.length} action(s) • Moderation System`
        })
        .setTimestamp();
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('staffhistory')
        .setDescription('View moderation actions performed by a staff member')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The staff member')
                .setRequired(true)
        ),

    async execute(interaction) {
        const staffMember = interaction.options.getUser('user');

        let records;

        try {
            records = loadCases().filter(entry =>
                getModeratorId(entry) === staffMember.id &&
                (!entry.guildId || entry.guildId === interaction.guildId)
            );
        } catch (error) {
            console.error('Staffhistory command error:', error);

            return interaction.reply({
                content: '❌ Could not load staff history.',
                flags: MessageFlags.Ephemeral
            });
        }

        records.sort((a, b) => getTimestamp(b) - getTimestamp(a));

        return interaction.reply({
            embeds: [buildEmbed(staffMember, records)]
        });
    }
};
