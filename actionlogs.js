const { EmbedBuilder } = require('discord.js');

const LOG_CHANNEL_ID = '1544665586427240520';

async function sendActionLog({
    client,
    action,
    target = null,
    moderator = null,
    reason = 'No reason provided',
    amount = null,
    channel = null,
    extra = null
}) {
    try {
        const logChannel =
            await client.channels.fetch(LOG_CHANNEL_ID);

        if (!logChannel) {
            console.error(
                'Action log channel not found.'
            );
            return;
        }

        const targetId =
            target?.id ||
            target?.user?.id ||
            'Unknown';

        const targetUsername =
            target?.username ||
            target?.user?.username ||
            'Unknown';

        const moderatorId =
            moderator?.id ||
            moderator?.user?.id ||
            'Unknown';

        const moderatorUsername =
            moderator?.username ||
            moderator?.user?.username ||
            'Unknown';

        const embed = new EmbedBuilder()
            .setColor(0x355E3B)
            .setTitle('Moderation Action')
            .setDescription(
                `**${String(action).toUpperCase()}**`
            )
            .addFields(
                {
                    name: 'User',
                    value:
                        targetId !== 'Unknown'
                            ? `<@${targetId}>\n\`${targetUsername}\``
                            : '`Unknown`',
                    inline: false
                },
                {
                    name: 'User ID',
                    value:
                        `\`${targetId}\``,
                    inline: false
                },
                {
                    name: 'Moderator',
                    value:
                        moderatorId !== 'Unknown'
                            ? `<@${moderatorId}>\n\`${moderatorUsername}\``
                            : '`Unknown`',
                    inline: false
                },
                {
                    name: 'Moderator ID',
                    value:
                        `\`${moderatorId}\``,
                    inline: false
                },
                {
                    name: 'Reason',
                    value:
                        `> ${String(reason).slice(0, 1000)}`,
                    inline: false
                }
            );

        if (amount !== null) {
            embed.addFields({
                name: 'Amount',
                value: `**${amount}**`,
                inline: false
            });
        }

        if (channel) {
            embed.addFields({
                name: 'Channel',
                value: `<#${channel.id}>`,
                inline: false
            });
        }

        if (extra) {
            embed.addFields({
                name: 'Details',
                value:
                    String(extra).slice(0, 1000),
                inline: false
            });
        }

        embed
            .setFooter({
                text: 'Moderation Logs'
            })
            .setTimestamp();

        await logChannel.send({
            embeds: [embed]
        });

    } catch (error) {
        console.error(
            'Action log error:',
            error
        );
    }
}

module.exports = {
    sendActionLog
};