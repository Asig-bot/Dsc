const { EmbedBuilder } = require('discord.js');

const {
    createCase
} = require('./cases.js');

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
    let caseData = null;

    try {
        caseData = createCase({
            action,
            target,
            moderator,
            reason,
            amount,
            channel,
            extra
        });
    } catch (error) {
        console.error(
            'Case creation error:',
            error
        );
    }

    try {
        const logChannel =
            await client.channels.fetch(
                LOG_CHANNEL_ID
            );

        if (!logChannel) {
            console.error(
                'Action log channel not found.'
            );
            return caseData;
        }

        const embed = new EmbedBuilder()
            .setColor(0x355E3B)
            .setTitle('Moderation Action')
            .setDescription(
                `**${String(action).toUpperCase()}**`
            )
            .addFields(
                {
                    name: 'Case ID',
                    value:
                        caseData
                            ? `\`${caseData.id}\``
                            : '`Unknown`',
                    inline: false
                },
                {
                    name: 'User',
                    value: target
                        ? `<@${target.id}>\n\`${target.username}\``
                        : '`Unknown`',
                    inline: false
                },
                {
                    name: 'User ID',
                    value: target
                        ? `\`${target.id}\``
                        : '`Unknown`',
                    inline: false
                },
                {
                    name: 'Moderator',
                    value: moderator
                        ? `<@${moderator.id}>\n\`${moderator.username}\``
                        : '`Unknown`',
                    inline: false
                },
                {
                    name: 'Moderator ID',
                    value: moderator
                        ? `\`${moderator.id}\``
                        : '`Unknown`',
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

        return caseData;
    } catch (error) {
        console.error(
            'Action log error:',
            error
        );

        return caseData;
    }
}

module.exports = {
    sendActionLog
};