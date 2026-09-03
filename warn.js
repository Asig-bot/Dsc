const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ComponentType,
    MessageFlags
} = require('discord.js');

const fs = require('fs');
const path = require('path');

const { sendActionLog } = require('./actionlogs.js');
const {
    hasCommandPermission,
    canModerateTarget
} = require('./permissions.js');

const DATA_DIR =
    process.env.DATA_DIR || path.join(__dirname, 'data');

const WARNINGS_FILE =
    path.join(DATA_DIR, 'warnings.json');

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
        const data =
            fs.readFileSync(
                WARNINGS_FILE,
                'utf8'
            );

        if (!data.trim()) {
            return {};
        }

        const parsed = JSON.parse(data);

        return parsed &&
            typeof parsed === 'object'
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

async function getTargetMember(interaction, userId) {
    return interaction.guild.members
        .fetch(userId)
        .catch(() => null);
}

function permissionDenied(interaction) {
    return interaction.reply({
        content:
            '❌ You do not have permission to use this command.',
        flags: MessageFlags.Ephemeral
    });
}

function protectedTarget(interaction) {
    return interaction.reply({
        content:
            '❌ You cannot take moderation action against a staff member of the same or higher rank.',
        flags: MessageFlags.Ephemeral
    });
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
                    .setDescription(
                        'Reason for the warning'
                    )
                    .setRequired(true)
            ),

        new SlashCommandBuilder()
            .setName('unwarn')
            .setDescription(
                'Remove a specific warning'
            )
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription('The user')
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

        new SlashCommandBuilder()
            .setName('viewwarns')
            .setDescription(
                "View a user's warnings"
            )
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription('The user')
                    .setRequired(true)
            )
    ],

    async execute(interaction) {
        const command =
            interaction.commandName;

        // ==========================================
        // COMMAND PERMISSION
        // ==========================================

        if (
            !hasCommandPermission(
                interaction.member,
                command
            )
        ) {
            return permissionDenied(
                interaction
            );
        }

        // ==========================================
        // WARN
        // ==========================================

        if (command === 'warn') {
            const target =
                interaction.options.getUser(
                    'user'
                );

            const reason =
                interaction.options.getString(
                    'reason'
                );

            const targetMember =
                await getTargetMember(
                    interaction,
                    target.id
                );

            // Staff protection
            if (
                targetMember &&
                !canModerateTarget(
                    interaction.member,
                    targetMember
                )
            ) {
                return protectedTarget(
                    interaction
                );
            }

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
                                `\`${target.username}\``
                        },
                        {
                            name: 'Warning',
                            value:
                                `**#${warningNumber}**`
                        },
                        {
                            name: 'Reason',
                            value:
                                `> ${reason}`
                        },
                        {
                            name: 'Moderator',
                            value:
                                `<@${interaction.user.id}>\n` +
                                `\`${interaction.user.username}\``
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

            // ==========================================
            // DM
            // ==========================================

            try {
                const dmEmbed =
                    new EmbedBuilder()
                        .setColor(0x355E3B)
                        .setTitle(
                            'Warning Issued'
                        )
                        .setDescription(
                            '**A moderation action has been taken against your account in Legacies.**'
                        )
                        .addFields(
                            {
                                name: 'Action',
                                value:
                                    '**Warning**'
                            },
                            {
                                name:
                                    'Warning Number',
                                value:
                                    `**#${warningNumber}**`
                            },
                            {
                                name: 'Reason',
                                value:
                                    `> ${reason}`
                            },
                            {
                                name:
                                    'Moderator',
                                value:
                                    `<@${interaction.user.id}>\n` +
                                    `\`${interaction.user.username}\``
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

            // ==========================================
            // ACTION LOG
            // ==========================================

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
                    'Warn audit error:',
                    error
                );
            }

            return;
        }

        // ==========================================
        // UNWARN
        // ==========================================

        if (command === 'unwarn') {
            const target =
                interaction.options.getUser(
                    'user'
                );

            const reason =
                interaction.options.getString(
                    'reason'
                );

            const targetMember =
                await getTargetMember(
                    interaction,
                    target.id
                );

            // Staff protection
            if (
                targetMember &&
                !canModerateTarget(
                    interaction.member,
                    targetMember
                )
            ) {
                return protectedTarget(
                    interaction
                );
            }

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
                return interaction.reply({
                    content:
                        `**${target.username} has no warnings to remove.**`,
                    flags:
                        MessageFlags.Ephemeral
                });
            }

            const options =
                userWarnings
                    .slice(0, 25)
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
                                    ? `${warning.reason.slice(
                                          0,
                                          97
                                      )}...`
                                    : warning.reason,
                            value:
                                warning.id
                        })
                    );

            const select =
                new StringSelectMenuBuilder()
                    .setCustomId(
                        `unwarn_${interaction.id}`
                    )
                    .setPlaceholder(
                        'Select the warning to remove'
                    )
                    .addOptions(options);

            const row =
                new ActionRowBuilder()
                    .addComponents(select);

            const selectEmbed =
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
                            'Only you can see this menu.'
                    })
                    .setTimestamp();

            // Private dropdown
            await interaction.reply({
                embeds: [selectEmbed],
                components: [row],
                flags:
                    MessageFlags.Ephemeral
            });

            let response;

            try {
                response =
                    await interaction.fetchReply();

                const collector =
                    response.createMessageComponentCollector(
                        {
                            componentType:
                                ComponentType.StringSelect,
                            time: 60000,
                            max: 1,
                            filter:
                                component =>
                                    component.user.id ===
                                        interaction.user.id &&
                                    component.customId ===
                                        `unwarn_${interaction.id}`
                        }
                    );

                collector.on(
                    'collect',
                    async component => {
                        try {
                            const warningId =
                                component.values[0];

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
                                warningIndex ===
                                -1
                            ) {
                                return component.update(
                                    {
                                        content:
                                            '**That warning no longer exists.**',
                                        embeds: [],
                                        components: []
                                    }
                                );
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
                            ] =
                                latestUserWarnings;

                            saveWarnings(
                                latestWarnings
                            );

                            const newCount =
                                latestUserWarnings.length;

                            // Remove private menu
                            await component.update(
                                {
                                    content:
                                        '**Warning selected. Processing...**',
                                    embeds: [],
                                    components: []
                                }
                            );

                            // ==================================
                            // PUBLIC FINAL ACTION
                            // ==================================

                            const publicEmbed =
                                new EmbedBuilder()
                                    .setColor(
                                        0x355E3B
                                    )
                                    .setTitle(
                                        'Warning Removed'
                                    )
                                    .setDescription(
                                        '**A specific warning has been removed from this user.**'
                                    )
                                    .addFields(
                                        {
                                            name:
                                                'User',
                                            value:
                                                `<@${target.id}>\n` +
                                                `\`${target.username}\``
                                        },
                                        {
                                            name:
                                                'Warning Removed',
                                            value:
                                                `**${removedWarning.id}**`
                                        },
                                        {
                                            name:
                                                'Original Reason',
                                            value:
                                                `> ${removedWarning.reason}`
                                        },
                                        {
                                            name:
                                                'Previous Warnings',
                                            value:
                                                `**${previousCount}**`
                                        },
                                        {
                                            name:
                                                'Current Warnings',
                                            value:
                                                `**${newCount}**`
                                        },
                                        {
                                            name:
                                                'Reason',
                                            value:
                                                `> ${reason}`
                                        },
                                        {
                                            name:
                                                'Moderator',
                                            value:
                                                `<@${interaction.user.id}>\n` +
                                                `\`${interaction.user.username}\``
                                        }
                                    )
                                    .setFooter({
                                        text:
                                            'Moderation System'
                                    })
                                    .setTimestamp();

                            await interaction.channel.send(
                                {
                                    embeds: [
                                        publicEmbed
                                    ]
                                }
                            );

                            // ==================================
                            // DM
                            // ==================================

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
                                            '**A moderation action has been taken against your account in Legacies.**'
                                        )
                                        .addFields(
                                            {
                                                name:
                                                    'Action',
                                                value:
                                                    '**Warning Removed**'
                                            },
                                            {
                                                name:
                                                    'Original Warning',
                                                value:
                                                    `> ${removedWarning.reason}`
                                            },
                                            {
                                                name:
                                                    'Previous Warnings',
                                                value:
                                                    `**${previousCount}**`
                                            },
                                            {
                                                name:
                                                    'Current Warnings',
                                                value:
                                                    `**${newCount}**`
                                            },
                                            {
                                                name:
                                                    'Reason',
                                                value:
                                                    `> ${reason}`
                                            },
                                            {
                                                name:
                                                    'Moderator',
                                                value:
                                                    `<@${interaction.user.id}>\n` +
                                                    `\`${interaction.user.username}\``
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

                            // ==================================
                            // ACTION LOG
                            // ==================================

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
                                    'Unwarn audit error:',
                                    error
                                );
                            }
                        } catch (error) {
                            console.error(
                                'Unwarn processing error:',
                                error
                            );

                            try {
                                await component.update(
                                    {
                                        content:
                                            '**Something went wrong while removing that warning.**',
                                        embeds: [],
                                        components: []
                                    }
                                );
                            } catch {}
                        }
                    }
                );

                collector.on(
                    'end',
                    async collected => {
                        if (
                            collected.size === 0
                        ) {
                            try {
                                await interaction.editReply(
                                    {
                                        content:
                                            '**Warning selection expired. Run `/unwarn` again.**',
                                        embeds: [],
                                        components: []
                                    }
                                );
                            } catch {}
                        }
                    }
                );
            } catch (error) {
                console.error(
                    'Unwarn collector error:',
                    error
                );

                try {
                    await interaction.editReply({
                        content:
                            '**The warning selection could not be opened. Please try again.**',
                        embeds: [],
                        components: []
                    });
                } catch {}
            }

            return;
        }

        // ==========================================
        // VIEW WARNS
        // ==========================================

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
                        ) =>
                            [
                                `**Warning #${index + 1}**`,
                                `**ID:** \`${warning.id}\``,
                                `**Reason:** ${warning.reason}`,
                                `**Moderator:** <@${warning.moderatorId}>`,
                                `**Date:** <t:${Math.floor(
                                    warning.timestamp /
                                        1000
                                )}:F>`
                            ].join('\n')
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
                            `**${userWarnings.length}**`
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