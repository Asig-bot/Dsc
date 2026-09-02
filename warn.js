const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { sendActionLog } = require('./actionlogs.js');

const DATA_DIR = process.env.RAILWAY_ENVIRONMENT
    ? '/app/data'
    : path.join(__dirname, 'data');

const WARNINGS_FILE = path.join(DATA_DIR, 'warnings.json');

function loadWarnings() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    if (!fs.existsSync(WARNINGS_FILE)) {
        fs.writeFileSync(WARNINGS_FILE, '{}');
    }

    return JSON.parse(
        fs.readFileSync(WARNINGS_FILE, 'utf8')
    );
}

function saveWarnings(warnings) {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    fs.writeFileSync(
        WARNINGS_FILE,
        JSON.stringify(warnings, null, 2)
    );
}

function getWarnings(warnings, userId) {
    if (!warnings[userId]) {
        warnings[userId] = [];
    }

    return warnings[userId];
}

function createWarningId() {
    return `WARN-${Date.now()}`;
}

module.exports = {
    data: [
        new SlashCommandBuilder()
            .setName('warn')
            .setDescription('Warn a user')
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription('The user to warn')
                    .setRequired(true)
            )
            .addStringOption(option =>
                option
                    .setName('reason')
                    .setDescription('Reason for the warning')
                    .setRequired(true)
            ),

        new SlashCommandBuilder()
            .setName('unwarn')
            .setDescription('Remove a warning from a user')
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription('The user')
                    .setRequired(true)
            )
            .addStringOption(option =>
                option
                    .setName('reason')
                    .setDescription('Reason for removing the warning')
                    .setRequired(true)
            ),

        new SlashCommandBuilder()
            .setName('viewwarns')
            .setDescription('View a user\'s warnings')
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription('The user')
                    .setRequired(true)
            )
    ],

    async execute(interaction) {
        const command = interaction.commandName;
        const target = interaction.options.getUser('user');

        const warnings = loadWarnings();
        const userWarnings = getWarnings(warnings, target.id);

        // =========================
        // WARN
        // =========================

        if (command === 'warn') {
            const reason = interaction.options.getString('reason');

            const warning = {
                id: createWarningId(),
                reason: reason,
                moderatorId: interaction.user.id,
                moderatorUsername: interaction.user.username,
                timestamp: Date.now()
            };

            userWarnings.push(warning);

            saveWarnings(warnings);

            const warningNumber = userWarnings.length;

            const embed = new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle('Warning Issued')
                .setDescription(
                    `**A warning has been issued to this user.**`
                )
                .addFields(
                    {
                        name: 'User',
                        value:
                            `<@${target.id}>\n` +
                            `\`${target.username}\``,
                        inline: false
                    },
                    {
                        name: 'Warning',
                        value: `**#${warningNumber}**`,
                        inline: false
                    },
                    {
                        name: 'Reason',
                        value: `> ${reason}`,
                        inline: false
                    },
                    {
                        name: 'Moderator',
                        value:
                            `<@${interaction.user.id}>\n` +
                            `\`${interaction.user.username}\``,
                        inline: false
                    }
                )
                .setFooter({
                    text: 'Moderation System'
                })
                .setTimestamp();

            await interaction.reply({
                embeds: [embed]
            });

            // DM user
            try {
                const dmEmbed = new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle('Warning Issued')
                    .setDescription(
                        `**A moderation action has been taken against your account in ${interaction.guild.name}.**`
                    )
                    .addFields(
                        {
                            name: 'Action',
                            value: '**Warning**',
                            inline: false
                        },
                        {
                            name: 'Warning Number',
                            value: `**#${warningNumber}**`,
                            inline: false
                        },
                        {
                            name: 'Reason',
                            value: `> ${reason}`,
                            inline: false
                        },
                        {
                            name: 'Moderator',
                            value:
                                `<@${interaction.user.id}>\n` +
                                `\`${interaction.user.username}\``,
                            inline: false
                        }
                    )
                    .setFooter({
                        text: 'Moderation System'
                    })
                    .setTimestamp();

                await target.send({
                    embeds: [dmEmbed]
                });
            } catch (error) {
                console.log(
                    `Could not DM ${target.username}.`
                );
            }

            await sendActionLog({
                client: interaction.client,
                action: 'Warn',
                target: target,
                moderator: interaction.user,
                reason: reason,
                extra:
                    `**Warning Number:** ${warningNumber}\n` +
                    `**Total Warnings:** ${userWarnings.length}`
            });

            return;
        }

        // =========================
        // UNWARN
        // =========================

        if (command === 'unwarn') {
            const reason = interaction.options.getString('reason');

            if (userWarnings.length === 0) {
                return interaction.reply({
                    content:
                        'This user does not have any warnings.',
                    ephemeral: true
                });
            }

            const removedWarning =
                userWarnings.pop();

            saveWarnings(warnings);

            const newWarningCount =
                userWarnings.length;

            const embed = new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle('Warning Removed')
                .setDescription(
                    `**A warning has been removed from this user.**`
                )
                .addFields(
                    {
                        name: 'User',
                        value:
                            `<@${target.id}>\n` +
                            `\`${target.username}\``,
                        inline: false
                    },
                    {
                        name: 'Removed Warning',
                        value: `\`${removedWarning.id}\``,
                        inline: false
                    },
                    {
                        name: 'Previous Warnings',
                        value: `**${newWarningCount + 1}**`,
                        inline: false
                    },
                    {
                        name: 'Current Warnings',
                        value: `**${newWarningCount}**`,
                        inline: false
                    },
                    {
                        name: 'Reason',
                        value: `> ${reason}`,
                        inline: false
                    },
                    {
                        name: 'Moderator',
                        value:
                            `<@${interaction.user.id}>\n` +
                            `\`${interaction.user.username}\``,
                        inline: false
                    }
                )
                .setFooter({
                    text: 'Moderation System'
                })
                .setTimestamp();

            await interaction.reply({
                embeds: [embed]
            });

            // DM user
            try {
                const dmEmbed = new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle('Warning Removed')
                    .setDescription(
                        `**A moderation action has been taken against your account in ${interaction.guild.name}.**`
                    )
                    .addFields(
                        {
                            name: 'Action',
                            value: '**Warning Removed**',
                            inline: false
                        },
                        {
                            name: 'Previous Warnings',
                            value: `**${newWarningCount + 1}**`,
                            inline: false
                        },
                        {
                            name: 'Current Warnings',
                            value: `**${newWarningCount}**`,
                            inline: false
                        },
                        {
                            name: 'Reason',
                            value: `> ${reason}`,
                            inline: false
                        },
                        {
                            name: 'Moderator',
                            value:
                                `<@${interaction.user.id}>\n` +
                                `\`${interaction.user.username}\``,
                            inline: false
                        }
                    )
                    .setFooter({
                        text: 'Moderation System'
                    })
                    .setTimestamp();

                await target.send({
                    embeds: [dmEmbed]
                });
            } catch (error) {
                console.log(
                    `Could not DM ${target.username}.`
                );
            }

            await sendActionLog({
                client: interaction.client,
                action: 'Unwarn',
                target: target,
                moderator: interaction.user,
                reason: reason,
                extra:
                    `**Removed Warning:** ${removedWarning.id}\n` +
                    `**Previous Warnings:** ${newWarningCount + 1}\n` +
                    `**Current Warnings:** ${newWarningCount}`
            });

            return;
        }

        // =========================
        // VIEW WARNS
        // =========================

        if (command === 'viewwarns') {
            if (userWarnings.length === 0) {
                const embed = new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle('Warnings')
                    .setDescription(
                        `**${target.username} has no warnings.**`
                    )
                    .setFooter({
                        text: 'Moderation System'
                    })
                    .setTimestamp();

                return interaction.reply({
                    embeds: [embed]
                });
            }

            const warningList = userWarnings
                .map((warning, index) => {
                    return (
                        `**Warning #${index + 1}**\n` +
                        `**Reason:** ${warning.reason}\n` +
                        `**Moderator:** <@${warning.moderatorId}>\n` +
                        `**Date:** <t:${Math.floor(
                            warning.timestamp / 1000
                        )}:F>\n` +
                        `**ID:** \`${warning.id}\``
                    );
                })
                .join('\n\n');

            const embed = new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle('Warnings')
                .setDescription(
                    `**${target.username}'s Warnings**\n\n` +
                    warningList.slice(0, 3800)
                )
                .addFields({
                    name: 'Total Warnings',
                    value: `**${userWarnings.length}**`,
                    inline: false
                })
                .setFooter({
                    text: 'Moderation System'
                })
                .setTimestamp();

            return interaction.reply({
                embeds: [embed]
            });
        }
    }
};
