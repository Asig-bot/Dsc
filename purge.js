const {
    SlashCommandBuilder,
    PermissionFlagsBits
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

        // Extra safety check
        if (
            !interaction.member.permissions.has(
                PermissionFlagsBits.ManageMessages
            )
        ) {
            return interaction.reply({
                content:
                    'You do not have permission to purge messages.',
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

            // Private confirmation to moderator
            await interaction.reply({
                content:
                    `🧹 Successfully deleted **${count}** message${count === 1 ? '' : 's'}.`,
                ephemeral: true
            });

            // Audit log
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
                'Purge error:',
                error
            );

            if (
                interaction.replied ||
                interaction.deferred
            ) {
                await interaction.followUp({
                    content:
                        'I could not purge the messages. Make sure I have **Manage Messages** permission.',
                    ephemeral: true
                });
            } else {
                await interaction.reply({
                    content:
                        'I could not purge the messages. Make sure I have **Manage Messages** permission.',
                    ephemeral: true
                });
            }
        }
    }
};