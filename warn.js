const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder
} = require('discord.js');

const fs = require('fs');
const path = require('path');
const { sendActionLog } = require('./actionlogs.js');

const DATA_DIR =
    process.env.DATA_DIR || path.join(__dirname, 'data');

const WARNINGS_FILE = path.join(
    DATA_DIR,
    'warnings.json'
);

function ensureDataDirectory() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    }
}

function loadWarnings() {
    ensureDataDirectory();

    if (!fs.existsSync(WARNINGS_FILE)) {
        fs.writeFileSync(
            WARNINGS_FILE,
            '{}',
            'utf8'
        );

        return {};
    }

    try {
        const data = fs.readFileSync(
            WARNINGS_FILE,
            'utf8'
        );

        if (!data.trim()) {
            return {};
        }

        const parsed = JSON.parse(data);

        return typeof parsed === 'object' &&
            parsed !== null
            ? parsed
            : {};
    } catch (error) {
        console.error(
            'Error loading warnings:',
            error
        );

        return {};
    }
}

function saveWarnings(warnings) {
    ensureDataDirectory();

    const tempFile =
        `${WARNINGS_FILE}.tmp`;

    fs.writeFileSync(
        tempFile,
        JSON.stringify(
            warnings,
            null,
            2
        ),
        'utf8'
    );

    fs.renameSync(
        tempFile,
        WARNINGS_FILE
    );
}

function createWarningId() {
    return (
        `WARN-${Date.now()}-` +
        Math.random()
            .toString(36)
            .slice(2, 7)
            .toUpperCase()
    );
}

