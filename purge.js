const {
    SlashCommandBuilder,
    MessageFlags
} = require('discord.js');

const {
    getMemberRank,
    hasCommandPermission,
    RANKS
} = require('./permissions.js');

const MAX_PURGE = {
    Moderator: 100,
    Administrator: 1000,
    'Head of Management': 10000,
    Founder: 100000
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('purge')
        .setDescription('Delete messages from this channel')
        .addIntegerOption(option =>
            option
                .setName('amount')
                .setDescription('Number of messages to delete')
                .setMinValue(1)
                .setMaxValue(100000)
                .setRequired(true)
        ),

    async execute(interaction) {

        if (!hasCommandPermission(interaction.member, 'purge')) {
            return interaction.reply({
                content:
                    '❌ You do not have permission to use this command.',
                flags: MessageFlags.Ephemeral
            });
        }

        const rankIndex =
            getMemberRank(interaction.member);

        if (rankIndex === -1) {
            return interaction.reply({
                content:
                    '❌ You do not have a staff rank.',
                flags: MessageFlags.Ephemeral
            });
        }

        const rank =
            RANKS[rankIndex];

        const maxAmount =
            MAX_PURGE[rank];

        if (!maxAmount) {
            return interaction.reply({
                content:
                    '❌ Your rank cannot use purge.',
                flags: MessageFlags.Ephemeral
            });
        }

        const amount =
            interaction.options.getInteger('amount');

        if (amount > maxAmount) {
            return interaction.reply({
                content:
                    `❌ **${rank}** can only purge up to **${maxAmount.toLocaleString()}** messages.`,
                flags: MessageFlags.Ephemeral
            });
        }

        await interaction.deferReply({
            flags: MessageFlags.Ephemeral
        });

        let remaining = amount;
        let deleted = 0;

        try {
            while (remaining > 0) {

                const batchSize =
                    Math.min(remaining, 100);

                const messages =
                    await interaction.channel.messages.fetch({
                        limit: batchSize
                    });

                if (!messages.size) {
                    break;
                }

                const deletedMessages =
                    await interaction.channel.bulkDelete(
                        messages,
                        true
                    );

                deleted +=
                    deletedMessages.size;

                remaining -=
                    deletedMessages.size;

                if (
                    deletedMessages.size === 0 ||
                    messages.size < batchSize
                ) {
                    break;
                }
            }

            return interaction.editReply({
                content:
                    `🗑️ Successfully purged **${deleted.toLocaleString()}** message${deleted === 1 ? '' : 's'}.`
            });

        } catch (error) {

            console.error(
                'Purge error:',
                error
            );

            return interaction.editReply({
                content:
                    '❌ I could not purge those messages. Make sure I have the required permissions.',
            });
        }
    }
};