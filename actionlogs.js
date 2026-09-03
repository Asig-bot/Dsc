const {
    EmbedBuilder
} = require('discord.js');

const fs = require('fs');
const path = require('path');

const LOG_CHANNEL_ID = '1544665586427240520';

const DATA_DIR =
    process.env.DATA_DIR ||
    path.join(__dirname, 'data');

const HISTORY_FILE =
    path.join(DATA_DIR, 'moderation-history.json');

function ensureData() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, {
            recursive: true
        });
    }

    if (!fs.existsSync(HISTORY_FILE)) {
        fs.writeFileSync(
            HISTORY_FILE,
            '[]',
            'utf8'
        );
    }
}

function loadHistory() {
    ensureData();

    try {
        const data =
            fs.readFileSync(
                HISTORY_FILE,
                'utf8'
            );

        if (!data.trim()) {
            return [];
        }

        const parsed =
            JSON.parse(data);

        return Array.isArray(parsed)
            ? parsed
            : [];

    } catch (error) {
        console.error(
            'History load error:',
            error
        );

        return [];
    }
}

function saveHistory(history) {
    ensureData();

    const tempFile =
        `${HISTORY_FILE}.tmp`;

    fs.writeFileSync(
        tempFile,
        JSON.stringify(
            history,
            null,
            2
        ),
        'utf8'
    );

    fs.renameSync(
        tempFile,
        HISTORY_FILE
    );
}

function createCaseId() {
    return `CASE-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)
        .toUpperCase()}`;
}

async function sendActionLog({
    client,
    action,
    target = null,
    moderator = null,
    reason = 'No reason provided',
    amount = null,
    channel = null,
    extra = null,
    saveCase = true
}) {
    try {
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

        let caseId = null;

        if (saveCase) {
            caseId = createCaseId();

            const history =
                loadHistory();

            history.push({
                caseId,
                action,
                targetId:
                    target?.id || null,
                targetUsername:
                    target?.username ||
                    target?.user?.username ||
                    null,
                moderatorId:
                    moderator?.id || null,
                moderatorUsername:
                    moderator?.username ||
                    moderator?.user?.username ||
                    null,
                reason:
                    String(
                        reason ||
                        'No reason provided'
                    ),
                channelId:
                    channel?.id || null,
                amount:
                    amount !== null
                        ? amount
                        : null,
                timestamp:
                    Date.now()
            });

            saveHistory(history);
        }

        const embed =
            new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle(
                    'Moderation Action'
                )
                .setDescription(
                    `**${String(
                        action
                    ).toUpperCase()}**`
                )
                .addFields(
                    {
                        name: 'User',
                        value:
                            target
                                ? `<@${target.id}>\n\`${target.username || target.user?.username || 'Unknown'}\``
                                : '`Unknown`',
                        inline: false
                    },
                    {
                        name: 'User ID',
                        value:
                            target
                                ? `\`${target.id}\``
                                : '`Unknown`',
                        inline: false
                    },
                    {
                        name: 'Moderator',
                        value:
                            moderator
                                ? `<@${moderator.id}>\n\`${moderator.username || moderator.user?.username || 'Unknown'}\``
                                : '`Unknown`',
                        inline: false
                    },
                    {
                        name: 'Moderator ID',
                        value:
                            moderator
                                ? `\`${moderator.id}\``
                                : '`Unknown`',
                        inline: false
                    },
                    {
                        name: 'Reason',
                        value:
                            `> ${String(
                                reason ||
                                'No reason provided'
                            ).slice(0, 1000)}`,
                        inline: false
                    }
                );

        if (caseId) {
            embed.addFields({
                name: 'Case',
                value:
                    `\`${caseId}\``,
                inline: false
            });
        }

        if (amount !== null) {
            embed.addFields({
                name: 'Amount',
                value:
                    `**${amount}**`,
                inline: false
            });
        }

        if (channel) {
            embed.addFields({
                name: 'Channel',
                value:
                    `<#${channel.id}>\n\`${channel.id}\``,
                inline: false
            });
        }

        if (extra) {
            embed.addFields({
                name: 'Details',
                value:
                    String(extra).slice(
                        0,
                        1000
                    ),
                inline: false
            });
        }

        embed
            .setFooter({
                text:
                    'Moderation Logs'
            })
            .setTimestamp();

        await logChannel.send({
            embeds: [embed]
        });

        return caseId;

    } catch (error) {
        console.error(
            'Action log error:',
            error
        );
    }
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

        const embed =
            new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle(
                    'Server Audit'
                )
                .setDescription(
                    `**${String(
                        action
                    ).toUpperCase()}**`
                );

        if (userId || username) {
            embed.addFields({
                name: 'User',
                value:
                    `<@${userId || '0'}>\n` +
                    `\`${username || 'Unknown'}\``,
                inline: false
            });

            embed.addFields({
                name: 'User ID',
                value:
                    `\`${userId || 'Unknown'}\``,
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

        if (executorId || executorUsername) {
            embed.addFields({
                name: 'Executor',
                value:
                    `<@${executorId || '0'}>\n` +
                    `\`${executorUsername || 'Unknown'}\``,
                inline: false
            });

            embed.addFields({
                name: 'Executor ID',
                value:
                    `\`${executorId || 'Unknown'}\``,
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
                `> ${String(
                    reason ||
                    'No reason provided'
                ).slice(0, 1000)}`,
            inline: false
        });

        if (details) {
            embed.addFields({
                name: 'Details',
                value:
                    String(details).slice(
                        0,
                        1000
                    ),
                inline: false
            });
        }

        embed
            .setFooter({
                text:
                    'Server Audit Logs'
            })
            .setTimestamp();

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
    sendActionLog,
    sendServerAuditLog
};