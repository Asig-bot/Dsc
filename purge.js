const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder
} = require('discord.js');

const { sendActionLog } = require('./actionlogs.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('Delete recent messages')
        .addIntegerOption(option =>
            option
                .setName('amount')
                .setDescription('Number of messages to delete')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(100)
        )
        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('Reason for the purge')
                .setRequired(true)
        ),

    async execute(interaction) {
        const amount =
            interaction.options.getInteger('amount');

        const reason =
            interaction.options.getString('reason');

        // Extra Discord permission check
        if (
            !interaction.member.permissions.has(
                PermissionFlagsBits.ManageMessages
            )
        ) {
            return interaction.reply({
                content:
                    '❌ You do not have the Discord **Manage Messages** permission.',
                ephemeral: true
            });
        }

        try {
            const deleted =
                await interaction.channel.bulkDelete(
                    amount,
                    true
                );

            const count = deleted.size;

            const embed = new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle('Messages Purged')
                .setDescription(
                    '**Messages have been successfully deleted.**'
                )
                .addFields(
                    {
                        name: 'Amount',
                        value: `**${count}**`,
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

            // Public confirmation
            await interaction.reply({
                embeds: [embed]
            });

            // Audit log
            try {
                await sendActionLog({
                    client: interaction.client,
                    action: 'Purge',
                    target: null,
                    moderator: interaction.user,
                    reason,
                    channel: interaction.channel,
                    extra:
                        `**Requested:** ${amount}\n` +
                        `**Deleted:** ${count}\n` +
                        `**Channel:** ${interaction.channel}`
                });
            } catch (error) {
                console.error(
                    'Purge audit log error:',
                    error
                );
            }

        } catch (error) {
            console.error(
                'Purge error:',
                error
            );

            if (
                interaction.replied ||
                interaction.deferred
            ) {
                await interaction.followUp({
                    content:
                        '❌ I could not purge those messages. Make sure I have **Manage Messages** permission.',
                    ephemeral: true
                });
            } else {
                await interaction.reply({
                    content:
                        '❌ I could not purge those messages. Make sure I have **Manage Messages** permission.',
                    ephemeral: true
                });
            }
        }
    }
};