const {
    EmbedBuilder
} = require('discord.js');

const LOG_CHANNEL_ID =
    process.env.LOG_CHANNEL_ID;

if (!LOG_CHANNEL_ID) {
    console.warn(
        'LOG_CHANNEL_ID environment variable is missing.'
    );
}

// ==========================================
// SERVER AUDIT LOG
// ==========================================

async function sendServerAuditLog({
    client,

    action,

    userId = null,
    username = null,

    executorId = null,
    executorUsername = null,

    channel = null,
    channelName = null,
    channelId = null,

    targetId = null,
    targetName = null,

    roleId = null,
    roleName = null,

    messageId = null,
    messageContent = null,

    before = null,
    after = null,

    reason = null,
    details = null,

    changes = null,
    type = null
}) {
    try {
        // ==========================================
        // VALIDATION
        // ==========================================

        if (!client) {
            console.error(
                'Server audit log error: client is missing.'
            );
            return;
        }

        if (!LOG_CHANNEL_ID) {
            console.error(
                'Server audit log error: LOG_CHANNEL_ID is missing.'
            );
            return;
        }

        // ==========================================
        // FETCH LOG CHANNEL
        // ==========================================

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

        if (
            !logChannel.isTextBased ||
            !logChannel.isTextBased()
        ) {
            console.error(
                'Server audit log channel is not text based.'
            );
            return;
        }

        // ==========================================
        // EMBED
        // ==========================================

        const embed =
            new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle('Server Audit')
                .setDescription(
                    `**${String(
                        action || 'Unknown Action'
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
        // CHANNEL
        // ==========================================

        const resolvedChannelId =
            channelId ||
            channel?.id ||
            null;

        const resolvedChannelName =
            channelName ||
            channel?.name ||
            null;

        if (resolvedChannelId) {
            embed.addFields({
                name: 'Channel',
                value:
                    `<#${resolvedChannelId}>\n` +
                    `\`${resolvedChannelId}\``,
                inline: false
            });
        } else if (resolvedChannelName) {
            embed.addFields({
                name: 'Channel',
                value:
                    `\`${String(
                        resolvedChannelName
                    ).slice(0, 100)}\``,
                inline: false
            });
        }

        // ==========================================
        // MESSAGE ID
        // ==========================================

        if (messageId) {
            embed.addFields({
                name: 'Message ID',
                value:
                    `\`${messageId}\``,
                inline: false
            });
        }

        // ==========================================
        // MESSAGE CONTENT
        // ==========================================

        if (messageContent !== null) {
            embed.addFields({
                name: 'Content',
                value:
                    `> ${String(
                        messageContent ||
                        'Message content unavailable'
                    ).slice(0, 1000)}`,
                inline: false
            });
        }

        // ==========================================
        // BEFORE
        // ==========================================

        if (before !== null) {
            embed.addFields({
                name: 'Before',
                value:
                    `> ${String(
                        before || 'Empty'
                    ).slice(0, 1000)}`,
                inline: false
            });
        }

        // ==========================================
        // AFTER
        // ==========================================

        if (after !== null) {
            embed.addFields({
                name: 'After',
                value:
                    `> ${String(
                        after || 'Empty'
                    ).slice(0, 1000)}`,
                inline: false
            });
        }

        // ==========================================
        // ROLE
        // ==========================================

        if (roleId || roleName) {
            let roleValue = '';

            if (roleId) {
                roleValue +=
                    `<@&${roleId}>\n`;
            }

            roleValue +=
                `\`${String(
                    roleName || 'Unknown'
                ).slice(0, 100)}\``;

            if (roleId) {
                roleValue +=
                    `\n\`${roleId}\``;
            }

            embed.addFields({
                name: 'Role',
                value: roleValue,
                inline: false
            });
        }

        // ==========================================
        // TARGET
        // ==========================================
        //
        // IMPORTANT:
        // Target is ONLY shown when index.js
        // explicitly supplies targetId/targetName.
        //
        // Nothing automatically becomes a target.
        // ==========================================

        if (targetId || targetName) {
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
        // TYPE
        // ==========================================

        if (type !== null) {
            embed.addFields({
                name: 'Type',
                value:
                    `\`${String(
                        type
                    ).slice(0, 100)}\``,
                inline: false
            });
        }

        // ==========================================
        // REASON
        // ==========================================
        //
        // Only appears when index.js supplies one.
        // ==========================================

        if (
            reason !== null &&
            String(reason).trim()
        ) {
            embed.addFields({
                name: 'Reason',
                value:
                    `> ${String(
                        reason
                    ).slice(0, 1000)}`,
                inline: false
            });
        }

        // ==========================================
        // CHANGES
        // ==========================================

        if (changes) {
            const changeText =
                Array.isArray(changes)
                    ? changes.join('\n')
                    : String(changes);

            if (changeText.trim()) {
                embed.addFields({
                    name: 'Changes',
                    value:
                        changeText.slice(
                            0,
                            1000
                        ),
                    inline: false
                });
            }
        }

        // ==========================================
        // DETAILS
        // ==========================================

        if (details) {
            embed.addFields({
                name: 'Details',
                value:
                    String(
                        details
                    ).slice(0, 1000),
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

module.exports = {
    sendServerAuditLog
};