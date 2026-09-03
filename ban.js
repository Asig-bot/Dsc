const {
    SlashCommandBuilder,
    EmbedBuilder,
    MessageFlags,
    PermissionFlagsBits
} = require('discord.js');

const { sendActionLog } = require('./actionlogs.js');
const {
    canModerateTarget,
    getRankName
} = require('./permissions.js');

const INVITE = 'https://discord.gg/WTspmuuAHY';

module.exports = {
    data: [
        new SlashCommandBuilder()
            .setName('ban')
            .setDescription('Ban a member from the server')
            .addUserOption(option =>
                option
                    .setName('user')
                    .setDescription('The member to ban')
                    .setRequired(true)
            )
            .addStringOption(option =>
                option
                    .setName('reason')
                    .setDescription('Reason for the ban')
                    .setRequired(true)
            ),

        new SlashCommandBuilder()
            .setName('unban')
            .setDescription('Unban a user')
            .addStringOption(option =>
                option
                    .setName('userid')
                    .setDescription('The Discord user ID')
                    .setRequired(true)
            )
            .addStringOption(option =>
                option
                    .setName('reason')
                    .setDescription('Reason for the unban')
                    .setRequired(true)
            )
    ],

    async execute(interaction) {
        const command = interaction.commandName;
        const reason = interaction.options.getString('reason');

        if (
            !interaction.member.permissions.has(
                PermissionFlagsBits.BanMembers
            )
        ) {
            return interaction.reply({
                content:
                    '❌ I do not have permission to perform this action.',
                flags: MessageFlags.Ephemeral
            });
        }

        // =========================
        // BAN
        // =========================

        if (command === 'ban') {
            const target =
                interaction.options.getUser('user');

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

            // STAFF RANK PROTECTION
            if (
                !canModerateTarget(
                    interaction.member,
                    member
                )
            ) {
                return interaction.reply({
                    content:
                        `❌ You cannot ban **${target.username}** because they have the rank **${getRankName(member)}**. You can only moderate members below your rank.`,
                    flags: MessageFlags.Ephemeral
                });
            }

            if (!member.bannable) {
                return interaction.reply({
                    content:
                        '❌ I cannot ban this user. Their Discord role is equal to or higher than mine.',
                    flags: MessageFlags.Ephemeral
                });
            }

            try {
                const dmEmbed = new EmbedBuilder()
                    .setColor(0x8B0000)
                    .setTitle('You Have Been Banned')
                    .setDescription(
                        '**A moderation action has been taken against your account in Legacies.**'
                    )
                    .addFields(
                        {
                            name: 'Action',
                            value: '**Ban**',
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
                        },
                        {
                            name: 'Appeal Server',
                            value: INVITE,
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
                    `Could not DM ${target.username} before ban.`
                );
            }

            await member.ban({
                reason:
                    `${reason} | Moderator: ${interaction.user.username}`
            });

            const embed = new EmbedBuilder()
                .setColor(0x8B0000)
                .setTitle('User Banned')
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
                action: 'Ban',
                target,
                moderator: interaction.user,
                reason,
                channel: interaction.channel
            });

            return;
        }

        // =========================
        // UNBAN
        // =========================

        if (command === 'unban') {
            const userId =
                interaction.options.getString('userid');

            const ban =
                await interaction.guild.bans
                    .fetch(userId)
                    .catch(() => null);

            if (!ban) {
                return interaction.reply({
                    content:
                        '❌ That user is not currently banned.',
                    flags: MessageFlags.Ephemeral
                });
            }

            const target = ban.user;

            await interaction.guild.members.unban(
                userId,
                `${reason} | Moderator: ${interaction.user.username}`
            );

            try {
                const dmEmbed = new EmbedBuilder()
                    .setColor(0x355E3B)
                    .setTitle('You Have Been Unbanned')
                    .setDescription(
                        '**A moderation action has been taken against your account in Legacies.**'
                    )
                    .addFields(
                        {
                            name: 'Action',
                            value: '**Unban**',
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
                    `Could not DM ${target.username} after unban.`
                );
            }

            const embed = new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle('User Unbanned')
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
                action: 'Unban',
                target,
                moderator: interaction.user,
                reason,
                channel: interaction.channel
            });
        }
    }
};