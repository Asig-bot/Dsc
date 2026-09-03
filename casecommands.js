const {
    SlashCommandBuilder,
    EmbedBuilder,
    MessageFlags
} = require('discord.js');

const {
    loadCases
} = require('./cases.js');

function getUserCases(userId) {
    return loadCases().filter(
        caseData =>
            caseData.target &&
            caseData.target.id === userId
    );
}

function getStaffCases(userId) {
    return loadCases().filter(
        caseData =>
            caseData.moderator &&
            caseData.moderator.id === userId
    );
}

function formatCase(caseData) {
    const target =
        caseData.target
            ? `<@${caseData.target.id}>`
            : '`Unknown`';

    const moderator =
        caseData.moderator
            ? `<@${caseData.moderator.id}>`
            : '`Unknown`';

    return [
        `**${caseData.id}**`,
        `**Action:** ${caseData.action}`,
        `**User:** ${target}`,
        `**Moderator:** ${moderator}`,
        `**Reason:** ${caseData.reason}`,
        `**Date:** <t:${Math.floor(
            caseData.timestamp / 1000
        )}:R>`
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

        if (
            current.length + formatted.length + 3 >
            3900
        ) {
            chunks.push(current);
            current = '';
        }

        current += `${formatted}\n\n`;
    }

    if (current) {
        chunks.push(current);
    }

    chunks.slice(0, 5).forEach((chunk, index) => {
        embed.addFields({
            name:
                chunks.length > 1
                    ? `Cases ${index + 1}`
                    : 'Cases',
            value: chunk
        });
    });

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
        const target =
            interaction.options.getUser('user');

        if (command === 'staffhistory') {
            const cases = getStaffCases(target.id)
                .sort(
                    (a, b) =>
                        b.timestamp - a.timestamp
                );

            const embed = buildCaseEmbed(
                'Staff History',
                `**Moderation actions performed by ${target.username}.**`,
                cases
            );

            embed.addFields({
                name: 'Staff Member',
                value:
                    `<@${target.id}>\n` +
                    `\`${target.id}\``
            });

            return interaction.reply({
                embeds: [embed],
                flags: MessageFlags.Ephemeral
            });
        }

        const cases = getUserCases(target.id)
            .sort(
                (a, b) =>
                    b.timestamp - a.timestamp
            );

        if (command === 'history') {
            const embed = buildCaseEmbed(
                'Moderation History',
                `**Complete moderation history for ${target.username}.**`,
                cases
            );

            embed.addFields({
                name: 'User',
                value:
                    `<@${target.id}>\n` +
                    `\`${target.id}\``
            });

            embed.addFields({
                name: 'Total Cases',
                value: `**${cases.length}**`
            });

            return interaction.reply({
                embeds: [embed],
                flags: MessageFlags.Ephemeral
            });
        }

        if (command === 'modlogs') {
            const moderationCases = cases.filter(
                caseData =>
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
                embeds: [embed],
                flags: MessageFlags.Ephemeral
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
                embeds: [embed],
                flags: MessageFlags.Ephemeral
            });
        }
    }
};