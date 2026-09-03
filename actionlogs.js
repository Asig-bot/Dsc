const { EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

const LOG_CHANNEL_ID = '1544665586427240520';

const DATA_DIR =
    process.env.DATA_DIR || path.join(__dirname, 'data');

const HISTORY_FILE =
    path.join(DATA_DIR, 'moderation-history.json');

function ensureDataDirectory() {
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
    ensureDataDirectory();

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
            'Error loading moderation history:',
            error
        );

        return [];
    }
}

function saveHistory(history) {
    ensureDataDirectory();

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

function createCaseId(history) {
    let number =
        history.length + 1;

    let caseId =
        `CASE-${String(number).padStart(4, '0')}`;

    while (
        history.some(
            entry =>
                entry.caseId === caseId
        )
    ) {
        number++;

        caseId =
            `CASE-${String(number).padStart(4, '0')}`;
    }

    return caseId;
}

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

        // ==========================================
        // SAVE MODERATION HISTORY
        // ==========================================

        const history =
            loadHistory();

        const caseId =
            createCaseId(history);

        const historyEntry = {
            caseId,

            action:
                String(action || 'Unknown'),

            targetId:
                target
                    ? target.id
                    : null,

            targetUsername:
                target
                    ? target.username
                    : null,

            moderatorId:
                moderator
                    ? moderator.id
                    : null,

            moderatorUsername:
                moderator
                    ? moderator.username
                    : null,

            reason:
                String(
                    reason ||
                    'No reason provided'
                ),

            amount:
                amount !== null
                    ? amount
                    : null,

            channelId:
                channel
                    ? channel.id
                    : null,

            extra:
                extra
                    ? String(extra)
                    : null,

            timestamp:
                Date.now()
        };

        history.push(
            historyEntry
        );

        saveHistory(history);

        // ==========================================
        // DISCORD LOG CHANNEL
        // ==========================================

        const logChannel =
            await client.channels.fetch(
                LOG_CHANNEL_ID
            );

        if (!logChannel) {
            console.error(
                'Action log channel not found.'
            );

            return caseId;
        }

        const embed =
            new EmbedBuilder()
                .setColor(0x355E3B)
                .setTitle(
                    'Moderation Action'
                )
                .setDescription(
                    `**${String(action).toUpperCase()}**`
                )
                .addFields(
                    {
                        name: 'Case',
                        value:
                            `\`${caseId}\``,
                        inline: false
                    },
                    {
                        name: 'User',
                        value:
                            target
                                ? `<@${target.id}>\n` +
                                  `\`${target.username}\`\n` +
                                  `ID: \`${target.id}\``
                                : '`Unknown`',
                        inline: false
                    },
                    {
                        name: 'Moderator',
                        value:
                            moderator
                                ? `<@${moderator.id}>\n` +
                                  `\`${moderator.username}\`\n` +
                                  `ID: \`${moderator.id}\``
                                : '`Unknown`',
                        inline: false
                    },
                    {
                        name: 'Reason',
                        value:
                            `> ${String(reason).slice(
                                0,
                                1000
                            )}`,
                        inline: false
                    }
                );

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
                    `<#${channel.id}>`,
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

        return null;
    }
}

module.exports = {
    sendActionLog
};