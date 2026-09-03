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

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Kick a member from the server')
        .addUserOption(option =>
            option
                .setName('user')
                .setDescription('The member to kick')
                .setRequired(true)
        )
        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('Reason for the kick')
                .setRequired(true)
        ),

    async execute(interaction) {
        const target =
            interaction.options.getUser('user');

        const reason =
            interaction.options.getString('reason');

        if (
            !interaction.member.permissions.has(
                PermissionFlagsBits.KickMembers
            )
        ) {
            return interaction.reply({
                content:
                    '❌ I do not have permission to perform this action.',
                flags: MessageFlags.Ephemeral
            });
        }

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
                    `❌ You cannot kick **${target.username}** because they have the rank **${getRankName(member)}**. You can only moderate members below your rank.`,
                flags: MessageFlags.Ephemeral
            });
        }

        if (!member.kickable) {
            return interaction.reply({
                content:
                    '❌ I cannot kick this user. Their Discord role is equal to or higher than mine.',
                flags: MessageFlags.Ephemeral
            });
        }

        try {
            const dmEmbed = new EmbedBuilder()
                .setColor(0x8B0000)
                .setTitle('You Have Been Kicked')
                .setDescription(
                    '**A moderation action has been taken against your account in Legacies.**'
                )
                .addFields(
                    {
                        name: 'Action',
                        value: '**Kick**',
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
                `Could not DM ${target.username} before kick.`
            );
        }

        await member.kick(
            `${reason} | Moderator: ${interaction.user.username}`
        );

        const embed = new EmbedBuilder()
            .setColor(0x8B0000)
            .setTitle('User Kicked')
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
            action: 'Kick',
            target,
            moderator: interaction.user,
            reason,
            channel: interaction.channel
        });
    }
};