module.exports = {
    data: [
        // =========================
        // WARN
        // =========================

        new SlashCommandBuilder()
            .setName('warn')
            .setDescription(
                'Warn a user'
            )
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription(
                        'The user to warn'
                    )
                    .setRequired(true)
            )
            .addStringOption(option =>
                option
                    .setName('reason')
                    .setDescription(
                        'Reason for the warning'
                    )
                    .setRequired(true)
            ),

        // =========================
        // UNWARN
        // =========================

        new SlashCommandBuilder()
            .setName('unwarn')
            .setDescription(
                'Remove a specific warning'
            )
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription(
                        'The user'
                    )
                    .setRequired(true)
            )
            .addStringOption(option =>
                option
                    .setName('reason')
                    .setDescription(
                        'Reason for removing the warning'
                    )
                    .setRequired(true)
            ),

        // =========================
        // VIEW WARNS
        // =========================

        new SlashCommandBuilder()
            .setName('viewwarns')
            .setDescription(
                'View a user\'s warnings'
            )
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription(
                        'The user'
                    )
                    .setRequired(true)
            )
    ],

    async execute(interaction) {
        const command =
            interaction.commandName;

        // =========================
        // WARN
        // =========================

        if (command === 'warn') {
            const target =
                interaction.options.getUser(
                    'user'
                );

            const reason =
                interaction.options.getString(
                    'reason'
                );

            const warnings =
                loadWarnings();

            if (
                !Array.isArray(
                    warnings[target.id]
                )
            ) {
                warnings[target.id] = [];
            }

            const userWarnings =
                warnings[target.id];

            const warning = {
                id: createWarningId(),
                reason,
                moderatorId:
                    interaction.user.id,
                moderatorUsername:
                    interaction.user.username,
                timestamp: Date.now()
            };

            userWarnings.push(warning);

            saveWarnings(warnings);

            const warningNumber =
                userWarnings.length;

            const embed =
                new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle(
                        'Warning Issued'
                    )
                    .setDescription(
                        '**A warning has been issued to this user.**'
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
                            value:
                                `**#${warningNumber}**`,
                            inline: false
                        },
                        {
                            name: 'Reason',
                            value:
                                `> ${reason}`,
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
                        text:
                            'Moderation System'
                    })
                    .setTimestamp();

            await interaction.reply({
                embeds: [embed]
            });

            // DM USER
            try {
                const dmEmbed =
                    new EmbedBuilder()
                        .setColor(0x355E3B)
                        .setTitle(
                            'Warning Issued'
                        )
                        .setDescription(
                            `**A moderation action has been taken against your account in ${interaction.guild.name}.**`
                        )
                        .addFields(
                            {
                                name: 'Action',
                                value:
                                    '**Warning**',
                                inline: false
                            },
                            {
                                name:
                                    'Warning Number',
                                value:
                                    `**#${warningNumber}**`,
                                inline: false
                            },
                            {
                                name: 'Reason',
                                value:
                                    `> ${reason}`,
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
                            text:
                                'Moderation System'
                        })
                        .setTimestamp();

                await target.send({
                    embeds: [dmEmbed]
                });
            } catch {
                console.log(
                    `Could not DM ${target.username}.`
                );
            }

            // AUDIT LOG
            try {
                await sendActionLog({
                    client:
                        interaction.client,
                    action: 'Warn',
                    target,
                    moderator:
                        interaction.user,
                    reason,
                    extra:
                        `**Warning Number:** ${warningNumber}\n` +
                        `**Total Warnings:** ${userWarnings.length}`
                });
            } catch (error) {
                console.error(
                    'Warning action log error:',
                    error
                );
            }

            return;
        }

        // =========================
        // UNWARN
        // =========================

        if (command === 'unwarn') {
            const target =
                interaction.options.getUser(
                    'user'
                );

            const reason =
                interaction.options.getString(
                    'reason'
                );

            const warnings =
                loadWarnings();

            const userWarnings =
                Array.isArray(
                    warnings[target.id]
                )
                    ? warnings[target.id]
                    : [];

            if (
                userWarnings.length === 0
            ) {
                const embed =
                    new EmbedBuilder()
                        .setColor(0x355E3B)
                        .setTitle(
                            'Warning Removal'
                        )
                        .setDescription(
                            `**${target.username} has no warnings to remove.**`
                        )
                        .setFooter({
                            text:
                                'Moderation System'
                        })
                        .setTimestamp();

                return interaction.reply({
                    embeds: [embed],
                    ephemeral: true
                });
            }

            const options =
                userWarnings
                    .map(
                        (
                            warning,
                            index
                        ) => ({
                            label:
                                `Warning #${index + 1}`,
                            description:
                                warning.reason
                                    .length > 100
                                    ? `${warning.reason.slice(0, 97)}...`
                                    : warning.reason,
                            value:
                                warning.id
                        })
                    )
                    .slice(0, 25);

            const menu =
                new StringSelectMenuBuilder()
                    .setCustomId(
                        `unwarn_select_${interaction.id}`
                    )
                    .setPlaceholder(
                        'Select the warning to remove'
                    )
                    .addOptions(
                        options
                    );

            const row =
                new ActionRowBuilder()
                    .addComponents(menu);

            const selectionEmbed =
                new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle(
                        'Remove Warning'
                    )
                    .setDescription(
                        `**Select the warning you want to remove from ${target.username}.**\n\n` +
                        `**Removal Reason**\n> ${reason}`
                    )
                    .setFooter({
                        text:
                            'Moderation System'
                    })
                    .setTimestamp();

            // PRIVATE SELECTION
            await interaction.reply({
                embeds: [
                    selectionEmbed
                ],
                components: [row],
                ephemeral: true
            });

            try {
                const response =
                    await interaction.channel
                        .awaitMessageComponent({
                            componentType: 3,
                            time: 60000,
                            filter:
                                component =>
                                    component.user.id ===
                                        interaction.user.id &&
                                    component.customId ===
                                        `unwarn_select_${interaction.id}`
                        });

                const warningId =
                    response.values[0];

                // Reload from disk so we use
                // the latest persistent data.
                const latestWarnings =
                    loadWarnings();

                const latestUserWarnings =
                    Array.isArray(
                        latestWarnings[
                            target.id
                        ]
                    )
                        ? latestWarnings[
                              target.id
                          ]
                        : [];

                const warningIndex =
                    latestUserWarnings.findIndex(
                        warning =>
                            warning.id ===
                            warningId
                    );

                if (
                    warningIndex === -1
                ) {
                    await response.update({
                        content:
                            '**That warning could not be found.**',
                        embeds: [],
                        components: []
                    });

                    return;
                }

                const removedWarning =
                    latestUserWarnings[
                        warningIndex
                    ];

                const previousCount =
                    latestUserWarnings.length;

                latestUserWarnings.splice(
                    warningIndex,
                    1
                );

                latestWarnings[
                    target.id
                ] = latestUserWarnings;

                saveWarnings(
                    latestWarnings
                );

                const newCount =
                    latestUserWarnings.length;

                // PRIVATE DROPDOWN MESSAGE
                await response.update({
                    content:
                        '**Warning selected.** The final action has been posted publicly.',
                    embeds: [],
                    components: []
                });

                // =========================
                // PUBLIC FINAL ACTION
                // =========================

                const resultEmbed =
                    new EmbedBuilder()
                        .setColor(0x355E3B)
                        .setTitle(
                            'Warning Removed'
                        )
                        .setDescription(
                            '**A specific warning has been removed from this user.**'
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
                                name:
                                    'Warning Removed',
                                value:
                                    `**${removedWarning.id}**`,
                                inline: false
                            },
                            {
                                name:
                                    'Original Reason',
                                value:
                                    `> ${removedWarning.reason}`,
                                inline: false
                            },
                            {
                                name:
                                    'Previous Warnings',
                                value:
                                    `**${previousCount}**`,
                                inline: false
                            },
                            {
                                name:
                                    'Current Warnings',
                                value:
                                    `**${newCount}**`,
                                inline: false
                            },
                            {
                                name: 'Reason',
                                value:
                                    `> ${reason}`,
                                inline: false
                            },
                            {
                                name:
                                    'Moderator',
                                value:
                                    `<@${interaction.user.id}>\n` +
                                    `\`${interaction.user.username}\``,
                                inline: false
                            }
                        )
                        .setFooter({
                            text:
                                'Moderation System'
                        })
                        .setTimestamp();

                // PUBLIC MESSAGE
                await interaction.channel.send({
                    embeds: [
                        resultEmbed
                    ]
                });

                // =========================
                // DM USER
                // =========================

                try {
                    const dmEmbed =
                        new EmbedBuilder()
                            .setColor(
                                0x355E3B
                            )
                            .setTitle(
                                'Warning Removed'
                            )
                            .setDescription(
                                `**A moderation action has been taken against your account in ${interaction.guild.name}.**`
                            )
                            .addFields(
                                {
                                    name:
                                        'Action',
                                    value:
                                        '**Warning Removed**',
                                    inline: false
                                },
                                {
                                    name:
                                        'Original Warning',
                                    value:
                                        `> ${removedWarning.reason}`,
                                    inline: false
                                },
                                {
                                    name:
                                        'Previous Warnings',
                                    value:
                                        `**${previousCount}**`,
                                    inline: false
                                },
                                {
                                    name:
                                        'Current Warnings',
                                    value:
                                        `**${newCount}**`,
                                    inline: false
                                },
                                {
                                    name:
                                        'Reason',
                                    value:
                                        `> ${reason}`,
                                    inline: false
                                },
                                {
                                    name:
                                        'Moderator',
                                    value:
                                        `<@${interaction.user.id}>\n` +
                                        `\`${interaction.user.username}\``,
                                    inline: false
                                }
                            )
                            .setFooter({
                                text:
                                    'Moderation System'
                            })
                            .setTimestamp();

                    await target.send({
                        embeds: [
                            dmEmbed
                        ]
                    });
                } catch {
                    console.log(
                        `Could not DM ${target.username}.`
                    );
                }

                // =========================
                // AUDIT LOG
                // =========================

                try {
                    await sendActionLog({
                        client:
                            interaction.client,
                        action:
                            'Unwarn',
                        target,
                        moderator:
                            interaction.user,
                        reason,
                        extra:
                            `**Removed Warning:** ${removedWarning.id}\n` +
                            `**Original Reason:** ${removedWarning.reason}\n` +
                            `**Previous Warnings:** ${previousCount}\n` +
                            `**Current Warnings:** ${newCount}`
                    });
                } catch (error) {
                    console.error(
                        'Unwarn action log error:',
                        error
                    );
                }

            } catch (error) {
                console.error(
                    'Unwarn selection error:',
                    error
                );

                await interaction.editReply({
                    content:
                        '**The warning selection expired.** Please run `/unwarn` again.',
                    embeds: [],
                    components: []
                }).catch(() => {});
            }

            return;
        }

        // =========================
        // VIEW WARNS
        // =========================

        if (command === 'viewwarns') {
            const target =
                interaction.options.getUser(
                    'user'
                );

            const warnings =
                loadWarnings();

            const userWarnings =
                Array.isArray(
                    warnings[target.id]
                )
                    ? warnings[target.id]
                    : [];

            if (
                userWarnings.length === 0
            ) {
                const embed =
                    new EmbedBuilder()
                        .setColor(0x355E3B)
                        .setTitle(
                            'Warnings'
                        )
                        .setDescription(
                            `**${target.username} has no warnings.**`
                        )
                        .setFooter({
                            text:
                                'Moderation System'
                        })
                        .setTimestamp();

                return interaction.reply({
                    embeds: [embed]
                });
            }

            const warningList =
                userWarnings
                    .map(
                        (
                            warning,
                            index
                        ) => {
                            return (
                                `**Warning #${index + 1}**\n` +
                                `**ID:** \`${warning.id}\`\n` +
                                `**Reason:** ${warning.reason}\n` +
                                `**Moderator:** <@${warning.moderatorId}>\n` +
                                `**Date:** <t:${Math.floor(
                                    warning.timestamp /
                                        1000
                                )}:F>`
                            );
                        }
                    )
                    .join('\n\n');

            const embed =
                new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle(
                        'Warnings'
                    )
                    .setDescription(
                        `**${target.username}'s Warnings**\n\n` +
                        warningList.slice(
                            0,
                            3800
                        )
                    )
                    .addFields({
                        name:
                            'Total Warnings',
                        value:
                            `**${userWarnings.length}**`,
                        inline: false
                    })
                    .setFooter({
                        text:
                            'Moderation System'
                    })
                    .setTimestamp();

            return interaction.reply({
                embeds: [embed]
            });
        }
    }
};