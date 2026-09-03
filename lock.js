const {
    SlashCommandBuilder,
    EmbedBuilder,
    PermissionFlagsBits,
    MessageFlags
} = require('discord.js');

const { sendActionLog } = require('./actionlogs.js');

module.exports = {
    data: [
        new SlashCommandBuilder()
            .setName('lock')
            .setDescription('Lock the current channel')
            .addStringOption(option =>
                option
                    .setName('reason')
                    .setDescription('Reason for locking the channel')
                    .setRequired(true)
            ),

        new SlashCommandBuilder()
            .setName('unlock')
            .setDescription('Unlock the current channel')
            .addStringOption(option =>
                option
                    .setName('reason')
                    .setDescription('Reason for unlocking the channel')
                    .setRequired(true)
            )
    ],

    async execute(interaction) {
        const command = interaction.commandName;
        const reason =
            interaction.options.getString('reason');

        if (
            !interaction.member.permissions.has(
                PermissionFlagsBits.ManageChannels
            )
        ) {
            return interaction.reply({
                content:
                    '❌ I do not have permission to manage this channel.',
                flags: MessageFlags.Ephemeral
            });
        }

        const everyone =
            interaction.guild.roles.everyone;

        const current =
            interaction.channel.permissionOverwrites.cache.get(
                everyone.id
            );

        if (command === 'lock') {
            if (current?.deny.has(
                PermissionFlagsBits.SendMessages
            )) {
                return interaction.reply({
                    content:
                        '❌ This channel is already locked.',
                    flags: MessageFlags.Ephemeral
                });
            }

            await interaction.channel.permissionOverwrites.edit(
                everyone,
                {
                    SendMessages: false
                },
                {
                    reason:
                        `${reason} | Moderator: ${interaction.user.username}`
                }
            );

            const embed = new EmbedBuilder()
                .setColor(0x8B0000)
                .setTitle('Channel Locked')
                .addFields(
                    {
                        name: 'Channel',
                        value:
                            `<#${interaction.channel.id}>`
                    },
                    {
                        name: 'Reason',
                        value: `> ${reason}`
                    },
                    {
                        name: 'Moderator',
                        value:
                            `<@${interaction.user.id}>\n` +
                            `\`${interaction.user.username}\``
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
                action: 'Lock',
                moderator: interaction.user,
                reason,
                channel: interaction.channel
            });

            return;
        }

        if (command === 'unlock') {
            if (!current?.deny.has(
                PermissionFlagsBits.SendMessages
            )) {
                return interaction.reply({
                    content:
                        '❌ This channel is not currently locked.',
                    flags: MessageFlags.Ephemeral
                });
            }

            await interaction.channel.permissionOverwrites.edit(
                everyone,
                {
                    SendMessages: null
                },
                {
                    reason:
                        `${reason} | Moderator: ${interaction.user.username}`
                }
            );

            const embed = new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle('Channel Unlocked')
                .addFields(
                    {
                        name: 'Channel',
                        value:
                            `<#${interaction.channel.id}>`
                    },
                    {
                        name: 'Reason',
                        value: `> ${reason}`
                    },
                    {
                        name: 'Moderator',
                        value:
                            `<@${interaction.user.id}>\n` +
                            `\`${interaction.user.username}\``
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
                action: 'Unlock',
                moderator: interaction.user,
                reason,
                channel: interaction.channel
            });
        }
    }
};