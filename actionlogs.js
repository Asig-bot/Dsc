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
    reason = 'No reason provided',
    details = null
}) {
    try {
        if (!client) {
            console.error(
                'Server audit log error: Discord client is missing.'
            );
            return;
        }

        if (!LOG_CHANNEL_ID) {
            console.error(
                'Server audit log error: LOG_CHANNEL_ID is missing.'
            );
            return;
        }

        const logChannel =
            await client.channels.fetch(
                LOG_CHANNEL_ID
            );

        if (!logChannel) {
            console.error(
                'Action log channel not found.'
            );
            return;
        }

        if (
            !logChannel.isTextBased ||
            !logChannel.isTextBased()
        ) {
            console.error(
                'Action log channel is not a text-based channel.'
            );
            return;
        }

        const embed =
            new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle('Server Audit')
                .setDescription(
                    `**${String(
                        action || 'UNKNOWN ACTION'
                    ).toUpperCase()}**`
                );

        // ==========================================
        // USER
        // ==========================================

        if (userId) {
            embed.addFields({
                name: 'User',
                value:
                    `<@${userId}>\n` +
                    `\`${String(
                        username || 'Unknown'
                    ).slice(0, 100)}\``,
                inline: false
            });

            embed.addFields({
                name: 'User ID',
                value:
                    `\`${userId}\``,
                inline: false
            });
        }

        // ==========================================
        // TARGET
        // ==========================================

        if (
            targetId ||
            targetName
        ) {
            embed.addFields({
                name: 'Target',
                value:
                    `${String(
                        targetName || 'Unknown'
                    ).slice(0, 100)}\n` +
                    `\`${String(
                        targetId || 'Unknown'
                    ).slice(0, 100)}\``,
                inline: false
            });
        }

        // ==========================================
        // EXECUTOR
        // ==========================================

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
                value:
                    `\`${executorId}\``,
                inline: false
            });
        }

        // ==========================================
        // CHANNEL
        // ==========================================

        if (channel) {
            embed.addFields({
                name: 'Channel',
                value:
                    `<#${channel.id}>\n` +
                    `\`${channel.id}\``,
                inline: false
            });
        }

        // ==========================================
        // REASON
        // ==========================================

        embed.addFields({
            name: 'Reason',
            value:
                `> ${String(
                    reason || 'No reason provided'
                ).slice(0, 1000)}`,
            inline: false
        });

        // ==========================================
        // DETAILS
        // ==========================================

        if (details) {
            embed.addFields({
                name: 'Details',
                value:
                    String(details).slice(0, 1000),
                inline: false
            });
        }

        // ==========================================
        // FOOTER
        // ==========================================

        embed
            .setFooter({
                text: 'Server Audit Logs'
            })
            .setTimestamp();

        // ==========================================
        // SEND
        // ==========================================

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

// ==========================================
// EXPORT
// ==========================================
//
// IMPORTANT:
// index.js uses:
//
// const {
//     sendServerAuditLog
// } = require('./actionlogs.js');
//
// Therefore this MUST be exported.
//

module.exports = {
    sendServerAuditLog
};