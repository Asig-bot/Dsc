const {
    SlashCommandBuilder,
    EmbedBuilder,
    MessageFlags,
    PermissionFlagsBits
} = require('discord.js');

const { sendActionLog } = require('./actionlogs.js');
const { hasCommandPermission, canModerateTarget } = require('./permissions.js');

module.exports = {
    data: [
        new SlashCommandBuilder()
            .setName('timeout')
            .setDescription('Timeout a member')
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription('The member to timeout')
                    .setRequired(true)
            )
            .addIntegerOption(option =>
                option
                    .setName('duration')
                    .setDescription('Timeout duration in minutes')
                    .setRequired(true)
                    .setMinValue(1)
                    .setMaxValue(40320)
            )
            .addStringOption(option =>
                option
                    .setName('reason')
                    .setDescription('Reason for the timeout')
                    .setRequired(true)
            ),

        new SlashCommandBuilder()
            .setName('untimeout')
            .setDescription('Remove a member timeout')
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription('The member')
                    .setRequired(true)
            )
            .addStringOption(option =>
                option
                    .setName('reason')
                    .setDescription('Reason for removing the timeout')
                    .setRequired(true)
            )
    ],

    async execute(interaction) {
        const command = interaction.commandName;

        // =========================
        // STAFF RANK PERMISSION
        // =========================

        if (!hasCommandPermission(interaction.member, command)) {
            return interaction.reply({
                content: '❌ You do not have permission to use this command.',
                flags: MessageFlags.Ephemeral
            });
        }

        // Discord permission check
        if (
            !interaction.member.permissions.has(
                PermissionFlagsBits.ModerateMembers
            )
        ) {
            return interaction.reply({
                content:
                    '❌ I do not have permission to perform this action.',
                flags: MessageFlags.Ephemeral
            });
        }

        const target =
            interaction.options.getUser('user');

        const reason =
            interaction.options.getString('reason');

        const member =
            await interaction.guild.members
                .fetch(target.id)
                .catch(() => null);

        if (!member) {
            return interaction.reply({
                content:
                    '❌ That user is not in this server.',
                flags: MessageFlags.Ephemeral
            });
        }

        // =========================
        // STAFF PROTECTION
        // =========================

        if (!canModerateTarget(interaction.member, member)) {
            return interaction.reply({
                content:
                    '❌ You cannot take moderation action against a staff member of the same or higher rank.',
                flags: MessageFlags.Ephemeral
            });
        }

        // =========================
        // TIMEOUT
        // =========================

        if (command === 'timeout') {
            const duration =
                interaction.options.getInteger('duration');

            if (member.communicationDisabledUntilTimestamp) {
                return interaction.reply({
                    content:
                        '❌ That user is already timed out.',
                    flags: MessageFlags.Ephemeral
                });
            }

            if (!member.moderatable) {
                return interaction.reply({
                    content:
                        '❌ I cannot timeout this user. Their highest role may be equal to or higher than mine.',
                    flags: MessageFlags.Ephemeral
                });
            }

            // DM before timeout
            try {
                const dmEmbed = new EmbedBuilder()
                    .setColor(0xDAA520)
                    .setTitle('You Have Been Timed Out')
                    .setDescription(
                        '**A moderation action has been taken against your account in Legacies.**'
                    )
                    .addFields(
                        {
                            name: 'Action',
                            value: '**Timeout**',
                            inline: false
                        },
                        {
                            name: 'Duration',
                            value:
                                `**${duration} minute${duration === 1 ? '' : 's'}**`,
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
            } catch {
                console.log(
                    `Could not DM ${target.username} before timeout.`
                );
            }

            await member.timeout(
                duration * 60 * 1000,
                `${reason} | Moderator: ${interaction.user.username}`
            );

            const embed = new EmbedBuilder()
                .setColor(0xDAA520)
                .setTitle('User Timed Out')
                .addFields(
                    {
                        name: 'User',
                        value:
                            `<@${target.id}>\n` +
                            `\`${target.username}\``,
                        inline: false
                    },
                    {
                        name: 'Duration',
                        value:
                            `**${duration} minute${duration === 1 ? '' : 's'}**`,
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

            await sendActionLog({
                client: interaction.client,
                action: 'Timeout',
                target,
                moderator: interaction.user,
                reason,
                channel: interaction.channel,
                extra:
                    `**Duration:** ${duration} minutes`
            });

            return;
        }

        // =========================
        // UNTIMEOUT
        // =========================

        if (command === 'untimeout') {
            if (!member.communicationDisabledUntilTimestamp) {
                return interaction.reply({
                    content:
                        '❌ That user is not currently timed out.',
                    flags: MessageFlags.Ephemeral
                });
            }

            if (!member.moderatable) {
                return interaction.reply({
                    content:
                        '❌ I cannot remove this user’s timeout.',
                    flags: MessageFlags.Ephemeral
                });
            }

            // DM after untimeout
            try {
                const dmEmbed = new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle('Your Timeout Has Been Removed')
                    .setDescription(
                        '**A moderation action has been taken against your account in Legacies.**'
                    )
                    .addFields(
                        {
                            name: 'Action',
                            value: '**Untimeout**',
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
            } catch {
                console.log(
                    `Could not DM ${target.username} after untimeout.`
                );
            }

            await member.timeout(
                null,
                `${reason} | Moderator: ${interaction.user.username}`
            );

            const embed = new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle('Timeout Removed')
                .addFields(
                    {
                        name: 'User',
                        value:
                            `<@${target.id}>\n` +
                            `\`${target.username}\``,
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

            await sendActionLog({
                client: interaction.client,
                action: 'Untimeout',
                target,
                moderator: interaction.user,
                reason,
                channel: interaction.channel
            });
        }
    }
};