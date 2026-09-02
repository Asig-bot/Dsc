const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    MessageFlags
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
                flags: MessageFlags.Ephemeral
            });
        }

        // Acknowledge the interaction before purging
        await interaction.deferReply({
            flags: MessageFlags.Ephemeral
        });

        try {
            const deleted =
                await interaction.channel.bulkDelete(
                    amount,
                    true
                );

            const count = deleted.size;

            // Private confirmation for the moderator
            await interaction.editReply({
                content:
                    `Successfully purged ${count} message${count === 1 ? '' : 's'}.`
            });

            // Delete the private confirmation after 4 seconds
            setTimeout(async () => {
                try {
                    await interaction.deleteReply();
                } catch {}
            }, 4000);

            // Audit log
            try {
                await sendActionLog({
                    client: interaction.client,
                    action: 'Purge',
                    moderator: interaction.user,
                    reason,
                    channel: interaction.channel,
                    extra:
                        `**Requested:** ${amount}\n` +
                        `**Deleted:** ${count}`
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

            try {
                await interaction.editReply({
                    content:
                        '❌ I could not purge those messages. Make sure I have **Manage Messages** permission.'
                });
            } catch (replyError) {
                console.error(
                    'Purge error response failed:',
                    replyError
                );
            }
        }
    }
};