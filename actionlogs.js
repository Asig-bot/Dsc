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
        const logChannel = await client.channels.fetch(LOG_CHANNEL_ID);

        if (!logChannel) {
            console.error('Action log channel not found.');
            return;
        }

        const embed = new EmbedBuilder()
            .setColor(0x355E3B)
            .setTitle('Server Audit')
            .setDescription(`**${String(action).toUpperCase()}**`);

        if (userId) {
            embed.addFields({
                name: 'User',
                value:
                    `<@${userId}>\n` +
                    `\`${username || 'Unknown'}\``,
                inline: false
            });

            embed.addFields({
                name: 'User ID',
                value: `\`${userId}\``,
                inline: false
            });
        }

        if (targetId || targetName) {
            embed.addFields({
                name: 'Target',
                value:
                    `${targetName || 'Unknown'}\n` +
                    `\`${targetId || 'Unknown'}\``,
                inline: false
            });
        }

        if (executorId) {
            embed.addFields({
                name: 'Executor',
                value:
                    `<@${executorId}>\n` +
                    `\`${executorUsername || 'Unknown'}\``,
                inline: false
            });

            embed.addFields({
                name: 'Executor ID',
                value: `\`${executorId}\``,
                inline: false
            });
        }

        if (channel) {
            embed.addFields({
                name: 'Channel',
                value:
                    `<#${channel.id}>\n` +
                    `\`${channel.id}\``,
                inline: false
            });
        }

        embed.addFields({
            name: 'Reason',
            value:
                `> ${String(reason || 'No reason provided').slice(0, 1000)}`,
            inline: false
        });

        if (details) {
            embed.addFields({
                name: 'Details',
                value: String(details).slice(0, 1000),
                inline: false
            });
        }

        embed
            .setFooter({
                text: 'Server Audit Logs'
            })
            .setTimestamp();

        await logChannel.send({
            embeds: [embed]
        });
    } catch (error) {
        console.error('Server audit log error:', error);
    }
}