const {
    EmbedBuilder
} = require('discord.js');

const LOG_CHANNEL_ID =
    process.env.LOG_CHANNEL_ID;

if (!LOG_CHANNEL_ID) {
    console.warn(
        '⚠️ LOG_CHANNEL_ID environment variable is missing.'
    );
}

async function sendServerAuditLog({
    client,
    action,
    userId = null,
    username = null,
    executorId = null,
    executorUsername = null,
    channel = null,
    targetId = null,
    targetName = null,
    reason = null,
    details = null
}) {
    try {
        if (!LOG_CHANNEL_ID) {
            console.error(
                'Server audit log skipped: LOG_CHANNEL_ID is missing.'
            );
            return;
        }

        const logChannel =
            await client.channels.fetch(
                LOG_CHANNEL_ID
            );

        if (!logChannel) {
            console.error(
                'Server audit log channel not found.'
            );
            return;
        }

        const embed =
            new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle('Server Audit')
                .setDescription(
                    `**${String(action || 'UNKNOWN').toUpperCase()}**`
                )
                .setTimestamp()
                .setFooter({
                    text: 'Server Audit Logs'
                });

        // USER
        if (userId) {
            embed.addFields({
                name: 'User',
                value:
                    `<@${userId}>\n` +
                    `\`${String(username || 'Unknown').slice(0, 100)}\``,
                inline: false
            });

            embed.addFields({
                name: 'User ID',
                value: `\`${userId}\``,
                inline: false
            });
        }

        // TARGET
        if (targetId || targetName) {
            embed.addFields({
                name: 'Target',
                value:
                    `${String(targetName || 'Unknown').slice(0, 100)}\n` +
                    `\`${targetId || 'Unknown'}\``,
                inline: false
            });
        }

        // EXECUTOR
        if (executorId) {
            embed.addFields({
                name: 'Executor',
                value:
                    `<@${executorId}>\n` +
                    `\`${String(
                        executorUsername || 'Unknown'
                    ).slice(0, 100)}\``,
                inline: false
            });

            embed.addFields({
                name: 'Executor ID',
                value: `\`${executorId}\``,
                inline: false
            });
        }

        // CHANNEL
        if (channel?.id) {
            embed.addFields({
                name: 'Channel',
                value:
                    `<#${channel.id}>\n` +
                    `\`${channel.id}\``,
                inline: false
            });
        }

        // REASON
        // Only appears when the event actually provides one.
        if (reason) {
            embed.addFields({
                name: 'Reason',
                value:
                    `> ${String(reason).slice(0, 1000)}`,
                inline: false
            });
        }

        // DETAILS
        if (details) {
            embed.addFields({
                name: 'Details',
                value:
                    String(details).slice(0, 1000),
                inline: false
            });
        }

        await logChannel.send({
            embeds: [embed]
        });

    } catch (error) {
        console.error(
            'Server audit log error:',
            error
        );
    }
}

module.exports = {
    sendServerAuditLog
};