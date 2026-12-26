
const {
    SlashCommandBuilder,
    EmbedBuilder,
    MessageFlags
} = require('discord.js');

const {
    loadCases
} = require('./actionlogs.js');

function getTargetId(caseData) {
    return caseData.target?.id || caseData.targetId || null;
}

function getModeratorId(caseData) {
    return caseData.moderator?.id || caseData.moderatorId || null;
}

function getTimestamp(caseData) {
    const timestamp = Number(caseData.timestamp);

    if (Number.isFinite(timestamp)) {
        return timestamp;
    }

    const parsed = Date.parse(caseData.timestamp);
    return Number.isFinite(parsed) ? parsed : 0;
}

function getGuildCases() {
    return loadCases().filter(
        caseData =>
            !caseData.guildId ||
            caseData.guildId === interactionGuildId
    );
}

// Retrieves cases for a specific user.
function getUserCases(cases, userId) {
    return cases.filter(
        caseData => getTargetId(caseData) === userId
    );
}

// Retrieves actions performed by a staff member.
function getStaffCases(cases, userId) {
    return cases.filter(
        caseData => getModeratorId(caseData) === userId
    );
}

function formatCase(caseData) {
    const targetId = getTargetId(caseData);
    const moderatorId = getModeratorId(caseData);
    const timestamp = getTimestamp(caseData);

    const target = targetId
        ? `<@${targetId}>`
        : '`Unknown`';

    const moderator = moderatorId
        ? `<@${moderatorId}>`
        : '`Unknown`';

    return [
        `**${caseData.id || caseData.caseId || 'Unknown Case'}**`,
        `**Action:** ${caseData.action || 'Unknown'}`,
        `**User:** ${target}`,
        `**Moderator:** ${moderator}`,
        `**Reason:** ${String(caseData.reason || 'No reason provided').slice(0, 500)}`,
        `**Date:** ${timestamp ? `<t:${Math.floor(timestamp / 1000)}:R>` : '`Unknown`'}`
    ].join('\n');
}

function buildCaseEmbed(title, description, cases) {
    const embed = new EmbedBuilder()
        .setColor(0x355E3B)
        .setTitle(title)
        .setDescription(description)
        .setFooter({
            text: 'Moderation System'
        })
        .setTimestamp();

    if (cases.length === 0) {
        embed.addFields({
            name: 'Results',
            value: '**No cases found.**'
        });

        return embed;
    }

    const chunks = [];
    let current = '';

    for (const caseData of cases) {
        const formatted = formatCase(caseData);

        if (current && current.length + formatted.length + 2 > 3900) {
            chunks.push(current);
            current = '';
        }

        current += `${formatted}\n\n`;
    }

    if (current) {
        chunks.push(current);
    }

    const displayedChunks = chunks.slice(0, 5);

    displayedChunks.forEach((chunk, index) => {
        embed.addFields({
            name: chunks.length > 1
                ? `Cases ${index + 1}`
                : 'Cases',
            value: chunk.trim()
        });
    });

    if (chunks.length > 5) {
        embed.addFields({
            name: 'Additional Cases',
            value: `${cases.length - displayedChunks.reduce((total, _, index) => {
                return total + Math.max(
                    1,
                    Math.floor(3900 / 200)
                );
            }, 0)} additional cases may not be displayed.`
        });
    }

    return embed;
}

module.exports = {
    data: [
        new SlashCommandBuilder()
            .setName('history')
            .setDescription('View a user\'s complete moderation history')
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription('The user')
                    .setRequired(true)
            ),

        new SlashCommandBuilder()
            .setName('modlogs')
            .setDescription('View a user\'s moderation logs')
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription('The user')
                    .setRequired(true)
            ),

        new SlashCommandBuilder()
            .setName('cases')
            .setDescription('View a user\'s moderation cases')
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription('The user')
                    .setRequired(true)
            ),

        new SlashCommandBuilder()
            .setName('staffhistory')
            .setDescription('View moderation actions performed by a staff member')
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription('The staff member')
                    .setRequired(true)
            )
    ],

    async execute(interaction) {
        const command = interaction.commandName;
        const target = interaction.options.getUser('user');

        let allCases;

        try {
            allCases = loadCases().filter(
                caseData =>
                    !caseData.guildId ||
                    caseData.guildId === interaction.guildId
            );
        } catch (error) {
            console.error('Could not load moderation cases:', error);

            return interaction.reply({
                content: 'There was an error loading moderation cases.',
                flags: MessageFlags.Ephemeral
            });
        }

        if (command === 'staffhistory') {
            const cases = getStaffCases(allCases, target.id)
                .sort((a, b) => getTimestamp(b) - getTimestamp(a));

            const embed = buildCaseEmbed(
                'Staff History',
                `**Moderation actions performed by ${target.username}.**`,
                cases
            );

            embed.addFields({
                name: 'Staff Member',
                value: `<@${target.id}>\n\`${target.id}\``
            });

            return interaction.reply({
                embeds: [embed]
            });
        }

        const cases = getUserCases(allCases, target.id)
            .sort((a, b) => getTimestamp(b) - getTimestamp(a));

        if (command === 'history') {
            const embed = buildCaseEmbed(
                'Moderation History',
                `**Complete moderation history for ${target.username}.**`,
                cases
            );

            embed.addFields(
                {
                    name: 'User',
                    value: `<@${target.id}>\n\`${target.id}\``
                },
                {
                    name: 'Total Cases',
                    value: `**${cases.length}**`
                }
            );

            return interaction.reply({
                embeds: [embed]
            });
        }

        if (command === 'modlogs') {
            const moderationCases = cases.filter(caseData =>
                [
                    'Warn',
                    'Unwarn',
                    'Timeout',
                    'Untimeout',
                    'Kick',
                    'Ban',
                    'Unban',
                    'Add Marks',
                    'Remove Marks'
                ].includes(caseData.action)
            );

            const embed = buildCaseEmbed(
                'Moderation Logs',
                `**Moderation actions recorded for ${target.username}.**`,
                moderationCases
            );

            embed.addFields({
                name: 'User ID',
                value: `\`${target.id}\``
            });

            return interaction.reply({
                embeds: [embed]
            });
        }

        if (command === 'cases') {
            const embed = buildCaseEmbed(
                'Cases',
                `**Cases associated with ${target.username}.**`,
                cases
            );

            embed.addFields({
                name: 'User ID',
                value: `\`${target.id}\``
            });

            return interaction.reply({
                embeds: [embed]
            });
        }
    }
};
